export const sourceFields = ["formId", "formName", "landingPage", "pageUrl", "referrer", "utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent", "firstUtmSource", "firstUtmMedium", "firstUtmCampaign", "firstUtmTerm", "firstUtmContent", "gclid", "gbraid", "wbraid"] as const;
export type InquirySource = Partial<Record<(typeof sourceFields)[number], string>>;
const campaignFields = ["utmSource", "utmMedium", "utmCampaign", "utmTerm", "utmContent"] as const;
const clickFields = ["gclid", "gbraid", "wbraid"] as const;
const storageKey = "sokos-visit-source";
let memorySource: InquirySource = {};

export function parseSource(value: unknown): InquirySource | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const result: InquirySource = {};
  for (const field of sourceFields) {
    const entry = (value as Record<string, unknown>)[field];
    if (entry === undefined) continue;
    if (typeof entry !== "string" || entry.length > 500) return null;
    result[field] = entry.trim();
  }
  return result;
}

export function visitSource(previous: InquirySource, href: string, referrer: string): InquirySource {
  const url = new URL(href);
  const result = { ...previous, landingPage: previous.landingPage || url.pathname.slice(0, 500) };
  if (!previous.landingPage) {
    // Retain only the referring origin, never its query string or personal details.
    try { result.referrer = new URL(referrer).origin.slice(0, 500); } catch { result.referrer = ""; }
  }
  const campaign: InquirySource = {};
  campaignFields.forEach((field) => {
    const parameter = field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
    const value = url.searchParams.get(parameter)?.trim().slice(0, 200);
    if (value) campaign[field] = value;
  });
  const tagged = Object.keys(campaign).length > 0;
  if (tagged) {
    if (!campaignFields.some((field) => result[`first${field[0].toUpperCase()}${field.slice(1)}` as keyof InquirySource])) {
      campaignFields.forEach((field) => {
        result[`first${field[0].toUpperCase()}${field.slice(1)}` as keyof InquirySource] = campaign[field] || "";
      });
    }
    campaignFields.forEach((field) => { result[field] = campaign[field] || ""; });
  }
  if (tagged || clickFields.some((field) => url.searchParams.has(field))) {
    clickFields.forEach((field) => { result[field] = url.searchParams.get(field)?.trim().slice(0, 200) || ""; });
  }
  return result;
}

export function captureSource(): InquirySource {
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (stored) memorySource = parseSource(JSON.parse(stored)) || memorySource;
  } catch { /* Storage may be unavailable. */ }
  memorySource = visitSource(memorySource, window.location.href, document.referrer);
  try { sessionStorage.setItem(storageKey, JSON.stringify(memorySource)); } catch { /* Keep document memory. */ }
  return { ...memorySource, pageUrl: window.location.pathname.slice(0, 500) };
}

export function trackInquiry(status: number, saved: unknown, source: string, pathname: string) {
  if (status !== 201 || saved !== true) return;
  try {
    const target = window as Window & { dataLayer?: unknown[] };
    target.dataLayer = target.dataLayer || [];
    target.dataLayer.push({ event: "form_submit_success", form_id: source, form_name: source, form_location: pathname, lead_type: "inquiry" });
  } catch { /* Analytics must never interrupt a saved inquiry. */ }
}
