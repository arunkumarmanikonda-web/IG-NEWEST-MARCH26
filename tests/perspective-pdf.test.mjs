import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {presentEdition} from '../lib/perspective-editions.mjs';
import {createJournalPDF} from '../lib/journal-pdf.mjs';

test('print edition keeps the illustrated hotel feature, working papers and links',async()=>{
  const item=presentEdition({slug:'hospitality-project-brief',category:'Hospitality',version:1,
    published_at:'2026-11-12T22:21:46.984987Z',public_data:{}});
  const pdf=await PDFDocument.load(await createJournalPDF(item,'https://indiagully.com'));
  assert.match(pdf.getTitle(),/The hotel at half past eight/);
  assert.equal(pdf.getAuthor(),'India Gully');
  assert.ok(pdf.getPageCount()>=8);
  assert.ok(pdf.getPages().at(-1).node.Annots().size()>=5);
  for(const p of pdf.getPages())assert.equal(Math.round(p.getHeight()),842);
});
test('unrecognised or revised work prints its own title and body',async()=>{
  const item=presentEdition({slug:'procurement-comparison',category:'Procurement',version:2,
    title:'Testing a new specification',published_at:'2026-11-12T22:21:46.984987Z',
    public_data:{sections:[{heading:'Delivery',text:'The new terms include freight. '.repeat(130)}]}});
  const pdf=await PDFDocument.load(await createJournalPDF(item,'https://indiagully.com'));
  assert.match(pdf.getTitle(),/^Testing a new specification/);
  assert.ok(pdf.getPageCount()>=3);
});
