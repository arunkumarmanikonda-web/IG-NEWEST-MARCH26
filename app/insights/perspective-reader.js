import Link from 'next/link';
import {articlePractice} from '../../lib/customer-experience.mjs';
import {articleFeature,articleSections,referenceList,perspectiveMinutes} from '../../lib/perspective-editions.mjs';
import EditorialLeads from './editorial-leads';
import PerspectiveFigure,{Notes} from './perspective-figure';
import {PerspectiveDate} from './perspective-date';
import './reader.css';

export default function PerspectiveReader({item,related=[]}){
  const topic=articlePractice(item), feature=articleFeature(item);
  const sections=articleSections(item), refs=referenceList(item);
  const checklist=feature?.checks || [];
  const generated=item.public_data?.engine==='perspectives';
  const contact='/contact?interest='+encodeURIComponent(topic.label)+'&message='+encodeURIComponent('I would like to discuss “'+item.title+'” in relation to my project.');
  return <main id="main" className="ig-reader">
    <article>
      <header className="ig-mast">
        <div className="ig-kicker"><Link href="/insights#archive">Perspectives</Link><span> / </span><Link href={topic.href}>{topic.label}</Link></div>
        <h1>{item.title}</h1>
        <p className="ig-deck">{item.summary}</p>
        <div className="ig-mast-credit"><EditorialLeads/>
          <div className="ig-dateline"><PerspectiveDate value={item.published_at}/><span>{perspectiveMinutes(item)} min read</span></div>
        </div>
      </header>
      <div className="ig-reading-grid">
        <aside className="ig-index"><nav aria-label="In this Perspective"><div className="ig-kicker">In this Perspective</div>
          {feature&&<a href="#decision">{feature.question}</a>}
          {feature?.figure&&<a href="#exhibit">{feature.figure.title}</a>}
          {sections.map((s,i)=>s.heading&&<a key={i} href={'#section-'+i}>{s.heading}</a>)}
          {checklist.length>0&&<a href="#actions">Practical checklist</a>}
          {refs.length>0&&<a href="#references">Sources</a>}
        </nav></aside>
        <div className="ig-story">
          {feature&&<section id="decision" className="ig-opening">
            <h2>{feature.question}</h2><p>{feature.answer} <Notes numbers={feature.references}/></p>
          </section>}
          {feature?.figure&&<div id="exhibit"><PerspectiveFigure figure={feature.figure}/></div>}
          {sections.map((s,i)=><section key={i} id={'section-'+i} className="ig-passage">
            {s.heading&&<h2>{s.heading}</h2>}
            {s.text.split(/\n\s*\n/).filter(Boolean).map((t,j)=><p key={j}>{t}</p>)}
            <Notes numbers={Array.isArray(s.sourceIndexes)?[...new Set(s.sourceIndexes.filter(n=>refs.some(r=>r.n===n)))]:[]}/>
          </section>)}
          {feature?.example&&<section className="ig-passage"><h2>{feature.exampleTitle}</h2><p>{feature.example}</p></section>}
          {checklist.length>0&&<section id="actions" className="ig-actions">
            <div className="ig-kicker">Practical checklist</div>
            <ol>{checklist.map((v,i)=><li key={i}>{v}</li>)}</ol>
          </section>}
          {refs.length>0&&<section id="references" className="ig-sources">
            <h2>Sources</h2>
            <ol>{refs.map(s=><li id={'source-'+s.n} key={s.n} value={s.n}><a href={s.url} rel="external">{s.title}</a> · <PerspectiveDate value={s.date}/></li>)}</ol>
          </section>}
          {generated&&<p className="ig-method">India Gully uses AI-assisted research and a separate automated fact-check against the original sources. The findings reflect the documents available on the publication date.</p>}
          {item.public_data?.image?.startsWith('/images/generated/')&&<p className="ig-method">The archive image is an AI-generated illustration.</p>}
          <section className="ig-discuss"><h2>{topic.cta}</h2>
            <Link className="button" href={contact}>Discuss this Perspective →</Link>
            <Link className="text-link" href={topic.href}>Explore {topic.label} →</Link>
          </section>
        </div>
      </div>
    </article>
    {!!related.length&&<section className="ig-reading-next"><h2>Further reading</h2>
      <div>{related.map(r=><Link key={r.slug} href={'/insights/'+r.slug}><span className="ig-kicker">{articlePractice(r).label}</span><strong>{r.title}</strong></Link>)}</div>
    </section>}
  </main>;
}
