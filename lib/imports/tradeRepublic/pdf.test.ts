import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { extractTradeRepublicPdf, MAX_PDF_BYTES } from "./pdf";

function buildSyntheticTextPdf(
  items: { text: string; x: number; y: number }[]
) {
  const content = items
    .map(({ text, x, y }) => {
      const hex = Buffer.from(text, "latin1").toString("hex");
      return `BT /F1 6 Tf 1 0 0 1 ${x} ${y} Tm <${hex}> Tj ET`;
    })
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
  ];
  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const start = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

describe("PDF boundary", () => {
  it("extracts a synthetic selectable-text report through the real PDF.js runtime", async () => {
    const bytes = buildSyntheticTextPdf([
      { text: "TRADE REPUBLIC", x: 74, y: 800 },
      { text: "EXTRACTO DEL PATRIMONIO NETO", x: 74, y: 700 },
      { text: "a 10.10.2026", x: 74, y: 690 },
      { text: "CARTERA", x: 74, y: 650 },
      { text: "VALOR EN EUR", x: 484, y: 650 },
      { text: "Cuenta de valores", x: 74, y: 640 },
      { text: "100,00", x: 492, y: 640 },
      { text: "Efectivo", x: 74, y: 630 },
      { text: "0,60", x: 507, y: 630 },
      { text: "TOTAL", x: 74, y: 620 },
      { text: "100,60 EUR", x: 477, y: 620 },
      { text: "UNIDADES / NOMINAL", x: 74, y: 600 },
      { text: "NOMBRE DEL VALOR", x: 141, y: 600 },
      { text: "PRECIO POR UNIDAD", x: 365, y: 600 },
      { text: "VALOR EN EUR", x: 484, y: 600 },
      { text: "2,00", x: 74, y: 580 },
      { text: "Synthetic fund", x: 141, y: 580 },
      { text: "50,00", x: 365, y: 580 },
      { text: "100,00", x: 492, y: 580 },
      { text: "ISIN: IE00B4L5Y983", x: 141, y: 564 },
      { text: "09.10.2026", x: 365, y: 564 },
      { text: "NÚMERO DE POSICIONES: 1", x: 141, y: 540 }
    ]);

    const result = await extractTradeRepublicPdf(bytes);

    expect(result.sourceHash).toMatch(/^[a-f0-9]{64}$/);
    expect(result.original).toMatchObject({
      reportDate: "2026-10-10",
      currency: "EUR",
      cash: "0.6",
      reportedInvestments: "100.00",
      positions: [
        {
          name: "Synthetic fund",
          isin: "IE00B4L5Y983",
          quantity: "2",
          price: "50",
          priceDate: "2026-10-09",
          value: "100"
        }
      ]
    });
  });
  it("rejects non-PDF and oversized uploads", async () => {
    await expect(
      extractTradeRepublicPdf(new TextEncoder().encode("not a PDF"))
    ).rejects.toMatchObject({ reason: "invalid" });
    await expect(
      extractTradeRepublicPdf(new Uint8Array(MAX_PDF_BYTES + 1))
    ).rejects.toMatchObject({ reason: "limit" });
  });
  it("runs PDF.js in Node and rejects a valid image-only/unsupported PDF", async () => {
    const objects = [
      "<< /Type /Catalog /Pages 2 0 R >>",
      "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
      "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << >> /Contents 4 0 R >>",
      "<< /Length 0 >>\nstream\n\nendstream"
    ];
    let pdf = "%PDF-1.4\n";
    const offsets = [0];
    objects.forEach((body, i) => {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const start = pdf.length;
    pdf += `xref\n0 5\n0000000000 65535 f \n${offsets
      .slice(1)
      .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
      .join("")}trailer\n<< /Size 5 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
    await expect(
      extractTradeRepublicPdf(new TextEncoder().encode(pdf))
    ).rejects.toMatchObject({ reason: "unsupported" });
  });
});
