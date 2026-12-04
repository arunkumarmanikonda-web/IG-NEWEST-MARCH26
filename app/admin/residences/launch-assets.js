"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import MediaLibrary from "../media-library";

async function post(path,body) {
  const response = await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "The request could not be completed.");
  return result;
}

export default function LaunchAssets({value,edit,media,mediaError,jobs,jobsError}) {
  const router = useRouter();
  const [facts,setFacts] = useState("");
  const [source,setSource] = useState("");
  const [mode,setMode] = useState("both");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [proposal,setProposal] = useState(null);
  const pendingRequest = useRef(null);
  const processing = jobs.some(j=>["queued","submitting","pending"].includes(j.status));
  useEffect(()=>{
    if (!processing) return;
    const timer=setInterval(()=>{if(document.visibilityState==="visible") router.refresh();},10000);
    return ()=>clearInterval(timer);
  },[processing,router]);

  async function generate(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);setMessage("");
    const publicFacts=[value.name,value.location,...facts.split("\n")].map(s=>s.trim()).filter(Boolean).join("\n");
    const label=[value.name,value.location].filter(Boolean).join(", ");
    let textReady=false;
    try {
      let brief="Illustrative residential editorial for "+label+". Use only the approved direction. "+facts;
      const signature=JSON.stringify([mode,publicFacts,source]);
      if (pendingRequest.current?.signature!==signature)
        pendingRequest.current={signature,id:crypto.randomUUID(),draft:null};
      const request=pendingRequest.current;
      if (mode!=="image") {
        const draft=request.draft || (await post("/api/admin/ai",{
          practice:"real-estate",kind:"page",purpose:"residences",brief:"Write launch copy for India Gully Residences. Supply a concise headline and short project introduction within 1800 characters. Suggest a landscape conceptual creative direction within 700 characters. Use only the supplied project facts.",
          facts:publicFacts,sources:source,publicOnly:true,returnDraft:true,
        })).draft;
        request.draft=draft;setProposal(draft);textReady=true;
        brief=draft.creative_brief || brief;
      }
      if (mode!=="copy") {
        await post("/api/admin/provider-jobs",{provider:"runway",studio:"residences",
          request_id:request.id,practice:"real-estate",kind:"image",ratio:"1280:720",
          prompt:("Illustrative AI-generated concept, not a photograph or an approved architectural rendering. No text or logos. "+brief).slice(0,900),public_approved:true});
        router.refresh();
      }
      setMessage(mode==="copy"?"Launch copy is ready to review.":mode==="image"?"Image queued. Its progress appears below.":"Launch copy is ready to review. The image is queued below.");
      pendingRequest.current=null;
    } catch(e) {setMessage((textReady?"Your copy is ready. The image request needs attention. ":"")+e.message);}
    finally {setBusy(false);}
  }
  async function release(job) {
    setBusy(true);setMessage("");
    try {
      await post("/api/admin/provider-jobs",{action:"manage",id:job.id,operation:"publish",reviewed:true});
      router.refresh();setMessage("Concept approved. Select Use as hero to add it to the launch draft.");
    } catch(e) {setMessage(e.message);} finally {setBusy(false);}
  }
  return <>
    <section className="workspace-card" id="launch-ai"><h3>Generate launch copy and imagery</h3>
      <form className="workspace-form" onSubmit={generate}>
        <label className="wide">Approved project facts and creative direction<textarea rows={3} value={facts} onChange={e=>setFacts(e.target.value)} maxLength={6000} required placeholder="Enter the facts approved for publication and the look you want for the launch."/></label>
        <label>Source of these facts<input value={source} onChange={e=>setSource(e.target.value)} required minLength={10} maxLength={500} placeholder="Approved project brief or drawing reference"/></label>
        <label>Generate<select value={mode} onChange={e=>setMode(e.target.value)}><option value="both">Launch copy and hero concept</option><option value="copy">Launch copy only</option><option value="image">Hero concept only</option></select></label>
        <label className="check wide"><input type="checkbox" required/>I approve these facts for the selected AI providers. Image generation uses the configured Runway credits.</label>
        <button disabled={busy}>{busy?"Working…":"Generate launch draft"}</button>
      </form>
      {proposal && <article><h4>{proposal.title}</h4><p style={{whiteSpace:"pre-line"}}>{proposal.body}</p>
        {proposal.review_questions?.length>0 && <ul>{proposal.review_questions.map((q,i)=><li key={i}>{q}</li>)}</ul>}
        <button type="button" onClick={()=>{edit({headline:proposal.title,description:proposal.body.length<=6000?proposal.body:proposal.summary});setMessage("Copy added to the editor. Save the draft when ready.");}}>Use copy in draft</button></article>}
      <p role="status">{message}</p>
      {jobsError && <p role="alert">The creative register could not be loaded. Refresh to retry.</p>}
      {jobs.map(job=><article key={job.id}><strong>Residences hero concept</strong> · {job.status} · {new Date(job.created_at).toLocaleDateString("en-IN")}
        {job.status==="ready" && <div><img src={"/api/admin/media/"+job.id} alt="Illustrative AI-generated concept for India Gully Residences" style={{maxWidth:"min(100%, 420px)"}}/>
          {job.published ? <button onClick={()=>{edit({image:"/images/generated/"+job.asset_key,imageAlt:"Illustrative AI-generated concept for "+value.name});setMessage("Concept added to the hero field. Save the draft when ready.");}}>Use as hero</button> :
          <form onSubmit={e=>{e.preventDefault();release(job);}}><label className="check"><input type="checkbox" required/>I reviewed the concept and approve its public use as an illustration.</label><button disabled={busy}>Approve concept</button></form>}</div>}
        {job.status==="failed" && <p>Review the provider status and submit a new image request.</p>}
      </article>)}
    </section>
    <section id="launch-uploads" aria-label="Residences photo uploads">
      {mediaError && <p role="alert">The image register could not be loaded. Refresh to see existing uploads.</p>}
      <MediaLibrary assets={media} defaultPractice="real-estate" uploadOpen title="Upload project images" onChoose={(image,imageAlt)=>{edit({image,imageAlt});setMessage("Project image added to the hero field. Save the draft when ready.");}}/>
    </section>
  </>;
}
