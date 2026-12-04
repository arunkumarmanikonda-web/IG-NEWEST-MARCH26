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

test('callback and enquiry requests bypass search and enter the staff queue', async () => {
  const noSearch = {...deps, admit:async () => assert.fail('unexpected search')};
  for (const question of ['Arrange a call back please', 'Please raise a query and arrange a callback',
    'Can you call me back tomorrow?', 'I would like to speak to an advisor', 'Raise an enquiry',
    'Mujhe call karo please', 'मुझे कॉल करें', 'I need a callback']) {
    const result = await whatsappGullu({...input, question}, noSearch);
    assert.equal(result.action, 'handoff', question);
    assert.doesNotMatch(result.reply, /privacy|grievances|https:/);
  }
});

test('informational and negative callback messages do not request intervention', async () => {
  for (const question of ['Please call me Arun', 'What is a callback?', 'Please do not call me', 'How do I raise an enquiry?']) {
    assert.equal((await whatsappGullu({...input, question},deps)).action,'reply',question);
  }
});

test('first greetings ask for a name and leave the next turn open for a real request', async () => {
  const first = await whatsappGullu({...input,question:'Hi'},deps);
  assert.match(first.reply,/what should I call you/i);
  const name = await whatsappGullu({...input,context:first.context,question:'Arun'},deps);
  assert.match(name.reply,/Good to meet you, Arun/);
  const callback = await whatsappGullu({...input,context:first.context,question:'Arrange a callback'},deps);
  assert.equal(callback.action,'handoff');
  assert.match((await whatsappGullu({...input,question:'नमस्ते'},deps)).reply,/नाम/);
});
test('voice transcripts follow the same callback path; missing transcripts request human help', async () => {
  for (const transcript of ['Arrange a callback', '']) {
    const result = await whatsappGullu({sender:input.sender,messageType:'voice',transcript},deps);
    assert.equal(result.action,'handoff');
    assert.doesNotMatch(result.reply,/privacy|grievance/i);
  }
});
