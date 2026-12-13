import {sectionMetadata} from '../../lib/organic-server';
import {pageMeta} from '../../lib/seo.mjs';
import {published} from '../../lib/cms';
import JournalIndex from './journal-index';
export const dynamic='force-dynamic';
export function generateMetadata(){return sectionMetadata('/insights',pageMeta('/insights'));}
export default async function Insights({searchParams}){
  const [records,params]=await Promise.all([published('article'),searchParams]);
  return <JournalIndex records={records} params={params}/>;
}
