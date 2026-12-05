import { pageMeta } from "../../lib/seo.mjs";
import AppInstall from "./install";

export const metadata = pageMeta("/get-app");

export default function GetAppPage() {
  return <main id="main"><AppInstall landing /></main>;
}
