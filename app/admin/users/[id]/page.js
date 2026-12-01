import Link from "next/link";
import {notFound} from "next/navigation";
import {accountContext} from "../../../../lib/supabase/server";

const date = value => value ? new Date(value).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}) + " IST" : "—";
const pretty = value => String(value || "").replaceAll("_"," ");

function Fields({items}) {
  return <dl>{items.map(([label,value])=><div key={label}><dt><strong>{label}</strong></dt><dd>{value || "—"}</dd></div>)}</dl>;
}
function Records({title,result,children}) {
  return <section className="workspace-card"><h3>{title}</h3>
    {result.error ? <p role="alert">These records could not be loaded.</p> :
      result.data?.length ? result.data.map(children) : <p>No records available for this account.</p>}
  </section>;
}

export default async function UserProfile({params}) {
  const {id} = await params;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) notFound();
  const {client} = await accountContext();
  const {data,error} = await client.rpc("ig_user_directory",{p:{id}});
  if (error) return <p role="alert">A verified administrator account is required to open a profile.</p>;
  const user = data.users[0];
  if (!user) notFound();
  const [contacts,identities,ndas,consents] = await Promise.all([
    client.from("ig_client_contacts").select("id,name,email,phone,designation,active,portal_enabled,circulation,ig_clients(id,name,practice,stage,reference,notes,ig_engagements(id,title,service,reference,active))").eq("email",user.email.toLowerCase()).order("created_at"),
    client.from("ig_legal_entities").select("id,kind,legal_name,signer,status,review_note,reviewed_at").eq("user_id",id).order("consent_at"),
    client.from("ig_nda_requests").select("id,public_title,status,purpose,signed_name,organisation,accepted_at,created_at").eq("user_id",id).order("created_at",{ascending:false}),
    client.from("ig_consents").select("id,purpose,granted,version,practices,created_at").eq("user_id",id).order("created_at",{ascending:false}),
  ]);
  return <div><Link href="/admin/users">← Users &amp; permissions</Link>
    <section className="workspace-card"><h2>{user.display_name || user.email}</h2>
      <Fields items={[["Email",user.email],["Organisation",user.company],["Account state",user.status],["Roles",user.roles.map(pretty).join(", ")],["Email verified",date(user.email_confirmed_at)],["Registered",date(user.created_at)],["Last profile change",date(user.updated_at)],["Policy version",user.policy_version],["Registration review",user.review_reason || "No spam signals"],["Practice permissions",Object.entries(user.practice_grants || {}).map(([key,rights])=>key+" ("+rights.join(", ")+")").join(" · ")]]}/>
    </section>
    <Records title="Client contacts and engagements" result={contacts}>{c=><article key={c.id}><h4>{c.ig_clients?.name || c.name}</h4>
      <Fields items={[["Contact",c.name],["Email",c.email],["Phone",c.phone],["Designation",c.designation],["Active contact",c.active?"Yes":"No"],["Portal access",c.portal_enabled?"Enabled":"Disabled"],["Report circulation",c.circulation?"Enabled":"Disabled"],["Practice",c.ig_clients?.practice],["Stage",c.ig_clients?.stage],["Reference",c.ig_clients?.reference],["Notes",c.ig_clients?.notes]]}/>
      {c.ig_clients?.ig_engagements?.map(e=><p key={e.id}>{e.title} · {e.service} · {e.reference} · {e.active?"Active":"Inactive"}</p>)}</article>}</Records>
    <Records title="Legal identities and verification" result={identities}>{e=><article key={e.id}><h4>{e.legal_name}</h4><Fields items={[["Type",pretty(e.kind)],["Signatory",e.signer],["Verification",pretty(e.status)],["Review note",e.review_note],["Reviewed",date(e.reviewed_at)]]}/></article>}</Records>
    <Records title="Project access and NDAs" result={ndas}>{n=><article key={n.id}><h4>{n.public_title}</h4><Fields items={[["Status",n.status],["Purpose",n.purpose],["Signed by",n.signed_name],["Organisation",n.organisation],["Requested",date(n.created_at)],["Accepted",date(n.accepted_at)]]}/></article>}</Records>
    <Records title="Consent history" result={consents}>{c=><p key={c.id}>{pretty(c.purpose)} · {c.granted?"Granted":"Withdrawn"} · {c.version} · {date(c.created_at)} {c.practices?.join(", ")}</p>}</Records>
  </div>;
}
