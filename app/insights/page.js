import {sectionMetadata} from "../../lib/organic-server";
import Link from "next/link";
import EditorialLeads from "./editorial-leads";
import {perspectiveMinutes,presentEdition,archiveSearchText} from "../../lib/perspective-editions.mjs";
import "./reader.css";
import {articlePractice} from "../../lib/customer-experience.mjs";
import Cover from "./cover";
import { siteSection } from "../../lib/website";
import { pageMeta } from "../../lib/seo.mjs";
import { published } from "../../lib/cms";
import { insights } from "../../lib/content.mjs";
import { ContactBand } from "../components";
import Seo from "../seo";
import { PerspectiveDate } from "./perspective-date";
import "./perspectives.css";
import "./journal.css";

export const dynamic = "force-dynamic";
export function generateMetadata(){return sectionMetadata("/insights",pageMeta("/insights"));}
const PAGE_SIZE = 12;
const parameter = value => typeof value === "string" ? value.slice(0, 200).trim() : "";

export default async function Insights({ searchParams }) {
  const [copy, records, params] = await Promise.all([siteSection("insights"), published("article"), searchParams]);
  const query = parameter(params?.q);
  const selectedPractice = params?.practice ? articlePractice({category:parameter(params.practice)}).label : "";
  // The public register arrives newest first. Undated originals keep their editorial order.
  const items = records === null ? insights.map(row=>({...row,category:articlePractice(row).label})) : records.map(row => ({
    ...row, category: articlePractice(row).label, image: row.public_data.image,
  }));
  const practices = [...new Set(items.map(row => row.category))].sort((a,b) => a.localeCompare(b));
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter(item => {
    if (selectedPractice && selectedPractice !== item.category) return false;
    const content = archiveSearchText(item);
    return words.every(word => content.includes(word));
  });
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const requestedPage = Number(parameter(params?.page));
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  function pageUrl(index) {
    const filters = new URLSearchParams();
    if (query) filters.set("q", query);
    if (selectedPractice) filters.set("practice", selectedPractice);
    if (index > 1) filters.set("page", String(index));
    return "/insights" + (filters.size ? "?" + filters : "") + "#archive";
  }
  return (
    <main id="main">
      <Seo path="/insights" />
      <section className="section-pad perspective-archive ig-volume" id="archive" aria-labelledby="archive-title">
        <div className="ig-running"><span>India Gully</span><span>The practice journal</span></div>
        <div className="ig-contents-title"><h1 id="archive-title">Perspectives</h1>
          <p>{copy["description-practical-perspectives-on-the-commercial-and-operational"]}</p></div>
        <EditorialLeads/>
        <form className="perspective-filters" action="/insights#archive" method="get" role="search" aria-label="Search the Perspectives archive">
          <label>Search articles<input type="search" name="q" defaultValue={query} placeholder="Topic or keyword" maxLength={200} /></label>
          <label>Practice<select name="practice" defaultValue={selectedPractice}>
            <option value="">All practices</option>
            {practices.map(practice => <option key={practice}>{practice}</option>)}
          </select></label>
          <button type="submit" className="button">Search</button>
          {(query || selectedPractice) && <Link href="/insights#archive">Clear filters</Link>}
        </form>
        <p className="archive-total">{matches.length} {matches.length === 1 ? "article" : "articles"}</p>
        <div className="archive-items">
          {matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(presentEdition).map((item,i) => <article key={item.slug} className="archive-item">
            <Link href={"/insights/"+item.slug} className="ig-cover-link">
              <Cover item={item} primary={i===0}/>
              <div><div className="ig-kicker">{item.category}</div>
                <h2>{item.title}</h2><p>{item.summary}</p>
                <div className="ig-dateline"><PerspectiveDate value={item.published_at}/><span>{perspectiveMinutes(item)} min read</span></div>
              </div>
            </Link>
          </article>)}
        </div>
        {!matches.length && <p>{items.length ? "Try a broader keyword or choose another practice." : "Published Perspectives will appear here."}</p>}
        {pageCount > 1 && <nav className="archive-pages" aria-label="Archive pages">
          {page > 1 && <Link href={pageUrl(page - 1)}>← Newer articles</Link>}
          <span>Page {page} of {pageCount}</span>
          {page < pageCount && <Link href={pageUrl(page + 1)}>Older articles →</Link>}
        </nav>}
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
