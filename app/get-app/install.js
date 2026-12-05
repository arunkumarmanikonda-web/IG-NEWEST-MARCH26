import { headers } from "next/headers";
import Link from "next/link";
import { Arrow } from "../components";
import styles from "./install.module.css";

const stores = [
  { name: "Google Play", device: "Android", href: "https://play.google.com/store/apps/details?id=com.indiagully.app&gl=IN" },
  { name: "App Store", device: "iPhone & iPad", href: "https://apps.apple.com/in/app/india-gully/id6840096071" },
];

async function insideIndiaGullyApp() {
  return /\bIndiaGullyApp\//i.test((await headers()).get("user-agent") || "");
}

export async function AppFooterLink() {
  if (await insideIndiaGullyApp()) return null;
  return <Link href="/get-app" prefetch={false}>Get the India Gully app</Link>;
}

export default async function AppInstall({ landing = false }) {
  if (await insideIndiaGullyApp()) {
    if (!landing) return null;
    return <section className={styles.band}><div><h1>You’re in the India Gully app</h1>
      <Link className="text-link" href="/account">Open your workspace <Arrow /></Link></div></section>;
  }

  const Heading = landing ? "h1" : "h2";
  return (
    <section className={landing ? styles.landing : styles.band} aria-labelledby="app-install-title">
      <img className={styles.icon} src="/icon-192.png" alt="" width="76" height="76" />
      <div className={styles.copy}>
        <Heading id="app-install-title">{landing ? "Get the India Gully app" : "India Gully is now on Android and iOS"}</Heading>
        <p>Explore properties, chat with Gullu and sign in to your project data rooms.</p>
        <div className={styles.stores}>
          {stores.map(store => (
            <a key={store.name} href={store.href} className={styles.store}>
              <span><small>{store.device}</small><strong>{store.name}</strong></span><Arrow />
            </a>
          ))}
        </div>
      </div>
      <figure className={styles.qr}>
        <img src="/brand/app-download-qr.png" width="148" height="148" alt="QR code for the India Gully app download page" />
        <figcaption>Scan to get the app</figcaption>
      </figure>
    </section>
  );
}
