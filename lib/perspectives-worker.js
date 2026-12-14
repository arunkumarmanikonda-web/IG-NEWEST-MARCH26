import 'server-only';
import {publicationStandard} from './perspective-standards.mjs';
import { integrationRpc, runtimeConfigs } from './runtime-config';
import { readPerspectiveCoverage } from './perspectives-coverage';
import { researchOrder } from './perspectives-rotation.mjs';
import { generatePerspective } from './perspectives-engine.mjs';

import {imageHash} from './journal-files.mjs';
import {advanceArtwork} from './perspective-artwork.mjs';
import {createJournalPDF} from './journal-pdf.mjs';
import {siteConfig} from './seo.mjs';

async function work(run) {
  if (!run) return;
  if (run.stage==='released') return {status:'published'};
  if (run.art_held) return {status:'held'};
  if (run.stage==='art') {
    const config=(await runtimeConfigs('openai')).openai;
    return advanceArtwork({run,config,rpc:integrationRpc,proof:async (item,files)=>{
      const bytes=await createJournalPDF(item,siteConfig().origin,files);
      if(bytes.byteLength<4096||bytes.byteLength>4000000)throw new Error('Invalid print proof.');
      return {sha:imageHash(bytes),size:bytes.byteLength};
    }});
  }
  let article;
  try {
    const [configs, {practices,coverage}] = await Promise.all([runtimeConfigs('openai'), readPerspectiveCoverage()]);
    const titles = practices.map(practice => practice.title);
    const interests = (run.popular_practices || []).filter(interest => titles.includes(interest));
    if(run.queue_version&&!run.assignment)throw new Error('The editorial assignment is unavailable.');
    article = await generatePerspective({
      assignment:run.assignment,
      staged:!!run.queue_version,reserve:run.purpose==='reserve',resume:run.checkpoint,
      config: { ...configs.openai, settings: { ...configs.openai.settings,
        model: configs.openai.settings.perspectives_model || 'gpt-6.2-astra', max_output_tokens: 18000 } },
      practices, recentTitles: run.recent_titles, practiceOrder: researchOrder(coverage),
      preferredTopic: run.preferred_topic, cadenceDays: run.cadence_days, audienceInterests: interests,
    });
    if(article.checkpoint){
      const ok=await integrationRpc('ig_perspective_worker',{action:'checkpoint',run_id:run.run_id,lease:run.lease,checkpoint:article.checkpoint});
      if(!ok)throw new Error('Could not checkpoint the article.');
      return {status:'reviewing'};
    }
    publicationStandard(article);
    const queued=await integrationRpc('ig_perspective_worker',{action:'queue_art',run_id:run.run_id,lease:run.lease,article});
    if(!queued)throw new Error('The verified issue could not enter illustration.');
    return {status:'illustrating'};
  } catch (error) {
    if(error.limit&&run.queue_version){
      await integrationRpc('ig_perspective_worker',{action:'backoff',run_id:run.run_id,lease:run.lease,...error.limit});
      return {status:'waiting'};
    }
    const message = String(error.message || 'Research could not finish').slice(0,350);
    await integrationRpc('ig_perspective_worker', {action:'hold', run_id:run.run_id,lease:run.lease, error:message,
      diagnostics:error.perspectiveDiagnostics || (article ? {stage:'publication',draft:article,
        verificationReport:article.verification.report,providerResponseIds:article.verification.providerResponseIds} : null)});
    return {status:'held'};
  }
}

// Each lane is leased separately. Await all work even when another lane fails.
// Only a queue-aware database can award more than one lane per invocation.
export async function dispatchPerspective(){
  const claim=()=>integrationRpc('ig_perspective_worker',{action:'claim',queue_version:1});
  const first=await claim();
  if(!first)return;
  if(!first.queue_version)return work(first);
  const result=await Promise.allSettled([work(first),claim().then(work),claim().then(work)]);
  const error=result.find(r=>r.status==='rejected');
  if(error)throw error.reason;
  const statuses=result.map(r=>r.value?.status).filter(Boolean);
  return {status:statuses.includes('held')?'held':statuses.includes('published')?'published':statuses[0]||'idle'};
}
