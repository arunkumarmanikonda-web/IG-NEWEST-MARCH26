import Image from 'next/image';
import {articlePractice} from '../../lib/customer-experience.mjs';
import {archiveFeature} from '../../lib/perspective-editions.mjs';
const themes={hospitality:'verandah',horeca:'porcelain','transaction-advisory':'windows','real-estate':'facade',
 'debt-special-situations':'facade','retail-leasing':'windows',entertainment:'flight'};
export default function Cover({item,primary=false}){
  const name=archiveFeature(item)?.art||themes[articlePractice(item).id]||'facade';
  return <Image className="ig-art" width={720} height={720} unoptimized src={'/images/perspectives/'+name+'.svg'}
    loading={primary?'eager':'lazy'} fetchPriority={primary?'high':'auto'} alt=""/>;
}
