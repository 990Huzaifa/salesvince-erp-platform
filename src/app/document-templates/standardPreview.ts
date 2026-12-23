import { toWords } from "to-words/en-IN";

export const DOCUMENT_LAYOUT_MARKER = "<!--document-template-layout-->";

export function getDocumentLayoutNamespace(content: string) {
  if (content.includes(DOCUMENT_LAYOUT_MARKER)) return "document";
  // Older stored layouts declare their own namespace in the document marker.
  const namespace = content.match(/<!--([a-z][a-z0-9]*)-[a-z0-9-]+-document-->/)?.[1];
  return namespace && content.includes(`<!--${namespace}-verification-->`) &&
    content.includes(`<!--/${namespace}-verification-->`) ? namespace : null;
}

const amounts = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const quantities = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export function readStandardPreviewValue(path: string, read: (key: string) => unknown, namespace: string) {
  if (path === `${namespace}Footer`) return "Prepared by: Admin";
  const match = path.startsWith(namespace) ? path.slice(namespace.length).match(/^(Amount|NonzeroAmount|Percent|Quantity|Words|Date)\.(.+)$/) : null;
  if (!match) return read(path);
  const [, format, key] = match;
  const value = read(key);
  if (value == null || value === "") return "";
  if (format === "Date") return value;
  const number = Number(String(value).replaceAll(",", ""));
  if (!Number.isFinite(number)) return "";
  if (format === "Percent") return number ? `${quantities.format(number)}%` : "–";
  if (format === "Quantity") return quantities.format(number);
  if (format === "Words") {
    const [whole, fraction] = amounts.format(Math.abs(number)).replaceAll(",", "").split(".");
    return `${number < 0 ? "Minus " : ""}Rupees ${toWords(Number(whole)).toLowerCase()}${Number(fraction) ? ` and ${toWords(Number(fraction)).toLowerCase()} paisa` : ""} only`;
  }
  return format === "NonzeroAmount" && number === 0 ? "" : amounts.format(number);
}

const exampleItems = [
  ["Icon", 618, 5950], ["Fancy", 200, 5950], ["Crystal", 455, 5950], ["Diamond", 63, 5950],
  ["King", 64, 7000], ["Classic", 50, 7000], ["Royal", 40, 7000], ["Breeze", 120, 5450],
  ["Comfort", 80, 5450], ["Copper", 150, 8200], ["Deluxe", 60, 8900], ["Remote", 90, 6300],
] as const;

export function getStandardPreviewData(type: string, base: Record<string, unknown>, namespace: string) {
  const sale = type === "SALE_INVOICE" || type === "SALE_ORDER" || type === "DELIVERY_NOTE";
  const companyInfo = {
    name: "Sample Trading Co.", address: "Shop 12, Station Road, Hyderabad", mobile: "0300-0000000",
    supportPhone: "0300-0000001", currency: "PKR", initials: "ST", preparedBy: "Admin",
  };
  const items = exampleItems.slice(0, type === "SALE_INVOICE" ? 12 : 3).map(([style, quantity, price], index) => ({
    product_id: index + 20,
    product_name: index < 9 ? "CEILING FAN AC/DC 56″" : "PEDESTAL FAN AC/DC 24″",
    specification: `(${style.toUpperCase()} · RF CIRCUIT)`,
    quantity,
    measurement_unit: "pcs",
    warranty: sale && index % 3 !== 2 ? "Fan 2y; Circuit 6m; Motor 30d" : "",
    wty: sale && index % 3 !== 2 ? "Fan 2y\nCkt 6m\nMtr 30d" : "",
    warrantyText: sale && index % 3 !== 2 ? "Wty Fan 2y · Ckt 6m · Mtr 30d" : "",
    unit_price: price,
    discountPercentage: 0,
    discount_amount: 0,
    total: quantity * price,
  }));
  const subtotal = items.reduce((sum, item) => sum + item.total, 0);
  const totalQty = items.reduce((sum, item) => sum + item.quantity, 0);
  const previous = 15261687.5;
  const party = {
    name: sale ? "Sample Customer" : "Sample Supplier",
    address: sale ? "Aaram Bhag, Karachi" : "Industrial Area, Gujrat",
    phone: "0300-0000002",
  };
  const transaction = {
    vendor_name: party.name, vendor_address: party.address, vendor_phone: party.phone,
    invoiceDate: "02 May 2026", orderDate: "02 May 2026", orderStatus: "Approved",
    order_no: sale ? "SO-2026-018" : "PO-2026-018", total: subtotal, total_discount: 0,
    previous_balance: previous, current_balance: previous + subtotal, this_bill: subtotal, items,
  };
  const rowSources: Record<string, unknown> = {
    GRN: [{ date: "02 May 2026", grnNumber: "GRN-2026-018", purchaseOrderNumber: "PO-2026-018", vendorName: party.name, warehouseName: "Central Warehouse", status: "Approved", totalAmount: 750000 }],
    ACCOUNTS_LIST: [{ serial: 1, code: "1-1201", name: "Trade Receivables", openingBalance: 25000 }, { serial: 2, code: "2-2101", name: "Trade Payables", openingBalance: 38500 }],
    PARTY_LEDGER: base.partyRows,
    REPORT: [{ code: "4821", productName: "Ceiling Fan AC/DC 56″", quantity: 618, totalAmount: 3677100 }],
  };

  return {
    ...base,
    companyInfo,
    invoice: { ...transaction, invoiceNumber: sale ? "SI-2026-018" : "PI-2026-018" },
    order: { ...transaction, orderNumber: "SO-2026-018" },
    deliveryNote: {
      ...transaction,
      deliveryNoteNumber: "DN-2026-018",
      deliveryNoteDate: "02 May 2026",
      status: "Approved",
      customer: party,
      saleOrder: { orderNumber: "SO-2026-018" },
      items: items.map((item) => ({ ...item, orderedQuantity: item.quantity, deliveredQuantity: item.quantity })),
    },
    purchaseOrder: { ...transaction, vendor: party, orderNumber: "PO-2026-018" },
    [`${namespace}Totals`]: { subtotal, itemCount: `${items.length} items`, quantity: `${quantities.format(totalQty)} pcs` },
    ledger: { account: { name: "Trade Receivables", code: "1-1201" } },
    rows: rowSources[type] ?? base.rows,
    category: "Current Assets",
    search: "All records",
    party,
    voucherDocumentLabel: "Payment Voucher",
    voucherPartyLabel: "Paid to",
    voucherAmountLabel: "Amount paid",
    voucherNumber: "PV-2026-0148",
    voucherDate: "02 May 2026",
    paymentMethod: "Cheque",
    chequeNumber: "00458213",
    bankName: "Sample Bank Ltd",
    voucherRows: [{ particulars: "Payment against purchase invoice", reference: "PI-104532", amount: 750000 }],
    amount: 750000,
    report: { title: type === "PARTY_LEDGER" ? "Party Ledger" : "Stock Balance" },
    [`${namespace}ReportFilters`]: [{ label: "Period", value: "May 2026" }, { label: "Currency", value: "PKR" }],
  };
}

export function applyStandardPreviewTheme(html: string) {
  const current = typeof document === "undefined" ? null : getComputedStyle(document.documentElement);
  const readColor = (property: string, fallback: string) => {
    const color = current?.getPropertyValue(property).trim();
    return color && !/[<>{};]/.test(color) && CSS.supports("color", color) ? color : fallback;
  };
  const primary = readColor("--primary", "#4b5563");
  const foreground = readColor("--primary-foreground", "#fff");
  const style = `<style>
    .sheet{--accent:${primary};--panel:color-mix(in srgb,var(--accent) 8%,white)}
    .sheet :is(.total.filled,.total.filled h2,.total.filled strong,.balance,.balance h2){color:${foreground}}
  </style>`;
  return html.replace(/<\/head\s*>/i, () => `${style}</head>`);
}
