// Store the checked exhibit in the same immutable public snapshot as its source notes.
export const diagrams=['bars','sequence','matrix'];
export const symbols=['record','verify','decide','sign','transfer','hotel','guests','meal','bell','door'];
const prose=(s,max)=>typeof s==='string' && s.trim().length>0 && s.length<=max &&
  !/[<>\u0000-\u001f]|https?:\/\/|\*\*|\]\(/iu.test(s);
const canonical=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
const distinct=values=>new Set(values.map(canonical)).size===values.length;
const ids=(arr,count)=>Array.isArray(arr)&&arr.length>0&&arr.length<=count&&
  new Set(arr).size===arr.length&&arr.every(n=>Number.isInteger(n)&&n>0&&n<=count);

export function validComparison(c,count){
  return prose(c?.title,120)&&prose(c.note,340)&&Array.isArray(c.rows)&&c.rows.length>=3&&c.rows.length<=4&&
    c.rows.every(r=>prose(r?.situation,120)&&prose(r.record,160)&&prose(r.decision,220)&&ids(r.sourceIndexes,count))&&
    distinct(c.rows.map(r=>r.situation))&&distinct(c.rows.map(r=>r.decision));
}
export function validReader(r,count) {
  if(!prose(r?.question,155)||!r.question.endsWith('?')||!prose(r.answer,640)||r.answer.length<60||
    !ids(r.references,count)||!Array.isArray(r.checks)||r.checks.length!==3||
    !r.checks.every(s=>prose(s,230)&&s.trim().length>=15)||!distinct(r.checks))return false;
  const f=r.figure;
  if(!diagrams.includes(f?.type)||!prose(f.title,120)||!prose(f.caption,360)||
     !Array.isArray(f.rows)||f.rows.length<2||f.rows.length>5)return false;
  const bars=f.type==='bars';
  if(bars?!prose(f.unit,24)||!/^(?:%|₹|[a-zA-Z]+(?: [a-zA-Z]+){0,2})$/.test(f.unit):f.unit!=='')return false;
  return f.rows.every(row=>prose(row?.label,65)&&prose(row.detail,200)&&
    symbols.includes(row.icon)&&ids(row.sourceIndexes,count)&&
    (bars?typeof row.value==='string'&&/^(?:0|[1-9]\d{0,10})(?:\.\d{1,4})?$/.test(row.value)&&
        (f.unit!=='%'||Number(row.value)<=100):row.value===''))&&
    distinct(f.rows.map(row=>row.label))&&(!bars||f.rows.some(row=>Number(row.value)>0));
}
const numbers=s=>(s.match(/\d[\d,]*(?:\.\d+)?/g)||[]).map(n=>n.replaceAll(',',''));
const boilerplate=/\b(?:delve into|ever[- ]evolving landscape|in today.s (?:dynamic|fast.paced)|game.changer|unlock(?:ing)? the potential|in conclusion|navigate the complexities|as an ai|in this article we|it is important to note|in the realm of|a testament to|transformative journey|paradigm shift)\b/iu;
// Match one entire observation, so 3 rooms cannot substantiate 3% or 13 rooms.
function citedMeasure(note,value,unit){
  const amount=value.replace('.','\\.');
  const measured=unit==='₹'?'₹\\s*'+amount:amount+'\\s*'+unit;
  return new RegExp('(?:^|[^0-9.−-])'+measured+'(?![a-z0-9]|\\.\\d)','iu').test(note.replace(/(\d),(?=\d)/g,'$1'));
}
export function checkReader(draft,sections,research){
  const r=draft.reader;
  if(!validReader(r,draft.sources.length))throw new Error('Editorial hold. Check the decision, three actions, exhibit and source references.');
  const f=r.figure,c=r.comparison;
  if(!validComparison(c,draft.sources.length)||canonical(c.title)===canonical(f.title))
    throw new Error('Editorial hold. Supply an independent comparison supported by the source records.');
  const supported=(text,indexes)=>{
    const allowed=new Set(indexes.flatMap(n=>numbers(draft.sources[n-1].evidence+' '+draft.sources[n-1].date)));
    const seen=new Set(numbers(research));
    if(!numbers(text).every(x=>allowed.has(x)&&seen.has(x)))throw new Error('Editorial hold. An exhibit or reader action contains an unsupported figure.');
  };
  supported(c.title+' '+c.note,c.rows.flatMap(row=>row.sourceIndexes));
  for(const row of c.rows)supported([row.situation,row.record,row.decision].join(' '),row.sourceIndexes);
  supported([r.question,r.answer,...r.checks].join(' '),r.references);
  supported(f.title+' '+f.caption,f.rows.flatMap(row=>row.sourceIndexes));
  for(const row of f.rows){
    supported([row.label,row.detail,row.value].join(' '),row.sourceIndexes);
    if(f.type==='bars'&&!row.sourceIndexes.some(n=>citedMeasure(draft.sources[n-1].evidence,row.value,f.unit)))
      throw new Error('Editorial hold. Chart value or unit missing from the cited source.');
  }
  const writing=[c.title,c.note,...c.rows.flatMap(r=>[r.situation,r.record,r.decision]),draft.title,draft.summary,r.question,r.answer,...r.checks,f.title,f.caption,
    ...f.rows.flatMap(row=>[row.label,row.detail]),...sections.flatMap(s=>[s.heading,s.text])];
  if(!distinct([draft.summary,r.answer,...sections.map(s=>s.heading)])||boilerplate.test(writing.join(' ')))
    throw new Error('Editorial hold. Rewrite repeated or generic language.');
  return r;
}
export function publicationStandard(article){
  const reader=article?.sections?.[0]?.reader;
  if(!validReader(reader,article?.sources?.length||0)||!/^VERIFIED\s*\n/.test(article?.verification?.report||''))
    throw new Error('Editorial hold. The verified reading guide is missing.');
  const count=article.sections.map(s=>s.text).join(' ').trim().split(/\s+/).length;
  const paragraphs=article.sections.flatMap(s=>s.text.split(/\n\s*\n/)).map(x=>x.trim()).filter(Boolean);
  if(count<1000||article.sections.length<5||paragraphs.length<10||!distinct(paragraphs)||
    article.sections.some(s=>s.text.trim().split(/\s+/).length<80)||
    !validComparison(reader.comparison,article.sources.length))
    throw new Error('Editorial hold. Develop the commercial reasoning and its application before release.');
  if(article.title.length>90||article.summary.length>190||!/[.?!][”’"']?$/.test(article.summary))
    throw new Error('Editorial hold. Publish a complete headline and search description.');
}
