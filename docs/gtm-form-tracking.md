# Sokos inquiry tracking

Prepared on 2026-11-26. Production migration applied after a verified backup; application revision `4231f90e42a4d6239971963f733a3aef5d1d1f4c` deployed and verified. GTM publication and GA4 lead receipt remain unverified.

## Website behavior

All forms use `InquiryForm`. A 201 response with `saved: true` from `/api/contact` queues one `form_submit_success` event per confirmed response. Parameters: `form_id` and `form_name` use the fixed form source, `form_location` is pathname only, `lead_type` is `inquiry`. No contact fields, campaign values, or query strings enter this event. Save failures and honeypot responses do not count; email notification failure does not negate a saved inquiry. A synchronous submission lock prevents double clicks while a request is pending. A new successful submission is a new lead; cross-request retries and multiple tabs are not deduplicated server-side. A timeout after a database save can leave an untracked lead.

`VisitSource` captures entry information across frontend navigation. `sessionStorage` key `sokos-visit-source` retains the first and latest UTM campaign and gclid/gbraid/wbraid for the tab session. Untagged navigation preserves attribution; a new tagged campaign or click replaces click IDs as a group. Paths exclude query strings; referrer is origin only. Storage failure falls back to document memory. All source values are visitor supplied, bounded, and not trusted for security decisions.

Inquiry `attribution` JSON contains formId, formName, landingPage, pageUrl, referrer, first/latest UTM fields, and click identifiers. These are visible in CMS Inquiries and included in notification emails. Historical inquiries retain null attribution. No persistent visitor ID or additional external tracking script is introduced. Existing tracking consent controls remain unchanged; verify the site's actual consent policy before publishing marketing tags.

## GTM and GA4 setup

1. Set **Site Settings → Tracking → Google Tag Manager** to the verified Sokos GTM ID. No XinRong IDs are copied. If GA4 is installed in GTM, leave the direct GA4 field empty to avoid duplicate page views. Existing Clarity settings are unaffected.
2. In that container create an exact Custom Event trigger `form_submit_success`. Add Version 2 Data Layer Variables `form_id`, `form_name`, `form_location`, `lead_type`.
3. Use the intended GA4 Google tag destination and create a GA4 event `generate_lead` with those four parameters, triggered by `form_submit_success`. Mark `generate_lead` as a key event if appropriate. Do not also count automatic form_submit or submit clicks as saved leads. Confirm no pre-existing tag counts the same action.
4. Ads ID/Label are pending. If Ads tracking is needed, choose direct Ads tracking or GA4 import as the primary lead action (usually One). Review any secondary duplicate and campaign goals before publication.
5. Preview a newly saved test inquiry: one custom event and one lead tag; failed/invalid/honeypot submissions: none. Reloading alone emits no lead. Verify one page_view on load and one on navigation. Check browser requests and GA4 DebugView before publishing. A real test submission writes CMS data and may email the configured recipient; arrange that test first.

## Migration and rollout

Migration `20261126_080000_inquiry_attribution` adds a nullable JSONB column only. It was applied to the verified production database on 2026-11-26 after backup validation. Follow `docs/deployment.md`: verify current deployment/database/migration state, back up and validate the database, then apply migration before serving the new inquiry code. Local development shares the server database; do not use schema push. Roll back application code first; dropping the column via down migration destroys collected attribution, so retain it unless removal is explicitly intended.

Local checks are recorded in the task delivery. Production Site Settings contains Sokos container `GTM-KBTG6364`, confirmed read-only on 2026-11-26; the direct GA4 field is empty. GA4 destination, GTM Preview, GA4 receipt, Ads attribution, and consent behavior remain pending account/environment verification.

References: [Google data layer](https://developers.google.com/tag-platform/tag-manager/datalayer), [GA4 events](https://developers.google.com/analytics/devguides/collection/ga4/events).

## Field IDs

All inquiry input, textarea and select controls have IDs prefixed with the form ID (for example `footer-email`, `contact-page-email`, `water-product-detail-email`). Contact labels match the new IDs. The phone widget uses `contact-page-phone`, `contact-page-phone-country`, and the submitted hidden value `contact-page-phone-value`. The honeypot uses `<form-id>-website`. Field IDs identify controls only; submitted personal values are not sent to GA4/dataLayer.

All inquiry forms now include name, email, and phone. Product phone fields are optional telephone inputs with autocomplete and IDs `<form-id>-phone`; existing contact/footer requirements remain in place. The existing API and CMS phone field persist submitted values.

The existing GTM chat widget injects form `xhl_chat_form` after hydration. Its visible name/email/phone inputs retain vendor names `a1009`/`a10010`/`a10012` and receive IDs `xhl_chat_form-name`/`xhl_chat_form-email`/`xhl_chat_form-phone` when mounted. This adapter reads no submitted values and does not claim to track chat submission success.

## Production verification — 2026-11-26

Coolify deployments 20 (`e16a004`) and 21 (`4231f90`) finished successfully. HTTP inspection covered 79 pages and 116 rendered first-party form instances: all have name/email/phone and field IDs, with no duplicate page IDs. Final browser verification confirmed the contact form and delayed GTM chat widget IDs, UTM persistence across a client-side navigation and subsequent full navigation, GTM-KBTG6364 runtime loading, and no lead event on ordinary navigation. Invalid API input returned 400. Database retained 7 inquiries and 38 products, and the final image contains the applied attribution migration.

No successful production test inquiry was submitted and no test notification was sent. Saved-source persistence and the success-event path have local test coverage but were not tested by creating a production lead. The published GTM script did not contain the literal custom event `form_submit_success`; verify/configure that trigger and GA4 `generate_lead` tag in the authenticated GTM workspace, then use Preview and DebugView before claiming platform receipt. Browser loading of a GA4 script does not verify lead conversion mapping or attribution.
