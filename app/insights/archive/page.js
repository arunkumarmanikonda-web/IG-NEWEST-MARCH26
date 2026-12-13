import {redirect} from 'next/navigation';
import {memberArchive} from '../../../lib/journal-access';
import JournalIndex from '../journal-index';
export const dynamic='force-dynamic';
export const metadata={title:'Perspectives archive',robots:{index:false,follow:false}};
export default async function Archive({searchParams}){
  const {records,redirect:next}=await memberArchive();
  if(next)redirect(next);
  return <JournalIndex archived records={records} params={await searchParams}/>;
}
