import {siteConfig} from "../../lib/seo.mjs";
import LegalDocument from '../legal-document';
export const dynamic='force-dynamic';
export const metadata={title:'Procurement terms',description:"Review the terms that apply to procurement through India Gully.",alternates:{canonical:new URL("/commerce-terms",siteConfig().origin).href}};
export default function Page(){return <LegalDocument policy='commerce'/>;}
