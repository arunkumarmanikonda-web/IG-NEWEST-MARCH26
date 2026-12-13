import {validReader} from './perspective-standards.mjs';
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
    headline:'When to approach the buyers for Adani’s eight airport hotels',
    deck:'Adani’s equity agreement tells a supplier little about the next order. The construction stage of each of the eight hotels gives a better clue about whom to call.',
    searchTitle:'Adani airport hotels and the fit-out opportunity for suppliers',
    description:'IHCL named eight airport hotels across four cities. Which projects merit a supplier enquiry, and what should a vendor confirm before quoting?',
    question:'Which hotel should a supplier call first?',
    answer:'Start with the package you can still influence. A hotel nearing completion may already have bought its furniture, while the operator may still be choosing linen or tableware. Ask who controls the specification and when that person will close the vendor list.',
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
    exampleTitle:'A call worth making before you cost a sample',
    example:'Take a supplier of guestroom joinery. The project manager confirms that the mock-up room has been signed off, but a contractor has already secured the package. Ask the project manager for an introduction to the contractor. If the contractor has also committed the order, ask about the next hotel and keep the current one out of the sales forecast. A few minutes on the telephone can spare the supplier the expense of preparing samples for an order already placed.',
    checks:['Identify the buyer for the specific package at the named hotel.','Ask for the latest drawing, quantity schedule and sample approval date.','Record the tender stage and next action before entering an expected order value.'],
    references:[2],
    sourceLabels:['Adani Enterprises · AAHL share subscription agreement','IHCL · Eight hotels across four airport cities'],
  },
  'apeejay-s-94-occupancy-is-not-a-city-benchmark-2a560559': {
    date:'2026-11-18T09:22:54.719988Z',
    headline:'What does 94% hotel occupancy tell a buyer?',
    deck:'Apeejay reported 94% occupancy across eight owned hotels. Before applying that figure to a purchase, check which rooms went into the calculation and who booked them.',
    searchTitle:'Hotel occupancy benchmarks for a property valuation in India',
    description:'Apeejay and Juniper report different hotel portfolios. Learn how to check which properties and room nights belong in a hotel occupancy forecast.',
    question:'Which occupancy figure belongs in the acquisition model?',
    answer:'Use a rate built from hotels competing for the same guests in the same months. A city-centre hotel may fill on corporate weekdays while a nearby wedding venue sells out at weekends. Averages can look alike even when the demand that produced them is quite different.',
    figure:{
      type:'bars',title:'Juniper Hotels sold a larger share of available rooms',unit:'%',
      rows:[
        {label:'July–September 2025',value:'72.3',detail:'Consolidated occupancy',sourceIndexes:[3]},
        {label:'July–September 2026',value:'74.7',detail:'Consolidated occupancy',sourceIndexes:[3]},
      ],
      caption:'Juniper excludes Bengaluru from both periods. The scale runs from zero to full occupancy. Applying either figure to a Bengaluru opening would require separate local evidence.'
    },
    exampleTitle:'Why the number of room nights matters',
    example:'Suppose a small hotel sells 90 of its 100 available room nights. A larger neighbour sells 600 of 900. Averaging their occupancy rates gives 78.3%. Across both hotels, guests actually occupied 690 of 1,000 available room nights, or 69%. A buyer using the simple average would carry a sizeable overstatement into the revenue forecast. These figures illustrate the calculation and are independent of the company results above.',
    checks:['Obtain rooms sold and rooms available by hotel and month.','Separate openings, refurbishments and periods with closed floors.','Rebuild occupancy from room nights, then check the room rate earned on the same inventory.'],
    references:[3],sourceLabels:['Apeejay Surrendra Park Hotels · Q2 FY27 results','Apeejay Surrendra Park Hotels · Investor presentation','Juniper Hotels · Q2 FY27 results'],
  },
  'hospitality-project-brief': {
    previewDate:'2026-11-11T12:12:06.19566Z',
    date:'2026-11-12T22:21:46.984987Z',
    headline:'How to write a hotel design brief that works on a busy morning',
    deck:'A wedding departure during breakfast can reveal more about a hotel plan than a quiet walk through the lobby. Try tracing the route of a trolley of used plates.',
    searchTitle:'How to write a hotel design brief for operations and opening',
    description:'Test a hotel design brief against a busy shift. Trace guest and service routes, allocate equipment costs and agree what the operator must accept.',
    question:'Can breakfast service continue while a wedding party checks out?',
    answer:'Put both events on the same plan. Mark where luggage waits, where guests queue and how the kitchen replenishes the buffet. If all three activities rely on one doorway, the brief needs a decision before the architect fixes the walls.',
    figure:{
      type:'routes',title:'Trace a busy morning through the hotel',
      rows:[
        {label:'Guest route',detail:'Arrival, seating and departure'},
        {label:'Service route',detail:'Preparation, replenishment and clearance'}
      ],
      caption:'Illustrative operating sequence. Ask the operator to trace these movements on the actual plan, including the return trip for used crockery.'
    },
    exampleTitle:'What the brief should say about the breakfast room',
    example:'“Provide a buffet” leaves the operating question open. A more useful brief names the peak service period, who replenishes hot food, where clean plates wait and how staff clear used dishes while guests are still arriving. Ask the operator to walk that sequence with the designer. A missing landing counter is inexpensive to draw and difficult to add once the joinery is on order.',
    checks:['Mark the busiest overlap of guest arrivals, meals and housekeeping on one plan.','Give each shared item a budget owner, supply responsibility and decision date.','Ask the operator to sign off a trial service with the intended staff and equipment.'],
  },
  'procurement-comparison':{
    previewDate:'2026-11-11T13:33:29.87724Z',
    date:'2026-11-12T22:21:46.984987Z',
    headline:'How to compare hotel supply quotes when freight changes the price',
    deck:'A restaurant buying dinner plates can pay more per plate and still spend less on the order. Use the calculator to see where the advantage shifts between suppliers.',
    searchTitle:'How to compare hotel supplier quotes and delivered costs',
    description:'Compare two hotel procurement quotes using quantity, unit rate and freight. Try the delivered-cost calculator and check what each supplier has included.',
    question:'Can a higher unit price save money on a hotel order?',
    answer:'Yes. A supplier who includes delivery can beat a lower factory price on a small order. As the quantity rises, the saving per item can overtake the freight charge. Try the same quotations at two different order quantities below.',
    figure:{type:'quotes',title:'Which quote costs less at your order quantity?',
      caption:'Illustrative quotations in rupees before tax. The calculation assumes matching specifications and one delivery per supplier. Enter zero only for a confirmed inclusion.'},
    exampleTitle:'The question to ask about a spare item',
    example:'Consider a restaurant ordering dinner plates. One supplier will replace broken pieces individually. The other accepts repeat orders only by the carton. Ask both for the cost and lead time of replacing a handful of plates six months after opening. Keep that answer beside the opening order. A low initial rate can leave the restaurant buying cartons to replace a few pieces, or holding extra stock in a store it has yet to fit out.',
    checks:['Compare the approved sample and matching product code on both quotations.','Confirm the carton size, minimum repeat order and replacement lead time.','Ask each supplier to price the same delivery point and list every exclusion.'],
  },
  'transaction-ready':{
    previewDate:'2026-11-11T12:12:06.19566Z',
    date:'2026-11-12T22:21:46.984987Z',
    headline:'Selling a leased property? Start with one month’s rent',
    deck:'A gap between rent billed and cash collected can mean a late payment, a disputed charge or a billing error. One invoice can help a buyer tell the difference.',
    searchTitle:'Property sale due diligence and the owner’s rent schedule',
    description:'Prepare a commercial property for due diligence. Reconcile rents to collections, explain timing differences and organise evidence for a buyer.',
    question:'Can a buyer trace one month’s rent from the lease to the bank?',
    answer:'Choose a month with a difference. Follow the signed rent schedule through the invoice, the tenant ledger and the receipt. A buyer learns more from a well-explained shortfall than from a rent roll with no supporting documents.',
    figure:{type:'bridge',title:'Follow a tenant payment across month-end',
      caption:'Illustrative timing example in rupees. The later receipt relates to the same invoice. A different invoice reference would leave the balance open.'},
    exampleTitle:'When a late receipt changes the conversation',
    example:'Suppose the tenant shows a payment in the first week of the next month. Check the remittance advice against the original invoice. A match explains the timing difference. A deduction recorded against a service dispute points to a different question. Ask for the correspondence and any credit note before treating the shortfall as temporary. Keep both the contractual figure and the collection date visible to the buyer.',
    checks:['Match each leased area to the schedule and plan supplied to the buyer.','Reconcile billed rent, receipts and outstanding balances for the same period.','Name the person who can explain each exception and identify the supporting record.'],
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
export function presentEdition(item) {
  const feature=archiveFeature(item);
  return feature ? {...item,title:feature.headline,summary:feature.deck} : item;
}
export function archiveSearchText(item) {
  const r=articleFeature(item);
  return [item.title,item.summary,item.body||item.sections?.flat().join(' '),item.category,
    r?.headline,r?.deck,r?.question,r?.answer,r?.exampleTitle,r?.example,r?.figure?.title,r?.figure?.caption,
    ...(r?.checks||[]),...(r?.figure?.rows||[]).flatMap(row=>[row.label,row.detail])].join(' ').toLowerCase();
}
export function articleFeature(item) {
  const r=item?.public_data?.sections?.[0]?.reader;
  return archiveFeature(item) || (validReader(r,item?.public_data?.sources?.length||0)?r:null);
}
export function perspectiveMinutes(item) {
  const r=articleFeature(item);
  const parts=[item.body,item.summary,r?.question,r?.answer,r?.example,r?.figure?.caption,
    ...(r?.checks||[]),...(r?.figure?.rows||[]).map(row=>row.detail)];
  return Math.max(1,Math.ceil(parts.filter(Boolean).join(' ').split(/\s+/u).length/200));
}
export function articleSections(item) {
  const source=item.public_data?.sections;
  if(Array.isArray(source)&&source.length&&source.every(s=>typeof s?.heading==='string'&&typeof s.text==='string'))
    return source;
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
  const sources=item.public_data?.sources;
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
