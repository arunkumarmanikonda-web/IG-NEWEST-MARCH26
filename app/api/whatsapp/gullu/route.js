import {authorizeFlow, whatsappGullu} from '../../../../lib/whatsapp-gullu.mjs';
import {HttpError, errorJson, privateJson, readRaw} from '../../../../lib/http.mjs';
import {integrationRpc, runtimeConfigs} from '../../../../lib/runtime-config';
import {liveGulluDocuments} from '../../../../lib/gullu-sources';

export const maxDuration = 60;

export async function POST(request) {
  const secret = process.env.AISENSY_GULLU_FLOW_SECRET;
  if (!authorizeFlow(request.headers.get('authorization'), secret))
    return privateJson({error:'Authorised AiSensy flow required.'}, 401);
  try {
    if (!request.headers.get('content-type')?.startsWith('application/json'))
      throw new HttpError('JSON body required.',415);
    const raw = await readRaw(request, 12000);
    let input;
    try { input = JSON.parse(raw); } catch { throw new HttpError('Invalid JSON.'); }
    return privateJson(await whatsappGullu(input, {
      secret,
      admit:visitor_hash => integrationRpc('ig_gullu_admit',{visitor_hash}),
      manageSubscription:p => integrationRpc('ig_whatsapp_service',p),
      loadDocuments:liveGulluDocuments,
      loadConfig:async () => (await runtimeConfigs('openai')).openai,
    }));
  } catch (err) { return errorJson(err); }
}
