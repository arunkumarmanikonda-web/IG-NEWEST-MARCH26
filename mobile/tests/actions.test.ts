import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseCatalogue, entryKey, ORIGIN, reconcileSaved } from '../src/domain.ts';
import { websiteEntry } from '../src/workspace-navigation.ts';
import { shortlistUrl } from '../src/actions.ts';
import { ARCHIVE, cityMap, defaults, emptyFilter, filterLabel, isPublicPdf, matching, MAX_PDF, pdfUrl, publicPath, quoteUrl, readPreferences, updates, validPdf } from '../src/actions.ts';

const raw = JSON.parse(readFileSync(new URL('../qa/fixtures/public-catalogue.json', import.meta.url), 'utf8'));
const feed = parseCatalogue(raw);
const [one, two] = feed.products;
const [property] = feed.listings;
const [edition] = feed.perspectives;

test('account transfer includes only active listing IDs and never puts them in the query', () => {
  const archived = { ...property, id: two.id, listing_is_available: false };
  const url = new URL(shortlistUrl([property, property, archived, one, edition])!);
  assert.equal(url.origin + url.pathname, ORIGIN + '/shortlist');
  assert.equal(url.search, '');
  assert.equal(url.hash, '#from-app=' + property.id);
  assert.equal(shortlistUrl([archived, one, edition]), ORIGIN + '/shortlist');
  assert.equal(shortlistUrl([{...property, id:'unexpected'}]), null);
});

test('public export admits only the two first-party document routes', () => {
  assert.equal(pdfUrl(edition.href), edition.href + '/edition.pdf');
  assert.equal(pdfUrl(property.href), property.href + '/brief.pdf');
  assert.ok(isPublicPdf(pdfUrl(property.href)!));
  assert.ok(isPublicPdf(pdfUrl(edition.href)!));
  assert.equal(pdfUrl(one.href), null);
  for (const url of [ARCHIVE, ORIGIN + '/account/data-rooms/123', ORIGIN + '/login', ORIGIN + '/admin',
    'https://other.invalid/insights/test', edition.href + '#exhibit', edition.href + '?token=private', edition.href + '/nested']) {
    assert.equal(publicPath(url), null);
    assert.equal(pdfUrl(url), null);
    assert.equal(isPublicPdf(url + '/edition.pdf'), false);
  }
  assert.equal(isPublicPdf(edition.href + '/brief.pdf'), false);
  assert.equal(isPublicPdf(property.href + '/edition.pdf'), false);
  assert.equal(isPublicPdf(edition.href + '/edition.pdf?access=private'), false);
});

test('reject HTML login pages, incomplete and oversized downloads', () => {
  const encode = (s: string) => new TextEncoder().encode(s);
  assert.ok(validPdf(encode('%PDF-1.7\nbody\n%%EOF\n')));
  assert.equal(validPdf(encode('<html>sign in</html>')), false);
  assert.equal(validPdf(encode('%PDF-1.7\npartial body')), false);
  const oversize = new Uint8Array(MAX_PDF + 1);
  oversize.set(encode('%PDF-1.7')); oversize.set(encode('%%EOF'), MAX_PDF - 4);
  assert.equal(validPdf(oversize), false);
});

test('old catalogue and shortlist records cannot reopen a retired article body', () => {
  const current = parseCatalogue({ ...raw, perspectives: [{ ...raw.perspectives[0], body: 'old full text' }] });
  assert.equal(current.perspectives[0].body, '');
  const saved = [{ entry: edition, saved_at: feed.generated_at, cached_at: feed.generated_at, withdrawn: false }];
  const [retired] = reconcileSaved(saved, { ...current, perspectives: [] });
  assert.equal(retired.withdrawn, true);
  assert.equal(retired.entry.body, '');
  assert.equal(retired.entry.image, null);
});

test('Gullu receives only an approved public path and no submitted question', () => {
  for (const entry of [property, one, edition]) {
    const url = new URL(websiteEntry('gullu', null, entry.href).url);
    assert.equal(url.origin + url.pathname, ORIGIN + '/gullu/app');
    assert.deepEqual([...url.searchParams], [['context', new URL(entry.href).pathname]]);
  }
  for (const href of [ORIGIN + '/account', ARCHIVE, one.href + '?token=abc', 'https://outside.invalid']) {
    assert.equal(websiteEntry('gullu', null, href).url, ORIGIN + '/gullu/app');
  }
});

test('quotation review retains all selected products, quantities and SKUs', () => {
  const items = [{ id: one.id, quantity: '2' }, { id: two.id, quantity: '14' }];
  const url = new URL(quoteUrl(items, feed.products)!);
  assert.equal(url.origin + url.pathname, ORIGIN + '/contact');
  assert.equal(url.searchParams.get('interest'), 'HORECA procurement');
  assert.deepEqual(url.searchParams.get('message')!.split('\n').slice(1), [
    '2 × ' + one.title + ' · ' + one.sku, '14 × ' + two.title + ' · ' + two.sku,
  ]);
  assert.equal(quoteUrl(items, [one]), null);
  assert.equal(quoteUrl([items[0], items[0]], feed.products), null);
  assert.equal(quoteUrl(items, [{ ...one, title: 'x'.repeat(1450) }, two]), null);
  for (const quantity of ['0', '', '-5', '1.1', '1000000']) {
    assert.equal(quoteUrl([{ id: one.id, quantity }], feed.products), null);
  }
});

test('saved filters combine location, availability and asset, with no duplicate alerts', () => {
  const f = { ...emptyFilter, available: true, city: property.city, asset: property.asset_class };
  const closed = { ...property, id: 'sold', listing_is_available: false };
  assert.deepEqual(matching([property, closed], f), [property]);
  assert.ok(filterLabel(f).includes(property.city));
  const candidates = updates({ ...feed, listings: [property, closed] }, { ...defaults, searches: [f, emptyFilter] });
  assert.deepEqual(candidates.map(entryKey), [entryKey(property)]);
  assert.deepEqual(updates(feed, defaults), []);
  assert.deepEqual(updates(feed, { ...defaults, follow: true }), feed.perspectives);
  assert.equal(new URL(cityMap(property)!).searchParams.get('query'), [property.city, property.region, 'India'].filter(Boolean).join(', '));
  assert.equal(cityMap({ ...property, kind: 'brand' }), null);
  assert.equal(cityMap(one), null);
});

test('keep device preferences bounded and exclude unrecognized values', () => {
  const input = { quote: [null, { quantity: '-1' }, { id: one.id, quantity: '7' }], recent: Array(20).fill('id'),
    seen: [null, 'id'], follow: 'yes', searches: [null, emptyFilter], extra: 42, lock: true };
  const p = readPreferences(JSON.stringify(input));
  assert.deepEqual(p.quote, [input.quote[2]]);
  assert.deepEqual(p.searches, [emptyFilter]);
  assert.equal(p.recent.length, 6);
  assert.deepEqual(p.seen, ['id']);
  assert.equal(p.follow, false);
  assert.equal(p.lock, true);
  assert.equal('extra' in p, false);
  assert.throws(() => readPreferences('malformed'));
});
