'use client';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {practiceOptions} from '../../../lib/business.mjs';
import {campaignBriefPath,recipientEmails} from '../../../lib/campaign-audience.mjs';
import Recipients from './recipients';

const practices=practiceOptions.filter(([id])=>id!=='corporate');
const label=id=>practiceOptions.find(([value])=>value===id)?.[1]||id;
const blank=practice=>({title:'',subject:'',body:'',practice,listing_id:null,listing_version:null,audience_mode:'selected',selected_emails:[]});

export default function Campaigns({campaigns,enabled,searchDrafts,updates,contacts}) {
  const router=useRouter();
  const [draft,setDraft]=useState(()=>blank('real-estate')),[query,setQuery]=useState(''),[filter,setFilter]=useState('');
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[audience,setAudience]=useState({}),[stats,setStats]=useState({});
  const [focused,setFocused]=useState(''),[importing,setImporting]=useState(false);
  const change=patch=>setDraft(d=>({...d,...patch}));
  const options=updates.filter(i=>i.practice===draft.practice && (i.id===draft.listing_id || i.title.toLowerCase().includes(query.trim().toLowerCase())));
  const filtered=campaigns.filter(c=>!filter || c.practice===filter);
  const brief=campaignBriefPath(draft.listing_id,draft.listing_version);
  async function post(payload) {
    setBusy(true);setNotice('');
    try{
      const r=await fetch('/api/admin/campaigns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const result=await r.json();if(!r.ok)throw new Error(result.error||'Campaign request failed.');
      const data=result.data;
      if(payload.action==='preview')setAudience(last=>({...last,[payload.id]:data}));
      else if(payload.action==='stats')setStats(last=>({...last,[payload.id]:data}));
      else {
        setAudience(last=>({...last,[data.id]:null}));setFocused(data.id);
        if(payload.action==='save'){setDraft(data);setFilter('');setNotice('Draft saved. Preview recipients below to review the release.');}
        else {setNotice('Campaign '+data.status+'.');if(draft.id===data.id)setDraft(blank(data.practice));}
        router.refresh();
      }
    }catch(err){setNotice(err.message);}finally{setBusy(false);}
  }
  function edit(c) {
    // Older listing campaigns stored only a public link in their message.
    const source=!c.listing_id && updates.find(i=>i.practice===c.practice && c.body.split(/\s+/).includes('https://indiagully.com'+i.path));
    setDraft(source?{...c,listing_id:source.id,listing_version:source.version}:c);
    setQuery('');setNotice('');document.getElementById('campaign-editor')?.scrollIntoView();
  }
  return <><section className="workspace-card" id="campaign-editor"><h2>Marketing campaigns</h2>
    {!enabled&&<p>Delivery is disabled in this environment. You can save drafts and preview recipients.</p>}
    <h3>{draft.id?'Edit campaign':'Create a campaign'}</h3>
    <form className="workspace-form" onSubmit={e=>{
      e.preventDefault();
      const pending=new FormData(e.currentTarget).get('pending_addresses')?.trim();
      try {const emails=pending?recipientEmails([...draft.selected_emails,...pending.split(/[\s,;]+/)]):draft.selected_emails;post({...draft,selected_emails:emails,action:'save'});}
      catch(error){setNotice(error.message);}
    }}>
      <label>Practice<select value={draft.practice} disabled={!!draft.id} onChange={e=>{setQuery('');setDraft({...blank(e.target.value),audience_mode:draft.audience_mode,selected_emails:draft.selected_emails,...(!draft.listing_id?{title:draft.title,subject:draft.subject,body:draft.body}:{})});}}>{practices.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Search published listings<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this practice"/></label>
      <label className="wide">Listing<select value={draft.listing_id||''} onChange={e=>{
        const item=updates.find(i=>i.id===e.target.value);
        change(item?{...item.campaign,listing_id:item.id,listing_version:item.version}:{listing_id:null,listing_version:null,title:'',subject:'',body:''});
      }}><option value="">General campaign · no listing</option>{draft.listing_id&&!options.some(i=>i.id===draft.listing_id)&&<option value={draft.listing_id}>Previously selected listing · unavailable</option>}{options.map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>
      {draft.listing_id&&updates.some(i=>i.id===draft.listing_id&&i.version!==draft.listing_version)&&<button type="button" onClick={()=>{const i=updates.find(x=>x.id===draft.listing_id);change({...i.campaign,listing_version:i.version});}}>Use updated listing and brief</button>}
      {brief&&<p className="wide">Automatic attachment · <a href={brief}>Preview project brief (PDF)</a></p>}
      <label>Internal name<input required minLength={2} maxLength={180} value={draft.title} onChange={e=>change({title:e.target.value})}/></label>
      <label>Email subject<input required minLength={2} maxLength={180} value={draft.subject} onChange={e=>change({subject:e.target.value})}/></label>
      <label className="wide">Email message<textarea required rows={6} minLength={20} maxLength={12000} value={draft.body} onChange={e=>change({body:e.target.value})}/></label>
      <label>Audience<select value={draft.audience_mode} onChange={e=>change({audience_mode:e.target.value})}><option value="selected">Choose or add recipients</option><option value="subscribers">All opted-in practice subscribers</option></select></label>
      {draft.audience_mode==='selected'&&<Recipients key={(draft.id||'new')+'-'+(draft.version||0)} onImporting={setImporting} contacts={contacts} emails={draft.selected_emails} onChange={selected_emails=>change({selected_emails})}/>}
      <div className="workspace-actions wide"><button disabled={busy||importing}>Save draft</button><button type="button" disabled={busy} onClick={()=>{setDraft(blank(draft.practice));setQuery('');setNotice('');}}>New campaign</button></div>
    </form></section>
    <p role="status" aria-live="polite">{notice}</p>
    <section className="workspace-card"><h3>Saved campaigns</h3>
      <label>Filter campaigns by practice<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All practices</option>{practices.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {!filtered.length&&<p>No campaigns match this practice.</p>}
      {filtered.map(c=>{
        const preview=audience[c.id],attachment=campaignBriefPath(c.listing_id,c.listing_version);
        return <details className="enquiry-record" key={c.id} open={focused===c.id}>
          <summary onClick={e=>{e.preventDefault();setFocused(focused===c.id?'':c.id);}}>{c.title} · {label(c.practice)} · {c.status}</summary>
          <p><strong>{c.subject}</strong></p><p className="preserve-lines">{c.body}</p>
          {attachment&&<p>Attachment · <a href={attachment}>Project brief (PDF)</a></p>}
          <p>{c.audience_mode==='selected'?c.selected_emails.length+' selected addresses':'Practice subscribers'} · Revision {c.version}</p>
          <div className="workspace-actions">{c.status==='draft'&&<><button disabled={busy} onClick={()=>edit(c)}>Edit draft</button><button disabled={busy} onClick={()=>post({action:'preview',id:c.id})}>Preview recipients</button></>}
            <button disabled={busy} onClick={()=>post({action:'stats',id:c.id})}>Delivery report</button>
            {['active','paused'].includes(c.status)&&<button disabled={busy||(c.status==='paused'&&!enabled)} onClick={()=>post({action:c.status==='active'?'pause':'resume',id:c.id,version:c.version})}>{c.status==='active'?'Pause':'Resume'}</button>}</div>
          {stats[c.id]&&<p>{Object.entries(stats[c.id]).map(([k,v])=>k+' '+v).join(' · ')||'No delivery jobs'}</p>}
          {preview&&c.status==='draft'&&preview.version===c.version&&<form key={c.version+'-'+preview.audience_key} onSubmit={e=>{e.preventDefault();post({action:'activate',id:c.id,version:c.version,audience_count:preview.eligible,audience_key:preview.audience_key,reviewed:true,permission_confirmed:c.audience_mode==='selected'});}}>
            <p>{preview.eligible} eligible recipients{preview.excluded>0?' · '+preview.excluded+' excluded by preferences or delivery restrictions':''}</p>
            {!preview.eligible&&<p>Edit this draft to add recipients or choose a different audience.</p>}
            {preview.eligible>0&&<label className="check"><input type="checkbox" required/>{c.audience_mode==='selected'?'I have permission to email the selected recipients and approve this message and attachment.':'I approve this message, attachment and subscriber count.'}</label>}
            <button disabled={busy||!enabled||preview.eligible<1||preview.eligible>500}>Release to {preview.eligible} recipients</button>
          </form>}
        </details>;
      })}
    </section>
    <details className="workspace-card"><summary>Search advertising drafts</summary>{searchDrafts.map(d=><details key={d.id}><summary>{d.id.replaceAll('-',' ')}</summary><p>{d.headlines.join(' · ')}</p>{d.descriptions.map(t=><p key={t}>{t}</p>)}<p>{d.path}</p><p>{d.keywords.filter(k=>k.matchType==='EXACT').map(k=>k.text).join(' · ')}</p></details>)}</details>
  </>;
}
