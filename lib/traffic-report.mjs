export const number = value => value == null ? '—' : Number(value).toLocaleString('en-IN');
export const dayLabel = day => day ? new Intl.DateTimeFormat('en-IN',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(day+'T12:00:00Z')) : '—';
export function dayOffset(day,offset) {
  const d=new Date(day+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+offset); return d.toISOString().slice(0,10);
}
export function dateRange(end,span) {return dayLabel(dayOffset(end,1-span))+' – '+dayLabel(end);}
export function completeTotal(rows,key,span) {
  if(rows.length!==span || rows.some(row=>row[key]==null))return null;
  return rows.reduce((sum,row)=>sum+Number(row[key]),0);
}
export function searchStats(rows,span) {
  const clicks=completeTotal(rows,'clicks',span), impressions=completeTotal(rows,'impressions',span);
  if(clicks==null||impressions==null)return {clicks:null,impressions:null,ctr:null,position:null};
  const valid=rows.every(r=>!r.impressions || r.position!=null);
  return {clicks,impressions,ctr:impressions?100*clicks/impressions:null,position:valid&&impressions?rows.reduce((n,r)=>n+Number(r.position)*r.impressions,0)/impressions:null};
}
