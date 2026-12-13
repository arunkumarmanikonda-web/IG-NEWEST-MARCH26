import 'server-only';
import {anonymousServerClient} from './runtime-config';
import {livePractices} from './website';
import {readRegister} from './registers.mjs';
import {practiceCoverage} from './perspectives-rotation.mjs';

export async function readPerspectiveCoverage() {
  const client=anonymousServerClient();
  const [practices, {data,error}]=await Promise.all([
    livePractices(),
    readRegister(()=>client.from('ig_public_content')
      .select('id,published_at,sector:public_data->>sector').eq('kind','article')),
  ]);
  if (error || !Array.isArray(data)) throw new Error('The Perspectives archive is temporarily unavailable.');
  const coverage=practiceCoverage(practices,data);
  if (!coverage.length) throw new Error('No published practices are available for research.');
  return {practices,coverage};
}
