import {createHmac, timingSafeEqual} from 'node:crypto';
import {gulluReply} from './gullu-engine.mjs';
import {acceptsFollowup, conversationLanguage, isGreeting} from './gullu-conversation.mjs';
import {isPublicPath} from './gullu.mjs';
import {HttpError} from './http.mjs';

const day = 86_400_000;
const site = 'https://www.indiagully.com';
const handoff = /^(?:please )?(?:(?:talk|speak|connect)(?: me)? (?:to|with) (?:an? |the |your )?)?(?:person|human|agent|team|advis[eo]r|representative|live support)(?: please)?[.!?]*$|^(?:team|agent|insaan) se baat(?: karni hai)?[.!?]*$|^(?:इंसान|एजेंट|टीम) से बात(?: करनी है)?[।.!?]*$/iu;

// Only act on a request. Questions about the callback process and refusals stay in chat.
function requestsStaff(text) {
  const q = text.normalize('NFKC').toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim();
  const start = /^(?:(?:hi|hey|hello|gullu)[,!\s]+)*(?:(?:can|could|will|would) you\s+|(?:i(?:d like| would like| want| need) (?:you )?(?:to )?)|please\s+|kindly\s+)*/u;
  const request = q.replace(start, '');
  if (handoff.test(request)) return true;
  if (/^call me(?:[.!?]*$| (?:back|please|later|today|tomorrow|now|at|on|after|before|in|this|about|regarding)\b)/u.test(request)) return true;
  if (/^(?:(?:arrange|schedule|request|book|organise|organize|set up|get|have) (?:me )?(?:(?:a|an|the) )?call[ -]?back\b|(?:a )?call[ -]?back(?: please)?[.!?]*$)/u.test(request)) return true;
  if (/^(?:raise|register|log|open|submit|lodge|file) (?:a |an |my |this )?(?:query|enquiry|inquiry|ticket|request)\b/u.test(request)) return true;
  return /^(?:mujhe |mujhko |ek |ek baar |aap )*(?:call(?: back)? (?:kar(?:wa)?(?:o|na|iye| do| dena| dijiye))|callback (?:chahiye|arrange karo)|query (?:raise|register) karo)|^(?:मुझे |एक बार |कृपया )*(?:कॉल(?: बैक)? (?:करें|करो|कीजिए|करवा)|मेरी क्वेरी दर्ज)/u.test(request);
}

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
  const voice = ['voice','audio'].includes(input?.messageType);
  const message = voice ? input.transcript : input?.question;
  const text = typeof message === 'string' ? message.trim() : '';
  if (voice && !text && /^[1-9]\d{7,14}$/.test(phone)) {
    return {action:'handoff',reply:'I couldn’t read that voice note. You can type your request here, or our team can help with the recording.',context:''};
  }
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
  if (requestsStaff(question) || acceptsFollowup(question, history.at(-1))) {
    return {action:'handoff', reply:'You can speak with the India Gully team here.', context:''};
  }
  if (/\bmy (?:account|invoice|payment status|quotation|data room|nda|kyc|procurement request|enquiry status)\b/i.test(question)) {
    return {action:'reply',reply:'Your private details are in your client workspace. Sign in at https://www.indiagully.com/account. To speak with our team here, reply AGENT.',context:''};
  }
  const visitor = mac(secret, 'gullu-whatsapp|' + Math.floor(now / day) + '|' + phone);
  if (await admit(visitor) !== true) throw new HttpError('Please try again later.',429);
  const language = conversationLanguage(question, history, input.language);
  const greeting = !history.length && isGreeting(question);
  let name;
  if (history.at(-1)?.asksName && !isGreeting(question)) {
    const introduced = question.match(/^(?:please call me|call me|my name is|mera naam)\s+([\p{L}\p{M}’'-]+(?: [\p{L}\p{M}’'-]+){0,2})$/iu);
    const plain = /^(?:[\p{Lu}][\p{L}\p{M}’'-]{1,29}|[\p{Script=Devanagari}]{2,30})$/u.test(question) && !/^(?:help|skip|no|yes|listings?|property|properties|hotels?|catalogue|payments?|invest|careers?|jobs?|horeca|okay|thanks|मदद|नहीं|हाँ|नमस्ते|होटल|नौकरी)$/iu.test(question);
    name = introduced?.[1] || (plain ? question : null);
  }
  let reply;
  if (greeting || name) {
    const answers = greeting
      ? {English:'Hi! I’m Gullu, India Gully’s assistant. What should I call you?',Hindi:'नमस्ते! मैं गुल्लू हूँ, इंडिया गली का सहायक। आपको किस नाम से बुलाऊँ?',Hinglish:'Hi! Main Gullu hoon, India Gully ka assistant. Aapko kis naam se bulaun?'}
      : {English:`Good to meet you, ${name}! What can I help you with?`,Hindi:`आपसे मिलकर अच्छा लगा, ${name}! आज किस चीज़ में मदद करूँ?`,Hinglish:`Aapse milkar achha laga, ${name}! Aaj kis cheez mein help karun?`};
    reply = {answer:answers[language] || answers.English,sources:[],practice_interest:'General enquiry'};
  } else {
    ({reply} = await gulluReply({question, history, language, loadDocuments, loadConfig}));
  }
  const asksAboutPolicy = /privacy|grievance|complaint|data (?:deletion|protection|erasure)|personal data|गोपनीयता|शिकायत|shikayat/iu.test(question);
  const sources = [...new Set((reply.sources || []).map(s => s.href).filter(isPublicPath))]
    .filter(path => asksAboutPolicy || !/^\/(?:privacy|grievances)(?:$|[/?#])/.test(path)).slice(0,3);
  const answer = redact(reply.answer).slice(0,2500);
  const turn = {...(greeting ? {asksName:true} : {}),question:question.slice(0,300), answer:answer.slice(-450), sources, practice_interest:reply.practice_interest};
  const encoded = Buffer.from(JSON.stringify({expires:now + day, turn})).toString('base64url');
  return {action:'reply', reply:[reply.answer.slice(0,2500), ...sources.map(path => site + path)].join(' '),
    context:encoded + '.' + mac(secret, phone + '|' + encoded)};
}
