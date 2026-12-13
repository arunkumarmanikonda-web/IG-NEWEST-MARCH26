import 'server-only';
import {publicationStandard} from './perspective-standards.mjs';
import { integrationRpc, runtimeConfigs } from './runtime-config';
import { readPerspectiveCoverage } from './perspectives-coverage';
import { researchOrder } from './perspectives-rotation.mjs';
import { generatePerspective } from './perspectives-engine.mjs';

export async function dispatchPerspective() {
  const run = await integrationRpc('ig_perspective_worker', {action:'claim'});
  if (!run) return;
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
    const image = practices.find(practice => practice.title === article.practice)?.image;
    const release=await integrationRpc('ig_perspective_worker', {action:'publish', run_id:run.run_id, article, image});
    if (!release?.slug) throw new Error('Publication was not confirmed. Check the research run.');
    return {status:'published'};
  } catch (error) {
    const message = String(error.message || 'Research could not finish').slice(0,350);
    await integrationRpc('ig_perspective_worker', {action:'hold', run_id:run.run_id, error:message,
      diagnostics:error.perspectiveDiagnostics || (article ? {stage:'publication',draft:article,
        verificationReport:article.verification.report,providerResponseIds:article.verification.providerResponseIds} : null)});
    return {status:'held'};
  }
}
