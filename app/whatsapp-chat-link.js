import { cookies, headers } from "next/headers";
import { isMobileShell } from "../lib/mobile-workspace.mjs";

export default async function WhatsAppChatLink({ children = "Chat on WhatsApp" }) {
  const [requestHeaders, requestCookies] = await Promise.all([headers(), cookies()]);
  if (isMobileShell("", requestCookies.get("ig_mobile_workspace")?.value, requestHeaders.get("user-agent"))) {
    return null;
  }
  return (
    <a href="https://wa.aisensy.com/aabwe7" target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}
