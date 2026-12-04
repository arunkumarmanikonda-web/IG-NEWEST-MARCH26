# India Gully on WhatsApp

Use the India Gully AiSensy project and its official sender +91 89889 88988. The payment campaign has separate settings. The client workspace and Gullu use these paths.

| Purpose | AiSensy API campaign | Template body parameters in order |
| --- | --- | --- |
| Changes to a client's request | india_gully_project_status | Request type, reference, customer-visible status |
| New public listings in selected practices | india_gully_listing_alert | Practice, public title, published India Gully URL |

After template approval, select the matching template for each API campaign in AiSensy and set the campaign live. Store its exact name in the corresponding production campaign variable in env.example. Use the India Gully project API key. The scheduled worker checks active account status, WhatsApp number confirmation, current consent and current source records before claiming sends. An uncertain provider receipt is never automatically resent. The initial limit is 20 claims per rolling 24 hours across these two campaigns. No historical listings or requests are backfilled.

## Gullu flow

Create an inbound customer-service flow for the official number. Route an inbound greeting to Gullu once. The endpoint introduces Gullu and asks what to call the customer. Disable any overlapping welcome-message automation for the same trigger. Capture the customer's message and use the WhatsApp sender number supplied by AiSensy. Preserve the previous context value in a per-contact attribute. Clear context when the conversation ends.

Use an API Request block with POST to https://indiagully.com/api/whatsapp/gullu, JSON content and an Authorization bearer header containing the dedicated production AISENSY_GULLU_FLOW_SECRET. The payload has sender, question and optional context string fields. For audio, send messageType set to voice and the provider transcript in transcript if available. Without a transcript the endpoint returns handoff for staff to listen. Keep the integration master key and the outbound campaign API key out of this flow.

On a successful response, map action, reply and context. For reply, display the reply and accept the next incoming message. For handoff, route to Request Intervention and pause the bot while staff own the conversation. Route callback errors and unsupported attachments to the same staff queue. Ensure AiSensy's opt-out handling also sends inbound STOP to the endpoint so account preferences and provider suppression agree. Never send the opaque context attribute to a customer.

Test with a business-controlled recipient. Verify a published listing answer and its follow-up, AGENT with human takeover, LINK from the matching number, STOP, and one delivery for each active campaign. Then enable AISENSY_WHATSAPP_ENROLMENT in production. Signed-in clients can choose independent project and sector preferences in /account/preferences. The 10-minute LINK instruction binds the number to the account. Private terms and documents stay behind portal sign-in.
