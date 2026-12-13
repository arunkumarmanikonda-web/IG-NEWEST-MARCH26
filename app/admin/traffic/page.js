import OrganicPanel from './organic-panel';
import Link from 'next/link';
import {accountContext} from '../../../lib/supabase/server';
import {dayLabel,dayOffset,dateRange,number,completeTotal,searchStats} from '../../../lib/traffic-report.mjs';
import {periodChange} from '../../../lib/traffic.mjs';
import './traffic.css';

export const metadata={title:'Traffic & search performance'};
const consoleUrl='https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Findiagully.com%2F';
const formatTime=v=>new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}).format(new Date(v));
function Stat({label,value,previous,suffix='',decimals=0}) {
  const display=value==null?'—':decimals?Number(value).toFixed(decimals):number(value);
  return <div className="traffic-stat"><span>{label}</span><strong>{display}{value!=null&&suffix}</strong><small>{previous==null?'Prior period unavailable':'Previously '+(decimals?Number(previous).toFixed(decimals):number(previous))+suffix}
    {previous!=null && value!=null && !decimals && ' · '+periodChange(value,previous)}</small></div>;
}
function Mix({rows,byPage=false}) {
  return rows.length?<div className="table-scroll"><table className="workspace-table"><thead><tr><th>{byPage?'Public page or section':'Arrival channel'}</th><th>Visit starts</th><th>Page views</th><th>Contact clicks</th></tr></thead>
  <tbody>{rows.map(r=><tr key={r.channel||r.page}><td>{byPage?<Link href={r.page}>{r.page}</Link>:r.channel}</td><td>{number(r.entries??r.visits)}</td><td>{number(r.views)}</td><td>{number(r.contacts)}</td></tr>)}</tbody></table></div>:<p>No opted-in views recorded in this period.</p>;
}
function Trend({rows,field,label}) {
  const peak=Math.max(1,...rows.map(r=>Number(r[field])||0));
  return <div><p>{label}</p><div className="traffic-bars" role="img" aria-label={label+' by day. Exact figures are available in Daily figures.'}>
    {rows.map(r=><span key={r.day} title={dayLabel(r.day)+' · '+number(r[field])} data-missing={r[field]==null} style={{height:r[field]==null?'100%':Math.max(2,100*r[field]/peak)+'%'}}/>)}</div>
    <div className="traffic-axis"><small>{dayLabel(rows[0]?.day)}</small><small>{dayLabel(rows.at(-1)?.day)}</small></div></div>;
}
export default async function Traffic({searchParams}) {
  const requested=Number((await searchParams)?.days),span=[7,28,90].includes(requested)?requested:7;
  const {client,staffVerified,policiesAccepted}=await accountContext();
  const [{data,error},organic]=staffVerified&&policiesAccepted?await Promise.all([
    client.rpc('ig_traffic_report',{span}),client.rpc('ig_organic_report')
  ]):[{error:true},{}];
  if(error||!data)return <section className="workspace-card"><h2>Traffic &amp; search performance</h2><p role="alert">The report is unavailable. Check your staff access or reload the page.</p></section>;
  const days=data.days, today=days.at(-1), end=dayOffset(data.today,-1);
  const current=days.slice(span,-1),previous=days.slice(0,span);
  // The release day is partial. Exclude it from whole-period traffic comparisons.
  const measured=(group,key)=>group[0].day>data.started?completeTotal(group,key,span):null;
  const searchEnd=data.search_end, searchRows=new Map(data.search.map(r=>[r.day,r]));
  const searchWindow=(offset)=>searchEnd?Array.from({length:span},(_,i)=>{const day=dayOffset(searchEnd,1-span+i+offset);return searchRows.get(day)||{day};}):[];
  const latest=searchWindow(0),sc=searchStats(latest,span),prior=searchStats(searchWindow(-span),span);
  const enquiries=completeTotal(current,'enquiries',span),oldEnquiries=completeTotal(previous,'enquiries',span);
  const firstRecentScan=searchEnd && dayOffset(data.today,-4)>searchEnd;
  return <div className="traffic-report"><header className="module-heading"><div><h2>Traffic &amp; search performance</h2>
    <p>{dateRange(end,span)} · Complete days in India</p></div><nav aria-label="Reporting period">{[7,28,90].map(n=><Link key={n} href={'/admin/traffic?days='+n} aria-current={span===n?'page':undefined}>{n} days</Link>)}</nav></header>
    {enquiries===0&&oldEnquiries>0&&<p className="traffic-alert" role="status">No enquiries recorded in this period. The preceding {span} days had {number(oldEnquiries)}. <Link href="/admin/enquiries">Review enquiries</Link></p>}
    <section className="workspace-card"><h3>Website visits and enquiries</h3>
    <div className="traffic-grid">{[['Visit starts','visits'],['Page views','views'],['Contact clicks','contacts']].map(([label,key])=><Stat key={key} label={label} value={measured(current,key)} previous={measured(previous,key)}/>)}<Stat label="Recorded enquiries" value={enquiries} previous={oldEnquiries}/></div>
    <p>Website measurement started {dayLabel(data.started)}. Counts cover visitors who allow measurement. A visit starts after 30 minutes of inactivity in a tab. Contact clicks include WhatsApp, telephone, email and the contact page. Enquiries are saved CRM records across sources.</p>
    <p><strong>Today so far</strong> · {number(today.visits)} measured visits · {number(today.views)} page views · {number(today.contacts)} contact clicks · {number(today.enquiries)} enquiries</p>
    {current[0].day<=data.started&&<p>A dash marks a period without full measurement coverage. Daily figures show available observations.</p>}
    <Trend rows={current} field="enquiries" label="Daily enquiries"/></section>
    <section className="workspace-card"><h3>Google organic search</h3>
    <p>{searchEnd?dateRange(searchEnd,span)+' · Google reporting dates (Pacific time)':'Awaiting verified Search Console figures'} · <a href={consoleUrl}>Open Search Console</a></p>
    {firstRecentScan&&<p className="traffic-alert">Google figures have not refreshed since {dayLabel(searchEnd)}.</p>}
    <div className="traffic-grid"><Stat label="Search clicks" value={sc.clicks} previous={prior.clicks}/><Stat label="Impressions" value={sc.impressions} previous={prior.impressions}/><Stat label="Click-through rate" value={sc.ctr} previous={prior.ctr} decimals={1} suffix="%"/><Stat label="Average position" value={sc.position} previous={prior.position} decimals={1}/></div>
    {latest.length>0&&<Trend rows={latest} field="clicks" label="Daily Google search clicks"/>}</section>
    <OrganicPanel data={organic.data} today={data.today}/>
    <p><Link href="/admin/intelligence#ig-publication-schedule">Perspectives publication schedule and practice coverage →</Link></p>
    <section className="workspace-card"><h3>Where visitors came from</h3><Mix rows={data.channels}/><p>Paid search includes tagged paid-search arrivals. Spend, ad impressions and cost per lead are available in the advertising account. <a href="https://ads.google.com/">Google Ads</a></p></section>
    <section className="workspace-card"><h3>Public pages and sections</h3><Mix rows={data.pages} byPage/><p>Featured listing banners recorded {number(data.featured.impressions)} impressions and {number(data.featured.opens)} opens in this period.</p></section>
    <section className="workspace-card"><h3>Automated publication impact</h3><p>{data.schedule?.enabled?'Perspectives runs every '+data.schedule.cadence_days+' days. Next scheduled attempt '+formatTime(data.schedule.next_at)+' IST.':'Automatic Perspectives publication is paused.'} <Link href="/admin/intelligence">Open publication history</Link></p>
    <p>Compare the seven complete days before and after each publication, excluding publication day. Search clicks and enquiries are site-wide. Article views measure the published page directly. Other changes can also affect these results.</p>
    <div className="table-scroll"><table className="workspace-table"><thead><tr><th>Publication</th><th>Outcome</th><th>Search clicks, before → after</th><th>Enquiries, before → after</th><th>Article views, first week</th></tr></thead>
    <tbody>{data.runs.map((r,i)=><tr key={r.finished_at+i}><td>{r.slug?<Link href={'/insights/'+r.slug}>{r.title||r.slug}</Link>:r.title||'Perspectives research'}<small>{formatTime(r.finished_at)} IST</small></td><td>{r.status}</td><td>{number(r.before_clicks)} → {number(r.after_clicks)}</td><td>{number(r.before_leads)} → {number(r.after_leads)}</td><td>{number(r.article_views)}</td></tr>)}</tbody></table></div>
    {!data.runs.length&&<p>No completed research runs recorded.</p>}</section>
    <details className="workspace-card"><summary>Daily figures</summary><div className="table-scroll"><table className="workspace-table"><thead><tr><th>Date</th><th>Measured visits</th><th>Views</th><th>Contact clicks</th><th>Enquiries</th><th>Google clicks</th><th>Google impressions</th></tr></thead><tbody>{days.slice(span).toReversed().map(r=><tr key={r.day}><td>{dayLabel(r.day)}{r.day===data.today?' · partial':''}</td><td>{number(r.visits)}</td><td>{number(r.views)}</td><td>{number(r.contacts)}</td><td>{number(r.enquiries)}</td><td>{number(searchRows.get(r.day)?.clicks)}</td><td>{number(searchRows.get(r.day)?.impressions)}</td></tr>)}</tbody></table></div></details>
  </div>;
}
