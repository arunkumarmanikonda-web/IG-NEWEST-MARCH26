import Link from "next/link";
import {published} from "../lib/cms";
import {practiceResources} from "../lib/organic-search.mjs";
import "./practice-resources.css";

export default async function PracticeResources({topic}) {
  const [articles,spaces]=await Promise.all([
    published("article").catch(()=>[]),
    ["real-estate","retail-leasing"].includes(topic) ? published("retail_space").catch(()=>[]) : [],
  ]);
  const links=practiceResources(topic,articles,spaces);
  if (!links.length) return null;
  return <section className="ig-resources section-pad" aria-labelledby="ig-reading">
    <h2 id="ig-reading">{links.some(x=>x.type==="Space details")?"Explore related spaces":"Related perspectives"}</h2>
    <ul>{links.map(({href,title,type})=><li key={href}>
      <Link href={href} prefetch={false}><span><small>{type}</small>{title}</span><span aria-hidden="true">↗</span></Link>
    </li>)}</ul>
  </section>;
}
