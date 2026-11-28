import {createHmac, timingSafeEqual} from 'node:crypto';
import {gulluReply} from './gullu-engine.mjs';
import {acceptsFollowup} from './gullu-conversation.mjs';
import {isPublicPath} from './gullu.mjs';
import {HttpError} from './http.mjs';

const day = 86_400_000;
const site = 'https://www.indiagully.com';
const handoff = /^(?:please )?(?:(?:talk|speak|connect)(?: me)? (?:to|with) (?:an? |the |your )?)?(?:person|human|agent|team|advis[eo]r|representative|live support)(?: please)?[.!?]*$|^(?:team|agent|insaan) se baat(?: karni hai)?[.!?]*$|^(?:इंसान|एजेंट|टीम) से बात(?: करनी है)?[।.!?]*$/iu;

function mac(secret, value) {
  return createHmac('sha256', secret).update(value).digest('hex');
}
function equal(left, right) {
  const a = Buffer.from(left), b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}
function redact(text) {
  return text.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[email omitted]')
    .replace(/(?:\+?\d[ ()-]*){10,16}/g, '[number omitted]');
}
function previousTurn(context, phone, secret, now) {
  if (typeof context !== 'string' || context.length > 8000) return [];
  const [encoded, signature, extra] = context.split('.');
  if (extra !== undefined || !signature || !equal(signature, mac(secret, phone + '|' + encoded))) return [];
  try {
    const {expires, turn} = JSON.parse(Buffer.from(encoded, 'base64url').toString());
    return expires > now && expires <= now + day ? [turn] : [];
  } catch { return []; }
}

export function authorizeFlow(header, secret) {
  return typeof secret === 'string' && secret.length >= 32 && equal(header || '', 'Bearer ' + secret);
}

// The flow supplies the inbound WhatsApp sender. A number is never a client login.
export async function whatsappGullu(input, {secret, admit, manageSubscription, loadDocuments, loadConfig, now = Date.now()}) {
  const phone = String(input?.sender || '').replace(/^\+/, '');
  const text = typeof input?.question === 'string' ? input.question.trim() : '';
  if (!/^[1-9]\d{7,14}$/.test(phone) || !text || text.length > 700)
    throw new HttpError('Enter a WhatsApp sender and a question of up to 700 characters.');
  if (/^(?:stop|unsubscribe|stop all)$/i.test(text)) {
    await manageSubscription({action:'stop',sender:phone});
    return {action:'reply',reply:'Your India Gully project and listing alerts are now off.',context:''};
  }
  const link = /^LINK ([a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/i.exec(text);
  if (link) {
    const receipt = await manageSubscription({action:'link',sender:phone,code:link[1].toLowerCase()});
    return {action:'reply', reply:receipt?.ok
      ? 'Your WhatsApp number is linked. You can change your alerts in your India Gully account or reply STOP.'
      : 'This link code could not be verified. Open Communication preferences in your account and request a fresh code for this WhatsApp number.', context:''};
  }
  const question = redact(text);
  const history = previousTurn(input.context, phone, secret, now);
  if (handoff.test(question) || acceptsFollowup(question, history.at(-1))) {
    return {action:'handoff', reply:'You can speak with the India Gully team here.', context:''};
  }
  if (/\bmy (?:account|invoice|payment status|quotation|data room|nda|kyc|procurement request|enquiry status)\b/i.test(question)) {
    return {action:'reply',reply:'Your private details are in your client workspace. Sign in at https://www.indiagully.com/account. To speak with our team here, reply AGENT.',context:''};
  }
  const visitor = mac(secret, 'gullu-whatsapp|' + Math.floor(now / day) + '|' + phone);
  if (await admit(visitor) !== true) throw new HttpError('Please try again later.',429);
  const {reply} = await gulluReply({question, history, loadDocuments, loadConfig});
  const sources = [...new Set((reply.sources || []).map(s => s.href).filter(isPublicPath))].slice(0,3);
  const answer = redact(reply.answer).slice(0,2500);
  const turn = {question:question.slice(0,300), answer:answer.slice(-450), sources, practice_interest:reply.practice_interest};
  const encoded = Buffer.from(JSON.stringify({expires:now + day, turn})).toString('base64url');
  return {action:'reply', reply:[reply.answer.slice(0,2500), ...sources.map(path => site + path)].join('\n\n'),
    context:encoded + '.' + mac(secret, phone + '|' + encoded)};
}
