// Keep responses, account identifiers, request payloads and credentials out of diagnostics.
export async function providerLimit(response) {
  const code=await response.json().then(x=>x?.error?.code).catch(()=>null);
  const reason=['billing_hard_limit_reached','insufficient_quota','billing_not_active'].includes(code)?'quota':'rate';
  const value=response.headers?.get('retry-after');
  const delay=value&&/^\d+(\.\d+)?$/.test(value)?Number(value):value?(Date.parse(value)-Date.now())/1000:0;
  const error=new Error('Perspectives provider request failed (HTTP 429).');
  error.limit={reason,seconds:Number.isFinite(delay)?Math.max(0,Math.min(3600,Math.ceil(delay))):0};
  return error;
}
