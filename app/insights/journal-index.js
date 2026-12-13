import Link from "next/link";
import EditorialLeads from "./editorial-leads";
import {perspectiveMinutes,presentEdition,archiveSearchText} from "../../lib/perspective-editions.mjs";
import "./reader.css";
import {articlePractice} from "../../lib/customer-experience.mjs";
import Cover from "./cover";
import { ContactBand } from "../components";
import Seo from "../seo";
import { PerspectiveDate } from "./perspective-date";
import "./perspectives.css";
import "./journal.css";
import EditionLink from './edition-link';
const PAGE_SIZE = 12;
const parameter = value => typeof value === "string" ? value.slice(0, 200).trim() : "";

export default function JournalIndex({params,records,archived=false}){
  const base=archived?'/insights/archive':'/insights';
  const query = parameter(params?.q);
  const selectedPractice = params?.practice ? articlePractice({category:parameter(params.practice)}).label : "";
  // The public register arrives newest first. Undated originals keep their editorial order.
  const items=(records||[]).map(row=>({...row,category:articlePractice(row).label}));
  const practices = [...new Set(items.map(row => row.category))].sort((a,b) => a.localeCompare(b));
  // Match the beginning of a word so a search for rent skips “different”.
  const tokens = text => text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)||[];
  const words = tokens(query);
  const matches = items.filter(item => {
    if (selectedPractice && selectedPractice !== item.category) return false;
    if (!words.length) return true;
    const content = tokens(archiveSearchText(item));
    return words.every(word => content.some(term => term.startsWith(word)));
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const requestedPage = Number(parameter(params?.page));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  function pageUrl(index) {
    const filters = new URLSearchParams();
    if (query) filters.set("q", query);
    if (selectedPractice) filters.set("practice", selectedPractice);
    if (index > 1) filters.set("page", String(index));
    return base + (filters.size ? "?" + filters : "") + "#archive";
  }
  return (
    <main id="main">
      {!archived&&<Seo path="/insights" />}
      <section className="section-pad perspective-archive ig-volume" id="archive" aria-labelledby="archive-title">
        <div className="ig-running"><span>India Gully</span><span>The practice journal</span></div>
        <div className="ig-contents-title"><h1 id="archive-title">{archived?'The archive':'Perspectives'}</h1>
          <p>{archived?'Past editions for signed-in readers. Read the analysis online or download the illustrated edition.':'A journal of hospitality, property and enterprise in India. Read the current features online or keep an illustrated edition.'}</p></div>
        <EditorialLeads/>
        <nav className="ig-issue-nav" aria-label="Journal collections">
          <Link href="/insights" aria-current={!archived?'page':undefined}>Current editions</Link>
          <Link href="/insights/archive" prefetch={false} aria-current={archived?'page':undefined}>Archive {!archived&&<span>· Sign in to read</span>}</Link>
        </nav>
        <form className="perspective-filters" action={base+'#archive'} method="get" role="search" aria-label={archived?'Search the Perspectives archive':'Search current Perspectives'}>
          <label>Search articles<input type="search" name="q" defaultValue={query} placeholder="Topic or keyword" maxLength={200} /></label>
          <label>Practice<select name="practice" defaultValue={selectedPractice}>
            <option value="">All practices</option>
            {practices.map(practice => <option key={practice}>{practice}</option>)}
          </select></label>
          <button type="submit" className="button">Search</button>
          {(query || selectedPractice) && <Link href={base+"#archive"}>Clear filters</Link>}
        </form>
        <p className="archive-total">{archived?'Past editions':'Current editions'} · {matches.length} {matches.length === 1 ? "article" : "articles"}</p>
        <div className="archive-items">
          {matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(presentEdition).map((item,i) => <article key={item.slug} className="archive-item">
            <div className="ig-cover-link">
              <Link href={"/insights/"+item.slug} aria-label={"Read "+item.title} prefetch={false}><Cover item={item} primary={i===0}/></Link>
              <div><div className="ig-kicker">{item.category}</div>
                <h2><Link href={"/insights/"+item.slug} prefetch={false}>{item.title}</Link></h2><p>{item.summary}</p>
                <div className="ig-dateline"><PerspectiveDate value={item.published_at}/><span>{perspectiveMinutes(item)} min read</span></div>
                <div className="ig-issue-actions">
                  <Link className="ig-read" href={'/insights/'+item.slug} prefetch={false}>Read feature →</Link>
                  <EditionLink item={item}/>
                </div>
              </div>
            </div>
          </article>)}
        </div>
        {!matches.length && <p>{items.length ? "Try a broader keyword or choose another practice." : archived?"Past editions will appear here as new Perspectives are published.":"Published Perspectives will appear here."}</p>}
        {pageCount > 1 && <nav className="archive-pages" aria-label="Archive pages">
          {page > 1 && <Link href={pageUrl(page - 1)}>← Newer articles</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={pageUrl(page + 1)}>Older articles →</Link>}
        </nav>}
        {!archived&&<aside className="ig-backlist">
          <div><div className="ig-kicker">For signed-in readers</div><h2>From the archive</h2>
          <p>Revisit past features, explore the working papers and download previous editions with your India Gully account.</p></div>
          <Link prefetch={false} href="/insights/archive" className="button">Open archive →</Link>
        </aside>}
        <div className="ig-methodology" id="editorial">
          <details><summary>Editorial approach and sources</summary>
            <p>India Gully publishes Perspectives under the editorial leadership of Arun Manikonda, Pavan Manikonda and Amit Jhingan. The credit applies to the series. Individual articles carry India Gully’s name.</p>
            <p>Our scheduled market features use AI to research public records and prepare the text. A separate automated review checks the draft, figures and charts against the cited originals before publication. Readers can consult those records at the foot of each feature. The date of each report matters, particularly where projects and trading conditions have since changed.</p>
            <p>Illustrative cases and cover artwork are editorial studies. They do not depict client assignments. For a correction, please <Link href="/contact?interest=Perspectives">contact the editorial team</Link> with the article title and the relevant record.</p>
          </details>
        </div>
      </section>
      <ContactBand />
    </main>
  );
}
