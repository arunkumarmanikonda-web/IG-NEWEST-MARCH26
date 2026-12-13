import test from "node:test";
import assert from "node:assert/strict";
import {completeSnippet,applyOrganicCopy,qualifiedMetadata,sectionAlternative,detailSchema,practiceResources,publicCandidate} from "../lib/organic-search.mjs";
import {trafficPage} from "../lib/traffic.mjs";

const office = {slug:"example-space",kind:"retail_space",title:"Fitted office",published_at:"2026-11-16T10:00:00Z",
  public_data:{confidential:false,units:[{status:"To confirm"}]}};
const report = {path:"/retail-leasing/spaces/example-space",revision:"2026-11-16T10:00:00.000000+00:00",
  title:"Fitted office in Gurugram",description:"Review the floor plan and confirm availability with the leasing team."};

test("search copy attaches only to the right published page and exact revision",()=>{
  const updated=applyOrganicCopy(office,[report]);
  assert.equal(updated.seo_title,report.title);
  assert.equal(office.seo_title,undefined);
  assert.equal(updated.title,office.title);
  for (const changes of [{path:"/admin"},{revision:"2026-11-17"},{title:"<bad>"},{description:"x".repeat(166)}])
    assert.equal(applyOrganicCopy(office,[{...report,...changes}]),office);
  for (const change of [{confidential:true},{listing_archived:true},{listing_status:"sold"},{units:[{status:"Leased"}]}]){
    const item={...office,public_data:{...office.public_data,...change}};
    assert.equal(applyOrganicCopy(item,[report]),item);
    assert.equal(detailSchema(item,"https://indiagully.com"),null);
  }
  assert.equal(publicCandidate({...office,slug:"bad?name"}),false);
  assert.equal(publicCandidate(null),false);
});

test("published links follow topic, mandate status and current inventory",()=>{
  const article={...office,kind:"article",slug:"hotel-design",title:"Hotel design",public_data:{sector:"Hospitality"}};
  const reference={...office,public_data:{confidential:false,reference:"Portfolio reference"}};
  assert.deepEqual(practiceResources("hospitality",[article],[office]).map(l=>l.href),["/insights/hotel-design"]);
  assert.deepEqual(practiceResources("real-estate",[article],[office,reference]).map(l=>l.href),[report.path]);
  assert.deepEqual(practiceResources("retail-leasing",null,[]),[]);
  const graph=detailSchema(article,"https://indiagully.com")["@graph"];
  assert.equal(graph[0].itemListElement.at(-1).item,"https://indiagully.com/insights/hotel-design");
  assert.equal(graph[1].headline,article.title);
  assert.equal(graph[1].datePublished,article.published_at);
  assert.equal(graph[1].offers,undefined);
});

test("only controlled landing routes can request granular consented counters",()=>{
  assert.equal(trafficPage(report.path),"/retail-leasing");
  assert.equal(trafficPage(report.path,true),report.path);
  assert.equal(trafficPage("/opportunities/office",true),"/opportunities/office");
  assert.equal(trafficPage("/retail-leasing/requirements/site",true),"/retail-leasing/requirements/site");
  for(const path of ["/account/abc","/admin/traffic",report.path+"?email=test","/opportunities/one/brief.pdf"])
    assert.equal(trafficPage(path,true),null);
});

test("a section test respects subsequent edits and canonical URLs",()=>{
  const meta={title:"Hotel projects",description:"Owner services",openGraph:{url:"https://indiagully.com/projects"}};
  const copy={...report,path:"/projects",sourceTitle:meta.title,sourceDescription:meta.description};
  const result=sectionAlternative(meta,"/projects",[copy]);
  assert.equal(result.openGraph.url,meta.openGraph.url);
  assert.equal(result.title,copy.title);
  assert.equal(sectionAlternative({...meta,title:"Revised"},"/projects",[copy]).title,"Revised");
  assert.equal(sectionAlternative(meta,"/horeca",[copy]),meta);
});

test("portfolio wording stays qualified without repeating the disclaimer",()=>{
  const item={...office,kind:"opportunity",public_data:{reference:"Portfolio reference"}};
  const selected={...item,seo_description:"Review this portfolio reference and explore comparable assets."};
  const meta={title:"Tower | Portfolio reference",description:"Portfolio reference. Record retained for reference."};
  const result=qualifiedMetadata(meta,item,selected);
  assert.equal(result.description,selected.seo_description);
  assert.equal(result.title,meta.title);
  assert.equal(result.openGraph.description,result.description);
  assert.equal(qualifiedMetadata(meta,item,{...selected,seo_description:"Explore the tower."}),meta);
  assert.equal(qualifiedMetadata(meta,item,{...selected,public_data:{...item.public_data,listing_status:"sold"}}),meta);
});

test("a new catalogue SKU has a canonical trail, product fields and no invented offers",()=>{
  const p={...office,kind:"product",slug:"sku-x2",title:"Kitchen mixer",summary:"Adjustable mixer.",
    public_data:{sku:"X2",brand:"Example",category:"Kitchen",image:"/images/mixer.webp",private_price:999}};
  const [trail,product]=detailSchema(p,"https://indiagully.com")["@graph"];
  assert.equal(trail.itemListElement[1].item,"https://indiagully.com/horeca");
  assert.equal(product.url,"https://indiagully.com/horeca/products/sku-x2");
  assert.equal(product.sku,"X2");
  assert.equal(product.brand.name,"Example");
  assert.equal(product["@type"],"Product");
  assert.equal(product.offers,undefined);
  assert.ok(!JSON.stringify(product).includes("999"));
  assert.equal(trafficPage("/horeca/products/sku-x2",true),"/horeca/products/sku-x2");
  assert.equal(trafficPage("/horeca/products/sku-x2?secret=1",true),null);
  assert.equal(completeSnippet(p),p);
  const text="Review operating needs and confirm equipment before opening.";
  assert.equal(completeSnippet({...p,kind:"article",seo_description:text+" "+"word ".repeat(30)}).seo_description,text);
  const closed={...p,public_data:{listing_status:"sold"}};
  assert.equal(completeSnippet(closed),closed);
});
