'use client';
import {useEffect, useState} from 'react';
import {parseSelection} from '../../lib/shortlist.mjs';
import {importFromApp} from './store';

const key = 'ig-shortlist-review-v1';
export default function Transfer({records, ready, ids, account}) {
  const [selection, setSelection] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function dismiss() {
    try { sessionStorage.removeItem(key); } catch {}
    setSelection([]);
  }
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith('#from-app=')) {
      const incoming = parseSelection(hash);
      history.replaceState(history.state, '', location.pathname + location.search);
      try {
        sessionStorage.removeItem(key);
        if (incoming.length) sessionStorage.setItem(key, JSON.stringify({hash, until: Date.now()+900000}));
      } catch {
        if (incoming.length) setMessage('Browser storage is unavailable. If you sign in, reopen the transfer from Saved.');
      }
      setSelection(incoming);
      return;
    }
    // Preserve the proposal through same-tab login only. No automatic merge.
    try {
      const pending = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (pending?.until > Date.now()) setSelection(parseSelection(pending.hash));
      else sessionStorage.removeItem(key);
    } catch {}
  }, []);
  if (!ready) return null;
  if (!selection.length) return message ? <p role="status">{message}</p> : null;
  const proposed = records.filter(r => selection.includes(r.id) && !ids.includes(r.id));
  async function approve() {
    if (!account || busy || !proposed.length) return;
    setBusy(true);
    try {
      await importFromApp(proposed.map(r => r.id));
      dismiss();
      setMessage('Your account shortlist has been updated. You can view it on other devices.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }
  return <section aria-label="Review saved properties">
    <h2>From the India Gully app</h2>
    {!account ? <p>Sign in above to review the properties you selected. Nothing has been added to your account.</p> :
      proposed.length ? <>
        <p>Review these additions to your account shortlist. Existing selections will be kept.</p>
        <ul>{proposed.map(r => <li key={r.id}>{r.title}</li>)}</ul>
        {ids.length + proposed.length > 100 ? <p>Remove some properties to stay within the 100-property limit.</p> :
          <button type="button" className="button" disabled={busy} onClick={approve}>Add {proposed.length} to my account</button>}
      </> : <p>The selected properties are already saved or no longer publicly listed.</p>}
    <button type="button" disabled={busy} onClick={dismiss}>Dismiss</button>
    {message && <p role="status">{message}</p>}
  </section>;
}
