'use client';
import {useState} from 'react';
import {browserClient} from '../../../lib/supabase/browser';
import {paymentDestination} from '../../../lib/whatsapp-number.mjs';

const practices = [['real-estate','Real estate'],['retail-leasing','Retail leasing'],['horeca','HORECA products']];
export default function WhatsAppPreferences({initial, canLink}) {
  const [saved,setSaved]=useState(initial), [busy,setBusy]=useState(false), [message,setMessage]=useState('');
  async function update(e) {
    e.preventDefault();
    const off=e.nativeEvent.submitter?.value==='off';
    const form=new FormData(e.currentTarget);
    setBusy(true); setMessage('');
    try {
      const sectors=form.getAll('wa-practice'), projects=form.has('wa-project');
      const p=off || (!sectors.length && !projects) ? {action:'off'} :
        {action:'save', phone:paymentDestination('whatsapp',form.get('wa-phone')).slice(1), practices:sectors,project_updates:projects};
      const {data,error}=await browserClient().rpc('ig_whatsapp_preferences',{p});
      if(error) throw new Error('Your preferences could not be saved. Please sign in again and retry.');
      setSaved(data);
      setMessage(p.action==='off'?'Your WhatsApp updates are off.':data.verified?'Your WhatsApp preferences are saved.':'Confirm your number to start receiving updates.');
    } catch(err) { setMessage(err.message); }
    finally {setBusy(false);}
  }
  if (!canLink && !saved.phone) return null;
  return <form className="portal-form" onSubmit={update} key={saved.phone || 'new'}>
    <h2>WhatsApp updates</h2>
    <label>Your WhatsApp number, with country code
      <input name="wa-phone" type="tel" autoComplete="tel" placeholder="+91" defaultValue={saved.phone ? '+'+saved.phone : ''} />
    </label>
    <label className="check"><input type="checkbox" name="wa-project" defaultChecked={saved.project_updates===true} />Status changes for my enquiries and procurement requests</label>
    <fieldset><legend>Send me newly published listings in</legend>{practices.map(([id,label])=>
      <label className="check" key={id}><input type="checkbox" name="wa-practice" value={id} defaultChecked={saved.practices?.includes(id)} />{label}</label>)}</fieldset>
    <p>India Gully will send your chosen updates through AiSensy. Reply STOP or turn them off here at any time.</p>
    {canLink && <button className="button" disabled={busy}>Save WhatsApp preferences</button>}
    {saved.phone && <button value="off" formNoValidate disabled={busy}>Turn off and unlink WhatsApp</button>}
    <p role="status">{message}</p>
    {saved.code && <p>From the number you entered, send <strong>GULLU</strong> on WhatsApp to <strong>+91 89889 88988</strong>. When Gullu asks for your message, reply <strong>LINK {saved.code}</strong> within 10 minutes.</p>}
    {saved.verified && <p>Verified WhatsApp number ending {saved.phone.slice(-4)}.</p>}
  </form>;
}
