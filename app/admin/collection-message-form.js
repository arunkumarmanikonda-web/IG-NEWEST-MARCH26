'use client';
import {useEffect,useState,useRef} from 'react';
import {collectionMoney} from '../../lib/collection-money.mjs';

const methodNames={whatsapp:'WhatsApp',sms:'SMS'};
const states={
  sending:'Submission in progress or awaiting confirmation. Check the provider before resending.',
  accepted:'Accepted by the provider. Delivery is pending confirmation.',
  unknown:'Acceptance unconfirmed. Check the provider receipt before resending.',
  rejected:'Rejected by the provider. Check the campaign or SMS template before trying again.',
};

export default function CollectionMessageForm({row,active,call}) {
  const [channel,setChannel]=useState('whatsapp'), [phone,setPhone]=useState(''), [permission,setPermission]=useState('');
  const [review,setReview]=useState(false), [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  const [history,setHistory]=useState([]), [available,setAvailable]=useState(null);
  const requestId=useRef(null), sending=useRef(false);
  const load=()=>call({action:'message_history',id:row.id});
  useEffect(()=>{
    let current=true;
    load().then(v=>{if(current){setHistory(v.history);setAvailable(v.available);}}).catch(()=>{if(current)setMessage('Could not load payment messaging settings. Reopen the collection to retry.');});
    return ()=>{current=false;};
  },[row.id]);
  async function submit(){
    if(sending.current)return;
    sending.current=true;setBusy(true);setMessage('');
    try {
      const result=await call({action:'share_message',id:row.id,channel,phone,permission,confirmed:true,request_id:requestId.current});
      setMessage(states[result.state]);setReview(false);
      const updated=await load();setHistory(updated.history);setAvailable(updated.available);
    } catch(e){setMessage(e.message);}
    finally{sending.current=false;setBusy(false);}
  }
  return <details className="collection-review"><summary>Share by WhatsApp or SMS</summary>
    {active&&row.mode==='live'&&<form className="workspace-form" onSubmit={e=>{e.preventDefault();if(review){submit();return;}requestId.current=crypto.randomUUID();setReview(true);setMessage('');}}>
      <fieldset disabled={review||busy}><label>Send by<select value={channel} onChange={e=>setChannel(e.target.value)}>{Object.entries(methodNames).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      {available?.[channel]&&<><label>Client mobile number<input type="tel" value={phone} onChange={e=>setPhone(e.target.value)} required maxLength={24} placeholder="+91…"/></label>
      <label>Client permission reference<input value={permission} onChange={e=>setPermission(e.target.value)} required minLength={12} maxLength={300} placeholder="Date and reference of the client’s permission"/></label></>}</fieldset>
      {available?.[channel] ? <>{review&&<p>Send the {collectionMoney(row.amount_paise)} payment link for {row.customer_name} ({row.reference}) to <strong>{phone}</strong> by {methodNames[channel]}?</p>}
      <button className="primary" disabled={busy}>{review?'Confirm & send by '+methodNames[channel]:'Review '+methodNames[channel]+' message'}</button>
      {review&&<button type="button" className="secondary" disabled={busy} onClick={()=>setReview(false)}>Edit recipient</button>}</> : available&&<p>Activate {channel==='whatsapp'?'the AiSensy payment campaign':'the Fast2SMS payment template'} in super-user settings to send.</p>}
    </form>}
    <p role="status">{message}</p>
    {history.length>0&&<ul>{history.map((h,i)=><li key={i}>{methodNames[h.channel]} · ending {h.ending} · {new Date(h.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST · {states[h.state]}</li>)}</ul>}
  </details>;
}
