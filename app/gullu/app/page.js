import Gullu from '../widget';
import { publishedItem } from '../../../lib/cms';

export { metadata } from '../page';

const contexts = new Map([
  ['opportunities', 'opportunity'], ['insights', 'article'],
  ['retail-leasing/spaces', 'retail_space'], ['retail-leasing/requirements', 'retail_requirement'],
  ['horeca/products', 'product'],
]);

async function suggestedQuestion(path) {
  if (typeof path !== 'string' || path.length > 240) return '';
  const parts = path.match(/^\/(opportunities|insights|retail-leasing\/(?:spaces|requirements)|horeca\/products)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if (!parts || path === '/insights/archive') return '';
  const kind = contexts.get(parts[1]);
  // Look up the public title. Never accept a message or private URL from the caller.
  const item = await publishedItem(kind, parts[2]).catch(() => null);
  if (!item?.title) return '';
  const title = item.title.slice(0, 260);
  if (kind === 'article') return 'What are the key decisions in “' + title + '”?';
  if (kind === 'product') return 'What specifications and order quantities should I confirm for ' + title + '?';
  return 'What should I check before pursuing ' + title + '?';
}

export default async function AppChat({ searchParams }) {
  const suggestion = await suggestedQuestion((await searchParams)?.context);
  return (
    <main id="main" className="gullu-page gullu-in-app">
      <h1 className="sr-only">Chat with Gullu</h1>
      <Gullu embedded suggestion={suggestion} />
    </main>
  );
}
