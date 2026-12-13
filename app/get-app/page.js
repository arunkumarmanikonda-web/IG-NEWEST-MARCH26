import {sectionMetadata} from "../../lib/organic-server";
import { pageMeta } from "../../lib/seo.mjs";
import AppInstall from "./install";

export function generateMetadata(){return sectionMetadata("/get-app",pageMeta("/get-app"));}

export default function GetAppPage() {
  return <main id="main"><AppInstall landing /></main>;
}
