import {journalFrames} from '../../lib/journal-art.mjs';
import Image from 'next/image';
import {journalArt} from '../../lib/perspective-editions.mjs';
export default function Cover({item,primary=false}){
  const name=journalArt(item),cover=journalFrames(item)?.[0];
  return <Image className={cover?'ig-art ig-original':'ig-art'} width={720} height={1018} unoptimized src={cover?.src||'/images/perspectives/press-'+name+'.jpg'}
    loading={primary?'eager':'lazy'} fetchPriority={primary?'high':'auto'} alt={cover?.alt||''}/>;
}
