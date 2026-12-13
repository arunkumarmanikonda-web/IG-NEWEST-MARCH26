# India Gully organic search tests

The staff report at /admin/traffic#organic-search shows search copy, Google page metrics and opted-in contact activity. Only verified staff with settings management permission can pause, resume or restore a test. Pausing ends running tests and hides retained copy. Resuming restores retained copy, and the next cycle considers other eligible revisions. Stopping an individual test restores the CMS wording for that revision. Publishing a new revision supersedes any previous test.

## Coverage

Every published listing, retail mandate, HORECA product, Perspective, practice, person and project enters the private inventory through its public snapshot. Jobs follow the public careers feed. Static routes include policies and the company pages. Compare canonical sitemap paths against the inventory after route changes. New products also appear in the server-rendered HORECA directory. Removing a publication immediately removes its copy and its inventory entry. Historical observations expire separately.

The staff table includes pages without a Google sample and explains which pages retain their published wording. Confidential teasers keep their approved copy. Closed assets and unreviewed portfolio references are never promoted. Only the current tested page receives its variant. Product markup uses public facts without inventing price or availability. When a Google report contains more than 1,000 matching pages, import in batches of at most 1,000.

## Data source and checks

Use only the verified https://indiagully.com/ URL-prefix property in Google Search Console. The existing traffic task imports site totals and the separate Pages report. Select Web, all countries and devices, no query filter, 28 completed Google dates, and include average position. Retain only exact canonical paths that appear in ig_private.organic_inventory. Never import query strings, search terms, PDFs, private routes or visitor identifiers. The scheduled importer depends on the authorised Google session. If access is lost, refresh that session and backfill site totals before page windows. No Google credentials are stored in this repository.

The restricted import function takes the property URL, first date, last date and a JSON array of objects containing path, clicks, impressions and position. Each window has 28 complete daily totals in ig_private.search_daily. Reimporting a window updates that date in place. Missing pages remain unknown. Never sum overlapping windows or reconcile per-URL totals as if they were site totals. Only aggregated page samples are retained for 180 days. Tests retain baseline and outcome figures.

## Daily selection

The ig-organic-search database job runs daily at 04:45 UTC. The process uses Pacific dates for Google and Indian dates for website events. It accepts the most recent completed Google window only when no more than four days old. The daily cycle starts every eligible revision without a shared limit. A candidate needs at least 21 complete days since publication, 80 impressions, a position from 4 to 20 and a CTR below 2%. Partial revision coverage is flagged. Static alternatives must match both original metadata fields. Listing changes never override the CMS lifecycle, gated rooms or commercial fields.

For each test, skip the launch date and the next seven Google days. Compare against the first fresh, non-overlapping 28-day sample available in the review window. Require at least 80 impressions, at least half of prior impressions, three extra clicks, a higher click rate per day of exposure, a CTR gain above 20%, a pooled two-proportion score above 1.96 and no position loss greater than two. These are operating thresholds. Search position, demand, result wording and page changes can all affect results. This is an observational comparison.

Unclear or weaker results restore original metadata. When the page report stays unavailable for more than ten days after the review date, the test expires. A read error serves original metadata. Use the admin controls to restore any retained change. Public cards link only to published, topic-matched articles and eligible spaces. Article structured data uses visible titles and publication dates.

## Release checks

Run npm test, npm run test:workflows, npm run build and npm run test:browser. Confirm the production site is indexable, the canonical matches the published route, search wording renders in server HTML, and the staff screen requires authentication. Verify the database job and the latest imported page date after each release. Do not enable the production cycle in staging.
