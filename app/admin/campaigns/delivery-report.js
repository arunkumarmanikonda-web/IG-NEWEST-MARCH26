import {useEffect,useRef,useState} from 'react';

const statusLabels = {
  queued: 'Queued',
  sending: 'Sending',
  sent: 'Accepted by email provider',
  delivered: 'Delivered',
  suppressed: 'Suppressed',
  failed: 'Failed',
};

export default function DeliveryReport({campaign, request, disabled}) {
  const [open,setOpen] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [result,setResult] = useState(null);
  const heading = useRef(null);
  const panelId = 'delivery-report-' + campaign.id;

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let current = true;
    request({action:'stats',id:campaign.id})
      .then(counts => {
        if (!counts || typeof counts !== 'object' || Array.isArray(counts)) {
          throw new Error('The server returned an incomplete report.');
        }
        if (current) setResult({counts});
      })
      .catch(error => {
        if (current) setResult({error:error.message || 'Please try again.'});
      });
    return () => { current = false; };
  }, [open,attempt,campaign.id,request]);

  const entries = Object.entries(statusLabels).filter(([key]) => result?.counts?.[key] > 0);
  const total = entries.reduce((sum,[key]) => sum + result.counts[key],0);
  return <div className="campaign-delivery">
    <button type="button" disabled={disabled} aria-expanded={open} aria-controls={panelId}
      onClick={() => { setResult(null); setOpen(!open); }}>Delivery report</button>
    <section id={panelId} hidden={!open} aria-labelledby={panelId+'-heading'}>
      <h4 id={panelId+'-heading'} tabIndex={-1} ref={heading}>Delivery report</h4>
      <div role="status">
        {!result && <p>Loading delivery report…</p>}
        {result?.error && <p>Couldn’t load the delivery report. {result.error}</p>}
        {result?.counts && (total ? <>
          <p>{total} {total===1?'recipient':'recipients'}</p>
          <dl>{entries.map(([key,label]) => <div key={key}><dt>{label}</dt><dd>{result.counts[key]}</dd></div>)}</dl>
        </> : <p>{campaign.status==='draft'?'This campaign is a draft. No emails have been queued or sent.':'No deliveries have been recorded for this campaign yet.'}</p>)}
      </div>
      {result && <button type="button" onClick={() => { setResult(null); setAttempt(n => n+1); }}>
        {result.error?'Retry report':'Refresh report'}
      </button>}
    </section>
  </div>;
}
