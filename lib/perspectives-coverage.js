import 'server-only';
import {integrationRpc} from './runtime-config';
import {livePractices} from './website';
import {practiceCoverage} from './perspectives-rotation.mjs';

// Retired issues count as editorial history even though they are no longer in public search.
export async function readPerspectiveCoverage(){
  const [practices,data]=await Promise.all([livePractices(),
    integrationRpc('ig_perspective_index',{action:'coverage'})]);
  if(!Array.isArray(data))throw new Error('The Perspectives archive is temporarily unavailable.');
  const coverage=practiceCoverage(practices,data);
  if(!coverage.length)throw new Error('No published practices are available for research.');
  return {practices,coverage};
}
