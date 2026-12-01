"use client";
import {practiceOptions,scopeRights} from "../../lib/business.mjs";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { portalAction } from "../account/profile";
const roles = [
  "owner",
  "administrator",
  "publisher",
  "editor",
  "property_manager",
  "procurement_manager",
  "marketing_manager",
  "sales",
  "auditor",
  "client",
  "vendor",
];
function useAction() {
  const router = useRouter(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  return {
    message,
    busy,
    run: async (module, payload) => {
      setBusy(true);
      setMessage("");
      try {
        const result = await portalAction(module, payload);
        setMessage(result?.notice || "Saved.");
        router.refresh();
        return true;
      } catch (e) {
        setMessage(e.message);
        if (module === "users" && payload.action === "invite") router.refresh();
        return false;
      } finally {
        setBusy(false);
      }
    },
  };
}
function Result({ state }) {
  return (
    <p role="status" className="portal-message">
      {state.message}
    </p>
  );
}
export function TaxonomyManager({ items }) {
  const state = useAction(),
    [selected, setSelected] = useState(null);
  return (
    <section className="workspace-card">
      <h2>Categories & tags</h2>
      <p>
        Classification is managed independently from listing text. Referenced
        tags cannot be deleted; retire them or remove their listing assignments
        first.
      </p>
      <form
        key={selected?.id || "new"}
        className="workspace-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ok = await state.run("taxonomy", {
            action: selected ? "update" : "create",
            id: selected?.id,
            version: selected?.version,
            dimension: f.get("dimension"),
            slug: f.get("slug"),
            label: f.get("label"),
            description: f.get("description"),
            active: f.get("active") === "on",
          });
          if (ok) setSelected(null);
        }}
      >
        <label>
          Dimension
          <select
            name="dimension"
            defaultValue={selected?.dimension || "opportunity-context"}
            disabled={!!selected}
          >
            {[
              "asset-class",
              "transaction-type",
              "opportunity-context",
              "practice",
              "product-category",
            ].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <label>
          Stable slug
          <input
            name="slug"
            defaultValue={selected?.slug || ""}
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={80}
            disabled={!!selected}
          />
        </label>
        <label>
          Label
          <input
            name="label"
            defaultValue={selected?.label || ""}
            required
            maxLength={100}
          />
        </label>
        <label>
          Description
          <input
            name="description"
            defaultValue={selected?.description || ""}
            maxLength={500}
          />
        </label>
        <label className="check">
          <input
            name="active"
            type="checkbox"
            defaultChecked={selected?.active ?? true}
          />
          Active
        </label>
        <div className="workspace-actions">
          <button disabled={state.busy} className="primary">
            {selected ? "Save category" : "Create category"}
          </button>
          {selected && (
            <button type="button" onClick={() => setSelected(null)}>
              Cancel
            </button>
          )}
        </div>
      </form>
      <Result state={state} />
      <div className="table-scroll">
        <table className="workspace-table">
          <thead>
            <tr>
              <th>Dimension</th>
              <th>Label</th>
              <th>State</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {items.map((x) => (
              <tr key={x.id}>
                <td>{x.dimension}</td>
                <td>{x.label}</td>
                <td>{x.active ? "Active" : "Retired"}</td>
                <td>
                  <button
                    className="text-button"
                    onClick={() => setSelected(x)}
                  >
                    Edit
                  </button>
                  {" · "}
                  <button
                    disabled={state.busy}
                    className="text-button"
                    onClick={() => {
                      if (
                        confirm(
                          "Permanently delete " +
                            x.label +
                            "? Referenced categories must be unassigned first.",
                        )
                      )
                        state.run("taxonomy", {
                          action: "delete",
                          id: x.id,
                          version: x.version,
                        });
                    }}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
export function UserManager({ users, invitations, isOwner, filters, page, total }) {
  const state = useAction();
  const [selected, setSelected] = useState(null);
  const [inviting, setInviting] = useState(false);
  const heading = useRef(null);
  useEffect(() => {
    if (selected || inviting) heading.current?.focus();
  }, [selected, inviting]);
  function pageUrl(next) {
    const query = new URLSearchParams(Object.entries(filters).filter(([,v])=>v));
    query.set("page", String(next));
    return "/admin/users?" + query;
  }
  return (
    <section className="workspace-card">
      <div className="workspace-actions"><h2>Users &amp; permissions</h2>
        <button type="button" onClick={()=>{setSelected(null);setInviting(true);}}>Create invitation</button>
      </div>
      <form action="/admin/users" className="workspace-form" key={JSON.stringify(filters)}>
        <label>Search name, email or organisation<input type="search" name="q" defaultValue={filters.q} maxLength={180}/></label>
        <label>User type<select name="role" defaultValue={filters.role}><option value="">All types</option><option value="staff">All staff</option>{roles.map(role=><option key={role} value={role}>{role.replaceAll("_"," ")}</option>)}</select></label>
        <label>Account state<select name="state" defaultValue={filters.state}><option value="">All states</option>{["active","suspended","closed"].map(x=><option key={x}>{x}</option>)}</select></label>
        <label>Registration review<select name="review" defaultValue={filters.review}><option value="">All registrations</option><option value="flagged">Possible spam</option></select></label>
        <div className="workspace-actions"><button>Apply filters</button><Link href="/admin/users">Clear filters</Link></div>
      </form>
      {(selected || inviting) && <section aria-label="Account editor">
      <h3 ref={heading} tabIndex={-1}>{selected ? "Edit " + (selected.display_name || selected.email) : "Invite a user"}</h3>
      {selected && <p>{selected.email}</p>}
      <form
        key={selected?.id || "invite"}
        className="workspace-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const ok = await state.run("users", {
            action: selected ? "update" : "invite",
            id: selected?.id,
            email: f.get("email"),
            display_name: f.get("name"),
            company: f.get("company"),
            status: f.get("status"),
            roles: f.getAll("roles"),
            practice_grants: Object.fromEntries(practiceOptions.map(([key])=>[key,f.getAll("scope_"+key)]).filter(([,rights])=>rights.length)),
          });
          if (ok) {setSelected(null);setInviting(false);}
        }}
      >
        <label>
          Email
          <input
            name="email"
            type="email"
            defaultValue={selected?.email || ""}
            disabled={!!selected}
            required
          />
        </label>
        {selected && (
          <>
            <label>
              Name
              <input
                name="name"
                maxLength={120}
                defaultValue={selected.display_name}
              />
            </label>
            <label>
              Organisation
              <input
                name="company"
                maxLength={180}
                defaultValue={selected.company}
              />
            </label>
            <label>
              Account state
              <select name="status" defaultValue={selected.status}>
                {["active", "suspended", "closed"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </>
        )}
        <fieldset className="wide role-grid">
          <legend>Roles</legend>
          {roles
            .filter((x) => isOwner || ["client","vendor"].includes(x))
            .map((x) => (
              <label className="check" key={x}>
                <input
                  type="checkbox"
                  name="roles"
                  value={x}
                  defaultChecked={
                    selected?.roles.includes(x) || (!selected && x === (isOwner ? "editor" : "client"))
                  }
                />
                {x.replaceAll("_", " ")}
              </label>
            ))}
        </fieldset>
        {isOwner&&<fieldset className="wide"><legend>Practice permissions</legend><p>Each practice requires View access. Roles still limit the actions below.</p><div className="table-scroll"><table className="workspace-table"><thead><tr><th>Practice</th>{scopeRights.map(([key,label])=><th key={key}>{label}</th>)}</tr></thead><tbody>{practiceOptions.map(([key,label])=><tr key={key}><th>{label}</th>{scopeRights.map(([right,rightLabel])=><td key={right}><input aria-label={label+': '+rightLabel} type="checkbox" name={'scope_'+key} value={right} defaultChecked={selected?.practice_grants?.[key]?.includes(right)||false}/></td>)}</tr>)}</tbody></table></div></fieldset>}
        <div className="workspace-actions wide">
          <button className="primary" disabled={state.busy}>
            {selected ? "Save and revoke sessions" : "Create invitation and email code"}
          </button>
          {(selected || inviting) && (
            <button type="button" onClick={() => {setSelected(null);setInviting(false);}}>
              Cancel
            </button>
          )}
        </div>
      </form>
      </section>}
      <Result state={state} />
      <p>{total} matching {total === 1 ? "account" : "accounts"}{total > 0 && " · Page " + page + " of " + Math.ceil(total/40)}</p>
      <div className="table-scroll">
        <table className="workspace-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Roles</th>
              <th>State</th>
              <th>Manage</th>
            </tr>
          </thead>
          <tbody>
            {users.map((x) => (
              <tr key={x.id}>
                <td>
                  {x.display_name}
                  <br />
                  {x.email}
                </td>
                <td>{x.roles.join(", ")}</td>
                <td>{x.status}{x.review_reason && <p>Possible spam · {x.review_reason}</p>}</td>
                <td>
                  <Link href={"/admin/users/"+x.id}>View profile</Link>{" · "}
                  <button
                    className="text-button"
                    disabled={state.busy || (!isOwner && !x.roles.every(r=>["client","vendor"].includes(r)))}
                    onClick={() => {setInviting(false);setSelected(x);}}
                  >
                    Edit
                  </button>
                  {" · "}
                  <button
                    className="text-button"
                    disabled={state.busy}
                    onClick={() => {
                      if (confirm("Sign this user out of every device?"))
                        state.run("users", {
                          action: "revoke_sessions",
                          id: x.id,
                        });
                    }}
                  >
                    Revoke sessions
                  </button>
                  {" · "}
                  <button
                    className="text-button"
                    disabled={state.busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Close this account? Access will stop. Audit records are retained.",
                        )
                      )
                        state.run("users", { action: "close", id: x.id });
                    }}
                  >
                    Close account
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <nav className="workspace-actions" aria-label="User directory pages">{page>1 && <Link href={pageUrl(page-1)}>Previous page</Link>}{page*40<total && <Link href={pageUrl(page+1)}>Next page</Link>}</nav>
      <h3>Invitations</h3>
      <ul>
        {invitations.map((x) => (
          <li key={x.id}>
            {x.email} · {x.roles.join(", ")} ·{" "}
            {x.revoked ? "Revoked" : x.accepted_by ? "Accepted" : "Pending"}{" "}
            {!x.revoked && !x.accepted_by && isOwner && (
              <button type="button" className="text-button" disabled={state.busy}
                onClick={() => state.run("invitation_resend", { id: x.id })}>
                Resend verification email
              </button>
            )}{" "}
            {!x.revoked && !x.accepted_by && (
              <button
                className="text-button"
                onClick={() => state.run("invitation_revoke", { id: x.id })}
              >
                Revoke invitation
              </button>
            )}
          </li>
        ))}
      </ul>
      <p className="workspace-small">
        Closing an account retains business and audit records. Erasure requests
        need a retention review. Each invitee verifies their own work email before activating access.
      </p>
    </section>
  );
}
export function EnquiryManager({ items, outbox }) {
  const state = useAction();
  return (
    <section className="workspace-card">
      <h2>Enquiries</h2>
      <Result state={state} />
      {items.length ? (
        items.map((x) => (
          <details key={x.id} className="enquiry-record">
            <summary>
              {x.name} · {x.practice} · {x.status}
            </summary>
            <p>{x.email}</p>
            <p className="preserve-lines">{x.message}</p>
            <form
              className="workspace-form"
              onSubmit={(e) => {
                e.preventDefault();
                const form = new FormData(e.currentTarget);
                const qualified = form.has("qualified");
                state.run("enquiry", {
                  id: x.id,
                  status: form.get("status"),
                  ...(qualified !== Boolean(x.qualified_at) ? { qualified } : {}),
                  assigned_to: x.assigned_to,
                });
              }}
            >
              <label>
                Status
                <select name="status" defaultValue={x.status}>
                  {["new", "assigned", "in_progress", "closed"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="check">
                <input type="checkbox" name="qualified" defaultChecked={Boolean(x.qualified_at)} />
                Qualified enquiry
              </label>
              <div className="workspace-actions">
                <button disabled={state.busy}>Save status</button>
              </div>
            </form>
            <h3>Message delivery record</h3>
            {outbox
              .filter((j) => j.enquiry_id === x.id)
              .map((j) => (
                <p className="workspace-small" key={j.id}>
                  {j.recipient} · {j.kind} · {j.status}
                </p>
              ))}
          </details>
        ))
      ) : (
        <p>No enquiries available to this account.</p>
      )}
    </section>
  );
}
