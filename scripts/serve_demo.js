// Opens the dashboard with invented orders, so you can try it without a Zepto account.
// Everything is written to demo/, which Git ignores. Your own invoices/ and outputs/ are never touched.

const fs = require("node:fs/promises");
const path = require("node:path");

const { buildReconciliation } = require("./lib/zepto_reconciliation");
const { createWorkspaceServer } = require("./serve_zepto_workspace");

const ROOT = path.resolve(__dirname, "..");
const DEMO_DIR = path.join(ROOT, "demo");
const OUTPUTS_DIR = path.join(DEMO_DIR, "outputs");

// [item, price in rupees]
const BASKETS = [
  [["Toned Milk 500 ml", 29], ["Whole Wheat Bread 400 g", 45], ["Farm Eggs 6 pcs", 62]],
  [["Basmati Rice 1 kg", 139], ["Toor Dal 1 kg", 168], ["Onion 1 kg", 38], ["Tomato Hybrid 500 g", 24]],
  [["Dishwash Liquid 500 ml", 105], ["Garbage Bag Medium 30 pcs", 89]],
  [["Potato Chips 90 g", 30], ["Dark Chocolate 55 g", 100], ["Soft Drink 750 ml", 40]],
  [["Paneer 200 g", 92], ["Curd 400 g", 48], ["Mushroom Button 200 g", 55]],
  [["Shampoo 180 ml", 175], ["Bath Soap 4 x 100 g", 148]],
  [["Atta 5 kg", 262], ["Potato 1 kg", 32], ["Toned Milk 1 l", 56]],
  [["Floor Cleaner 1 l", 199], ["Tissue Roll 4 pcs", 120]],
];

// What went right or wrong with each order. "ok" means the invoice matches the order.
const STORIES = [
  "ok", "ok", "mismatch", "ok", "no_invoice", "ok", "ok", "ok", "page_only", "ok", "ok", "mismatch",
  "ok", "ok", "ok", "failed", "ok", "ok", "ok", "ok", "ok", "no_invoice", "ok", "ok",
];

const pad = (number, width = 2) => String(number).padStart(width, "0");
const rupees = (value) => value.toFixed(2);

function buildDemoData() {
  const orders = [];
  const results = [];
  const invoiceRows = [];
  const htmlFallbacks = [];

  STORIES.forEach((story, index) => {
    const id = `demo-order-${pad(index + 1)}`;
    const items = [...BASKETS[index % BASKETS.length], ...(index % 3 === 0 ? [["Banana 6 pcs", 42]] : [])];
    const total = items.reduce((sum, [, price]) => sum + price, 0);
    const date = `2026-${pad(2 + Math.floor(index / 6))}-${pad(3 + (index % 6) * 4)}T19:${pad((index * 7) % 60)}:00+05:30`;
    const order = {
      order_id: id,
      order_url: "",
      order_date_iso: date,
      order_amount_display: `₹${total}`,
      order_amount_value: total,
      order_status_text: "Order delivered",
      order_card_text: items.map(([name]) => name).join(", "),
      in_scope_from_start_date: true,
    };
    orders.push(order);

    if (story === "ok" || story === "mismatch") {
      const file = `${id}.pdf`;
      const invoiceValue = story === "mismatch" ? total + 15 : total;
      results.push({ order_id: id, status: "downloaded", file: "" });
      items.forEach(([name, price]) => {
        const taxable = price / 1.05;
        invoiceRows.push({
          source_file: file,
          source_order_id: id,
          invoice_number: `DEMO-INV-${pad(index + 1, 4)}`,
          order_number: `DEMO-${pad(index + 1, 4)}`,
          invoice_date: date.slice(0, 10),
          seller_name: "Example Groceries",
          item_description: name,
          quantity: "1",
          product_rate: rupees(price),
          discount_percent: "0",
          taxable_amount: rupees(taxable),
          cgst_rate: "2.5",
          sgst_rate: "2.5",
          cgst_amount: rupees((price - taxable) / 2),
          sgst_amount: rupees((price - taxable) / 2),
          cess_rate: "0",
          cess_amount: "0.00",
          line_total_amount: rupees(price),
          invoice_value: rupees(invoiceValue),
          parse_quality: "full",
        });
      });
      return;
    }

    if (story === "page_only") {
      const captured = {
        html_capture_status: "captured",
        html_capture_source: "demo",
        html_items_text: items.map(([name, price]) => `${name} ₹${price}`).join(" "),
        html_bill_summary_text: `Item Total ₹${total} Total Bill ₹${total}`,
      };
      results.push({ order_id: id, status: "missing_button", ...captured });
      htmlFallbacks.push({ order_id: id, order_date_iso: date, ...captured });
      return;
    }

    results.push(story === "failed"
      ? { order_id: id, status: "error", error: "The download timed out." }
      : { order_id: id, status: "missing_button" });
  });

  const downloadSummary = { startedFrom: "2026-02-01", results };
  return {
    "zepto_orders_ledger.json": { startedFrom: "2026-02-01", ordersDiscovered: orders.length, orders },
    "zepto_download_summary.json": downloadSummary,
    "zepto_invoice_rows.json": invoiceRows,
    "zepto_html_fallbacks.json": htmlFallbacks,
    "zepto_reconciliation.json": buildReconciliation({
      startedFrom: "2026-02-01",
      orders,
      ordersDiscovered: orders.length,
      downloadSummary,
      invoiceRows,
    }),
  };
}

async function main() {
  await fs.mkdir(OUTPUTS_DIR, { recursive: true });
  for (const [name, payload] of Object.entries(buildDemoData())) {
    await fs.writeFile(path.join(OUTPUTS_DIR, name), JSON.stringify(payload, null, 2), "utf8");
  }

  const port = Number(process.env.PORT || 4317);
  createWorkspaceServer({ baseDir: DEMO_DIR, webBaseDir: ROOT, demo: true }).listen(port, "127.0.0.1", () => {
    console.log(`Demo running at http://127.0.0.1:${port}`);
    console.log("Every order in it is invented. Press Ctrl+C to stop.");
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { buildDemoData };
