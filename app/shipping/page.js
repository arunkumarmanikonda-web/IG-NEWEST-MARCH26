import {siteConfig} from "../../lib/seo.mjs";
import LegalDocument from '../legal-document';
export const dynamic='force-dynamic';
export const metadata={title:'Delivery and fulfilment',description:"Review how India Gully handles order delivery and fulfilment.",alternates:{canonical:new URL("/shipping",siteConfig().origin).href}};
export default function Page(){return <LegalDocument policy='shipping'/>;}
