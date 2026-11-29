"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useRef } from "react";
import { Arrow } from "./components";
import PracticeStrip from "./practice-strip";
import Gullu from "./gullu/widget";

export default function Navigation({ groups, practices, residences = null, whatsAppLink }) {
  const path = usePathname();
  const showPractices = path === "/" || /^\/(practices|horeca|opportunities)(\/|$)/.test(path) && !path.endsWith("/teaser");
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  function close() {
    setOpen(false);
    root.current
      ?.querySelectorAll("details[open]")
      .forEach((x) => x.removeAttribute("open"));
  }
  useEffect(() => {
    close();
  }, [path]);
  return (
    <>
    <header
      ref={root}
      className="site-header"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          const d = e.target.closest("details");
          close();
          d?.querySelector("summary")?.focus();
        }
      }}
    >
      <Link
        href="/"
        className="brand"
        aria-label="India Gully home"
        onClick={close}
      >
        <img
          src="/brand/logo-dark.svg"
          alt="India Gully. Celebrating Desiness."
          width="224"
          height="52"
        />
      </Link>
      <button
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="primary-navigation"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close" : "Menu"}
        <span aria-hidden="true">{open ? "×" : "+"}</span>
      </button>
      <nav
        id="primary-navigation"
        className={open ? "site-nav is-open" : "site-nav"}
        aria-label="Primary"
      >
        {groups.slice(0, 2).map((g) => (
          <details
            className="nav-group"
            key={g.title}
            onToggle={(e) => {
              if (e.currentTarget.open)
                root.current?.querySelectorAll("details[open]").forEach((x) => {
                  if (x !== e.currentTarget) x.removeAttribute("open");
                });
            }}
          >
            <summary>
              {g.title}
              <span aria-hidden="true">⌄</span>
            </summary>
            <div className="nav-dropdown">
              {g.links.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  onClick={close}
                  aria-current={path === href ? "page" : undefined}
                >
                  {label}
                  <Arrow />
                </Link>
              ))}
            </div>
          </details>
        ))}
        {residences ? <details className="nav-group">
          <summary>Real Estate<span aria-hidden="true">⌄</span></summary>
          <div className="nav-dropdown">
            {[["/opportunities", "Real Estate Listings"], ["/retail-leasing", "Retail leasing"], [residences.href, residences.name]].map(([href, label]) => (
              <Link key={href} href={href} onClick={close} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>{label}<Arrow /></Link>
            ))}
          </div>
        </details> : <Link
          href="/opportunities"
          aria-current={path.startsWith("/opportunities") ? "page" : undefined}
          onClick={close}
        >
          Real Estate Listings
        </Link>}
        <Link
          href="/horeca"
          aria-current={path === "/horeca" ? "page" : undefined}
          onClick={close}
        >
          HORECA
        </Link>
        <details className="nav-group">
          <summary>
            {groups[2].title}<span aria-hidden="true">⌄</span>
          </summary>
          <div className="nav-dropdown">
            {groups[2].links.map(([href, label]) => (
              <Link key={href} href={href} onClick={close}>
                {label}
                <Arrow />
              </Link>
            ))}
          </div>
        </details>
        <Link
          href="/search"
          onClick={close}
          aria-current={path === "/search" ? "page" : undefined}
        >
          Search
        </Link>
        <Link href="/contact" className="nav-contact" onClick={close}>
          Let’s talk <Arrow />
        </Link>
      </nav>
    </header>
    {showPractices && <PracticeStrip practices={practices} />}
    {path && !/^\/(admin|account|login|auth|register|unsubscribe|pay|checkout|gullu)(\/|$)/.test(path) && !path.endsWith("/teaser") && <Gullu whatsAppLink={whatsAppLink} />}
    </>
  );
}
