import {journalFrames} from './journal-art.mjs';
import {articlePractice} from './customer-experience.mjs';
import {hotel} from './journal/hotel.mjs';
import {lease} from './journal/lease.mjs';
import {airports} from './journal/airports.mjs';
import {occupancy} from './journal/occupancy.mjs';
import {procurement} from './journal/procurement.mjs';
import {validComparison,validReader} from './perspective-standards.mjs';
// Named editorial leadership is separate from personal authorship and individual sign-off.
export const editorialLeads = [
  {name:'Arun Manikonda',slug:'arun-manikonda',image:'/images/arun.jpg'},
  {name:'Pavan Manikonda',slug:'pavan-manikonda',image:'/images/pavan.jpg'},
  {name:'Amit Jhingan',slug:'amit-jhingan',image:'/images/amit.png'},
];
export const leadProfiles = origin => editorialLeads.map(({name,slug})=>({
  '@type':'Person',name,url:origin+'/leadership/'+slug,
}));

// Reading aids for the first five editions. A subsequent CMS revision takes precedence.
const archive = {
  'aahl-s-equity-agreement-is-not-an-airport-hotel-fit-out-budget-3ea0c42d': {
    date:'2026-11-30T03:32:34.743913Z',
    ...airports,
    searchTitle:'Adani airport hotels and the fit-out opportunity for suppliers',
    description:'IHCL named eight airport hotels across four cities. Which projects merit a supplier enquiry, and what should a vendor confirm before quoting?',
    figure:{
      type:'hotels',title:'Where the eight hotels are planned',
      rows:[
        {label:'Ahmedabad',value:'2',detail:'Taj and Vivanta. Both were at an advanced stage of construction.',sourceIndexes:[2]},
        {label:'Mumbai',value:'1',detail:'Taj at Terminal 2 was under construction.',sourceIndexes:[2]},
        {label:'Lucknow',value:'2',detail:'Vivanta and Ginger. IHCL gave no construction stage.',sourceIndexes:[2]},
        {label:'Guwahati',value:'3',detail:'Taj, Gateway and Ginger. IHCL gave no construction stage.',sourceIndexes:[2]},
      ],
      caption:'Each symbol represents one hotel. IHCL described the projects on 26 November 2026. The announcement gives no tender dates or purchase quantities.'
    },
    sourceLabels:['Adani Enterprises · AAHL share subscription agreement','IHCL · Eight hotels across four airport cities'],
  },
  'apeejay-s-94-occupancy-is-not-a-city-benchmark-2a560559': {
    date:'2026-11-18T09:22:54.719988Z',
    ...occupancy,
    searchTitle:'Hotel occupancy benchmarks for a property valuation in India',
    description:'Apeejay and Juniper report different hotel portfolios. Learn how to check which properties and room nights belong in a hotel occupancy forecast.',
    figure:{
      type:'bars',title:'Juniper Hotels sold a larger share of available rooms',unit:'%',
      rows:[
        {label:'July–September 2025',value:'72.3',detail:'Consolidated occupancy',sourceIndexes:[3]},
        {label:'July–September 2026',value:'74.7',detail:'Consolidated occupancy',sourceIndexes:[3]},
      ],
      caption:'Juniper excludes Bengaluru from both periods. The scale runs from zero to full occupancy. Applying either figure to a Bengaluru opening would require separate local evidence.'
    },
    sourceLabels:['Apeejay Surrendra Park Hotels · Q2 FY27 results','Apeejay Surrendra Park Hotels · Investor presentation','Juniper Hotels · Q2 FY27 results'],
  },
  'hospitality-project-brief': {
    previewDate:'2026-11-11T12:12:06.19566Z',
    date:'2026-11-12T22:21:46.984987Z',
    ...hotel,
  },
  'procurement-comparison':{
    previewDate:'2026-11-11T13:33:29.87724Z',
    date:'2026-11-12T22:21:46.984987Z',
    ...procurement,
  },
  'transaction-ready':{
    previewDate:'2026-11-11T12:12:06.19566Z',
    date:'2026-11-12T22:21:46.984987Z',
    ...lease,
  }
};
export function archiveFeature(item) {
  const entry=Object.hasOwn(archive,item?.slug) && archive[item.slug];
  if(!entry)return null;
  const published=Date.parse(item.published_at);
  // The same three founding essays were seeded separately in the preview register.
  if(entry.previewDate && Date.parse(entry.previewDate)===published)return entry;
  return Date.parse(entry.date)===published && (item.version==null || item.version===1) ? entry : null;
}
const themes={hospitality:'verandah',horeca:'porcelain','transaction-advisory':'windows','real-estate':'facade',
  'debt-special-situations':'facade','retail-leasing':'windows',entertainment:'flight'};
export function journalArt(item){
  return archiveFeature(item)?.art||themes[articlePractice(item).id]||'facade';
}
export function presentEdition(item) {
  const art=journalFrames(item);
  if(art)return {...item,public_data:{...item.public_data,image:art[0].src}};
  const feature=archiveFeature(item);
  if(!feature && item?.public_data?.engine!=='perspectives')return item;
  return {...item,...(feature?{title:feature.headline,summary:feature.deck}:{}),
    public_data:{...item.public_data,image:'/images/perspectives/'+journalArt(item)+'.jpg'}};

}
export function archiveSearchText(item) {
  const r=articleFeature(item);
  return [r?.searchTitle,r?.description,r?.series, ...(r?.intro||[]),...articleSections(item).flatMap(sectionText),
    item.title,item.summary,item.body||item.sections?.flat().join(' '),item.category,
    r?.headline,r?.deck,r?.question,r?.answer,r?.exampleTitle,r?.example,r?.figure?.title,r?.figure?.caption,
    ...(r?.checks||[]),...(r?.figure?.rows||[]).flatMap(row=>[row.label,row.detail])].join(' ').toLowerCase();
}
export function articleFeature(item) {
  const r=item?.public_data?.sections?.[0]?.reader;
  return archiveFeature(item) || (validReader(r,item?.public_data?.sources?.length||0)?r:null);
}
const sectionText=s=>[s.heading,s.text,s.after,s.quote,s.caption,s.table?.title,...(s.table?.rows||[]).flat(),s.table?.note,s.comparisonTable?.title,...(s.comparisonTable?.rows||[]).flat(),s.comparisonTable?.note];
export function perspectiveMinutes(item) {
  const r=articleFeature(item);
  const parts=[item.summary,r?.question,r?.answer,...(r?.intro||[]),r?.figure?.caption,
    ...articleSections(item).flatMap(sectionText),...(r?.checks||[]),...(r?.figure?.rows||[]).map(row=>row.detail)];
  const words=parts.filter(Boolean).join(' ').split(/\s+/u).length;
  return Math.max(1,Math.ceil(words/200));
}
export function articleSections(item) {
  const chapters=archiveFeature(item)?.chapters;
  if(chapters)return chapters;
  const source=item.public_data?.sections;
  if(Array.isArray(source)&&source.length&&source.every(s=>typeof s?.heading==='string'&&typeof s.text==='string')){
    const comparison=source[0].reader?.comparison;
    const passages=source.map(({heading,text,sourceIndexes})=>({heading,text,sourceIndexes}));
    if(!validComparison(comparison,item.public_data?.sources?.length||0))return passages;
    const position=Math.floor((source.length-1)/2);
    return passages.map((s,i)=>i!==position?s:{...s,comparisonTable:{
      title:comparison.title,columns:['Situation','Record to inspect','Decision'],note:comparison.note,
      rows:comparison.rows.map(r=>[r.situation,r.record,r.decision]),references:comparison.rows.map(r=>r.sourceIndexes)
    }});
  }
  const sections=[];
  for(const part of String(item.body||'').split(/\n\s*\n/).filter(Boolean)){
    const h=part.match(/^##\s+([^\n]+)(?:\n([\s\S]*))?$/);
    if(h)sections.push({heading:h[1],text:h[2]||''});
    else if(!sections.length)sections.push({heading:'',text:part});
    else sections.at(-1).text+=[sections.at(-1).text?'\n\n':'',part].join('');
  }
  return sections;
}
export function referenceList(item) {
  const sources=item.public_data?.sources?.length?item.public_data.sources:archiveFeature(item)?.reading;
  if(!Array.isArray(sources))return [];
  return sources.flatMap((s,i)=>{
    if(!s?.title||typeof s.title!=='string'||typeof s.url!=='string')return [];
    try{
      const u=new URL(s.url);
      if(u.protocol!=='https:'||u.username||u.password)return [];
      return [{n:i+1,title:archiveFeature(item)?.sourceLabels?.[i]||s.title,url:u.href,date:s.date}];
    }catch{return []}
  });
}
