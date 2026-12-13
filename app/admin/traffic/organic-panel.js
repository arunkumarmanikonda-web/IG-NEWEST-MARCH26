import Inventory from "./organic-inventory";
import Link from "next/link";
import {dayLabel,dayOffset,dateRange,number} from "../../../lib/traffic-report.mjs";
import OrganicControl from "./organic-control";

const labels={testing:"Measuring",kept:"Retained",superseded:"Page changed",stopped:"Stopped",
  restored:"Original restored",inconclusive:"Original restored · inconclusive",expired:"Original restored · data unavailable"};
const ist=value=>new Intl.DateTimeFormat("en-IN",{timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"short"}).format(new Date(value));
const ptDay=value=>new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Los_Angeles"}).format(new Date(value));
const ctr=(clicks,impressions)=>impressions?(100*clicks/impressions).toFixed(2)+"%":"—";
function Result({row:r,manage,enabled,today}) {
  const live=["testing","kept"].includes(r.status) && r.current_revision;
  const pending=live && r.status==="testing";
  const partial=ptDay(r.revision)>=dayOffset(r.baseline_day,-27);
  const measured=dayOffset(today,-1)>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date(r.started_at));
  const stale=pending && (!r.last_sample || r.last_sample<dayOffset(ptDay(Date.now()),-4));
  return <article className="organic-result">
    <header><div><small>{live&&!enabled?"Paused":!r.current_revision && ["testing","kept"].includes(r.status)?"Page changed":labels[r.status]}</small>
      <h4>{r.current_revision?<Link href={r.path} prefetch={false}>{r.title} ↗</Link>:r.title}</h4></div>
      {manage && live && <OrganicControl operation="stop" id={r.id}/>}</header>
    <p>{r.description}</p>
    <details><summary>Original search wording</summary><p><strong>{r.original_title}</strong><br/>{r.original_description}</p></details>
    <div className="table-scroll"><table className="workspace-table"><thead>
      <tr><th>Google Web · 28 days</th><th>Clicks</th><th>Impressions</th><th>CTR</th><th>Avg. position</th></tr>
    </thead><tbody>
      <tr><td>{dateRange(r.baseline_day,28)}</td><td>{number(r.before_clicks)}</td><td>{number(r.before_impressions)}</td>
        <td>{ctr(r.before_clicks,r.before_impressions)}</td><td>{Number(r.before_position).toFixed(1)}</td></tr>
      {r.result_day && <tr><td>{dateRange(r.result_day,28)}</td><td>{number(r.after_clicks)}</td><td>{number(r.after_impressions)}</td>
        <td>{ctr(r.after_clicks,r.after_impressions)}</td><td>{Number(r.after_position).toFixed(1)}</td></tr>}
    </tbody></table></div>
    {partial && <small>This version was published on {dayLabel(ptDay(r.revision))}, during the baseline period. Compare click rates with care.</small>}
    <p>Started {ist(r.started_at)} IST{pending && " · First comparison window ends "+dayLabel(r.review_day)+" (Google dates)"}</p>
    {stale && <p className="traffic-alert">This page has no fresh Google report. Last sample through {dayLabel(r.last_sample)}.</p>}
    <small>{measured ? number(r.entries)+" opted-in organic visits · "+number(r.contacts)+" contact clicks during complete test days" : "Waiting for a complete day of consented traffic"}</small>
  </article>;
}

export default function OrganicPanel({data,today}) {
  if (!data) return <section className="workspace-card"><h3>Organic search</h3>
    <p className="traffic-alert">The test history is unavailable. The rest of the traffic report is still available.</p></section>;
  const running=data.tests.filter(r=>r.status==="testing" && r.current_revision).length;
  return <section id="organic-search" className="workspace-card organic-panel">
    <header><div><h3>Organic search</h3><strong>{data.enabled?running+" running · Daily check at 10:15 am IST":"Paused · Original wording in use"}</strong></div>
      {data.can_manage && <OrganicControl operation={data.enabled?"pause":"resume"}/>}</header>
    <p>Page data through {dayLabel(data.through_day)} · {data.last_run?"Last check "+ist(data.last_run)+" IST":"Awaiting first check"}</p>
    {data.inventory && <Inventory rows={data.inventory} through={data.through_day}/>}
    <details><summary>How the engine decides</summary>
      <p>Publishing adds a page automatically. Every eligible version can enter a test once it has been public for 21 complete days and has a fresh 28-day Google report with at least 80 impressions, an average position of 4 to 20 and a click-through rate below 2%. The engine tests one title or description change per page revision.</p>
      <p>After seven full days for discovery, the engine compares a new 28-day Google report with the baseline. It retains a change only if clicks rise by at least three, the click-through rate improves by more than 20%, the difference clears a two-proportion threshold and average position holds within two places or improves. Insufficient results restore the original wording.</p>
      <p>Google chooses what to display. Other changes can influence the results. Contact clicks count actions by visitors who opt in. Confirmed enquiries appear separately in the site totals.</p>
    </details>
    {data.tests.length===0 && <p>No tests have started. The engine waits for eligible pages and a complete Google report.</p>}
    {data.tests.map(row=><Result key={row.id} row={row} today={today} manage={data.can_manage} enabled={data.enabled}/>)}
  </section>;
}
