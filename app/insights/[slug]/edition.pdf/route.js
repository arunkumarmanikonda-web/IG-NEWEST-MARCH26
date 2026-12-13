import {readJournalFiles} from '../../../../lib/journal-files.mjs';
import {integrationRpc} from '../../../../lib/runtime-config';
import {journalArticle} from '../../../../lib/journal-access';
import {createJournalPDF} from '../../../../lib/journal-pdf.mjs';
import {siteConfig} from '../../../../lib/seo.mjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export const maxDuration=60;
const privacy={'Cache-Control':'private, no-store, max-age=0','X-Robots-Tag':'noindex, nofollow, noarchive',
  'X-Content-Type-Options':'nosniff','Vary':'Cookie'};
export async function GET(request,{params}){
  try{
    const {slug}=await params;
    const {item,redirect}=await journalArticle(slug,true);
    if(redirect)return new Response(null,{status:303,headers:{...privacy,Location:redirect}});
    if(!item)return new Response('Edition unavailable.',{status:404,headers:privacy});
    const files=await readJournalFiles(item,integrationRpc);
    const file=await createJournalPDF(item,siteConfig().origin,files);
    return new Response(file,{headers:{...privacy,'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="India-Gully-'+slug+'.pdf"',
      'Content-Length':String(file.byteLength)}});
  }catch(error){
    console.error('Journal edition unavailable',error?.name,error?.code);
    return new Response('The edition could not be prepared. Please try again.',{status:503,headers:privacy});
  }
}
