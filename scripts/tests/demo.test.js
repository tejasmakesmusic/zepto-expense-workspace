const test = require("node:test");
const assert = require("node:assert/strict");

const { buildDemoData } = require("../serve_demo");

test("demo data covers matched, mismatched, missing and failed orders", () => {
  const { rows, summary } = buildDemoData()["zepto_reconciliation.json"];
  assert.equal(rows.length, 24);
  assert.deepEqual(summary.status_counts, {
    complete: 18,
    amount_mismatch: 2,
    missing_invoice: 2,
    missing_invoice_html_captured: 1,
    download_failed: 1,
  });
});
