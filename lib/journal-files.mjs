import {createHash} from 'node:crypto';
import {journalFrames} from './journal-art.mjs';
export const imageHash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function checkedFiles(item,files){
  const frames=journalFrames(item);
  if(!frames)return null;
  if(!Array.isArray(files)||files.length!==4||frames.some(({sha},i)=>!files[i]||imageHash(files[i])!==sha))
    throw new Error('The illustrations do not match the approved edition.');
  return files;
}
export async function readJournalFile(item,slot,rpc){
  const f=journalFrames(item)?.[slot];
  if(!f)return null;
  const raw=await rpc('ig_perspective_worker',{action:'read_frame',content_id:item.id,slot,sha:f.sha});
  if(!raw)return null;
  const bytes=Buffer.from(raw,'base64');
  if(imageHash(bytes)!==f.sha)throw new Error('Incomplete illustration.');
  return bytes;
}
export async function readJournalFiles(item,rpc){
  const frames=journalFrames(item);
  return frames?Promise.all(frames.map(f=>readJournalFile(item,f.slot,rpc))):null;
}
