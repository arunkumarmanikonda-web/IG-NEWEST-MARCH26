import OrganicDetail from "../../organic-detail";
import {anonymousServerClient} from "../../../lib/runtime-config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { companyWork } from "../../../lib/editorial";
import { organicMetadata } from "../../../lib/organic-server";
import { PageHero, ContactBand } from "../../components";
import { TextBody } from "../../editorial-components";
export const dynamic = "force-dynamic";
async function engagement(params) {
  return (await companyWork()).find((x) => x.slug === params.slug);
}
export async function generateMetadata({ params }) {
  return organicMetadata(await engagement(await params));
}
export default async function Page({ params }) {
  const x = await engagement(await params);
  if (!x) notFound();
  const rooms=x.id?await anonymousServerClient().rpc("ig_room_listing_slugs",{content_kind:"project"}):{data:[]};
  if(rooms.error) throw new Error("Project documents are temporarily unavailable");
  return (
    <main id="main">
      {x && <OrganicDetail item={x}/>}
      <PageHero
        eyebrow={x.public_data.sector + " / " + x.public_data.city}
        title={x.title}
        description={x.summary}
      >
        <Link href="/our-work" className="text-link">
          ← Selected work
        </Link>
        {rooms.data.includes(x.slug)&&<Link className="button" href={"/account/nda?project="+x.slug}>Request Data Room Access</Link>}
      </PageHero>
      <section className="profile-content section-pad">
        <aside>
          <div className="eyebrow">ENGAGEMENT FOCUS</div>
          {(x.public_data.expertise || "").split(";").map((t) => (
            <p key={t}>{t}</p>
          ))}
        </aside>
        <TextBody text={x.body} />
      </section>
      <ContactBand interest={x.public_data.sector} />
    </main>
  );
}
