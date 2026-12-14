import {horecaCatalogue} from "../../../lib/horeca-catalogue";
import {horecaCategories} from "../../../lib/horeca-categories.mjs";
import Link from "next/link";
import { accountContext } from "../../../lib/supabase/server";
import { readPerspectiveCoverage } from "../../../lib/perspectives-coverage";
import Rehearsal from "./rehearsal";
import Schedule from "./schedule";
import "./workspace.css";

export const metadata = { title: "Perspectives & Gullu" };
const dates = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
function formatDate(value, withTime = true) {
  const date = new Date(value);
  if (!value || !Number.isFinite(date.getTime())) return "Pending";
  return withTime ? dates.format(date) + " IST" : date.toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" });
}

function ReleaseDesk({inventory,settings}) {
  if(!inventory)return null;
  const {items,target,last}=inventory;
  const count=items.filter(i=>i.lane>0&&i.ready&&i.pdf&&i.images===4).length;
  const overdue=settings.enabled&&Date.parse(settings.next_at)<Date.now()-120000;
  return <section className="workspace-card" id="publication-reserve">
    <h3>Publication reserve · {count} of {target} ready</h3>
    {overdue&&<p role="alert">The scheduled release is overdue. Review the preparation stages and editorial runs below.</p>}
    {last&&<p>Last published · <Link href={'/insights/'+last.slug}>{last.title}</Link> · {formatDate(last.published_at)}{last.reserve?' · From reserve':''}</p>}
    <p>The lead starts 36 hours ahead. If the lead is unavailable, the first eligible reserve in the rotation takes its place. The skipped practice keeps its turn. A ready edition has passed source review, visual review and a PDF proof.</p>
    {items.length>0&&<div className="table-scroll"><table className="workspace-table">
      <thead><tr><th>Edition</th><th>Title</th><th>Stage</th><th>Images</th><th>PDF proof</th><th>Eligible until</th></tr></thead>
      <tbody>{items.map(i=><tr key={i.id}><td>{i.lane?'Reserve '+i.lane:'Scheduled lead'}</td>
        <td>{i.title||'Topic selection'}{i.practice&&<div>{i.practice} · {i.industry}</div>}</td><td>{i.ready?'Ready':i.ready_at?'Expired':i.stage}</td>
        <td>{i.images} / 4</td><td>{i.pdf?'Passed':'Pending'}</td><td>{i.valid_until?formatDate(i.valid_until):'—'}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

function ConversationHistory({ turns }) {
  const sessions = new Map();
  for (const turn of turns) {
    if (!sessions.has(turn.session_id)) sessions.set(turn.session_id, []);
    sessions.get(turn.session_id).push(turn);
  }
  return <section className="workspace-card">
    <h3>Gullu conversations</h3>
    <p>Gullu is your India Gully buddy. Recent exchanges appear below. Open a daily workbook for guest details, summaries and complete conversations.</p>
    <Link className="module-link" href="/admin/enquiries">Open enquiries &amp; leads</Link>
    {!sessions.size && <p>No saved conversations yet.</p>}
    {[...sessions].map(([id, messages]) => {
      const ordered = messages.slice().sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
      const last = ordered.at(-1);
      return <details key={id} className="intelligence-log">
        <summary>{formatDate(last.created_at)} · {last.practice_interest || "Website enquiry"}
          {ordered.some(turn => turn.follow_up) && " · Follow-up requested"}</summary>
        {ordered.map((turn, index) => <div key={turn.turn_id || index}>
          <p><strong>Visitor</strong><br/>{turn.question}</p><p><strong>Gullu</strong><br/>{turn.answer}</p>
        </div>)}
      </details>;
    })}
  </section>;
}

export default async function IntelligencePage({searchParams}) {
  const selected=(await searchParams)?.day;
  const defaultDay=new Date(Date.now()+19800000).toISOString().slice(0,10);
  const day=/^\d{4}-\d{2}-\d{2}$/.test(selected||"")?selected:defaultDay;
  const { client, staffVerified, policiesAccepted } = await accountContext();
  const { data, error } = staffVerified && policiesAccepted ?
    await client.rpc("ig_intelligence_admin", { p: { action: "status" } }) : { error: { code: "42501" } };
  if (error || !data?.settings) return <section className="workspace-card">
    <h2>Perspectives &amp; Gullu</h2>
    <p>{error?.code === "42501" ? "Your account needs permission to open this workspace." : "The workspace is temporarily unavailable. Reload the page to try again."}</p>
  </section>;

  const { settings, runs = [], reports = [], conversations = [] } = data;
  const [health,catalogue,editorial]=await Promise.all([
    client.rpc("ig_worker_status"),
    horecaCatalogue().catch(()=>null),
    readPerspectiveCoverage().catch(()=>null),
  ]);
  const rotation=data.inventory?.rotation||[];
  const next=rotation.find(row=>!row.published);
  const topics = [...new Set(runs.flatMap(run => (run.candidates || []).map(item => item.topic)).filter(Boolean))];
  return <div className="intelligence-workspace">
    <header className="module-heading"><div><h2>Perspectives &amp; Gullu</h2>
      <p>Manage publication, review the research behind each article and track client follow-up.</p></div>
      <Link className="module-link" href="/insights">View published Perspectives ↗</Link></header>
    <Schedule key={[settings.enabled, settings.cadence_days, settings.preferred_topic].join("|")}
      settings={settings} nextRun={formatDate(settings.next_at)} topics={topics} />
    <ReleaseDesk inventory={data.inventory} settings={settings}/>
    <section className="workspace-card" id="practice-coverage">
      <h3>Practice and industry rotation</h3>
      {next ? <>
        <p>Cycle {next.round} · {rotation.filter(row=>row.published).length} of {rotation.length} published</p>
        <p>{settings.enabled?'Next priority':'Next when resumed'} · <strong>{next.practice}</strong> · {next.industry}</p>
        <p>Each practice and industry appears once per cycle. A saved topic can guide research within the assignment. Only publication completes a turn.</p>
        <div className="table-scroll"><table className="workspace-table">
          <thead><tr><th>Practice</th><th>Industry</th><th>Publication</th><th>Ready reserve</th></tr></thead>
          <tbody>{rotation.map(row=><tr key={row.practice}>
            <td>{row.practice}</td><td>{row.industry}</td>
            <td>{row.published?'Published':row===next?'Next':'Upcoming'}</td>
            <td>{data.inventory.items.some(i=>i.lane>0&&i.round===row.round&&i.practice===row.practice&&i.industry===row.industry&&i.ready&&i.images===4&&i.pdf)?'Ready':'—'}</td>
          </tr>)}</tbody>
        </table></div>
      </> : <p role="status">The next editorial assignment is unavailable.</p>}
      <h3>All published Perspectives</h3>
      {editorial ? <>
        <div className="table-scroll"><table className="workspace-table">
          <thead><tr><th>Practice</th><th>Published articles</th><th>Last published</th></tr></thead>
          <tbody>{editorial.coverage.map(row=><tr key={row.slug}>
            <td>{row.title}</td><td>{row.count}</td><td>{row.last?formatDate(row.last,false):"No article yet"}</td>
          </tr>)}</tbody>
        </table></div>
      </> : <p role="alert">Practice coverage is temporarily unavailable. Review the latest editorial run.</p>}
      <Link href="/admin/traffic#organic-search">View article search performance →</Link>
    </section>
    <section className="workspace-card"><h3>Background processing health</h3>
      {health.error?<p role="alert">Worker monitoring is unavailable. A scheduler response alone does not confirm completion.</p>:<div className="table-scroll"><table className="workspace-table"><thead><tr><th>Component</th><th>Status</th><th>Last completed</th><th>Details</th></tr></thead><tbody>{(health.data||[]).map(w=><tr key={w.component}><td>{w.component.replaceAll('_',' ')}</td><td>{w.status}</td><td>{formatDate(w.last_success)}</td><td>{w.detail}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="workspace-card"><h3>Catalogue coverage</h3><p>Publish only verified supplier SKUs and signed mandates. Empty categories remain available for sourcing enquiries.</p>
      {catalogue?<ul>{horecaCategories.filter(c=>c.id!=='other'||catalogue.counts.other).map(c=><li key={c.id}>{c.label}: {catalogue.counts[c.id]||0} published SKUs{!catalogue.counts[c.id]?' · approved supplier data needed':''}</li>)}</ul>:<p>Catalogue coverage is temporarily unavailable.</p>}
      <Link href="/admin/catalogue/import">Import approved supplier catalogue →</Link> <Link href="/admin/retail">Manage leasing mandates →</Link>
    </section>
    <section className="workspace-card"><h3>Editorial runs</h3>
      {!runs.length && <p>The first research run will appear here.</p>}
      {runs.map((run, index) => <details className="intelligence-log" key={run.id || index}>
        <summary>{formatDate(run.started_at)} · {run.title || "Perspective research"} · {run.status}</summary>
        {run.selection_reason && <p>{run.selection_reason}</p>}
        {run.error && <p>{run.error}</p>}
        {run.diagnostics?.stage && <p>Last stage: {run.diagnostics.stage} · {run.diagnostics.model}</p>}
        {run.diagnostics?.initialVerificationReport && <details><summary>Review before revision</summary><p style={{whiteSpace:'pre-wrap'}}>{run.diagnostics.initialVerificationReport}</p></details>}
        {run.diagnostics?.verificationReport && <details><summary>Independent review</summary><p style={{whiteSpace:'pre-wrap'}}>{run.diagnostics.verificationReport}</p></details>}
        {run.diagnostics?.researchReport && <details><summary>Research record</summary><p style={{whiteSpace:'pre-wrap'}}>{run.diagnostics.researchReport}</p></details>}
        {Boolean(run.candidates?.length) && <><h4>Topics considered</h4><ul>{run.candidates.map((item, i) =>
          <li key={i}><strong>{item.topic}</strong>{item.reason && <p>{item.reason}</p>}</li>)}</ul></>}
      </details>)}
    </section>
    <section className="workspace-card"><h3>Daily guest workbook</h3><p>Guest summaries and full transcripts for conversations active on the selected date in India. The daily report is scheduled for 9:00 a.m. IST the next morning.</p><form action="/api/admin/intelligence/report" method="get"><label>Conversation date <input type="date" name="day" defaultValue={day} required/></label> <button type="submit">Download Excel report</button></form></section>
    <Rehearsal />
    <ConversationHistory turns={conversations} />
    <section className="workspace-card"><h3>Gullu report delivery</h3>
      <p>Delivery history for the reports to Arun, Amit and Pavan.</p>
      {reports.length ? <div className="table-scroll"><table className="workspace-table">
        <thead><tr><th>Period starting</th><th>Recipient</th><th>Status</th></tr></thead>
        <tbody>{reports.map((report, i) => <tr key={i}><td>{formatDate(report.period_start, false)}</td>
          <td>{report.recipient}</td><td>{report.status}</td></tr>)}</tbody>
      </table></div> : <p>No report deliveries yet.</p>}
    </section>
  </div>;
}
