import { chromium } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
const root = fileURLToPath(new URL("../../", import.meta.url));
const source = JSON.parse(
  await readFile(path.join(root, "rag/sources/documents.json"), "utf8"),
);
const output = path.join(root, "rag/pdfs");
await mkdir(output, { recursive: true });
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const browser = await chromium.launch({
  ...(process.env.CHHIWA_BROWSER_EXECUTABLE
    ? { executablePath: process.env.CHHIWA_BROWSER_EXECUTABLE }
    : {}),
});
const manifest = {
  version: source.version,
  fictional: source.fictional,
  ingested: false,
  documents: [],
};
try {
  for (const doc of source.documents) {
    const page = await browser.newPage();
    await page.setContent(
      `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escape(doc.title)}</title><style>body{font:12pt Arial,sans-serif;color:#25231f;line-height:1.6}h1{font-size:25pt;color:#c73527;line-height:1.15}h2{font-size:15pt;break-after:avoid}section{break-inside:avoid;margin:25px 0}.badge{font-weight:bold;background:#fff0ed;padding:10px;font-size:10pt}small{color:#77736c}</style></head><body><p class="badge">CONTENU FICTIF · DÉMONSTRATION UNIQUEMENT</p><h1>${escape(doc.title)}</h1><small>Source : ${escape(doc.id)} · Version ${escape(source.version)} · Langue : fr</small>${doc.sections.map((section) => `<section><h2>${escape(section.heading)}</h2><p>${escape(section.text)}</p></section>`).join("")}</body></html>`,
    );
    const filename = `${doc.id}.pdf`;
    await page.pdf({
      path: path.join(output, filename),
      format: "A4",
      printBackground: true,
      margin: { top: "20mm", bottom: "22mm", left: "18mm", right: "18mm" },
      displayHeaderFooter: true,
      headerTemplate: "<div></div>",
      footerTemplate:
        '<div style="font:9px Arial;width:100%;text-align:center;color:#777">CHHIWA · FICTIF · <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
    });
    const bytes = await readFile(path.join(output, filename));
    manifest.documents.push({
      id: doc.id,
      title: doc.title,
      file: `pdfs/${filename}`,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      locale: "fr",
      fictional: true,
    });
    await page.close();
  }
  await writeFile(
    path.join(root, "rag/manifest.json"),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(
    `Generated ${manifest.documents.length} text-based RAG PDFs (not ingested).`,
  );
} finally {
  await browser.close();
}
