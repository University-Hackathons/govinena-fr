import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mergeMessages, missingKeys, placeholders } from "../src/i18n/merge.ts";
import { digits, formatDateTime, formatLKR, formatNumber } from "../src/i18n/format.ts";
import { validationKeys } from "../src/i18n/validation-keys.ts";
import { produceFormSchema } from "../src/features/produce/schema.ts";
import { formatComparisonLKR } from "../src/features/comparisons/schema.ts";
import { chartRows } from "../src/features/dashboard/schema.ts";

const load = (locale) => JSON.parse(readFileSync(new URL(`../src/messages/${locale}.json`, import.meta.url), "utf8"));
const catalogs = { en: load("en"), si: load("si"), ta: load("ta") };
const SINHALA = /[඀-෿]/, TAMIL = /[஀-௿]/;
function flatten(tree, prefix = "") {
  return Object.entries(tree).flatMap(([key, value]) => typeof value === "string" ? [[prefix + key, value]] : flatten(value, `${prefix}${key}.`));
}

test("all three languages load with every key translated", () => {
  for (const locale of ["si", "ta"]) {
    assert.deepEqual(missingKeys(catalogs.en, catalogs[locale]), [], locale);
    assert.deepEqual(missingKeys(catalogs[locale], catalogs.en), [], `${locale} has keys English lacks`);
  }
  const si = flatten(catalogs.si), ta = flatten(catalogs.ta);
  assert.ok(si.filter(([, text]) => SINHALA.test(text)).length > si.length * 0.9);
  assert.ok(ta.filter(([, text]) => TAMIL.test(text)).length > ta.length * 0.9);
  assert.equal(catalogs.si.nav.dashboard, "උපකරණ පුවරුව");
  assert.equal(catalogs.ta.nav.dashboard, "கட்டுப்பாட்டுப் பலகை");
});

test("translations keep the same placeholders, so values are never dropped or invented", () => {
  const english = Object.fromEntries(flatten(catalogs.en));
  for (const locale of ["si", "ta"]) {
    for (const [key, text] of flatten(catalogs[locale])) {
      assert.deepEqual(placeholders(text), placeholders(english[key]), `${locale}:${key}`);
      // Translators must not hardcode numbers that English supplies through placeholders.
      const englishNumbers = english[key].match(/\d+(?:[.,]\d+)*/g) ?? [];
      assert.deepEqual((text.match(/\d+(?:[.,]\d+)*/g) ?? []).filter((n) => !englishNumbers.includes(n)), [], `${locale}:${key}`);
    }
  }
});

test("missing translations fall back to English", () => {
  const merged = mergeMessages(catalogs.en, { nav: { dashboard: "ඩෑෂ්" , produce: "  " }, extra: "ignored" });
  assert.equal(merged.nav.dashboard, "ඩෑෂ්");
  assert.equal(merged.nav.produce, "Produce");
  assert.equal(merged.nav.history, "History");
  assert.equal(merged.extra, undefined);
});

test("LKR, number and date formatting never change values across languages", () => {
  for (const value of ["19700.00", "-1000.005", "0.004", "1234567.125", "25700"]) {
    const formatted = { en: formatLKR(value, "en"), si: formatLKR(value, "si"), ta: formatLKR(value, "ta") };
    assert.equal(digits(formatted.si), digits(formatted.en), value);
    assert.equal(digits(formatted.ta), digits(formatted.en), value);
    assert.equal(formatted.en, formatComparisonLKR(value));
  }
  assert.match(formatLKR("19700", "si"), /^රු\. /);
  assert.match(formatLKR("19700", "ta"), /^ரூ\. /);
  assert.equal(formatLKR("-0.001", "si"), "රු. 0.00");
  for (const locale of ["en", "si", "ta"]) assert.equal(digits(formatNumber("1234567.125", locale)), "1234567125");
  assert.match(formatDateTime("2026-12-10T05:00:00Z", "si"), /2026/);
  assert.match(formatDateTime("2026-12-10T05:00:00Z", "ta"), /டிச/);
  const rows = chartRows({ crop_id: "tomato", crop_name: "Tomato", markets: 1, observation_days: 1, points: [{ date: "2026-12-02", median_price_per_kg: "120.00", min_price_per_kg: "120.00", max_price_per_kg: "120.00", observations: 1 }] }, "2026-12-01", "2026-12-02", "si");
  assert.deepEqual(rows.map((row) => row.median), [null, 120]);
});

test("every produce validation message has a translation in all languages", () => {
  const bad = { crop_id: "", quantity_kg: "0", quality: "", notes: "\u0001", harvested_at: "2999-01-01T10:00", sell_by: "2000-01-01T10:00", district: "", town: "a", latitude: "1", longitude: "", status: "available" };
  const result = produceFormSchema.safeParse(bad);
  assert.equal(result.success, false);
  const messages = [...new Set(result.error.issues.map((issue) => issue.message))];
  assert.ok(messages.length >= 6);
  for (const message of messages) {
    const key = validationKeys[message];
    assert.ok(key, `unmapped validation message: ${message}`);
    for (const locale of ["en", "si", "ta"]) assert.ok(catalogs[locale].validation[key], `${locale}:${key}`);
  }
  for (const key of Object.values(validationKeys)) assert.ok(catalogs.en.validation[key], key);
});
