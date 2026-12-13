import {siteConfig} from "../../lib/seo.mjs";
import LegalDocument from '../legal-document';
export const dynamic='force-dynamic';
export const metadata={title:'Cancellation and refunds',description:"Read the cancellation and refund policy for India Gully orders.",alternates:{canonical:new URL("/refunds",siteConfig().origin).href}};
export default function Page(){return <LegalDocument policy='refunds'/>;}
