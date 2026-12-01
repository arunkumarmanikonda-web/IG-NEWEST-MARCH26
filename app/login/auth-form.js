"use client";
import {listingHeading} from "../../lib/listing-heading.mjs";
import { useState } from "react";
import Link from "next/link";
export default function AuthForm({ register = false, returnTo=null, projectTitle="" }) {
  const [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [emailCode, setEmailCode] = useState(!register),
    [recovery, setRecovery] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/portal/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: recovery ? "recover" : register ? "signup" : emailCode ? "email_code" : "signin",
          email: form.get("email"),
          password: form.get("password"),
          name: form.get("name"),
          contactWebsite: register ? form.get("contactWebsite") : undefined,
          terms: form.get("terms") === "on",
          privacy: form.get("privacy") === "on",
          dataUse: form.get("dataUse") === "on",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.next) {
        if(register && data.confirmEmail) {try{sessionStorage.setItem("ig-verification-email",form.get("email"));}catch{}}
        location.assign(returnTo && ["/account","/auth/verify"].includes(data.next) ? data.next+"?next="+encodeURIComponent(returnTo) : data.next);
      }
      else setMessage(data.message);
    } catch (e) {
      setMessage(e.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="portal-form" onSubmit={submit}>
      <div className="eyebrow">YOUR ACCOUNT</div>
      <h1>
        {recovery
          ? "Recover access"
          : register
            ? (projectTitle?"Request Data Room Access":"Create your account")
            : "Welcome back."}
      </h1>
      {projectTitle && <><h2>{listingHeading(projectTitle)}</h2><p><Link className="text-link" href={"/login?next="+encodeURIComponent(returnTo)}>Already registered? Sign in</Link></p></>}
      <p>
        {register
          ? (projectTitle?"Verify your email, choose the legal name you represent and sign the project agreement. India Gully reviews your request before sharing documents.":"Register to manage your interests and request controlled information.")
          : "Receive a one-time sign-in code by email. Your registered account opens its assigned workspace."}
      </p>
      {register && projectTitle && <p>Your identity documents are encrypted during upload and in storage. <Link href="/privacy#identity-documents">How we protect your documents</Link></p>}
      {register && <div aria-hidden="true" style={{position:"absolute",left:"-10000px"}}><label>Leave empty<input name="contactWebsite" autoComplete="off" tabIndex={-1}/></label></div>}
      {register && (
        <label>
          Your name
          <input name="name" autoComplete="name" maxLength={120} required />
        </label>
      )}
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
        />
      </label>
      {!recovery && !emailCode && (
        <label>
          Password
          <input
            name="password"
            type="password"
            autoComplete={register ? "new-password" : "current-password"}
            minLength={12}
            maxLength={128}
            required
          />
          <small>At least 12 characters.</small>
        </label>
      )}
      {(register || (emailCode && !recovery)) && (
        <fieldset>
          <legend>Required agreements</legend>
          <label className="check">
            <input name="terms" type="checkbox" required />I accept the{" "}
            <Link href="/terms" target="_blank">
              Terms of Use
            </Link>
            .
          </label>
          <label className="check">
            <input name="privacy" type="checkbox" required />I have read the{" "}
            <Link href="/privacy" target="_blank">
              Privacy Notice
            </Link>
            .
          </label>
          <label className="check">
            <input name="dataUse" type="checkbox" required />I agree to the{" "}
            <Link href="/data-usage" target="_blank">
              Data Usage Policy
            </Link>
            .
          </label>
          <p>
            Marketing preferences are optional and managed separately after
            sign-in.
          </p>
        </fieldset>
      )}
      <button className="button" disabled={busy}>
        {busy
          ? "Please wait…"
          : recovery
            ? "Request recovery email"
            : register
              ? "Create account"
              : emailCode ? "Email a sign-in code" : "Sign in"}
      </button>
      <p role="status" className="portal-message">
        {message}
      </p>
      {!register && (
        <button className="text-button" type="button" onClick={() => {setEmailCode(!emailCode);setRecovery(false);setMessage("");}}>
          {emailCode ? "Use my password instead" : "Sign in with a one-time email code"}
        </button>
      )}
      {!register && (
        <p><Link href="/auth/verify">Verify your email or request a new code</Link></p>
      )}
      {!register && (
        <button
          className="text-button"
          type="button"
          onClick={() => {
            setRecovery(!recovery);
            setMessage("");
          }}
        >
          {recovery ? "Return to sign in" : "Forgot password?"}
        </button>
      )}
      {!projectTitle && <p>
        {register ? (
          <Link href={returnTo?"/login?next="+encodeURIComponent(returnTo):"/login"}>Already registered? Sign in</Link>
        ) : (
          <Link href="/register">Create an account</Link>
        )}
      </p>}
    </form>
  );
}
