import { redirect } from "next/navigation";
import {accountContext} from "../../../lib/supabase/server";
import {readSiteRecords, sitePrefix} from "../../../lib/site-cms-records.mjs";
import ResidencesEditor from "./residences-editor";

export const metadata = {title:"India Gully Residences · Launch studio"};
export default async function ResidencesAdmin() {
  const {client, user, profile} = await accountContext();
  if (!user || !profile) redirect("/login");
  const slugs = [sitePrefix + "residences-launch"];
  const [drafts,live,media,jobs] = await Promise.all([
    readSiteRecords(client,"ig_content",slugs),
    readSiteRecords(client,"ig_public_content",slugs),
    client.from("ig_source_media").select("id,alt,source_name,preset,state,published,practice").eq("practice","real-estate").order("created_at",{ascending:false}).limit(100),
    client.from("ig_provider_jobs").select("id,status,published,asset_key,created_at").eq("practice","real-estate").eq("provider","runway").eq("input->>studio","residences").order("created_at",{ascending:false}).limit(30),
  ]);
  return <ResidencesEditor record={drafts["residences-launch"] || null} live={live["residences-launch"] || null} media={media.data || []} mediaError={Boolean(media.error)} jobs={jobs.data || []} jobsError={Boolean(jobs.error)} scheduling={Boolean(process.env.INTEGRATION_MASTER_KEY)} />;
}
