// Fake statement with amounts right-aligned by leading spaces in one text object,
// the way Excel / payroll exports write them. All data is fictional.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("/Users/nguyen/code/stirling-pdf/frontend/package.json");
const { PDFDocument, StandardFonts, rgb } = require("@cantoo/pdf-lib");

const doc = await PDFDocument.create();
const font = await doc.embedFont(StandardFonts.Helvetica);
const bold = await doc.embedFont(StandardFonts.HelveticaBold);
const page = doc.addPage([420, 260]);
const size = 9;
const COL_LEFT = 230;
const COL_RIGHT = 380;
const black = rgb(0, 0, 0);

page.drawText("ACME Corp - Monthly Statement (sample data)", { x: 30, y: 225, size: 12, font: bold, color: black });
page.drawText("Item", { x: 30, y: 195, size, font: bold, color: black });
page.drawText("Amount (USD)", { x: COL_RIGHT - bold.widthOfTextAtSize("Amount (USD)", size), y: 195, size, font: bold, color: black });
page.drawLine({ start: { x: 30, y: 190 }, end: { x: COL_RIGHT + 5, y: 190 }, thickness: 1, color: black });

const rows = [
  ["Base salary", "12,345,678"],
  ["Allowance", "2,500,000"],
  ["Insurance", "804,321"],
  ["Tax", "3,141,592"],
];
let y = 175;
for (const [label, amount] of rows) {
  page.drawText(label, { x: 30, y, size, font, color: black });
  const space = font.widthOfTextAtSize(" ", size);
  const n = Math.round((COL_RIGHT - COL_LEFT - font.widthOfTextAtSize(amount, size)) / space);
  page.drawText(" ".repeat(n) + amount, { x: COL_LEFT, y, size, font, color: black });
  y -= 18;
}
page.drawLine({ start: { x: 30, y: y + 10 }, end: { x: COL_RIGHT + 5, y: y + 10 }, thickness: 1, color: black });
writeFileSync("/tmp/sp/demo/space-padded-statement.pdf", await doc.save({ useObjectStreams: false }));
console.log("ok");
