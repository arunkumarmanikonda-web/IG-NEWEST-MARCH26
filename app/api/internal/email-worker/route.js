import {dispatchProjectWhatsApp} from '../../../../lib/project-whatsapp-worker';
import {dispatchPrivateFiles} from '../../../../lib/private-file-worker';
import {monitoredWorker} from '../../../../lib/worker-health';
import {after} from 'next/server';
import {dispatchPerspective} from '../../../../lib/perspectives-worker';
import {dispatchGulluDigest} from '../../../../lib/gullu-digest-worker';
import {dispatchCatalogueArtwork,dispatchCataloguePage} from '../../../../lib/catalogue-worker';
import {timingSafeEqual} from 'node:crypto';
import {dispatchCampaignQueue} from '../../../../lib/campaign-delivery';
import {dispatchProviderJobs} from '../../../../lib/provider-workflows';
import {dispatchEmailQueue} from '../../../../lib/delivery';
import {reconcileCollections} from '../../../../lib/collection-reconciliation';
export const maxDuration = 300;
export async function POST(request) {
  const expected = process.env.EMAIL_WORKER_SECRET;
  const supplied = request.headers.get('authorization') || '';
  const suppliedBytes = Buffer.from(supplied), expectedBytes = Buffer.from('Bearer ' + (expected || ''));
  if (!expected || suppliedBytes.length !== expectedBytes.length ||
      !timingSafeEqual(suppliedBytes, expectedBytes))
    return new Response('Unauthorised', {status: 401});
  after(async () => {
    const result=await Promise.allSettled([dispatchProjectWhatsApp(),monitoredWorker('catalogue',dispatchCataloguePage),monitoredWorker('artwork',dispatchCatalogueArtwork),monitoredWorker('perspectives',dispatchPerspective),monitoredWorker('gullu_reports',dispatchGulluDigest),monitoredWorker('private_files',dispatchPrivateFiles)]);
    for(const outcome of result)if(outcome.status==='rejected')console.error('A scheduled background operation did not complete.');
  });
  try { const outcomes=await Promise.allSettled([monitoredWorker('email',dispatchEmailQueue),monitoredWorker('providers',dispatchProviderJobs),monitoredWorker('campaigns',dispatchCampaignQueue),monitoredWorker('collections',reconcileCollections)]); return Response.json({email:outcomes[0].status==='fulfilled'?outcomes[0].value:{error:'Email worker unavailable'},campaigns:outcomes[2].status==='fulfilled'?outcomes[2].value:{error:'Campaign worker unavailable'},providers:outcomes[1].status==='fulfilled'?outcomes[1].value:{error:'Provider worker unavailable'},collections:outcomes[3].status==='fulfilled'?outcomes[3].value:{error:'Collection checks unavailable'}}, {status:outcomes.some(x=>x.status==='rejected')?503:202,headers: {'Cache-Control':'no-store'}}); }
  catch { return new Response('Worker unavailable', {status: 503}); }
}
