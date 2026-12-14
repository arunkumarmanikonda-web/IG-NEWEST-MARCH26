import test from "node:test";
import assert from "node:assert/strict";
import {publicationStandard,checkReader} from "../lib/perspective-standards.mjs";
import {articleSections,articleFeature,presentEdition,archiveSearchText} from "../lib/perspective-editions.mjs";
import {detailSchema} from "../lib/organic-search.mjs";
import { generatePerspective } from "../lib/perspectives-engine.mjs";

const base = {
  config: { mode: "enabled", secrets: { api_key: "test" }, settings: { model: "test-model" } },
  now: new Date("2026-11-17T03:00:00Z"), practices: [{ title: "Hospitality" }, { title: "Retail" }],
};
const urls = ["https://tourism.gov.in/new-release", "https://www.mospi.gov.in/survey"];
const mockDraft = {
  title: "What the new survey means for operators", summary: "A fresh issue for operators sizing their catchment.",
  reader:{
    question:"Which hotels belong in the comparison?",
    answer:"Compare the demand each property serves before using the survey to set a room budget. Check the dates of the observations.",
    references:[1,2],
    checks:["Obtain the district breakdown for each hotel.","Reconcile each survey date with the operating calendar.","Identify any change in the group of hotels counted."],
    comparison:{title:"Select the right evidence",note:"Illustrative planning situations.",
      rows:[{situation:"Boundary changed",record:"District maps",decision:"Use a consistent area.",sourceIndexes:[1]},
        {situation:"Sample changed",record:"Survey returns",decision:"Check the same hotels.",sourceIndexes:[2]},
        {situation:"New inventory",record:"Opening dates",decision:"Separate the new hotel.",sourceIndexes:[1,2]}]},
    figure:{type:"matrix",title:"Two checks on the survey",unit:"",caption:"Confirm the geographical scope before comparing the observations.",
      rows:[{label:"Coverage",detail:"Check the 3 districts counted.",icon:"verify",value:"",sourceIndexes:[1]},
        {label:"Sample",detail:"Confirm which hotels contributed.",icon:"record",value:"",sourceIndexes:[2]}]},
  },
  selectedCandidate: 1, selectionReason: "Two independent series illuminate a live planning decision.",
  candidates: [{ topic: "New demand survey", practice: "Hospitality", reason: "Comparable local data." },
    { topic: "A retail release", practice: "Retail", reason: "Useful but narrower coverage." }],
  sources: [
    { researchId: 1, title: "Tourism release", date: "2026-11-15", evidence: "The survey recorded 3 districts." },
    { researchId: 2, title: "Survey notes", date: "2026-08-01", evidence: "District samples differ." },
  ],
  sections: [
    { heading: "Survey coverage", text: "The release covers 3 districts.", sourceIndexes: [1] },
    { heading: "Local comparisons", text: "Differences in sampling matter.", sourceIndexes: [2] },
    { heading: "Questions for operators", text: "Compare the two catchments before budgeting.", sourceIndexes: [1, 2] },
  ],
};
function result(text, addresses, citations = addresses || [], id = "resp_test") {
  const calls = addresses ? [{ type: "web_search_call", status: "completed", action: { type: "search", sources: addresses.map(url => ({ url })) } }] : [];
  return Response.json({ status: "completed", id, output: [...calls, { type: "message", content: [{ type: "output_text", text, annotations: citations.map(url => ({ type: "url_citation", url })) }] }] });
}
function run({ draft = mockDraft, addresses = urls, auditAddresses = urls, auditCitations = auditAddresses, verdict = "VERIFIED", settings = {}, failures = [], repair, verificationRepair, factualRevision, revisionVerdict="VERIFIED", revisionAddresses=auditAddresses, correctionResearch={addresses:urls,citations:urls,text:"The full primary originals resolve the stated objections."} } = {}) {
  const steps = [
    result("3 districts, released November 15; sample note from August 1.", addresses),
    result(JSON.stringify(draft)),
    ...(repair ? [result(JSON.stringify(repair))] : []),
    result(verdict + "\nTwo independent originals were consulted.", auditAddresses, auditCitations, "resp_audit"),
    ...(verdict === "HOLD" ? [result(correctionResearch.text,correctionResearch.addresses,correctionResearch.citations,"resp_correction_research")] : []),
    ...(factualRevision ? [result(JSON.stringify(factualRevision)), result(revisionVerdict + "\nEvery objection checked again.",revisionAddresses,revisionAddresses,"resp_recheck")] : []),
    result((verificationRepair?.verdict || verdict) + "\nSource-by-source review.",
      verificationRepair?.addresses || auditAddresses, verificationRepair?.citations || auditCitations, "resp_audit_retry"),
  ];
  const requests = [];
  const promise = generatePerspective({ ...base, ...settings, fetcher: async (_url, init) => {
    const body = JSON.parse(init.body);
    requests.push(body);
    assert.equal(body.store, false);
    if (failures.length) return new Response("", { status: failures.shift(), headers: { "Retry-After": "0" } });
    return steps.shift();
  } });
  return { promise, requests };
}
function changed(update) { const draft = structuredClone(mockDraft); update(draft); return draft; }

test("publishes the strongest grounded topic only after a separate live verification", async () => {
  const { promise, requests } = run();
  const article = await promise;
  assert.equal(article.practice, "Hospitality");
  assert.equal(article.verification.evidence.length, 2);
  assert.match(article.verification.report, /^VERIFIED/);
  assert.equal(article.candidates.length, 2);
  assert.deepEqual(article.sources.map(s => s.url), urls);
  assert.match(article.body, /## Questions for operators/);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].tools[0].type, "web_search");
  assert.equal(requests[2].tools[0].external_web_access, true);
  assert.deepEqual(Object.keys(article.sources[0]).sort(), ["date", "title", "url"]);
  assert.equal(JSON.parse(requests[0].input).since, "2026-11-11");
});
test("tracks the configured research window, staff topic preference and previously published subjects", async () => {
  const draft = changed(d => { d.sources[0].date = "2026-11-05"; });
  await assert.rejects(run({ draft }).promise, /this research window/);
  const { promise, requests } = run({ draft, settings: { cadenceDays: 14, preferredTopic: "Tourism", recentTitles: ["Prior analysis"] } });
  await promise;
  assert.equal(JSON.parse(requests[0].input).preferredTopic, "Tourism");
  assert.equal(JSON.parse(requests[2].input).since, "2026-11-04");
  await assert.rejects(run({ settings: { recentTitles: [draft.title.toUpperCase()] } }).promise, /Duplicate title/);
});
test("refuses invented references, unverified figures and invalid calendar dates", async () => {
  const cases = [
    [d => { d.sources[0].researchId = 99; }, /traced/],
    [d => { d.sources[0].date = "2026-02-31"; }, /date/],
    [d => { d.sections[0].text = "A 43% rise."; }, /cited evidence/],
    [d => { d.summary = "A 34% rise."; }, /research report/],
    [d => { d.sections[1].sourceIndexes = [4]; }, /supporting references/],
    [d => { d.sources[0].date = "2036-02-11"; }, /date/],
  ];
  for (const [alter, expected] of cases) await assert.rejects(run({ draft: changed(alter) }).promise, expected);
});
test("review holds the article on missing verification, unsupported URLs or a factual objection", async () => {
  await assert.rejects(run({ addresses: [] }).promise, /fewer than two/);
  await assert.rejects(run({ addresses: ["javascript:alert(1)", urls[1]] }).promise, /fewer than two/);
  await assert.rejects(run({ verdict: "HOLD" }).promise, /held the article/);
  await assert.rejects(run({ auditAddresses: urls.slice(0, 1) }).promise, /corroborate/);
  await assert.rejects(run({ auditCitations: [urls[0]] }).promise, /corroborate/);
  await assert.rejects(run({ addresses: [urls[0], urls[0] + "?utm_source=news"] }).promise, /fewer than two/);
});

test("rechecks every source once when a positive audit omits source citations", async () => {
  const { promise, requests } = run({ auditCitations: [urls[0]], verificationRepair: { citations: urls } });
  const article = await promise;
  assert.equal(requests.length, 4);
  assert.deepEqual(JSON.parse(requests[3].input).missingSourceURLs, [urls[1]]);
  assert.deepEqual(JSON.parse(requests[3].input).sections, article.sections);
  assert.deepEqual(JSON.parse(requests[3].input).sources, article.sources);
  assert.equal(requests[3].tool_choice, "required");
  assert.deepEqual(article.verification.providerResponseIds.slice(-2), ["resp_audit", "resp_audit_retry"]);
});
test("missing citations remain a hold after one retry and factual objections cannot be overruled", async () => {
  const missing = run({ auditCitations: [urls[0]] });
  await assert.rejects(missing.promise, /could not corroborate.*mospi/);
  assert.equal(missing.requests.length, 4);
  const negative = run({ verdict: "HOLD", verificationRepair: { verdict: "VERIFIED", citations: urls } });
  await assert.rejects(negative.promise, /held the article/);
  assert.equal(negative.requests.length, 5);
  const newObjection = run({ auditCitations: [urls[0]], verificationRepair: { verdict: "HOLD", citations: urls } });
  await assert.rejects(newObjection.promise, /held the article/);
  assert.equal(newObjection.requests.length, 4);
});

test("only public practice titles can be sent as ranked audience interests", async () => {
  const { promise, requests } = run({ settings: {
    audienceInterests: ["Retail", "visitor@private.example", "Retail", { lastQuestion: "confidential note" }, "Hospitality"],
  } });
  await promise;
  assert.deepEqual(JSON.parse(requests[0].input).audienceInterests, ["Retail", "Hospitality"]);
  assert.doesNotMatch(JSON.stringify(requests), /visitor@private|confidential note/);
});

test("held runs retain the independent review and public research, never provider credentials", async () => {
  const held = run({verdict:'HOLD'});
  await assert.rejects(held.promise, error => {
    assert.equal(error.perspectiveDiagnostics.stage, 'factual revision');
    assert.match(error.perspectiveDiagnostics.verificationReport, /^HOLD/);
    assert.ok(error.perspectiveDiagnostics.researchReport);
    assert.equal(error.perspectiveDiagnostics.draft.title, mockDraft.title);
    assert.equal(error.perspectiveDiagnostics.providerResponseIds.length, 5);
    assert.doesNotMatch(JSON.stringify(error.perspectiveDiagnostics), /api_key|secrets|Authorization/);
    return true;
  });
});
test("reasoning research reserves output capacity without changing ordinary model requests", async () => {
  const reasoned = run({settings:{config:{...base.config, settings:{model:'gpt-6.2-astra',max_output_tokens:18000}}}});
  await reasoned.promise;
  assert.equal(reasoned.requests[0].reasoning.effort,'low');
  assert.equal(reasoned.requests[0].max_output_tokens,16400);
  assert.equal(reasoned.requests[2].max_output_tokens,14600);
  const plain = run();await plain.promise;assert.equal(plain.requests[0].reasoning,undefined);
});

test("only one transient provider failure is retried, and client errors fail immediately", async () => {
  const once = run({ failures: [503] });
  await once.promise;
  assert.equal(once.requests.length, 4);
  const twice = run({ failures: [503, 502] });
  await assert.rejects(twice.promise, /HTTP 502/);
  assert.equal(twice.requests.length, 2);
  const invalid = run({ failures: [400] });
  await assert.rejects(invalid.promise, /HTTP 400/);
  assert.equal(invalid.requests.length, 1);
});

test("repairs publication metadata without truncating a sentence or changing supporting evidence", async () => {
  const first = "Current survey definitions deserve attention.";
  const long = changed(d => { d.summary = first + " Consider " + "word ".repeat(105) + "."; });
  const normalized = run({ draft: long });
  assert.equal((await normalized.promise).summary, first);
  assert.equal(normalized.requests.length, 3);
  const bad = changed(d => { d.title = "title ".repeat(40); d.summary = "sentence ".repeat(100); });
  const corrected = run({ draft: bad, repair: { title: "Fresh survey guidance", summary: first } });
  const article = await corrected.promise;
  assert.equal(article.title, "Fresh survey guidance");
  assert.equal(corrected.requests.length, 4);
  assert.equal(corrected.requests[2].text.format.name, "perspective_metadata");
  assert.equal(JSON.parse(corrected.requests[3].input).title, article.title);
  const stillBad = run({ draft: bad, repair: { title: "", summary: "x".repeat(700) } });
  await assert.rejects(stillBad.promise, /title 0\/90 characters, summary 700\/190/);
});
test("missing sources are a distinct evidence hold and cannot be repaired by rewriting a headline", async () => {
  const insufficient = run({ draft: changed(d => { d.sources = []; d.title = ""; d.summary = ""; }) });
  await assert.rejects(insufficient.promise, /Evidence hold/);
  assert.equal(insufficient.requests.length, 2);
});

test("removes a whole unsupported sentence while leaving the original evidence and independent check intact", async () => {
  const supported = "The survey covers 3 districts. Operators can compare their own catchment with the survey coverage before adjusting a budget.";
  const draft = changed(d => { d.sections[0].text = "There are 43 eligible cities. " + supported; });
  const { promise, requests } = run({ draft });
  const article = await promise;
  assert.equal(article.sections[0].text, supported);
  assert.equal(article.verification.evidence[0].note, mockDraft.sources[0].evidence);
  assert.equal(JSON.parse(requests[2].input).sections[0].text, supported);
  assert.doesNotMatch(article.body, /43/);
  await assert.rejects(run({ draft, verdict: "HOLD" }).promise, /held the article/);
});
test("holds if removal leaves no substantive text, a dangling inference, or a heading based on the figure", async () => {
  for (const [value, message] of [
    ["The survey covers 43 districts. Check it.", /Too little independent prose/],
    ["The survey covers 43 districts. This comparison would make a sizeable difference to budget decisions for the operations team.", /depends on the omitted claim/],
  ]) {
    await assert.rejects(run({ draft: changed(d => { d.sections[0].text = value; }) }).promise, message);
  }
  await assert.rejects(run({ draft: changed(d => { d.sections[0].heading = "Coverage of 43 districts"; }) }).promise, /heading requires a rewrite/);
});

test('independent exchange-hosted issuer filings are not mistaken for one publisher', async () => {
  const addresses = ['https://nsearchives.nseindia.com/corporate/SUBAHOTELS_16112026120051_Release.pdf',
    'https://nsearchives.nseindia.com/corporate/LEMONTREE_05112026223353_Presentation.pdf'];
  const article = await run({addresses, auditAddresses:addresses}).promise;
  assert.equal(article.sources.length,2);
  await assert.rejects(run({addresses:[addresses[0],addresses[0].replace('Release','Results')]}).promise,/independent publishers/);
  await assert.rejects(run({addresses:addresses.map(url=>url.replace('nsearchives.nseindia.com','publisher.example.org'))}).promise,/independent publishers/);
  await assert.rejects(run({addresses,auditAddresses:addresses,verdict:'HOLD'}).promise,/held the article/);
});


test('a factual hold requires a changed sourced draft and a fresh independent VERIFIED verdict',async()=>{
 const corrected=changed(d=>{d.summary='The local survey supports a scoped comparison, subject to its sampling limits.';});
 const {promise,requests}=run({verdict:'HOLD',factualRevision:corrected});
 const article=await promise;assert.equal(requests.length,6);assert.equal(article.summary,corrected.summary);
 assert.match(article.verification.initialReview,/^HOLD/);assert.match(article.verification.report,/^VERIFIED/);
 assert.equal(requests[3].tools[0].type,'web_search');
 assert.equal(requests[5].tools[0].type,'web_search');
 assert.equal(JSON.parse(requests[5].input).summary,corrected.summary);
 await assert.rejects(run({verdict:'HOLD',factualRevision:mockDraft}).promise,/no factual revision/);
 await assert.rejects(run({verdict:'HOLD',factualRevision:corrected,revisionVerdict:'HOLD'}).promise,/held the article/);
 await assert.rejects(run({verdict:'HOLD',factualRevision:changed(d=>{d.summary='A 99% increase.';})}).promise,/research report/);
});


test('a corrected original discovered by the live auditor must be independently checked after revision',async()=>{
 const correctedURL='https://www.mospi.gov.in/corrected-survey';
 const correction=changed(d=>{d.summary='The revised source clarifies the catchment comparison.';d.sources[1].researchId=3;});
 const {promise}=run({verdict:'HOLD',auditAddresses:[...urls,correctedURL],factualRevision:correction,revisionAddresses:[urls[0],correctedURL]});
 assert.equal((await promise).sources[1].url,correctedURL);
 await assert.rejects(run({verdict:'HOLD',factualRevision:correction}).promise,/traced/);
});


test('targeted correction research only adds opened or cited originals and still requires independent verification',async()=>{
 const original='https://www.mospi.gov.in/revised-original';
 const correction=changed(d=>{d.summary='The full original resolves the sampling question.';d.sources[1].researchId=3;});
 const research={text:'The original clarifies the sample.',addresses:[original],citations:[original]};
 const {promise,requests}=run({verdict:'HOLD',factualRevision:correction,correctionResearch:research,revisionAddresses:[urls[0],original]});
 assert.equal((await promise).sources[1].url,original);
 assert.match(requests[3].instructions,/actual issuer\/regulator originals/);
 assert.match(JSON.parse(requests[4].input).report,/The original clarifies/);
 await assert.rejects(run({verdict:'HOLD',factualRevision:correction,correctionResearch:{...research,citations:[]}}).promise,/traced/);
 await assert.rejects(run({verdict:'HOLD',factualRevision:correction,correctionResearch:research,revisionAddresses:[urls[0]]}).promise,/held|corroborate/);
});

test("research order reaches the writer and reviewer and excludes the last practice", async () => {
  const settings={practiceOrder:['Hospitality','Hospitality','Private request']};
  const {promise,requests}=run({settings});
  await promise;
  for(const request of requests) {
    assert.deepEqual(JSON.parse(request.input).practiceOrder,['Hospitality']);
    assert.ok(!request.input.includes('Private request'));
  }
  await assert.rejects(run({settings,draft:changed(d=>{d.selectedCandidate=2;})}).promise,/outside this publication cycle/);
  const preferred = run({settings:{practiceOrder:['Retail'],preferredTopic:'Hotel supply'}});
  await assert.rejects(preferred.promise,/outside this publication cycle/);
  assert.deepEqual(JSON.parse(preferred.requests[0].input).practiceOrder,['Retail']);
  await assert.rejects(run({settings,verdict:"HOLD"}).promise,/held|incomplete|verification/i);
});

test('exhibits are source-checked and sent to the independent reviewer',async()=>{
  const {promise,requests}=run();
  const story=await promise;
  assert.deepEqual(story.sections[0].reader,mockDraft.reader);
  assert.deepEqual(JSON.parse(requests[2].input).sections[0].reader,mockDraft.reader);
  for(const alter of [
    d=>{delete d.reader},
    d=>{delete d.reader.comparison},
    d=>{d.reader.comparison.rows[2].sourceIndexes=[4]},
    d=>{d.reader.comparison.rows[1].situation='999 additional hotels.'},
    d=>{d.reader.comparison.title=d.reader.figure.title},
    d=>{d.reader.figure.rows[0].detail='There are 333 districts.'},
    d=>{d.reader.figure.rows[0].sourceIndexes=[2]},
    d=>{d.reader.figure.rows[1].value='83'},
    d=>{d.reader.answer=d.summary='A generic paragraph about what the market means for owners today.'},
    d=>{d.reader.checks[0]='In today’s fast-paced environment consider every aspect.'},
    d=>{d.reader.checks[1]='<img src=x onerror=alert(1)>'},
    d=>{d.reader.checks[1]='Add 123 rooms to the proposed capacity.'},
    d=>{d.reader.figure.rows[1].icon='html'},
    d=>{d.reader.figure.rows[0].sourceIndexes=[6]},
  ])await assert.rejects(run({draft:changed(alter)}).promise,/Editorial hold/);
});

test('bars require comparable units beside the actual cited observations',()=>{
  const draft=changed(d=>{
    d.sources[0].evidence='The survey recorded 3 districts and occupancy of 71.3%.';
    d.sources[1].evidence='The second survey found 84% occupancy across 4 districts.';
    d.reader.figure.unit='%';
    d.reader.figure.type='bars';
    d.reader.figure.rows[0].value='71.3';
    d.reader.figure.rows[1].value='84';
  });
  const check=()=>checkReader(draft,draft.sections,'3 districts, 71.3%, 84%, 110%, 4%');
  assert.equal(check(),draft.reader);
  draft.reader.figure.unit='rooms';
  assert.throws(check,/unit/);
  draft.reader.figure.unit='%';
  draft.reader.figure.rows[1].value='4';
  assert.throws(check,/unit/);
  draft.reader.figure.rows[1].value='110';
  assert.throws(check,/Editorial hold/);
});
test('publication checks depth, a complete standfirst, a reading guide and the final verdict',async()=>{
  const story=await run().promise;
  assert.throws(()=>publicationStandard(story),/reasoning/);
  story.sections=Array.from({length:5},(_,i)=>({...story.sections[i%3],text:[0,1,2].map(j=>
    'Paragraph '+i+' '+j+' '+Array.from({length:80},(_,k)=>'sample'+i+'-'+j+'-'+k).join(' ')).join('\n\n')}));
  assert.equal(articleSections({public_data:story})[2].comparisonTable.rows.length,3);
  assert.throws(()=>publicationStandard({...story,sections:story.sections.slice(0,4)}),/reasoning/);
  const padded=structuredClone(story);
  padded.sections[3].text=padded.sections[4].text;
  assert.throws(()=>publicationStandard(padded),/reasoning/);
  assert.doesNotThrow(()=>publicationStandard(story));
  assert.throws(()=>publicationStandard({...story,summary:'An incomplete summary'}),/headline/);
  assert.throws(()=>publicationStandard({...story,verification:{report:'HOLD'}}),/verified/);
  delete story.sections[0].reader;
  assert.throws(()=>publicationStandard(story),/verified/);
});
test('illustrations follow their own editions, editorial credits and safe citations survive in schema',()=>{
  const item={kind:"article",title:"Original",slug:"procurement-comparison",version:1,
    published_at:"2026-11-12T22:21:46.984987Z",public_data:{sector:"HORECA",sources:[
      {url:"https://example.org/filing",title:"Reported figures"},{url:"data:text/html,x",title:"Unsafe"}]}};
  assert.equal(articleFeature(item).figure.type,"quotes");
  assert.match(archiveSearchText(item),/calculator/);
  assert.equal(articleFeature({...item,version:2}),null);
  const edited={...item,published_at:"2026-12-13T08:00:00Z"};
  assert.equal(presentEdition(edited),edited);
  const page=presentEdition(item);
  const schema=detailSchema(page,'https://indiagully.com')['@graph'][1];
  assert.equal(schema.headline,page.title);
  assert.equal(schema.image,'https://indiagully.com/images/perspectives/porcelain.jpg');
  assert.deepEqual(presentEdition(page),page);
  assert.equal(schema.author.name,'India Gully');
  assert.deepEqual(schema.editor.map(p=>p.name),['Arun Manikonda','Pavan Manikonda','Amit Jhingan']);
  assert.deepEqual(schema.citation,['https://example.org/filing']);
});

test('breakfast design study preserves arrivals and recomputes each rolling peak',async()=>{
  const {breakfast}=await import('../lib/journal/breakfast.mjs');
  const morning=breakfast();
  assert.deepEqual(morning.demand,[8,20,42,68,96,104,88,58,34]);
  assert.equal(morning.time,'8.45');
  assert.equal(morning.balance,-8);
  assert.equal(breakfast(45,16).peak,88);
  assert.equal(breakfast(60).peak,126);
  assert.equal(breakfast(30).peak,74);
  for(let move=0;move<=40;move++){
    const x=breakfast(45,move);
    assert.equal(x.arrivals.reduce((a,b)=>a+b),180);
    assert.equal(x.balance,96-x.peak);
  }
  assert.throws(()=>breakfast(45,-1),RangeError);
});

test('a checkpoint preserves the objection and requires another live audit of corrected text',async()=>{
 const deferred=await run({settings:{staged:true},verdict:'HOLD'}).promise;
 assert.match(deferred.checkpoint.objection,/^HOLD/);
 assert.equal(deferred.verification,undefined);
 assert.ok(!JSON.stringify(deferred).includes('api_key'));
 const corrected=changed(d=>{d.summary='The local survey supports a scoped comparison, subject to its sampling limits.';});
 const steps=[result('The original supports this scope.',urls),result(JSON.stringify(corrected)),
  result('VERIFIED\nThe new evidence resolves the objection.',urls,urls,'resp_final')];
 const resumed=await generatePerspective({...base,staged:true,resume:deferred.checkpoint,fetcher:async()=>steps.shift()});
 assert.match(resumed.verification.initialReview,/^HOLD/);
 assert.equal(resumed.verification.providerResponseIds.at(-1),'resp_final');
 assert.equal(resumed.verification.kind,'feature');
 assert.equal(resumed.summary,corrected.summary);
 await assert.rejects(generatePerspective({...base,staged:true,resume:deferred.checkpoint,now:new Date('2026-11-19T03:00:00Z')}),/stale/);
});
test('reserve articles require a dated case and a separate durability review',async()=>{
 const {promise,requests}=run({settings:{staged:true,reserve:true}});
 assert.equal((await promise).verification.kind,'reserve');
 assert.match(requests[2].instructions,/durable case/);
 assert.match(requests[1].instructions,/separate domains/);
});
test('one issuer cannot enter the queue without fresh research and independent corroboration',async()=>{
 const {checkpoint}=await run({settings:{staged:true},addresses:[urls[0],'https://tourism.gov.in/same']}).promise;
 assert.match(checkpoint.validation,/independent publishers/);
 const fixed=changed(d=>{d.sources[1].researchId=3});
 const steps=[result('Original corroboration for 3 districts.',urls),result(JSON.stringify(fixed)),result('VERIFIED\nChecked both.',urls)];
 const reviewed=await generatePerspective({...base,staged:true,resume:checkpoint,fetcher:async()=>steps.shift()});
 assert.deepEqual(reviewed.sources.map(s=>s.url),urls);
 assert.match(reviewed.verification.report,/VERIFIED/);
});

test('a writer timeout keeps research and cannot skip the audit on resumption',async()=>{
 const steps=[result('3 districts.',urls)];
 const {checkpoint}=await generatePerspective({...base,staged:true,fetcher:async()=>{
   if(steps.length)return steps.shift();
   throw new DOMException('timeout','TimeoutError');
 }});
 assert.ok(checkpoint.writeAgain);
 const remaining=[result(JSON.stringify(mockDraft)),result('VERIFIED\nAll original sources checked.',urls)];
 const restored=await generatePerspective({...base,staged:true,resume:checkpoint,fetcher:async()=>remaining.shift()});
 assert.match(restored.verification.report,/^VERIFIED/);
 assert.equal(remaining.length,0);
});

test('quota refusal preserves only the retry classification and delay',async()=>{
 const fetcher=async()=>Response.json({error:{code:'insufficient_quota',message:'sensitive data'}},{status:429,headers:{'Retry-After':'31'}});
 await assert.rejects(generatePerspective({...base,staged:true,fetcher}),e=>{
   assert.deepEqual(e.limit,{reason:'quota',seconds:31});
   assert.ok(!JSON.stringify(e).includes('sensitive data'));
   return true;
 });
});

test('a suggestion cannot replace the assignment, and the reviewer classifies the underlying business independently',async()=>{
 const assignment={practice:'Retail',industry:'Consumer retail',round:1,brief:'Mall lease decisions.'};
 const settings={assignment,staged:true,preferredTopic:'Choose a hotel',practiceOrder:['Hospitality'],audienceInterests:['Hospitality','Retail']};
 await assert.rejects(run({settings}).promise,/outside this publication cycle/);
 const draft=changed(d=>{
   d.selectedCandidate=2;
   d.sections[0].text='The retail survey covers 3 districts.';
   d.sections[1].text='Compare shopping centres on a consistent basis.';
   d.reader.question='Which shops make a useful comparison?';
 });
 const ok=run({settings,draft,verdict:'VERIFIED\nConsumer retail'});
 const article=await ok.promise;
 assert.equal(article.industry,assignment.industry);
 assert.equal(article.verification.industry,assignment.industry);
 assert.equal(JSON.parse(ok.requests[0].input).assignment.industry,'Consumer retail');
 assert.deepEqual(JSON.parse(ok.requests[0].input).audienceInterests,['Retail']);
 assert.match(ok.requests[0].instructions,/Search only within the assigned practice and industry/);
 assert.doesNotMatch(ok.requests[0].instructions,/across multiple practices/);
 const review=JSON.parse(ok.requests[2].input);
 assert.equal(review.assignment,undefined);
 assert.equal(review.topicSuggestion,undefined);
 await assert.rejects(run({settings,draft,verdict:'VERIFIED\nHotels and lodging'}).promise,/Independent review did not confirm/);
 await assert.rejects(run({settings,draft:{...draft,title:'A hotel valuation for a retail investor'}}).promise,/lodging case/);
 await assert.rejects(run({settings:{...settings,resume:{context:{assignment:{...assignment,round:2}}}},draft}).promise,/different editorial assignment/);
});
