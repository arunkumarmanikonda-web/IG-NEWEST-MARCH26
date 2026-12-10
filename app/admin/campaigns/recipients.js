'use client';
import {useState} from 'react';
import {csvCampaignRecipients,recipientEmails} from '../../../lib/campaign-audience.mjs';

export default function Recipients({contacts,emails,names,directory,onChange,onImporting}) {
  const [manual,setManual]=useState(''),[search,setSearch]=useState(''),[message,setMessage]=useState('');
  const term=search.trim().toLowerCase();
  const matches=contacts.filter(c=>[c.name,c.email,c.ig_clients.name,c.ig_clients.practice,c.ig_clients.client_type].some(v=>v?.toLowerCase().includes(term)));
  function add(values, imported={}) {
    const merged=recipientEmails([...emails,...values]);
    onChange(merged,{...names,...imported});
    setMessage((merged.length-emails.length)+' added · '+merged.length+' selected');
  }
  function remove(email) {
    const remainingNames={...names};
    delete remainingNames[email];
    onChange(emails.filter(address=>address!==email),remainingNames);
  }
  function addTyped() {
    try {add(manual.trim().split(/[\s,;]+/));setManual('');} catch(error){setMessage(error.message);}
  }
  return <fieldset className="wide"><legend>Selected recipients · {emails.length}</legend>
    <label>Type or paste email addresses<textarea name="pending_addresses" value={manual} onChange={e=>setManual(e.target.value)} rows={2} placeholder="One address per line, or separate with commas"/></label>
    <button type="button" disabled={!manual.trim()} onClick={addTyped}>Add addresses</button>
    <label>Import recipients from CSV<input type="file" accept=".csv,text/csv" onChange={async e=>{
      const file=e.target.files[0];e.target.value='';if(!file)return;
      onImporting(true);
      try {if(file.size>2_000_000)throw new Error('Use a CSV smaller than 2 MB.');const rows=csvCampaignRecipients(await file.text());add(rows.emails,rows.names);} catch(error){setMessage(error.message);} finally {onImporting(false);}
    }}/></label><small>Include an email column and, optionally, a name or first name column.</small>
    <details className="enquiry-record"><summary>Choose existing client contacts</summary>
      <label>Search by name, email, company, practice or type<input type="search" value={search} onChange={e=>setSearch(e.target.value)}/></label>
      <p>{matches.length} matching contacts{matches.length>100?' · showing the first 100. Narrow your search to see more.':''}</p>
      {matches.slice(0,100).map(c=><label className="check" key={c.id}><input type="checkbox" checked={emails.includes(c.email)} onChange={e=>{
        if(!e.target.checked){remove(c.email);return;}
        try{add([c.email],{[c.email]:names[c.email]??c.contactGreeting??''});}catch(err){setMessage(err.message);}
      }}/>{c.name} · {c.ig_clients.name} · {c.email}{c.conflictingName?' · Conflicting names on file. Review the greeting.':''}</label>)}
    </details>
    {emails.length>0&&<details className="enquiry-record"><summary>Review names and addresses ({emails.length})</summary>
      {emails.map(email=><div key={email}>
        <label className="check"><input type="checkbox" checked onChange={()=>remove(email)}/>{email}</label>
        <label>Greeting name for {email}<input maxLength={120} value={names[email]??directory.get(email)??''}
          onChange={e=>onChange(emails,{...names,[email]:e.target.value})} placeholder="Optional"/></label>
      </div>)}
    </details>}
    <p role="status">{message}</p>
    {manual.trim()&&<small>Typed addresses are included when you save.</small>}
  </fieldset>;
}
