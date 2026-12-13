// A portrait and three landscape frames, all bound to the same CMS snapshot.
// No arbitrary URLs from a writer, renderer or external image host.
export const locations=count=>[-1,0,Math.floor(count/2),count-1];
export function journalFrames(item){
  const art=item?.public_data?.artwork;
  if(art==null)return null; // Published before commissioned art was introduced.
  const count=item.public_data.sections?.length;
  const targets=locations(count);
  if(art.version!==1||!Array.isArray(art.frames)||art.frames.length!==4||
    !Number.isInteger(count)||count<5||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(item.slug)||
    new Set(art.frames.map(f=>f?.sha)).size!==4||
    art.frames.some((f,i)=>!f||f.section!==targets[i]||!/^[0-9a-f]{64}$/.test(f.sha)||
      ![f.alt,f.caption].every(v=>typeof v==='string'&&v.length>=5&&v.length<=240)))
    throw new Error('The illustration record is incomplete.');
  return art.frames.map(({sha,alt,caption,section},slot)=>({sha,alt,caption,section,slot,
    src:'/images/journal/'+item.slug+'/'+slot+'-'+sha+'.jpg'}));
}
