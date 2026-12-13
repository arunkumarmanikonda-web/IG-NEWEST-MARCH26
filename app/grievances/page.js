import {siteConfig} from "../../lib/seo.mjs";
import LegalDocument from '../legal-document';
export const dynamic='force-dynamic';
export const metadata={title:'Grievances and privacy requests',description:"Find out how to raise a grievance or make a privacy request with India Gully.",alternates:{canonical:new URL("/grievances",siteConfig().origin).href}};
export default function Page(){return <LegalDocument policy='grievances'/>;}
