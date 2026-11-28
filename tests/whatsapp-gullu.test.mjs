import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeFlow, whatsappGullu} from '../lib/whatsapp-gullu.mjs';

const secret = 'demo-only-'.repeat(5);
const deps = {secret, admit:async()=>true, loadDocuments:async()=>[], loadConfig:async()=>null, now:123456789};
const input = {sender:'+919000000001', question:'Hi Gullu'};

test('the flow requires a dedicated bearer key and a WhatsApp sender', async () => {
  assert.equal(authorizeFlow('Bearer '+secret,secret),true);
  assert.equal(authorizeFlow('',undefined),false);
  assert.equal(authorizeFlow('Bearer test','test'),false);
  assert.equal(authorizeFlow('Bearer '+secret+'a',secret),false);
  await assert.rejects(whatsappGullu({...input,sender:'not-a-number'},deps));
  await assert.rejects(whatsappGullu(input,{...deps,admit:async()=>false}),{status:429});
});
test('WhatsApp follow-ups use only the same sender’s recent signed turn', async () => {
  const first = await whatsappGullu(input,deps);
  assert.equal(first.action,'reply');
  const same = await whatsappGullu({...input,context:first.context},deps);
  assert.notEqual(first.reply,same.reply);
  for (const changed of [{sender:'+919000000002'},{context:first.context+'x'}]) {
    const other = await whatsappGullu({...input,context:first.context,...changed},deps);
    assert.equal(other.reply,first.reply);
  }
  const expired = await whatsappGullu({...input,context:first.context},{...deps,now:deps.now+86400001});
  assert.equal(expired.reply,first.reply);
});
test('an explicit request for an agent routes directly to human intervention',async()=>{
  const response=await whatsappGullu({...input,question:'Speak to an agent'},deps);
  assert.equal(response.action,'handoff');
  assert.equal(response.context,'');
});

test('account linking and STOP bypass the language model and use the inbound sender',async()=>{
  const calls=[];
  const actions={...deps,manageSubscription:async p=>{calls.push(p);return {ok:false};}};
  const code='00000000-0000-4000-8000-000000000001';
  const failed=await whatsappGullu({...input,question:'LINK '+code},actions);
  assert.match(failed.reply,/could not be verified/);
  await whatsappGullu({...input,question:'STOP'},actions);
  assert.deepEqual(calls,[{action:'link',code,sender:'919000000001'},{action:'stop',sender:'919000000001'}]);
});
