import {checkedFiles} from './journal-files.mjs';
import {journalFrames} from './journal-art.mjs';
import {readFile} from 'node:fs/promises';
import {PDFDocument,PDFString,degrees,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import sharp from 'sharp';
import QRCode from 'qrcode';
import {articlePractice} from './customer-experience.mjs';
import {articleSections,archiveFeature,articleFeature,editorialLeads,journalArt,referenceList} from './perspective-editions.mjs';
import {breakfast,times} from './journal/breakfast.mjs';

import {plates} from './journal-plates.mjs';
const W=595.28,H=841.89,L=40,R=W-L,B=787,A=R-L,G=20,C=(A-G)/2;
const TOP=64,room=B-TOP;
const tone=s=>rgb(...s.match(/../g).map(n=>parseInt(n,16)/255));
const ink=tone('102b3b'),gold=tone('906f38'),light=tone('e5ce98'),white=tone('ffffff'),
  muted=tone('56656b'),pale=tone('f4f2ec'),line=tone('c5b182');
const body=tone('28363d'),grey=tone('e1e6e6'),bar=tone('a47e41'),navy=tone('071f2d');
const date=d=>d&&Number.isFinite(Date.parse(d))?new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(d)):'';
const pad=n=>String(n).padStart(2,'0');
const notes=ids=>(ids||[]).map(i=>' ['+i+']').join('');

// Only read local assets from the journal's fixed palette. The request has
// already passed the same access check as the web edition.
export async function createJournalPDF(item,origin,images){
  const frames=journalFrames(item),files=checkedFiles(item,images);
  const doc=await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const url=origin+'/insights/'+item.slug,reader=articleFeature(item),edition=archiveFeature(item);
  const sections=articleSections(item),refs=referenceList(item),topic=articlePractice(item).label;
  const [roman,italic,sans,bold,rupee]=await Promise.all([
    ...['Serif-Regular','Serif-Italic','Sans-Regular','Sans-Bold'].map(f=>'assets/fonts/briefs/Liberation'+f+'.ttf'),
    'assets/fonts/IG-Card.ttf'
  ].map(async path=>doc.embedFont(await readFile(path),{subset:true})));
  const art=journalArt(item),plate=edition&&plates[art];
  const local=name=>'public/images/perspectives/press-'+name+'.jpg';
  const [jacket,mark,dark,qr]=await Promise.all([
    files?doc.embedJpg(files[0]):readFile(local(art)).then(b=>doc.embedJpg(b)),
    sharp('public/logo-white.png').resize(520).png().toBuffer().then(b=>doc.embedPng(b)),
    sharp('public/logo-dark.png').resize(460).png().toBuffer().then(b=>doc.embedPng(b)),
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
  const label=(t,x,top,color=gold,size=7.7)=>text(t.toUpperCase(),x,top,bold,size,color);
  function frame(color,thickness){
    for(const x of [21,W-21])rect(x,21,thickness,H-42,color);
    for(const t of [21,H-21])rule(t,21,W-42,color,thickness);
  }
  function sheet(){
    page=doc.addPage([W,H]);
    frame(line,.62);
    picture(dark,L,25,91,91*dark.height/dark.width);
    text('PERSPECTIVES   /   '+topic.toUpperCase(),R,39,sans,7.1,ink,'right');
    rule(52);rule(799);
    label('India Gully',L,806,ink,6.9);
    text(['PERSPECTIVES',date(item.published_at).toUpperCase(),'INDIAGULLY.COM'].filter(Boolean).join('    |    '),W/2,806,bold,6.9,ink,'center');
    link(url,W/2-130,800,260,18);
    text(String(doc.getPageCount()),R,804,sans,9.5,ink,'right');
    y=TOP;
  }
  // The full-bleed frontispiece uses the same inset and optical margins as the inside leaves.
  page=doc.addPage([W,H]);
  picture(jacket,0,0,W,H);
  for(let i=0;i<240;i++){
    const t=i/239;
    const opacity=.48*Math.pow(1-Math.min(1,t/.23),1.6)+.86*Math.pow(Math.min(1,Math.max(0,(t-.43)/.51)),.88);
    if(opacity)page.drawRectangle({x:0,y:H-(i+1)*H/240,width:W,height:H/240+.1,color:navy,opacity});
  }
  frame(light,1.05);
  picture(mark,L,34,170,170*mark.height/mark.width);
  text('P E R S P E C T I V E S',R,44,bold,9,white,'right');
  const series=(edition?.series||'Practice journal').toUpperCase();
  const sw=width(series,bold,7.6)+18;
  rect(R-sw,73,sw,17,ink);text(series,R-9,78,bold,7.6,white,'right');
  let size=35,headline=plate?.title||wrap(item.title,A-8,roman,size);
  while((headline.length*size*1.13>182||headline.some(row=>width(row,roman,size)>A-8))&&size>12){
    size--;headline=plate?.title||wrap(item.title,A-8,roman,size);
  }
  const start=681-headline.length*size*1.13;
  label(topic,L,start-33,light,9.3);
  lines(headline,L-1,start,roman,size,size*1.13,white);
  rule(712,L,35,light,1);
  label([date(item.published_at),'India Gully Perspectives'].filter(Boolean).join('     /     '),L,734,white,8);
  if(frames)lines(wrap('Cover illustration   /   '+frames[0].caption,A,sans,8.35),L,765,sans,8.35,11,light);
  link(url,22,22,W-44,H-44);

  // Measure the complete element before placing it. Only long-form copy or
  // a table with repeated headings can break across leaves.
  const part=(h,draw)=>({h,draw});
  const height=bs=>bs.reduce((sum,b)=>sum+b.h,0);
  function spread(...all){
    const pending=all.flat().filter(Boolean);
    while(pending.length){
      const group=[];
      let used=0;
      while(pending.length && used+pending[0].h+group.length*10<=room){
        const b=pending.shift();group.push(b);used+=b.h;
      }
      if(!group.length)throw new Error('Oversize journal block');
      while(group.at(-1)?.keep&&group.length>1){const b=group.pop();pending.unshift(b);used-=b.h}
      sheet();
      const gap=group.length>1?Math.min(23,(room-used)/(group.length-1)):0;
      for(const b of group){b.draw(y);y+=b.h+gap}
    }
  }
  function title(k,t,fs=22){
    const data=wrap(t,A,roman,fs),lh=fs*1.13;
    return {...part(data.length*lh+18,top=>{
      label(k,L,top);
      lines(data,L,top+17,roman,fs,lh);
    }),keep:true};
  }
  function blurb(t,fs=10.7){
    if(!t)return null;
    const data=wrap(t,A,sans,fs);
    return part(data.length*fs*1.37,top=>lines(data,L,top,sans,fs,fs*1.37,muted));
  }
  function paragraphLine(t,x,top,w,fs,justify){
    const words=t.split(' '),extra=(w-width(t,sans,fs))/(words.length-1);
    if(!justify||words.length<4||extra>fs*.46||extra<.04){text(t,x,top,sans,fs,body);return}
    const space=width(' ',sans,fs)+extra;
    for(const word of words){text(word,x,top,sans,fs,body);x+=width(word,sans,fs)+space}
  }
  function columns(t,fs=10.15){
    const lh=fs*1.413,ps=lh*.54;
    const data=String(t||'').split(/\n\s*\n/).filter(Boolean).flatMap(p=>{
      const rows=wrap(p,C,sans,fs);
      // Avoid a stranded final word, particularly just before a source marker.
      if(rows.length>1 && width(rows.at(-1),sans,fs)<C*.22){
        const before=rows.at(-2).split(' ');
        while(before.length>3 && width(rows.at(-1),sans,fs)<C*.26){
          const next=before.at(-1)+' '+rows.at(-1);
          if(width(next,sans,fs)>C)break;
          before.pop();rows[rows.length-1]=next;
        }
        rows[rows.length-2]=before.join(' ');
      }
      return rows.map((s,i)=>({s,first:i===0,last:i===rows.length-1}));
    });
    if(!data.length)return [];
    if(data.length<=4)return [blurb(t,fs)];
    const blocks=[];
    const measure=rows=>rows.length*lh+rows.slice(1).filter(r=>r.first).length*ps;
    while(data.length){
      const rows=data.splice(0,Math.min(data.length,frames?42:60));
      let best=Infinity,split=1;
      for(let i=1;i<rows.length;i++){
        const left=rows.slice(0,i),right=rows.slice(i);
        const widow=(left.at(-1).first&&!left.at(-1).last)||(right[0].last&&!right[0].first);
        const weight=Math.abs(measure(left)-measure(right))+(widow?lh*4:0)+(right[0].first?0:lh);
        if(weight<best){best=weight;split=i}
      }
      const sides=[rows.slice(0,split),rows.slice(split)];
      blocks.push(part(Math.max(...sides.map(measure)),top=>{
        sides.forEach((side,j)=>{
          let yy=top;
          side.forEach((r,i)=>{
            if(i&&r.first)yy+=ps;
            paragraphLine(r.s,L+j*(C+G),yy,C,fs,!r.last);yy+=lh;
          });
        });
      }));
    }
    return blocks;
  }
  function stats(items){
    const w=A/items.length;
    const entries=items.map(([v,t])=>({v,rows:wrap(t,w-21,sans,8)}));
    const h=42+Math.max(...entries.map(d=>d.rows.length))*10.5;
    return part(h,top=>{
      rect(L,top,A,h,pale);
      entries.forEach(({v,rows},i)=>{
        const x=L+i*w;
        if(i)rect(x,top+9,.55,h-18,line);
        let fs=22;
        while(width(v,roman,fs)>w-21&&fs>10)fs--;
        text(v,x+10,top+6,roman,fs);
        lines(rows,x+10,top+34,sans,8,10.5,muted);
      });
    });
  }
  async function photograph(key,h,caption,position='centre'){
    const src=key==='dining'?'public/images/dining.jpg':key==='city'?'public/images/city.jpg':local(key);
    const image=sharp(src);
    if(key==='verandah' && h===139)image.extract({left:0,top:357,width:524,height:183});
    const photo=await doc.embedJpg(await image.resize(1280,Math.round(1280*h/A),{position}).jpeg({quality:91}).toBuffer());
    const rows=wrap(caption,A,sans,7.65);
    return part(h+5+rows.length*10,top=>{
      picture(photo,L,top,A,h);
      lines(rows,L,top+h+5,sans,7.65,10,muted);
    });
  }
  async function articleImage(slot){
    const img=await doc.embedJpg(files[slot]);
    const rows=wrap(frames[slot].caption+'   /   Editorial illustration',A,sans,8);
    const hi=A*img.height/img.width;
    return part(hi+7+rows.length*10.5,top=>{
      picture(img,L,top,A,hi);
      lines(rows,L,top+6+hi,sans,8,10.5,muted);
    });
  }
  function assessment(k,t){
    if(!t)return null;
    const fs=t.length>300?12.2:t.length>160?13.4:15;
    const rows=wrap(t,A-35,roman,fs),h=rows.length*(fs*1.24)+43;
    return part(h,top=>{
      rect(L,top,A,h,pale);rect(L,top,2.2,h,bar);
      label(k,L+15,top+10,gold,7.4);
      lines(rows,L+15,top+26,roman,fs,fs*1.24);
    });
  }
  function sequence(steps,caption='',ordered=true){
    const w=(A-2*G)/3;
    const rows=steps.map(([a,b])=>({head:wrap(a,w,bold,9.8),body:wrap(b,w,sans,9.1)}));
    const ht=Math.max(...rows.map(r=>r.head.length))*12;
    const h=ht+Math.max(...rows.map(r=>r.body.length))*12+49+(caption?15:0);
    return part(h,top=>{
      if(caption){label(caption,L,top);top+=15}
      rows.forEach((r,i)=>{
        const x=L+i*(w+G);
        text(pad(i+1),x,top,roman,24,bar);
        rule(top+14,x+40,w-44,line,.55);
        if(ordered&&i<2)for(const dy of [-2.5,2.5])page.drawLine({start:{x:x+w-9,y:H-top-14+dy},end:{x:x+w-4,y:H-top-14},thickness:.75,color:bar});
        lines(r.head,x,top+31,bold,9.8,12);
        lines(r.body,x,top+42+ht,sans,9.1,12,muted);
      });
    });
  }
  let tableNo=0,figNo=0;
  function table(t){
    if(!t)return null;
    const n=pad(++tableNo);
    const fractions=t.columns.length===4?[.4,.18,.2,.22]:t.columns.length===2?[.33,.67]:
      ['A','Original'].includes(t.columns[1])?[.46,.27,.27]:[.254,.326,.42];
    const sizes=fractions.map(f=>A*f);
    const rows=[t.columns,...t.rows].map((row,i)=>{
      const data=row.map((cell,j)=>wrap(String(cell)+(i&&j===row.length-1?notes(t.references?.[i-1]):''),sizes[j]-14,i?sans:bold,8.85));
      return {data,h:Math.max(...data.map(a=>a.length))*11.45+11};
    });
    const th=wrap('Table '+n+'     '+t.title,A,sans,8.5),ft=wrap(t.note,A,sans,7.8);
    const head=th.length*11.5+6,foot=ft.length*10.1+7;
    const groups=[];
    for(let i=1;i<rows.length;){
      const subset=[rows[0]];
      while(i<rows.length && (subset.length===1||height(subset)+rows[i].h+head+foot<=560))subset.push(rows[i++]);
      const final=i===rows.length;
      groups.push(part(head+height(subset)+(final?foot:0),top=>{
        lines(th,L,top,sans,8.5,11.5,muted);top+=head;
        subset.forEach(({data,h},j)=>{
          rect(L,top,A,h,j===0?ink:j%2?white:tone('f2f4f4'));
          let x=L;
          data.forEach((a,k)=>{
            if(k)rect(x,top,.4,h,j?grey:muted);
            lines(a,x+7,top+5.5,j?sans:bold,8.85,11.45,j?ink:white);
            x+=sizes[k];
          });
          top+=h;rule(top,L,A,grey,.45);
        });
        if(final)lines(ft,L,top+6,sans,7.8,10.1,muted);
      }));
    }
    return groups;
  }
  function graphic(f){
    const n=pad(++figNo);
    const names=wrap('Figure '+n+'     '+f.title,A,sans,8.65);
    const caption=wrap(f.caption,A,sans,7.9);
    const head=names.length*11+9,foot=caption.length*10.5+9;
    const bars=['hotels','bars'].includes(f.type);
    const max=f.unit==='%'?100:Math.max(1e-9,...(f.rows||[]).map(r=>Number(r.value)));
    const rows=(f.rows||[]).map(r=>{
      const number=(f.unit==='₹'?'₹':'')+r.value+(f.unit==='%'?'%':f.unit&&f.unit!=='₹'?' '+f.unit:'');
      const name=wrap(r.label,bars?106:141,bold,9);
      const detail=wrap(r.detail+notes(r.sourceIndexes),bars?205:A-186,sans,8.4);
      const value=wrap(number,57,bold,8.6);
      return {name,detail,value,fraction:Number(r.value)/max,h:Math.max(25,Math.max(name.length,detail.length,value.length)*11+9)};
    });
    const h=rows.length?height(rows):98;
    return part(head+h+foot,top=>{
      lines(names,L,top,sans,8.65,11,muted);top+=head;
      if(!rows.length){
        rect(L,top,A,h,pale);
        if(f.type==='quotes'){
          [['A','₹250 × 100   +   ₹3,500 freight','₹28,500'],['B','₹275 × 100   ·   delivery included','₹27,500']].forEach(([a,b,c],i)=>{
            const t=top+10+i*28;
            text(a,L+14,t,roman,15,gold);
            text(b,L+43,t+3,sans,10,ink);
            text(c,R-15,t,roman,16,ink,'right');
          });
          rule(top+66,L+14,A-28);
          text('The offers meet at 140 plates. Above that quantity, A costs less for a single delivery.',L+14,top+76,sans,9.7);
        }else{
          text('March rent invoiced',L+14,top+11,bold,10);
          text('₹10 lakh',R-14,top+7,roman,17,ink,'right');
          rect(L+14,top+34,(A-28)*.8,14,ink);rect(L+16+(A-28)*.8,top+34,(A-28)*.2-2,14,bar);
          text('₹8 lakh',L+14,top+56,roman,16);text('₹2 lakh',R-14,top+56,roman,16,gold,'right');
          text('Received in March',L+14,top+77,sans,9);text('Matched to the April receipt',R-14,top+77,sans,9,ink,'right');
        }
        top+=h;
      }
      rows.forEach((r,i)=>{
        rule(top,L,A,grey);
        const mid=top+r.h/2;
        if(bars){
          lines(r.name,L,mid-5.5*r.name.length,bold,9,11);
          if(f.type==='hotels'){
            for(let j=0;j<Number(r.value[0]);j++){
              const x=L+123+32*j,t=mid-8;
              rect(x,t,17,16,ink);
              rect(x+3,t-2,11,2,bar);
              for(let k=0;k<6;k++)rect(x+3+k%3*4.4,t+3+Math.floor(k/3)*4,2.4,2.4,white);
              rect(x+6,t+11,5,5,white);
            }
          }else{
            rect(L+112,mid-4,119,8,grey);
            if(r.fraction)rect(L+112,mid-4,119*r.fraction,8,i===rows.length-1?bar:ink);
          }
          lines(r.value,L+238,mid-5.5*r.value.length,bold,8.6,11,gold);
          lines(r.detail,L+308,mid-5.5*r.detail.length,sans,8.4,11,body);
        }else{
          text(pad(i+1),L,mid-9,roman,16,bar);
          lines(r.name,L+28,mid-5.5*r.name.length,bold,9,11);
          lines(r.detail,L+185,mid-5.5*r.detail.length,sans,8.4,11,body);
        }
        top+=r.h;
      });
      rule(top,L,A,grey);
      lines(caption,L,top+7,sans,7.9,10.5,muted);
    });
  }
  function panelRelease(){
    const n=pad(++figNo);
    return part(123,top=>{
      text('Figure '+n+'     A release for 120 rooms, with one standard panel already accepted',L,top,sans,8.65,muted);
      const w=A-155,unit=w/130;
      rect(L,top+26,90*unit,19,ink);
      rect(L+90*unit,top+26,40*unit,19,bar);
      text('90   /   Standard',L+8,top+31,bold,8.6,white);
      text('40   /   Twin',L+90*unit+9,top+31,bold,8.6,white);
      text('130 ordinary panels',L+w+14,top+26,roman,14.5);
      rule(top+60,L,A,grey);
      rect(L,top+74,129*unit,19,ink);
      rect(L+129*unit,top+74,unit,19,bar);
      text('129   /   Remaining production',L+8,top+79,bold,8.6,white);
      text('1 already accepted',L+w+14,top+74,roman,14.5);
      text('The ten bespoke suite assemblies sit outside the ordinary panel count in both cases.',L,top+106,sans,8.2,muted);
    });
  }
  async function plans(f){
    sheet();
    label('Design study     /     Circulation',L,y);
    text(f.title,L,y+17,roman,25);y+=57;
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
    lines(wrap(f.caption,A,sans,9.2),L,y,sans,9.2,13,muted);
  }
  function capacity(){
    return part(279,top=>{y=top;
    const a=breakfast(),b=breakfast(45,16);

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
    const caption='Concurrent demand peaks at '+a.peak+' seats in the original schedule and '+b.peak+' after the change. The gold rule marks the 96 seats available. Both schedules serve the same '+a.arrivals.reduce((s,v)=>s+v,0)+' guests. Try other timings in the online edition.';
    lines(wrap(caption,A,sans,9),L,y,sans,9,12,muted);
    link(url+'#section-1',L,y,A,30);
    });
  }
  const opening=reader?[reader.answer+notes(reader.references),...(reader.intro||[])].join('\n\n'):'';
  const f=reader?.figure;
  const section=(i,fs=10.15)=>{
    const s=sections[i];
    return [s.heading&&title(pad(i+1)+'    /    '+(edition?.series||topic),s.heading,21.8),
      ...columns(s.text+notes(s.sourceIndexes),fs)];
  };
  if(plate){
    const lead=[title('Executive perspective    /    '+edition.series,reader.question,25.2),blurb(item.summary),
      await photograph(plate.opener||art,art==='flight'?154:139,plate.caption),stats(plate.metrics),...columns(opening,9.9)];
    if(f.type==='plan'){
      spread(...lead,assessment(plate.argument,plate.note));
      await plans(f);
    }else spread(...lead,graphic(f));

    if(art==='flight'){
      spread(section(0),sequence(plate.sequence,'From announcement to instruction'),table(sections[0].table),
        assessment(plate.argument,plate.note));
      const [head,...copy]=section(1);
      spread(head,await photograph('samples',165,'The joinery review. A finish sample, a hardware detail and a full-size prototype carry different commitments.'),
        copy,table(plate.comparison),assessment('India Gully assessment',sections[1].pull));
      const [make,...detail]=section(2,9.8);
      spread(make,await photograph('twin',117,'A twin room with separate headboards. A change to a continuous panel would alter the cutting list.'),
        detail,panelRelease(),table(sections[2].table));
      spread(section(3),assessment('A proposed reply to the buyer',sections[3].quote),
        sequence(plate.release,'Three possible outcomes after sample approval',false),section(4));
    }else if(art==='verandah'){
      spread(section(0),sequence(plate.sequence,'The morning walk-through'),assessment('India Gully assessment',sections[0].pull),
        await photograph('verandah',162,'A host needs a clear view of the waiting area as the breakfast room fills.'));
      spread(section(1),capacity(),stats([['104','Peak seats required'],['96','Seats in the plan'],['88','Peak after the earlier arrivals']]));
      spread(section(2),table(sections[2].table),assessment('The seating decision','Count the parties the host can seat at one time. Four tables divided into eight can release more capacity than an extra row of chairs.'));
      spread(section(3),await photograph('dining',159,sections[3].caption),section(4,9.9));
      spread(table(sections[4].table),section(5),assessment('Proposed operating clause',sections[5].quote),columns(sections[5].after),section(6));
    }else if(art==='porcelain'){
      spread(section(0),table(sections[0].table),sequence(plate.sequence,'A landed-cost comparison'),assessment(plate.argument,plate.note));
      spread(section(1,9.95),assessment('India Gully assessment',sections[1].pull),section(2,9.95),await photograph('dining',109,sections[2].caption));
      spread(section(3),table(sections[3].table),section(4));
    }else if(art==='windows'){
      spread(section(0),await photograph('twin',137,'A twin room still contributes a single available room night to a hotel’s inventory.'),section(1),assessment('India Gully assessment',sections[1].pull));
      spread(section(2),sequence(plate.sequence,'How to weight a sample'),table(sections[2].table),assessment(plate.argument,plate.note));
      spread(section(3),table(sections[3].table),section(4));
    }else{
      spread(section(0),sequence(plate.sequence,'The matched receipt'),table(sections[0].table),assessment(plate.argument,plate.note));
      spread(section(1),assessment('India Gully assessment',sections[1].pull),section(2),
        await photograph('city',126,'The unit reference connects the lease, the invoice and the tenant ledger.'));
      spread(section(3),assessment('Example of a dated allocation note',sections[3].quote),section(4),
        stats([['R-031','March invoice reference'],['31 March','Original reporting date'],['3 April','Subsequent allocation evidence']]));
    }
  }else{
    const article=[title('Perspective    /    '+topic,reader?.question||item.title,24),
      blurb(item.summary),frames?await articleImage(1):await photograph(art,155,'Editorial illustration for India Gully Perspectives.'),...columns(opening)];
    if(f)article.push(graphic(f));
    for(let i=0;i<sections.length;i++){
      const prose=section(i);
      const frame=frames?.find(f=>f.slot>1&&f.section===i);
      if(frame)prose.splice(1,0,{...await articleImage(frame.slot),keep:true});
      article.push(...prose);
      if(sections[i].comparisonTable){
        const ledger=table(sections[i].comparisonTable);
        // Let a small comparison introduce the next text page when the
        // illustrated section and its analysis would otherwise crowd it out.
        if(frames&&ledger.length===1&&ledger[0].h<260&&!frames.some(f=>f.section===i+1))
          ledger[0].keep=true;
        article.push(...ledger);
      }
    }
    spread(article);
  }

  const back=[];
  if(reader?.checks?.length){
    back.push(title('Field notes    /    '+topic,reader.actionsTitle||'Questions for the next meeting'));
    reader.checks.forEach((t,i)=>{
      const rows=wrap(t,A-61,sans,10.4);
      const h=Math.max(42,rows.length*14.4+19);
      back.push(part(h,top=>{
        rule(top,L,A,grey);
        text(pad(i+1),L,top+6,roman,21,bar);
        lines(rows,L+55,top+10,sans,10.4,14.4,body);
      }));
    });
  }
  if(refs.length){
    const source=refs.map(r=>({...r,rows:wrap(r.title+(date(r.date)?'    /    '+date(r.date):''),A-50,sans,9.15)}));
    const list=source.map(r=>part(r.rows.length*12.5+12,top=>{
      text('['+r.n+']',L,top+4,bold,9,gold);
      lines(r.rows,L+33,top+4,sans,9.15,12.5);
      link(r.url,L,top,A,r.rows.length*12.5+11);
      rule(top+r.rows.length*12.5+10,L,A,grey);
    }));
    back.push({...part(25,top=>text('Sources and further reading',L,top,roman,17.5)),keep:true},
      part(height(list),top=>{for(const b of list){b.draw(top);top+=b.h}}));
  }
  const portraits=await Promise.all(editorialLeads.map(async({image},i)=>{
    const src=sharp('public'+image);
    const {width:w,height:h}=await src.metadata();
    const box=Math.round(h*.74);
    const x=Math.round(w*[.385,.39,.50][i]-box/2);
    return doc.embedJpg(await src.extract({left:x,top:0,width:box,height:box}).resize(310,310).jpeg({quality:92}).toBuffer());
  }));
  const credits=part(111,top=>{
    rule(top);label('Editorial leadership',L,top+12);
    editorialLeads.forEach(({name,slug},i)=>{
      const x=L+i*(A+8)/3;
      picture(portraits[i],x,top+34,55,55);
      text(name,x+63,top+48,bold,9.1);
      text(['Managing Director','Executive Director','President, Real Estate'][i],x+63,top+65,sans,8,muted);
      link(origin+'/leadership/'+slug,x,top+30,164,66);
    });
    text('Published by India Gully'+(edition?'     /     Expanded edition, 13 December 2026':'')+'     /     Illustrations are conceptual.',L,top+100,sans,8,muted);
  });
  const closing=part(105,top=>{
    rect(L,top,A,105,ink);
    label('India Gully    /    Perspectives',L+16,top+13,light,7.4);
    text('Read the online edition',L+16,top+33,roman,20,white);
    text('Open this feature',L+16,top+74,bold,9,white);
    text('Contact the practice',L+142,top+74,bold,9,light);
    picture(qr,R-94,top+11,83,83);
    link(url,L,top,134,105);link(url,L+134,top,260,60);link(origin+'/contact',L+134,top+61,159,44);
    link(url,R-96,top+8,86,88);
  });
  if(plate&&height(back)+back.length*11<450)back.push(assessment('India Gully assessment',plate.action));
  back.push(part(234,top=>{credits.draw(top);closing.draw(Math.max(top+129,B-105))}));
  spread(back);
  return doc.save();
}
