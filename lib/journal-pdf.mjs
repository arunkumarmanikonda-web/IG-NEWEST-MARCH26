import {readFile} from 'node:fs/promises';
import {PDFDocument,PDFString,degrees,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {articlePractice} from './customer-experience.mjs';
import {articleSections,archiveFeature,articleFeature,editorialLeads,journalArt,referenceList} from './perspective-editions.mjs';
import {breakfast,times} from './journal/breakfast.mjs';

const W=595.28,H=841.89,L=44,R=W-L,B=778,A=R-L,X=97,C=R-X;
const tone=s=>rgb(...s.match(/../g).map(n=>parseInt(n,16)/255));
const ink=tone('202128'),gold=tone('886119'),light=tone('f3c979'),white=tone('ffffff'),
  muted=tone('53515a'),pale=tone('f7f3eb'),line=tone('d3c6b0');
const date=d=>d&&Number.isFinite(Date.parse(d))?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(d)):'';
const pad=n=>String(n).padStart(2,'0');
const notes=ids=>(ids||[]).map(i=>' ['+i+']').join('');

// Only read local assets from the journal's fixed palette. The request has
// already passed the same access check as the web edition.
export async function createJournalPDF(item,origin){
  const doc=await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const url=origin+'/insights/'+item.slug,reader=articleFeature(item),edition=archiveFeature(item);
  const sections=articleSections(item),refs=referenceList(item),topic=articlePractice(item).label;
  const [roman,italic,sans,bold,rupee]=await Promise.all([
    ...['Serif-Regular','Serif-Italic','Sans-Regular','Sans-Bold'].map(f=>'assets/fonts/briefs/Liberation'+f+'.ttf'),
    'assets/fonts/IG-Card.ttf'
  ].map(async path=>doc.embedFont(await readFile(path),{subset:true})));
  const [jacket,mark,qr]=await Promise.all([
    readFile('public/images/perspectives/'+journalArt(item)+'.jpg').then(b=>doc.embedJpg(b)),
    sharp('public/logo-white.png').resize(520).png().toBuffer().then(b=>doc.embedPng(b)),
    QRCode.toBuffer(url,{margin:2,width:360}).then(b=>doc.embedPng(b))
  ]);
  doc.setTitle(item.title+' | India Gully Perspectives');
  doc.setLanguage('en-IN');
  doc.setSubject(item.summary||topic);
  doc.setAuthor('India Gully');
  doc.setCreator('India Gully Perspectives');
  doc.setProducer('India Gully');
  let page,y;
  function rect(x,top,width,height,color=ink){page.drawRectangle({x,y:H-top-height,width,height,color})}
  function rule(top,x=L,w=A,color=line,h=.65){rect(x,top,w,h,color)}
  function picture(img,x,top,width,height){page.drawImage(img,{x,y:H-top-height,width,height})}
  function link(href,x,top,w,h){
    const a=doc.context.obj({Type:'Annot',Subtype:'Link',Rect:[x,H-top-h,x+w,H-top],Border:[0,0,0],
      A:{Type:'Action',S:'URI',URI:PDFString.of(href)}});
    page.node.addAnnot(doc.context.register(a));
  }
  const clean=t=>String(t??'').replace(/\s+/gu,' ').trim();
  const runs=(t,font)=>String(t).split(/(₹)/).filter(Boolean).map(part=>[part,part==='₹'?rupee:font]);
  function width(t,font,size){return runs(t,font).reduce((n,[s,f])=>n+f.widthOfTextAtSize(s,size),0)}
  function text(t,x,top,font=roman,size=13,color=ink,align='left'){
    if(align!=='left')x-=width(t,font,size)/(align==='right'?1:2);
    for(const [s,f] of runs(t,font)){
      page.drawText(s,{x,y:H-top-size*.85,font:f,size,color});
      x+=f.widthOfTextAtSize(s,size);
    }
  }
  function wrap(t,w,font,size){
    const lines=[];
    let row='',used=0;
    const sp=width(' ',font,size);
    for(let word of clean(t).split(' ')){
      let len=width(word,font,size);
      if(row&&used+sp+len>w){lines.push(row);row='';used=0}
      if(len>w){
        let part='';
        for(const ch of word){
          if(part&&width(part+ch,font,size)>w){lines.push(part);part=''}
          part+=ch;
        }
        word=part;len=width(part,font,size);
      }
      used+=len+(row?sp:0);
      row+=(row?' ':'')+word;
    }
    if(row)lines.push(row);
    return lines;
  }
  function lines(block,x,top,font,size,leading,color=ink){
    block.forEach((t,i)=>text(t,x,top+i*leading,font,size,color));
    return top+leading*block.length;
  }
  function label(t,x,top,color=gold){text(t.toUpperCase(),x,top,bold,8.4,color)}
  function sheet(){
    page=doc.addPage([W,H]);
    text('Perspectives',L,25,italic,18);
    text(topic.toUpperCase(),R,32,bold,8.1,gold,'right');
    rule(55,L,A,ink,1);
    rule(794);
    text('INDIA GULLY',L,806,bold,8.4);
    text('indiagully.com   ·   Perspectives',W/2,805,sans,9,muted,'center');
    link(url,W/2-70,800,140,21);
    text(pad(doc.getPageCount()),R,801,roman,15,gold,'right');
    y=78;
  }
  function ensure(h){if(y+h>B)sheet()}
  function paragraph(t,font=roman,size=13.4,leading=19.3,color=ink,x=X,w=C){
    const block=wrap(t,w,font,size);
    while(block.length){
      ensure(Math.min(3,block.length)*leading);
      let take=Math.min(block.length,Math.floor((B-y)/leading));
      if(take===block.length-1&&take>2)take--;
      y=lines(block.splice(0,take),x,y,font,size,leading,color);
      if(block.length)sheet();
    }
    y+=12;
  }
  function heading(title,n,keep=85){
    const block=wrap(title,C,roman,25);
    ensure(35+block.length*28+keep);
    if(y>78)y+=12;
    rule(y,L,31,gold,1.5);rule(y,X,C);
    if(n)text(pad(n),L,y+11,italic,20,gold);
    y=lines(block,X,y+9,roman,25,28)+11;
  }
  function highlight(t){
    const big=t.length>280?16.8:19,step=big+5;
    const block=wrap(t,C-38,italic,big);
    ensure(49+block.length*step);
    rect(X,y+4,2,block.length*step+14,gold);
    y=lines(block,X+20,y+10,italic,big,step,gold)+27;
  }

  // Front cover
  page=doc.addPage([W,H]);
  rect(0,0,W,H);
  for(const x of [22,W-22])rect(x,22,.6,H-44,light);
  for(const t of [22,H-22])rule(t,22,W-44,light,.6);
  text('Perspectives',L-2,32,roman,57,white);
  picture(mark,R-121,50,121,121*mark.height/mark.width);
  label(topic,L,106,light);
  text(date(item.published_at).toUpperCase(),R,106,bold,8.4,white,'right');
  picture(jacket,L,131,A,A);
  rule(131,L,A,light);rule(131+A,L,A,light);
  label(edition?.series||'The practice journal',L,659,light);
  let titleSize=39,headline;
  do{headline=wrap(item.title,A,roman,titleSize);if(headline.length*titleSize*1.06<=116)break;titleSize-=1}while(titleSize>10);
  lines(headline,L,683,roman,titleSize,titleSize*1.06,white);
  link(url,22,22,W-44,H-44);

  sheet();
  label('Editorial leadership',L,y);
  text(editorialLeads.map(e=>e.name).join('    ·    '),L,y+17,sans,10);
  if(edition){
    text('Expanded edition',R,y,italic,12,gold,'right');
    text('13 December 2026',R,y+17,sans,9,muted,'right');
  }
  y+=48;rule(y);y+=22;
  if(item.summary)paragraph(item.summary,italic,21.5,27,gold,L,A);
  if(reader){
    heading(reader.question);
    paragraph(reader.answer+notes(reader.references));
    for(const para of reader.intro||[])paragraph(para);
  }

  function table(t){
    const fractions=t.columns.length===4?[.40,.17,.20,.23]:t.columns.length===2?[.32,.68]:
      t.columns[1]==='A'||t.columns[1]==='Original'?[.48,.26,.26]:[.27,.33,.40];
    const widths=fractions.map(f=>f*A);
    const rows=[t.columns,...t.rows].map((cells,i)=>{
      const blocks=cells.map((cell,j)=>wrap(cell+(i&&j===cells.length-1?notes(t.references?.[i-1]):''),widths[j]-18,i&&j?sans:bold,10.1));
      return {blocks,h:Math.max(...blocks.map(b=>b.length))*13.5+15};
    });
    const title=wrap(t.title,A,roman,19),note=wrap(t.note,A,sans,9.3);
    const th=title.length*23+31,foot=note.length*12.5+16;
    const height=rows.reduce((s,r)=>s+r.h,th+foot);
    ensure(height<=B-78?height:th+rows[0].h+rows[1].h);
    label('Working papers',L,y+2);
    y=lines(title,L,y+18,roman,19,23)+10;
    function drawRow({blocks,h},i){
      if(i===0||i%2)rect(L,y,A,h,i?pale:ink);
      let x=L;
      blocks.forEach((b,j)=>{lines(b,x+9,y+7,i&&j?sans:bold,10.1,13.5,i?ink:white);x+=widths[j]});
      y+=h;rule(y);
    }
    rows.forEach((row,i)=>{
      if(i&&y+row.h+(i===rows.length-1?foot:0)>B){sheet();drawRow(rows[0],0)}
      drawRow(row,i);
    });
    y=lines(note,L,y+9,sans,9.3,12.5,muted)+21;
  }
  async function plans(f){
    sheet();
    label('Design study     /     Circulation',L,y);
    text(f.title,L,y+17,roman,25);y+=62;
    ['Guests','Fresh food','Used dishes','Baggage'].forEach((v,i)=>{
      const x=L+i*132;
      rule(y+5,x,19,tone(['8b5f09','2b3944','a3412a','5b5877'][i]),2.5);
      text(v,x+25,y,sans,9.5);
    });
    y+=27;
    for(const [key,title,desc] of [
      ['a','A shared threshold','The host, the breakfast queue and the waiter returning used crockery all need the same opening. Luggage passes behind the queue.'],
      ['b','Separate routes','Two openings behind the buffet shorten the staff routes. Baggage leaves directly from the bay. The host can see the waiting area.']
    ]){
      const drawing=await doc.embedPng(await sharp('assets/journal/plan-'+key+'.svg').png().toBuffer());
      picture(drawing,L,y,348,250);
      // Keep plan labels searchable and independent of server font availability.
      const scale=348/646;
      for(const [label,cx,cy,size=9.1] of [
        ['Breakfast buffet',318,149],['Dining room',341,354],['Pass',480,31],['Wash-up',579,31],
        key==='a'?['Host',96,239]:['Host',164,171],['T E R R A C E',372,432,7.2]
      ])text(label,L+cx*scale,y+cy*scale-.85*size,bold,size,ink,'center');
      page.drawText('Lobby',{x:L+46*scale,y:H-y-230*scale-width('Lobby',bold,9.1)/2,
        rotate:degrees(90),font:bold,size:9.1,color:ink});
      const x=L+365;
      rule(y,x,R-x,gold);
      label('Plan '+key,x,y+12);
      const top=lines(wrap(title,R-x,roman,18),x,y+34,roman,18,21);
      lines(wrap(desc,R-x,sans,10.5),x,top+11,sans,10.5,15,muted);
      y+=268;
    }
    paragraph(f.caption,sans,9.8,14,muted,L,A);
    sheet();
  }
  function capacity(){
    const a=breakfast(),b=breakfast(45,16);
    ensure(285);
    label('Operating study     /     45-minute table cycle',L,y);
    text('When 96 seats fall short',L,y+17,roman,22);
    text('Original arrivals',L+19,y+55,sans,10);rule(y+58,L,12,ink,5);
    text('16 guests arrive at 7.45 instead of 8.30',L+158,y+55,sans,10);rule(y+58,L+139,12,gold,5);
    const base=y+214,unit=(A-35)/9;
    for(const n of [0,48,96,120]){
      rule(base-n,L+29,A-29,n===96?gold:line);
      text(String(n),L+20,base-n-4,sans,9,n===96?gold:muted,'right');
    }
    times.forEach((t,i)=>{
      const mid=L+29+unit*(i+.5);
      [a,b].forEach(({demand},j)=>{
        const x=mid+(j?1:-16),v=demand[i];
        rect(x,base-v,15,v,j?gold:ink);
        text(String(v),x+7.5,base-v+(v>=84?5:-11),bold,8,v>=84?white:j?gold:ink,'center');
      });
      text(t,mid,base+8,sans,9,muted,'center');
    });
    y+=245;
    paragraph('Concurrent demand peaks at '+a.peak+' seats in the original schedule and '+b.peak+' after the change. The gold rule marks the 96 seats available. Both schedules serve the same '+a.arrivals.reduce((s,v)=>s+v,0)+' guests. Try other timings in the online edition.',sans,10,14,muted,L,A);
    link(url+'#section-1',L,y-58,A,50);
  }
  function exhibit(f){
    const numeric=['hotels','bars'].includes(f.type);
    const max=f.unit==='%'?100:Math.max(1e-9,...(f.rows||[]).map(r=>Number(r.value)));
    const title=wrap(f.title,A,roman,21),caption=wrap(f.caption,A,sans,9.8);
    const rows=(f.rows||[]).map(r=>{
      const v=f.unit==='₹'?'₹'+r.value:r.value+(f.unit==='%'?'%':f.unit?' '+f.unit:'');
      const name=wrap(r.label,numeric?225:A-50,bold,11);
      const detail=wrap(r.detail+notes(r.sourceIndexes),numeric?225:A-50,sans,10);
      return {name,detail,v,len:Number(r.value)/max,h:Math.max(53,name.length*14+detail.length*13+23)};
    });
    const intro=title.length*24+34,foot=caption.length*13.5+24;
    const h=rows.length?rows.reduce((s,r)=>s+r.h,0):116;
    ensure(Math.min(700,intro+h+foot));
    label(numeric?'The evidence':rows.length?'Decision guide':'Worked example',L,y);
    y=lines(title,L,y+16,roman,21,24)+13;
    if(!rows.length){
      rect(L,y,A,h,ink);
      if(f.type==='quotes'){
        [['A','₹250 × 100   +   ₹3,500 freight','₹28,500'],['B','₹275 × 100   ·   delivery included','₹27,500']].forEach(([name,formula,total],i)=>{
          const t=y+13+i*34;
          text(name,L+18,t,italic,18,light);text(formula,L+58,t+3,sans,12,white);
          text(total,R-18,t,roman,18,white,'right');
        });
        rule(y+80,L+18,A-36,gold);
        text('The two offers meet at 140 plates. Above that quantity, A costs less for one delivery.',L+18,y+90,sans,10.5,light);
      }else{
        text('March rent invoiced',L+18,y+15,sans,12,white);text('₹10 lakh',R-18,y+10,roman,20,white,'right');
        rect(L+18,y+46,(A-36)*.8,17,light);rect(L+20+(A-36)*.8,y+46,(A-36)*.2-2,17,white);
        text('₹8 lakh',L+18,y+70,roman,17,light);text('₹2 lakh',R-18,y+70,roman,17,white,'right');
        text('Received in March',L+18,y+93,sans,10,white);text('Matched to the April receipt',R-18,y+93,sans,10,white,'right');
      }
      y+=h;
    }
    rows.forEach((r,i)=>{
      ensure(r.h+(i===rows.length-1?foot:0));
      rule(y);
      const x=numeric?L:L+44;
      if(!numeric)text(pad(i+1),L,y+9,italic,18,gold);
      const mid=lines(r.name,x,y+9,bold,11,14);
      lines(r.detail,x,mid+3,sans,10,13,muted);
      if(numeric){
        const t=y+r.h/2;
        rect(R-245,t+5,245,6,line);
        if(r.len)rect(R-245,t+5,245*r.len,6,i===rows.length-1?gold:ink);
        text(r.v,R,t-14,bold,11,ink,'right');
      }
      y+=r.h;
    });
    if(rows.length)rule(y);
    y=lines(caption,L,y+10,sans,9.8,13.5,muted)+20;
  }

  const figure=reader?.figure;
  if(figure?.type==='plan')await plans(figure);
  else if(figure)exhibit(figure.type==='hotels'?{...figure,caption:figure.caption.replace('Each symbol represents one hotel. ','')}:figure);
  if(figure?.type==='hotels'){
    y+=15;rule(y);label('In this edition',L,y+16);y+=47;
    for(const [i,s] of sections.entries()){
      text(pad(i+1),L,y,italic,16,gold);
      text(s.heading,X,y,roman,16);
      link(url+'#section-'+i,L,y-4,A,23);
      y+=35;
    }
  }
  for(const [i,s] of sections.entries()){
    // The inaugural essays have page-sized chapters with a plate or pull quote.
    if(edition && y>78 && !(figure.type==='plan'&&i===6))sheet();
    const setting=s.insert==='capacity'?[12.2,16.9]:s.table||s.image?[13,18.4]:s.quote?[13.4,19.3]:[14.5,21];
    if(s.heading)heading(s.heading,i+1);
    const blocks=s.text.split(/\n\s*\n/).filter(Boolean);
    blocks.forEach((p,j)=>paragraph(p+(j===blocks.length-1?notes(s.sourceIndexes):''),roman,...(edition?setting:[])));
    if(s.comparisonTable)table(s.comparisonTable);
    if(s.quote)highlight(s.quote);
    if(s.after)paragraph(s.after,roman,12.6,17);
    if(s.pull)highlight(s.pull);
    if(s.insert==='capacity')capacity();
    if(s.image==='/images/dining.jpg'){
      const img=await doc.embedJpg(await sharp('public/images/dining.jpg').resize(1350,510).jpeg({quality:90}).toBuffer());
      const caption=wrap(s.caption,A,sans,9.8);
      ensure(208+caption.length*13.5);
      picture(img,L,y,A,192);
      y=lines(caption,L,y+201,sans,9.8,13.5,muted)+24;
    }
    if(s.table)table(s.table);
  }

  if(edition&&y<B-164){
    const plate=await doc.embedJpg(await sharp('public/images/perspectives/'+journalArt(item)+'.jpg')
      .resize(1200,320,{position:'centre'}).jpeg({quality:92}).toBuffer());
    picture(plate,L,B-135,A,135);
    rule(B-136,L,A,gold,1);
    y=B;
  }
  const checks=(reader?.checks||[]).map(t=>wrap(t,C,roman,14.4));
  const sources=refs.map(s=>({...s,block:wrap(s.title+(date(s.date)?'   ·   '+date(s.date):''),C,sans,10.4)}));
  const checkSize=checks.reduce((n,b)=>n+b.length*20+25,0);
  const sourceSize=sources.reduce((n,s)=>n+s.block.length*15+15,0);
  ensure(Math.min(700,(checks.length?70+checkSize:0)+(sources.length?68+sourceSize:0)+126));
  if(checks.length){
    heading(reader.actionsTitle||'Practical checklist',null,Math.min(540,checkSize));
    for(const [i,block] of checks.entries()){
      ensure(block.length*20+24);
      text(pad(i+1),L,y+3,italic,17,gold);
      y=lines(block,X,y+5,roman,14.4,20)+13;
      rule(y);y+=7;
    }
  }
  if(sources.length){
    heading('Sources and further reading',null,Math.min(515,sourceSize));
    for(const s of sources){
      ensure(s.block.length*15+15);
      text('['+s.n+']',L,y,bold,10,gold);
      link(s.url,L,y-4,A,s.block.length*15+8);
      y=lines(s.block,X,y,sans,10.4,15,gold)+15;
    }
  }
  ensure(114);
  if(checks.length && y<B-211){
    label('Notes',L,y+15);
    for(let k=y+52;k<B-131;k+=27)rule(k);
  }
  y=B-108;
  rect(L,y,A,108,ink);picture(jacket,L,y,108,108);
  label('India Gully     /     Perspectives',L+127,y+17,light);
  text('Read the online edition',L+127,y+38,roman,21,white);
  text('Open the feature',L+127,y+77,sans,10,white);
  text('Contact the practice',L+244,y+77,sans,10,light);
  link(url,L,y,A,67);link(url,L,y+67,234,41);link(origin+'/contact',L+234,y+67,155,41);
  picture(qr,R-92,y+16,76,76);link(url,R-92,y+67,76,25);
  return doc.save();
}
