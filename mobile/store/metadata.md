# India Gully store submission copy

The [1.1.0 candidate](release-1.1.0.md) contains the proposed listing, release notes and device checks for both stores. The records below describe earlier builds.

Current Android outcome: **1.0.2 (4) is available to internal testers**. Google Play published release 3, **1.0.2 (4) - Sign in and Careers**, at **03:56 IST on 27 November 2026** and shows **Not reviewed**. The updated description and eight new native screenshots are saved in the Play listing draft, ordered Home, client sign-in, Careers, Explore, property detail, product detail, HORECA and staff sign-in. See the [Careers and sign-in release record](../../docs/careers-release-2026-11-27.md) for verified source/build and native QA evidence. The existing [internal tester invitation](https://play.google.com/apps/internaltest/4700795783250438794) is unchanged; installation of this update on the owner's device has not been verified. Internal testing is not a public production release or store-review approval.

Released Android update 1.0.2 (4): a persistent header **Sign in** button plus Home and More entries open client sign-in and registration inside the app. Staff workspace remains separate at the bottom of More. Careers opens the live public vacancy/application service within the app. The shared changes also passed the iOS simulator build and native Home capture; Apple organisation enrolment **AKA28L843M** remains **Pending**, so no iOS TestFlight or App Store release is claimed.

Earlier release 1.0.1 (3), 27 November 2026 at 02:06 IST: Staff access moved inside the app with a fresh session-local login entry. See the [earlier release history](release-2026-11-27.md). Google may display the package-based temporary name before its first review; the configured display name and the actual APK's effective native launcher label are India Gully.

Historical preparation inventory: prepared 19 November 2026; Google Play registration inventory updated 26 November 2026. The following registration-stage entries predate the internal release recorded above.

## Google Play registration inventory · 26 November 2026

| Field | Observed console state |
| --- | --- |
| Organization | VIVACIOUS ENTERTAINMENT AND HOSPITALITY PRIVATE LIMITED, fully verified |
| Developer account | India Gully; `5427201876355496625` |
| D-U-N-S | `861292521` |
| App record | India Gully; `4972470966544697358`, created as a draft |
| Package | `com.indiagully.app`; availability checked and accepted |
| Pricing, language and category | Free; English (United States), `en-US`; Business |
| Contacts | Approved developer/support contacts saved; email and phone verification completed |
| Store copy | Short and full descriptions saved as a draft |
| Privacy policy | `https://indiagully.com/privacy` saved as a draft; full privacy/deletion review still required |
| Release | No production AAB uploaded or release submitted; signing and native store assets remain pending |
| Apple | Unchanged by this registration work; no Apple membership/app-record verification claimed |

## Listing fields

| Field | Prepared value |
| --- | --- |
| App name | India Gully |
| Apple subtitle | Properties, HORECA & insights |
| Google short description | Explore properties, retail spaces, HORECA products and business insights. |
| Primary category | Business |
| Primary listing language | Google Play: English (United States), en-US; Apple language selection pending |
| Version | Android 1.0.2 (4), published to internal testing; iOS 1.0.2 (4), unsigned simulator build only |
| Website | https://indiagully.com |
| Support URL | https://indiagully.com/contact |
| Support email | hello@indiagully.com |
| Deletion URL | https://indiagully.com/delete-account; release with the new account-deletion entry and return path |
| Privacy URL | https://indiagully.com/privacy; publish the mobile/Gullu updates described in privacy-disclosures.md before submission |
| Copyright | 2026 Vivacious Entertainment and Hospitality Private Limited |
| Package / bundle ID | Android: com.indiagully.app accepted in the Play app record; iOS identifier remains provisional until checked in Apple's account |
| Store seller / developer account | Google Play: VIVACIOUS ENTERTAINMENT AND HOSPITALITY PRIVATE LIMITED, developer name India Gully; Apple enrollment pending |
| Distribution | Free download; no native in-app purchases or subscriptions in this release |

## Full description

India Gully brings property opportunities, retail leasing, hospitality procurement and commercial perspectives together in one place.

Explore property briefs by keyword and location. Browse promoter spaces and brand requirements, review published facts and tags, and open the complete brief when you want to learn more.

Find HORECA products by collection, SKU, product name or brand. Explore the details and send a contextual enquiry to the India Gully team through our secure website.

Build your own shortlist. Save public briefs on your device, revisit saved text when you are offline, and share a listing using your phone's sharing options. Refresh the catalogue to see the latest published information and updates to your saved entries. Images and full website pages need an internet connection.

Read Perspectives and discover India Gully's practices across real estate, transactions, debt and special situations, hospitality, retail leasing, entertainment and HORECA procurement. Published India Gully Residences launch information appears when it is available.

Meet Gullu, your India Gully buddy, through the secure website. Use Sign in at the top of the app to register or access your client dashboard and authorised data rooms within India Gully, with the website's sign-in and access controls.

Explore Careers from Home or More, browse current roles and apply through our secure recruitment form inside the app.

India Gully is a brand of Vivacious Entertainment and Hospitality Private Limited. Property and product availability may change. An enquiry does not reserve a property or confirm an order.

Authorised team members can open the separate Staff sign-in at the bottom of More and sign in within the app, using their existing staff verification. Browser-only connections and exports open externally when requested.

## Apple keywords

property,real estate,retail,leasing,hospitality,HORECA,procurement,advisory,insights,careers

Do not add financial-return claims, hotel booking claims, native chat/data-room claims, unimplemented push notifications, or unsupported “best” rankings.

## Review notes

This is a native catalogue and discovery app. Home, property/retail filters, HORECA collection and SKU search, native detail sheets, on-device shortlists, offline saved text and native sharing work without registration. Data is read from the published public catalogue at https://indiagully.com/api/mobile/catalogue.

Gullu and contextual enquiries open India Gully's HTTPS website in the system browser. Client sign-in, registration, Careers and staff access use the first-party site within a restricted embedded WebView. Each fresh client/staff entry completes a session-local reset before the normal login form; existing verification and permissions still apply. Careers applications require explicit recruitment consent and are not copied into the public native cache. External connections and exports use an explicit browser choice. Private records are not copied into the native shortlist/cache; WebView authentication cookies and web storage are separate. Installing the app grants no staff permissions.

Suggested public review path: Home → Explore → open a listing → Save → Saved → Share; HORECA → choose a collection → search a SKU or brand; More → Perspectives. Pull to refresh retrieves the latest catalogue. Test offline Saved only after saving a published brief online.

Provide a dedicated reviewer account and a synthetic demonstration room if the store requests access to restricted features. Do not give reviewers owner credentials, live client documents, production OTPs, signing credentials or MFA recovery codes. Credentials belong in the console's protected review fields, never this repository. No reviewer account has been created by this preparation.

## Screenshots and artwork

Capture the actual final app on simulators/emulators. Do not fabricate UI or expose client/staff data. Use published content whose image rights are cleared. Recommended sequence: native Home, Explore filters, property detail, HORECA collection, SKU detail, Saved, Perspectives, the prominent client Sign in entry, Careers, and More with the separate staff sign-in footer.

| Asset | Production specification |
| --- | --- |
| Apple iPhone | Use a currently accepted large-display size, for example 1320 × 2868 portrait; no alpha/transparency |
| Apple iPad | Required because supportsTablet is true; 2064 × 2752 or 2048 × 2732 portrait |
| Google Play phone | 2–8 real screenshots; prepare at least four at 1080 × 1920 portrait; PNG/JPEG, no alpha |
| Google Play feature graphic | 1024 × 500; JPEG or 24-bit PNG without alpha |
| Google Play store icon | 512 × 512 PNG; at most 1024 KB; distinct from adaptive foreground asset |
| App icon | Verify the final native 1024 × 1024 icon and platform-generated variants; no transparent iOS icon |

The supported capture-size list can change. Check the active console against [Apple screenshot specifications](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/) and [Google preview-asset specifications](https://support.google.com/googleplay/android-developer/answer/9866151) when uploading. Website screenshots or the browser-exported app are not substitutes for final native-build screenshots.

## Historical upload prerequisites at preparation

This table preserves the preparation snapshot. Signing, the internal Android release and native screenshot uploads have since completed; the current [27 November release record](release-2026-11-27.md) supersedes those rows and lists the remaining public-release gates.

| Item | Status at preparation |
| --- | --- |
| Android signed production AAB | Production workflow prepared; upload-key secrets and approved public certificate fingerprint must be provisioned before a signed AAB can be built. Existing review APK uses a development key |
| iOS signed production IPA | Not supplied by the existing CI; its .app is an unsigned simulator build |
| Play Console developer account, app record, verification and release access | Organization account fully verified and draft India Gully app created; account/app IDs above. No binary or release submitted |
| Apple Developer membership, team, agreements, App Store Connect app record | App Store Connect requires sign-in; membership, team and app record are not yet verified |
| Expo account/project and ownership | Not verified; no project ID is configured |
| Android upload signing credentials and Play submission service account | Upload key not provisioned in the production workflow. Manual Play upload does not require a service account; no submission service account has been configured |
| Apple distribution provisioning/signing and upload credentials | Not verified |
| Actual device acceptance | Record the tested build, device/OS, result and date after testing |
| Account deletion and privacy declarations | See privacy-disclosures.md; resolve before production submission |
| Content rating, audience and financial-features questionnaires | Complete from actual app/web flows; do not infer answers from the Business category |
| Screenshot pack and reviewer access | App phone/tablet web review frames captured in CI; native store screenshot set and reviewer account remain pending |

Expo can submit a signed Android AAB to an existing Play app with configured service-account credentials. The first release can use the internal-testing track; completing the listing and production requirements is separate. iOS submission requires a signed IPA and Apple account credentials; processing into TestFlight is separate from submitting the app for App Review. See [Android submission](https://docs.expo.dev/submit/android.md) and [iOS submission](https://docs.expo.dev/submit/ios.md).

For a newly created personal Google developer account, inspect the applicable testing gate: the current rule requires 12 opted-in closed testers for 14 continuous days before applying for production access. Do not assume this applies to an established organisation account. See [Google personal-account testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465).

Apple review is discretionary. The native search, detail, saved/offline and sharing features support utility beyond a website link collection; do not describe external-browser features as native. See [App Review Guidelines, section 4.2](https://developer.apple.com/app-store/review/guidelines/).
