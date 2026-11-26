import assert from "node:assert/strict";
import test from "node:test";
import { parseSource, visitSource, trackInquiry } from "./inquiry-tracking.ts";
import { parseInquiry } from "./inquiry.ts";

test("keeps first campaign, replaces latest campaign and clears stale click IDs", () => {
  const first = visitSource({}, "https://sokos-machine.com/contact?utm_source=google&utm_campaign=water&gclid=click1", "https://example.com/path?email=private");
  assert.equal(first.referrer, "https://example.com");
  assert.equal(first.landingPage, "/contact");
  assert.deepEqual(visitSource(first, "https://sokos-machine.com/products", ""), first);
  const latest = visitSource(first, "https://sokos-machine.com/?utm_source=linkedin", "");
  assert.equal(latest.firstUtmSource, "google");
  assert.equal(latest.utmSource, "linkedin");
  assert.equal(latest.utmCampaign, "");
  assert.equal(latest.gclid, "");
  const click = visitSource(first, "https://sokos-machine.com/?wbraid=new", "");
  assert.equal(click.gclid, "");
  assert.equal(click.wbraid, "new");
});

test("rejects malformed source values and drops unknown fields", () => {
  assert.equal(parseSource({ utmSource: 123 }), null);
  assert.equal(parseSource({ gclid: "a".repeat(501) }), null);
  assert.deepEqual(parseSource({ utmSource: " google ", email: "private" }), { utmSource: "google" });
  assert.equal(parseInquiry({ name: "Ada", email: "ada@example.com", attribution: [] }), null);
  assert.equal(parseInquiry({ name: "Ada", email: "ada@example.com", attribution: { utmSource: "google" } })?.attribution?.utmSource, "google");
});

test("only confirmed saved responses queue a lead and analytics failures are isolated", () => {
  const target = { dataLayer: [] as unknown[] };
  Object.defineProperty(globalThis, "window", { value: target, configurable: true });
  try {
    trackInquiry(400, false, "contact-page", "/contact");
    trackInquiry(200, undefined, "contact-page", "/contact");
    trackInquiry(201, false, "contact-page", "/contact");
    assert.equal(target.dataLayer.length, 0);
    trackInquiry(201, true, "contact-page", "/contact");
    assert.deepEqual(target.dataLayer, [{ event: "form_submit_success", form_id: "contact-page", form_name: "contact-page", form_location: "/contact", lead_type: "inquiry" }]);
    Object.defineProperty(target, "dataLayer", { get() { throw new Error("blocked"); } });
    assert.doesNotThrow(() => trackInquiry(201, true, "contact-page", "/contact"));
  } finally { Reflect.deleteProperty(globalThis, "window"); }
});
