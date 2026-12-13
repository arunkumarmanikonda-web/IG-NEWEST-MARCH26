import Image from 'next/image';
import {journalArt} from '../../lib/perspective-editions.mjs';
export default function Cover({item,primary=false}){
  const name=journalArt(item);
  return <Image className="ig-art" width={720} height={1018} unoptimized src={'/images/perspectives/press-'+name+'.jpg'}
    loading={primary?'eager':'lazy'} fetchPriority={primary?'high':'auto'} alt=""/>;
}
