import {journalArticle} from '../../../../../lib/journal-access';
import {journalFrames} from '../../../../../lib/journal-art.mjs';
import {readJournalFile} from '../../../../../lib/journal-files.mjs';
import {integrationRpc} from '../../../../../lib/runtime-config';

export const dynamic='force-dynamic';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store, max-age=0','Vary':'Cookie',
  'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'};
const unavailable=()=>new Response(null,{status:404,headers:{...headers,'X-Robots-Tag':'noindex'}});
export async function GET(_request,{params}){
  const {slug,asset}=await params;
  const match=/^([0-3])-([a-f0-9]{64})\.jpg$/.exec(asset);
  if(!match)return unavailable();
  const slot=Number(match[1]);
  const {item,archived}=await journalArticle(slug);
  if(!item||journalFrames(item)?.[slot]?.sha!==match[2])return unavailable();
  const image=await readJournalFile(item,slot,integrationRpc);
  if(!image)return unavailable();
  return new Response(image,{headers:{...headers,'Content-Type':'image/jpeg',
    'Content-Length':String(image.length),...archived?{'X-Robots-Tag':'noindex, noarchive'}:{}}});
}
