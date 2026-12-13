import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument,PDFName} from 'pdf-lib';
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

test('each founding issue has its own photographic cover, credits and a bounded page count',async()=>{
  const issued='2026-11-12T22:21:46.984987Z';
  for(const [slug,published_at,expected] of [
    ['aahl-s-equity-agreement-is-not-an-airport-hotel-fit-out-budget-3ea0c42d','2026-11-30T03:32:34.743913Z',7],
    ['apeejay-s-94-occupancy-is-not-a-city-benchmark-2a560559','2026-11-18T09:22:54.719988Z',6],
    ['hospitality-project-brief',issued,9],['transaction-ready',issued,6],['procurement-comparison',issued,6]
  ]){
    const item=presentEdition({slug,published_at,version:1,category:'Hospitality',public_data:{}});
    const pdf=await PDFDocument.load(await createJournalPDF(item,'https://indiagully.com'));
    assert.equal(pdf.getPageCount(),expected,slug);
    assert.ok(pdf.getPage(0).node.Resources().lookup(PDFName.of('XObject')).keys().length>=2);
    assert.ok(pdf.getPages().at(-1).node.Annots().size()>=7);
  }
});
test('new issues lay out their own cited figures and comparison tables',async()=>{
  const rows=Array.from({length:3},(_,i)=>({label:'Sample '+(i+1),detail:'Check the room inventory in this period.',icon:'record',value:String(68+i),sourceIndexes:[1]}));
  const reader={
    question:'What is the basis of comparison?',
    answer:'Match the dates to the room inventory and count only rooms genuinely available for sale.',references:[1],
    checks:['Check the date of the report.','Identify the sampled group of hotels.','Compare room nights across periods.'],
    figure:{type:'bars',title:'Available room nights sold',caption:'An illustrative comparison.',unit:'%',rows},
    comparison:{title:'Inventory and dates',note:'Illustrative cases.',rows:rows.map((r,i)=>({situation:r.label,record:r.detail,decision:'Review period '+i,sourceIndexes:[1]}))}
  };
  const item=presentEdition({slug:'room-night-study',published_at:'2026-12-15T03:30:00Z',
    title:'Which rooms enter the monthly comparison?',summary:'A worked example of reporting periods and sample changes.',public_data:{
      engine:'perspectives',sector:'Hospitality',sources:[{title:'Property register',url:'https://example.org/rooms'}],
      sections:Array.from({length:5},(_,i)=>({reader:i?undefined:reader,heading:'Review '+i,text:'Start with the opening date for every room and ask how many were available to book. '.repeat(14),sourceIndexes:[1]}))}});
  const file=await PDFDocument.load(await createJournalPDF(item,'https://indiagully.com'));
  assert.match(file.getTitle(),/monthly comparison/);
  assert.ok(file.getPageCount()>=4);
});
