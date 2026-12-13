import 'server-only';
import {publicationStandard} from './perspective-standards.mjs';
import { integrationRpc, runtimeConfigs } from './runtime-config';
import { readPerspectiveCoverage } from './perspectives-coverage';
import { researchOrder } from './perspectives-rotation.mjs';
import { generatePerspective } from './perspectives-engine.mjs';

import {advanceArtwork} from './perspective-artwork.mjs';
import {createJournalPDF} from './journal-pdf.mjs';
import {siteConfig} from './seo.mjs';

export async function dispatchPerspective() {
  const run = await integrationRpc('ig_perspective_worker', {action:'claim'});
  if (!run) return;
  if (run.art_held) return {status:'held'};
  if (run.stage==='art') {
    const config=(await runtimeConfigs('openai')).openai;
    return advanceArtwork({run,config,rpc:integrationRpc,proof:async (item,files)=>{
      const bytes=await createJournalPDF(item,siteConfig().origin,files);
      if(bytes.byteLength<4096||bytes.byteLength>4000000)throw new Error('Invalid print proof.');
    }});
  }
  let article;
  try {
    const [configs, {practices,coverage}] = await Promise.all([runtimeConfigs('openai'), readPerspectiveCoverage()]);
    const titles = practices.map(practice => practice.title);
    const interests = (run.popular_practices || []).filter(interest => titles.includes(interest));
    article = await generatePerspective({
      config: { ...configs.openai, settings: { ...configs.openai.settings,
        model: configs.openai.settings.perspectives_model || 'gpt-6.2-astra', max_output_tokens: 18000 } },
      practices, recentTitles: run.recent_titles, practiceOrder: researchOrder(coverage,run.preferred_topic),
      preferredTopic: run.preferred_topic, cadenceDays: run.cadence_days, audienceInterests: interests,
    });
    publicationStandard(article);
    const queued=await integrationRpc('ig_perspective_worker',{action:'queue_art',run_id:run.run_id,article});
    if(!queued)throw new Error('The verified issue could not enter illustration.');
    return {status:'illustrating'};
  } catch (error) {
    const message = String(error.message || 'Research could not finish').slice(0,350);
    await integrationRpc('ig_perspective_worker', {action:'hold', run_id:run.run_id, error:message,
      diagnostics:error.perspectiveDiagnostics || (article ? {stage:'publication',draft:article,
        verificationReport:article.verification.report,providerResponseIds:article.verification.providerResponseIds} : null)});
    return {status:'held'};
  }
}
