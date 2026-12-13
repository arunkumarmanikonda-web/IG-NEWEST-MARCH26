import {siteConfig} from "../../lib/seo.mjs";
import LegalDocument from '../legal-document';
export const dynamic='force-dynamic';
export const metadata={title:'Cookie notice',description:"Read how India Gully uses cookies and manage your website measurement preference.",alternates:{canonical:new URL("/cookies",siteConfig().origin).href}};
export default function Page(){return <LegalDocument policy='cookies'/>;}
