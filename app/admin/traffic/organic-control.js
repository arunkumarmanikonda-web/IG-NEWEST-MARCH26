"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";

const operations={
  stop:["Restore original","End this test and restore the original search wording for this revision?"],
  pause:["Pause tests","Restore original wording across the site and end running tests? Previously retained changes will return on resume."],
  resume:["Resume tests","Restore previously retained changes and allow new tests at the next daily check?"],
};
export default function OrganicControl({operation,id=null}) {
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const router=useRouter();
  async function apply() {
    if (busy || !window.confirm(operations[operation][1])) return;
    setBusy(true);
    setMessage("");
    try {
      const response=await fetch("/api/admin/organic-search",{method:"POST",
        headers:{"Content-Type":"application/json"},body:JSON.stringify({operation,test_id:id})});
      const result=await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error||"Change unavailable.");
      setMessage("Saved");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof SyntaxError ? "Refresh to check the result." : error.message);
    } finally {setBusy(false);}
  }
  return <div className="organic-control">
    <button type="button" onClick={apply} disabled={busy}>{busy?"Saving…":operations[operation][0]}</button>
    <small role="status">{message}</small>
  </div>;
}
