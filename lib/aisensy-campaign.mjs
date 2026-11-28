export async function sendAiSensyCampaign(body, fetcher=fetch) {
  const response = await fetcher('https://backend.aisensy.com/campaign/t1/api/v2',{method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body), cache:'no-store', redirect:'error', signal:AbortSignal.timeout(15000)});
  if(response.status>=400&&response.status<500&&response.status!==408) throw Object.assign(new Error('WhatsApp campaign rejected.'),{rejected:true});
  const receipt=await response.json();
  if (!response.ok || receipt.success===false || receipt.error || receipt.errorCode || !['success','submitted','accepted'].includes(String(receipt.status??receipt.message??'').toLowerCase()) && String(receipt.success)!=='true')
    throw new Error('AiSensy acceptance could not be confirmed.');
  return {provider_id: typeof receipt.submitted_message_id==='string'?receipt.submitted_message_id.slice(0,150):null};
}
