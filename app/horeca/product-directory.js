import Link from "next/link";
import {anonymousServerClient} from "../../lib/runtime-config";
import {cmsConfigured,contentPath} from "../../lib/cms";
import {readRegister} from "../../lib/registers.mjs";
import {horecaCategory} from "../../lib/horeca-categories.mjs";
import "./product-directory.css";

// Server links remain usable without search, a category filter or JavaScript.
export default async function ProductDirectory(){
  if (!cmsConfigured()) return null;
  const client=anonymousServerClient();
  const {data,error}=await readRegister(()=>client.from("ig_public_content")
    .select("id,kind,slug,title,category:public_data->>category,sku:public_data->>sku,brand:public_data->>brand")
    .eq("kind","product"));
  if(error || !data?.length) return null;
  const groups=new Map();
  for(const item of data.sort((a,b)=>a.title.localeCompare(b.title,"en-IN"))){
    const category=horecaCategory({title:item.title,public_data:{category:item.category}}).label;
    if(!groups.has(category)) groups.set(category,[]);
    groups.get(category).push(item);
  }
  return <section className="section-pad product-directory" aria-labelledby="all-products">
    <h2 id="all-products">Product directory</h2>
    {[...groups.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([label,items])=>
      <details key={label}><summary>{label} <small>({items.length})</small></summary>
        <ul>{items.map(item=><li key={item.id}><Link href={contentPath(item)} prefetch={false}>
          {item.title}<small>{[item.brand,item.sku].filter(Boolean).join(" · ")}</small>
        </Link></li>)}</ul>
      </details>)}
  </section>;
}
