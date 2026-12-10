'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {practiceOptions} from '../../../lib/business.mjs';
import {campaignBriefPath,recipientEmails,selectedGreetingNames} from '../../../lib/campaign-audience.mjs';
import {campaignLetter,campaignParagraphs} from '../../../lib/campaign-letter.mjs';
import Recipients from './recipients';
import DeliveryReport from './delivery-report';

const practices=practiceOptions.filter(([id])=>id!=='corporate');
const label=id=>practiceOptions.find(([value])=>value===id)?.[1]||id;
const blank=practice=>({title:'',subject:'',body:'',practice,listing_id:null,listing_version:null,audience_mode:'selected',selected_emails:[],recipient_names:{}});

async function campaignRequest(payload) {
  const response=await fetch('/api/admin/campaigns',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Campaign request failed.');
  return result.data;
}

export default function Campaigns({campaigns,enabled,canSend,searchDrafts,updates,contacts}) {
  const router=useRouter();
  const [draft,setDraft]=useState(()=>blank('real-estate')),[query,setQuery]=useState(''),[filter,setFilter]=useState('');
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[review,setReview]=useState(null);
  const [focused,setFocused]=useState(''),[importing,setImporting]=useState(false);
  const [previewEmail,setPreviewEmail]=useState('');
  const directory=useMemo(()=>new Map(contacts.map(c=>[c.email,c.accountGreeting])),[contacts]);
  const change=patch=>setDraft(d=>({...d,...patch}));
  const options=updates.filter(i=>i.practice===draft.practice && (i.id===draft.listing_id || i.title.toLowerCase().includes(query.trim().toLowerCase())));
  const filtered=campaigns.filter(c=>!filter || c.practice===filter);
  const brief=campaignBriefPath(draft.listing_id,draft.listing_version);
  const previewLetter=review && campaignLetter({...draft,recipient_name:draft.recipient_names?.[previewEmail]});
  const reviewHeading=useRef(null);
  useEffect(()=>{if(review)reviewHeading.current?.focus();},[review]);
  async function preview(campaign) {
    const counts=await campaignRequest({action:'preview',id:campaign.id});
    if(counts.version!==campaign.version)throw new Error('This draft has changed. Reopen it from Saved campaigns to review the latest version.');
    setDraft(campaign);
    setPreviewEmail(campaign.selected_emails?.[0]||'');
    setReview(counts);
  }
  async function save(event) {
    event.preventDefault();
    const begin=event.nativeEvent.submitter?.value==='begin';
    const pending=new FormData(event.currentTarget).get('pending_addresses')?.trim();
    setBusy(true);setNotice('');
    try {
      const emails=pending?recipientEmails([...draft.selected_emails,...pending.split(/[\s,;]+/)]):draft.selected_emails;
      if(begin&&draft.audience_mode==='selected'&&!emails.length)throw new Error('Add at least one recipient, or choose practice subscribers.');
      const saved=await campaignRequest({...draft,selected_emails:emails,recipient_names:draft.audience_mode==='selected'?selectedGreetingNames(emails,draft.recipient_names,directory):{},action:'save'});
      setDraft(saved);setFilter('');setFocused(saved.id);router.refresh();
      if(begin)await preview(saved);
      else setNotice('Draft saved. Choose Begin campaign when you are ready to send.');
    }catch(error){setNotice(error.message);}finally{setBusy(false);}
  }
  async function post(payload,campaign) {
    setBusy(true);setNotice('');
    try{
      if(payload.action==='preview'){await preview(campaign);return;}
      const data=await campaignRequest(payload);
      setFocused(data.id);
      if(payload.action==='activate'){
        setReview(null);setFilter('');setDraft(blank(data.practice));
        setNotice('Campaign queued for '+payload.audience_count+' recipient'+(payload.audience_count===1?'':'s')+'. Open Delivery report to check progress.');
      }else setNotice('Campaign '+data.status+'.');
      router.refresh();
    }catch(err){setNotice(err.message);router.refresh();}finally{setBusy(false);}
  }
  function edit(c) {
    // Older listing campaigns stored only a public link in their message.
    const source=!c.listing_id && updates.find(i=>i.practice===c.practice && c.body.split(/\s+/).includes('https://indiagully.com'+i.path));
    setDraft(source?{...c,listing_id:source.id,listing_version:source.version}:c);
    setReview(null);setQuery('');setNotice('');document.getElementById('campaign-editor')?.scrollIntoView();
  }
  return <><section className="workspace-card" id="campaign-editor"><h2>Marketing campaigns</h2>
    {!enabled&&<p>Delivery is disabled in this environment. You can save drafts and preview recipients.</p>}
    {review?<section aria-labelledby="campaign-review-heading">
      <h3 id="campaign-review-heading" ref={reviewHeading} tabIndex={-1}>Review and send campaign</h3>
      <p>{label(draft.practice)} · {review.eligible} eligible recipient{review.eligible===1?'':'s'}{review.excluded>0?' · '+review.excluded+' excluded by email preferences or delivery restrictions':''}</p>
      {draft.audience_mode==='selected'&&draft.selected_emails.length>0&&<label>Preview greeting for<select value={previewEmail} onChange={e=>setPreviewEmail(e.target.value)}>
        {draft.selected_emails.map(email=><option key={email} value={email}>{email}</option>)}</select></label>}
      {draft.audience_mode==='subscribers'&&<p>Each subscriber is greeted by their saved name when available.</p>}
      <div role="region" aria-label="Campaign email preview" style={{maxWidth:600,margin:"16px 0",border:"1px solid #ddd"}} dangerouslySetInnerHTML={{__html:previewLetter.html}}/>
      {brief&&<p><strong>PDF attached to each email</strong> · <a href={brief}>Preview project brief (PDF)</a></p>}
      {!review.eligible&&<p>There are no eligible recipients. Edit the recipients or choose a different audience.</p>}
      {review.eligible>review.limit&&<p>Choose up to {review.limit} recipients for this campaign.</p>}
      {!canSend&&<p>The account owner can send this campaign.</p>}
      <form key={draft.id+'-'+draft.version+'-'+review.audience_key} onSubmit={e=>{
        e.preventDefault();
        post({action:'activate',id:draft.id,version:draft.version,audience_count:review.eligible,audience_key:review.audience_key,reviewed:true,permission_confirmed:draft.audience_mode==='selected'});
      }}>
        {canSend&&enabled&&review.eligible>0&&review.eligible<=review.limit&&<label className="check"><input type="checkbox" required/>{draft.audience_mode==='selected'?'I have permission to email these recipients and approve this campaign.':'I approve this email and its subscriber count.'}</label>}
        <div className="workspace-actions">
          <button type="submit" className="primary" disabled={busy||!enabled||!canSend||review.eligible<1||review.eligible>review.limit}>Send campaign to {review.eligible} recipient{review.eligible===1?'':'s'}</button>
          <button type="button" disabled={busy} onClick={()=>{setReview(null);setNotice('');}}>Back to edit</button>
        </div>
      </form>
    </section>:<><h3>{draft.id?'Edit campaign':'Create a campaign'}</h3>
    <form onSubmit={save}><fieldset className="workspace-form campaign-editor-fields" disabled={busy}>
      <label>Practice<select value={draft.practice} disabled={!!draft.id} onChange={e=>{setQuery('');setDraft({...blank(e.target.value),audience_mode:draft.audience_mode,selected_emails:draft.selected_emails,recipient_names:draft.recipient_names,...(!draft.listing_id?{title:draft.title,subject:draft.subject,body:draft.body}:{})});}}>{practices.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label>Search published listings<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search this practice"/></label>
      <label className="wide">Listing<select value={draft.listing_id||''} onChange={e=>{
        const item=updates.find(i=>i.id===e.target.value);
        change(item?{...item.campaign,listing_id:item.id,listing_version:item.version}:{listing_id:null,listing_version:null,title:'',subject:'',body:''});
      }}><option value="">General campaign · no listing</option>{draft.listing_id&&!options.some(i=>i.id===draft.listing_id)&&<option value={draft.listing_id}>Previously selected listing · unavailable</option>}{options.map(i=><option key={i.id} value={i.id}>{i.title}</option>)}</select></label>
      {draft.listing_id&&updates.some(i=>i.id===draft.listing_id&&i.version!==draft.listing_version)&&<button type="button" onClick={()=>{const i=updates.find(x=>x.id===draft.listing_id);change({...i.campaign,listing_version:i.version});}}>Use updated listing and brief</button>}
      {brief&&<p className="wide">PDF attached to each email · <a href={brief}>Preview project brief (PDF)</a></p>}
      <label>Internal name<input required minLength={2} maxLength={180} value={draft.title} onChange={e=>change({title:e.target.value})}/></label>
      <label>Email subject<input required minLength={2} maxLength={180} value={draft.subject} onChange={e=>change({subject:e.target.value})}/></label>
      <label className="wide">Email message<textarea required rows={6} minLength={20} maxLength={12000} value={draft.body} onChange={e=>change({body:e.target.value})}/></label>
      <label>Audience<select value={draft.audience_mode} onChange={e=>change({audience_mode:e.target.value})}><option value="selected">Choose or add recipients</option><option value="subscribers">All opted-in practice subscribers</option></select></label>
      {draft.audience_mode==='selected'&&<Recipients key={(draft.id||'new')+'-'+(draft.version||0)} onImporting={setImporting} contacts={contacts} emails={draft.selected_emails} names={draft.recipient_names||{}} directory={directory} onChange={(selected_emails,recipient_names)=>change({selected_emails,recipient_names})}/>}
      <div className="workspace-actions wide">
        <button type="submit" className="primary" value="begin" disabled={busy||importing}>Begin campaign</button>
        <button type="submit" value="save" disabled={busy||importing}>Save draft</button>
        <button type="button" disabled={busy||importing} onClick={()=>{setDraft(blank(draft.practice));setQuery('');setNotice('');}}>New campaign</button>
      </div><small className="wide">Begin campaign opens the email and recipient count for your final review.</small>
    </fieldset></form></>}
    <p role="status" aria-live="polite">{notice}</p></section>
    <section className="workspace-card"><h3>Saved campaigns</h3>
      <label>Filter campaigns by practice<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">All practices</option>{practices.map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {!filtered.length&&<p>No campaigns match this practice.</p>}
      {filtered.map(c=>{
        const attachment=campaignBriefPath(c.listing_id,c.listing_version);
        return <details className="enquiry-record" key={c.id} open={focused===c.id}>
          <summary onClick={e=>{e.preventDefault();setFocused(focused===c.id?'':c.id);}}>{c.title} · {label(c.practice)} · {c.status}</summary>
          <p><strong>{c.subject}</strong></p>{campaignParagraphs(c.body).map((p,i)=><p key={i} style={{whiteSpace:"pre-line",margin:"0 0 12px",textAlign:"left"}}>{p}</p>)}
          {attachment&&<p>Attachment · <a href={attachment}>Project brief (PDF)</a></p>}
          <p>{c.audience_mode==='selected'?c.selected_emails.length+' selected addresses':'Practice subscribers'} · Revision {c.version}</p>
          <div className="workspace-actions">{c.status==='draft'&&<><button className="primary" disabled={busy||importing} onClick={()=>post({action:'preview'},c)}>Begin campaign</button><button disabled={busy||importing} onClick={()=>edit(c)}>Edit draft</button></>}
            {['active','paused'].includes(c.status)&&<button disabled={busy||(c.status==='paused'&&!enabled)} onClick={()=>post({action:c.status==='active'?'pause':'resume',id:c.id,version:c.version})}>{c.status==='active'?'Pause':'Resume'}</button>}</div>
          {focused===c.id&&<DeliveryReport campaign={c} request={campaignRequest} disabled={busy}/>}
        </details>;
      })}
    </section>
    <details className="workspace-card"><summary>Search advertising drafts</summary>{searchDrafts.map(d=><details key={d.id}><summary>{d.id.replaceAll('-',' ')}</summary><p>{d.headlines.join(' · ')}</p>{d.descriptions.map(t=><p key={t}>{t}</p>)}<p>{d.path}</p><p>{d.keywords.filter(k=>k.matchType==='EXACT').map(k=>k.text).join(' · ')}</p></details>)}</details>
  </>;
}
