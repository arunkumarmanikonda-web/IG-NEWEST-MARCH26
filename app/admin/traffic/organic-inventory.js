"use client";
import Link from "next/link";
import {useState} from "react";
import {dayLabel,number} from "../../../lib/traffic-report.mjs";

const types={section:"Sections",policy:"Information & policies",article:"Perspectives",product:"HORECA products",
  opportunity:"Property listings",retail_space:"Leasing spaces",retail_requirement:"Retail requirements",
  practice:"Practices",project:"Projects",person:"Leadership",page:"Pages",faq:"FAQs",job:"Vacancies"};
const states={testing:"Measuring",kept:"Retained",restored:"Restored",inconclusive:"Inconclusive",
  expired:"Expired",superseded:"Page changed",stopped:"Stopped"};
const size=12;

export default function Inventory({rows,through}){
  const [kind,setKind]=useState(""),[state,setState]=useState(""),[query,setQuery]=useState(""),[index,setIndex]=useState(0);
  const counts=new Map(),statuses=new Set();
  for (const row of rows){
    counts.set(row.kind,1+(counts.get(row.kind)||0));
    statuses.add(row.state);
  }
  const found=rows.filter(r=>(!kind||r.kind===kind)&&(!state||r.state===state)&&
    (r.path+" "+r.title).toLowerCase().includes(query.trim().toLowerCase()));
  const start=Math.min(index,Math.max(0,Math.floor((found.length-1)/size)*size));
  const update=fn=>e=>{fn(e.target.value);setIndex(0);};
  return <div className="organic-inventory">
    <h4>{number(rows.length)} public pages</h4>
    <p>{number(rows.filter(r=>r.through_day && r.through_day===through).length)} with figures in the latest Google report. Each row shows its most recent 28 days. A dash means Google has supplied no sample.</p>
    <div className="inventory-controls">
      <input type="search" aria-label="Find a page" placeholder="Find a page or SKU" value={query} onChange={update(setQuery)}/>
      <select aria-label="Page group" value={kind} onChange={update(setKind)}><option value="">All page groups</option>
        {[...counts.keys()].sort().map(k=><option key={k} value={k}>{types[k]||k} ({counts.get(k)})</option>)}</select>
      <select aria-label="Search status" value={state} onChange={update(setState)}><option value="">All statuses</option>
        {[...statuses].sort().map(k=><option key={k} value={k}>{states[k]||k}</option>)}</select>
    </div>
    <div className="table-scroll"><table className="workspace-table"><thead><tr>
      <th>Public page</th><th>Status</th><th>Through</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Position</th></tr></thead>
      <tbody>{found.slice(start,start+size).map(r=><tr key={r.path}>
        <td><Link prefetch={false} href={r.path}>{r.title}</Link><small>{r.path}</small></td>
        <td>{states[r.state]||r.state}</td><td>{r.through_day?dayLabel(r.through_day):"—"}</td>
        <td>{r.clicks==null?"—":number(r.clicks)}</td><td>{r.impressions?number(r.impressions):"—"}</td>
        <td>{r.impressions?(100*r.clicks/r.impressions).toFixed(2)+"%":"—"}</td>
        <td>{r.position?Number(r.position).toFixed(1):"—"}</td>
      </tr>)}</tbody></table></div>
    <div className="inventory-controls organic-control">
      <button type="button" disabled={!start} onClick={()=>setIndex(start-size)}>Previous</button>
      <span aria-live="polite">{found.length?(start+1)+"–"+Math.min(start+size,found.length)+" of "+found.length:"No matching pages"}</span>
      <button type="button" disabled={start+size>=found.length} onClick={()=>setIndex(start+size)}>Next</button>
    </div>
  </div>;
}
