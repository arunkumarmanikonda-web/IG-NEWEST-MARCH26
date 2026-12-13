import {journalFrames} from '../../lib/journal-art.mjs';
import EditionLink from './edition-link';
import Link from 'next/link';
import Image from 'next/image';
import {articlePractice} from '../../lib/customer-experience.mjs';
import {articleFeature,articleSections,referenceList,perspectiveMinutes,archiveFeature} from '../../lib/perspective-editions.mjs';
import EditorialLeads from './editorial-leads';
import PerspectiveFigure,{Notes} from './perspective-figure';
import {PerspectiveDate} from './perspective-date';
import {Capacity} from './breakfast-study';
import Cover from './cover';
import './reader.css';
import './journal.css';

function ExhibitTable({table:t}){
  return <figure className="ig-ledger">
    <div className="ig-kicker">Working papers</div>
    <table>
      <caption>{t.title}</caption>
      <thead><tr>{t.columns.map(c=><th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{t.rows.map(([label,...values],i)=><tr key={i}><th scope="row">{label}</th>
        {values.map((v,j)=><td key={j} data-caption={t.columns[j+1]}>{v}{j===values.length-1&&t.references&&<> <Notes numbers={t.references[i]}/></>}</td>)}</tr>)}</tbody>
    </table><figcaption>{t.note}</figcaption>
  </figure>;
}
const number=i=>String(i+1).padStart(2,'0');
const airportPlates=[
  ['arrival','A hotel approach beside an airport terminal.','The hotel projects span four cities. All scenes in this feature are illustrative.'],
  ['samples','Veneer samples, a cabinet hinge and a joinery drawing.','A finish sample, a hardware detail and a full-size prototype carry different commitments.'],
  ['twin','Two beds with separate upholstered headboards.','A change to a continuous headboard in a twin room would alter the cutting list.']
];
function ArticleImage({frame}){
  return <figure className="ig-photograph ig-commission">
    <Image width={1536} height={768} unoptimized src={frame.src} alt={frame.alt}/>
    <figcaption>{frame.caption} <span>Editorial illustration</span></figcaption>
  </figure>;
}
function Passage({section:s,i,refs,edition,frame}){
  const plate=edition?.art==='flight'&&airportPlates[i];
  const notes=Array.isArray(s.sourceIndexes)?[...new Set(s.sourceIndexes.filter(n=>refs.some(r=>r.n===n)))]:[];
  const blocks=s.text.split(/\n\s*\n/).filter(Boolean);
  return <section id={'section-'+i} className="ig-passage">
    {s.heading&&<><span className="ig-folio" aria-hidden="true">{number(i)}</span><h2>{s.heading}</h2></>}
    {frame&&<ArticleImage frame={frame}/>}
    {plate&&<figure className="ig-photograph ig-plate">
      <Image width={1254} height={412} unoptimized src={'/images/perspectives/press-'+plate[0]+'.jpg'} alt={plate[1]}/>
      <figcaption>{plate[2]}</figcaption>
    </figure>}
    {blocks.map((t,j)=><p key={j}>{t}{j===blocks.length-1&&notes.length>0&&<> <Notes numbers={notes}/></>}</p>)}
    {!edition&&s.comparisonTable&&<ExhibitTable table={s.comparisonTable}/>}
    {edition&&<>
      {s.quote&&<blockquote className="ig-quote-text">{s.quote}</blockquote>}
      {s.after&&<p>{s.after}</p>}
      {s.pull&&<aside className="ig-pull">{s.pull}</aside>}
      {s.insert==='capacity'&&<Capacity/>}
      {s.image&&<figure className="ig-photograph"><Image width={960} height={560} src={s.image} sizes="(max-width: 900px) 92vw, 770px" alt="A plated meal being served beside the glasses and cutlery of a set table."/><figcaption>{s.caption}</figcaption></figure>}
      {s.table&&<ExhibitTable table={s.table}/>}
    </>}
  </section>
}
export default function PerspectiveReader({item,related=[],archived=false}){
  const topic=articlePractice(item),feature=articleFeature(item),edition=archiveFeature(item);
  const sections=articleSections(item),refs=referenceList(item);
  const checklist=feature?.checks||[];
  const art=journalFrames(item);
  const contact='/contact?interest='+encodeURIComponent(topic.label)+'&message='+encodeURIComponent('I would like to discuss “'+item.title+'” in relation to my project.');
  const links=<>
    {feature&&<a href="#decision">{feature.question}</a>}
    {feature?.figure&&<a href="#exhibit">{feature.figure.title}</a>}
    {sections.map((s,i)=>s.heading&&<a key={i} href={'#section-'+i}><span>{number(i)}</span>{s.heading}</a>)}
    {checklist.length>0&&<a href="#actions">{feature.actionsTitle||'Practical checklist'}</a>}
    {refs.length>0&&<a href="#references">Sources and further reading</a>}
  </>;
  return <main id="main" className="ig-reader ig-journal">
    <article>
      <header className="ig-front">
        <div className="ig-running"><Link href={archived?'/insights/archive':'/insights'}>{archived?'Perspectives · Archive':'Perspectives'}</Link><Link href={topic.href}>{topic.label}</Link></div>
        <div className="ig-jacket">
          <div className="ig-front-copy">
            <div className="ig-kicker">{edition?.series||'Practice journal'}</div>
            <h1>{item.title}</h1>
            <p>{item.summary}</p>
            <div className="ig-dateline"><PerspectiveDate value={item.published_at}/><span>{perspectiveMinutes(item)} min read</span></div>
            <div className="ig-issue-actions"><a href={feature?"#decision":"#section-0"} className="ig-read">Read online ↓</a><EditionLink item={item}/></div>
          </div>
          <Cover item={item} primary/>
        </div>
        {art&&<p className="ig-cover-note"><span>Cover illustration</span> {art[0].caption}</p>}
        <div className="ig-mast-credit"><EditorialLeads/>
        {edition&&<span className="ig-revision">Expanded edition <br/>13 December 2026</span>}</div>
      </header>
      <details className="ig-jump"><summary>In this Perspective</summary><nav aria-label="Article sections">{links}</nav></details>
      <div className="ig-reading-grid">
        <aside className="ig-index"><nav aria-label="In this Perspective"><div className="ig-kicker">In this Perspective</div>{links}</nav></aside>
        <div className="ig-story">
          {art&&<ArticleImage frame={art[1]}/>}
          {feature&&<section id="decision" className="ig-opening">
            <h2>{feature.question}</h2><p>{feature.answer} <Notes numbers={feature.references}/></p>
            {edition?.intro?.map((t,i)=><p key={i}>{t}</p>)}
          </section>}
          {feature?.figure&&<div id="exhibit"><PerspectiveFigure figure={feature.figure}/></div>}
          {sections.map((s,i)=><Passage key={i} section={s} i={i} refs={refs} edition={edition} frame={art?.find(frame=>frame.slot>1&&frame.section===i)}/>)}
          {checklist.length>0&&<section id="actions" className="ig-actions">
            <div className="ig-kicker">{feature.actionsTitle||'Practical checklist'}</div>
            <ol>{checklist.map((v,i)=><li key={i}>{v}</li>)}</ol>
          </section>}
          {refs.length>0&&<section id="references" className="ig-sources">
            <h2>Sources and further reading</h2>
            <ol>{refs.map(s=><li id={'source-'+s.n} key={s.n} value={s.n}><a href={s.url} rel="external">{s.title}</a>{s.date&&<> · <PerspectiveDate value={s.date}/></>}</li>)}</ol>
          </section>}
          <div className="ig-takeaway"><Cover item={item}/><div>
            <div className="ig-kicker">The illustrated edition</div><h2>Keep this Perspective</h2>
            <p>Download the complete feature with its exhibits and reading notes. The interactive tools are available in the online edition.</p>
            <EditionLink item={item}/></div>
          </div>
          <section className="ig-discuss"><h2>{topic.cta}</h2>
            <Link className="button" href={contact}>Discuss this Perspective →</Link>
            <Link className="text-link" href={topic.href}>Explore {topic.label} →</Link>
          </section>
        </div>
      </div>
    </article>
    {!!related.length&&<section className="ig-reading-next"><h2>Further reading</h2>
      <div>{related.map(r=><Link key={r.slug} href={'/insights/'+r.slug}><Cover item={r}/><span className="ig-kicker">{articlePractice(r).label}</span><strong>{r.title}</strong></Link>)}</div>
    </section>}
    <Link href="/insights/archive" prefetch={false} className="ig-policy-link">Browse the members’ archive</Link> · <Link href="/insights#editorial" className="ig-policy-link">Editorial approach and sources</Link>
  </main>;
}
