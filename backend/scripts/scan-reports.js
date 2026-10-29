#!/usr/bin/env node
'use strict';
/*
 * Scan a folder (or list) of pathology reports and print what the portal
 * would extract and which PDF package it would present.
 *
 *   node scripts/scan-reports.js <folder-or-files...> [--json] [--lang fr] [--docai]
 *
 * Accepts .pdf, .txt, .png/.jpg. Text PDFs are read locally with pdf-parse;
 * scanned PDFs and images need Document AI (--docai with DOCAI_* env vars).
 * Nothing is uploaded or stored; use it to check reports before deployment.
 */
const fs = require('fs');
const path = require('path');
const { getDocumentText } = require('../lib/documents');
const { extractReport } = require('../lib/extract');
const { mergeReports } = require('../lib/merge');
const { resolveProfile, selectPackage } = require('../lib/routing');

function listFiles(args) {
  const files = [];
  for (const a of args) {
    if (!fs.existsSync(a)) continue;
    if (fs.statSync(a).isDirectory()) {
      for (const f of fs.readdirSync(a).sort()) if (/\.(pdf|txt|png|jpe?g|tiff?)$/i.test(f)) files.push(path.join(a, f));
    } else files.push(a);
  }
  return files;
}

const pad = (s, n) => String(s ?? '').padEnd(n).slice(0, n);

async function main() {
  const argv = process.argv.slice(2);
  const json = argv.includes('--json');
  const useDocAi = argv.includes('--docai');
  const langIdx = argv.indexOf('--lang');
  const lang = langIdx >= 0 ? argv[langIdx + 1] : 'en';
  const merge = argv.includes('--merge');
  const dumpIdx = argv.indexOf('--dump-text');        // --dump-text <dir>: save the raw OCR/text of each file (keep outside the repo)
  const dumpDir = dumpIdx >= 0 ? argv[dumpIdx + 1] : '';
  const paths = argv.filter((a, i) => !a.startsWith('--') && !(langIdx >= 0 && i === langIdx + 1) && !(dumpIdx >= 0 && i === dumpIdx + 1));
  const files = listFiles(paths);
  if (!files.length) { console.error('No input files. Usage: node scripts/scan-reports.js <folder-or-files...> [--json] [--lang fr] [--docai] [--merge]'); process.exit(1); }

  // --docai: use DOCAI_PROJECT (id or number), DOCAI_LOCATION, DOCAI_PROCESSOR_ID and either
  // Application Default Credentials or DOCAI_ACCESS_TOKEN (e.g. from `gcloud auth print-access-token`).
  let docai = null;
  if (useDocAi) {
    const project = process.env.DOCAI_PROJECT || process.env.GCP_PROJECT_ID;
    const location = process.env.DOCAI_LOCATION || 'us';
    const processor = process.env.DOCAI_PROCESSOR_ID;
    if (!project || !processor) { console.error('--docai needs DOCAI_PROJECT (or GCP_PROJECT_ID) and DOCAI_PROCESSOR_ID'); process.exit(1); }
    docai = { name: `projects/${project}/locations/${location}/processors/${processor}`, maxPages: parseInt(process.env.DOCAI_MAX_PAGES || '15', 10) };
    if (process.env.DOCAI_ACCESS_TOKEN) docai.accessToken = process.env.DOCAI_ACCESS_TOKEN.trim();
    else {
      const { DocumentProcessorServiceClient } = require('@google-cloud/documentai');
      docai.client = new DocumentProcessorServiceClient();
    }
  }

  const results = [];
  for (const f of files) {
    const name = path.basename(f);
    let doc;
    try {
      const buf = fs.readFileSync(f);
      const mime = /\.pdf$/i.test(f) ? 'application/pdf' : /\.txt$/i.test(f) ? 'text/plain' : /\.png$/i.test(f) ? 'image/png' : /\.tiff?$/i.test(f) ? 'image/tiff' : 'image/jpeg';
      doc = await getDocumentText(buf, mime, name, { allowDocAi: useDocAi, docai });
    } catch (e) {
      results.push({ file: name, error: e.message });
      continue;
    }
    if (dumpDir && doc.text) {
      fs.mkdirSync(dumpDir, { recursive: true });
      fs.writeFileSync(path.join(dumpDir, name.replace(/\.[^.]+$/, '') + '.txt'), doc.text);
    }
    if (!doc.text || doc.text.trim().length < 20) {
      results.push({ file: name, error: doc.warning || 'no text (scanned document needs OCR / Document AI)' });
      continue;
    }
    const r = extractReport(doc.text, { lang });
    r.file = name;
    r.textSource = doc.source;
    results.push(r);
  }

  const rows = [];
  const reportsForMerge = [];
  for (const r of results) {
    if (r.error) { rows.push({ file: r.file, error: r.error }); continue; }
    reportsForMerge.push(r);
    const profile = resolveProfile({ extracted: r.legacy, extractedFields: r.fields });
    const pkg = selectPackage(profile, lang);
    rows.push({
      file: r.file, type: r.reportType, source: r.textSource,
      age: r.legacy.age, stage: r.legacy.stage, stageDetail: r.legacy.stageDetail, stageMethod: r.stage.method, stageConf: r.stage.confidence,
      histology: r.legacy.histology, ER: r.fields.ER.value, PR: r.fields.PR.value, HER2: r.fields.HER2.value, HER2detail: r.fields.HER2.detail,
      Ki67: r.fields.Ki67.detail, PDL1: r.fields.PDL1.value, BRCA: r.fields.BRCA.value, PIK3CA: r.fields.PIK3CA.value, ESR1: r.fields.ESR1.value,
      province: r.legacy.province, country: r.legacy.country, laterality: r.legacy.laterality, nodes: r.legacy.lymphNodes, year: r.legacy.year,
      pdf: pkg.key, pdfUrl: pkg.url, packages: pkg.packages, warnings: r.warnings, fields: json ? r.fields : undefined
    });
  }

  if (json) { console.log(JSON.stringify({ rows, merged: merge ? mergeReports(reportsForMerge, lang) : undefined }, null, 2)); return; }

  console.log(pad('FILE', 46) + pad('TYPE', 10) + pad('AGE', 4) + pad('STAGE', 15) + pad('SUB', 5) + pad('HOW', 11) + pad('HIST', 9) + pad('ER', 9) + pad('PR', 9) + pad('HER2', 9) + pad('BRCA', 9) + pad('KI67', 6) + pad('PROV', 5) + pad('LAT', 6) + pad('NODES', 8) + 'PDF');
  for (const row of rows) {
    if (row.error) { console.log(pad(row.file, 46) + '!! ' + row.error); continue; }
    console.log(pad(row.file, 46) + pad(row.type, 10) + pad(row.age, 4) + pad(row.stage, 15) + pad(row.stageDetail, 5) + pad(row.stageMethod, 11) + pad(row.histology, 9) + pad(row.ER, 9) + pad(row.PR, 9) + pad(row.HER2, 9) + pad(row.BRCA, 9) + pad(row.Ki67, 6) + pad(row.province, 5) + pad(row.laterality, 6) + pad(row.nodes, 8) + row.pdf);
    for (const w of row.warnings) console.log(' '.repeat(6) + '! ' + w);
  }
  if (merge && reportsForMerge.length > 1) {
    const m = mergeReports(reportsForMerge, lang);
    const profile = resolveProfile({ extracted: m.legacy, extractedFields: m.fields });
    const pkg = selectPackage(profile, lang);
    console.log('\nMERGED: ' + JSON.stringify({ stage: m.legacy.stage, ER: m.fields.ER.value, PR: m.fields.PR.value, HER2: m.fields.HER2.value, BRCA: m.fields.BRCA.value, histology: m.legacy.histology, pdf: pkg.key, url: pkg.url }));
    for (const w of m.warnings) console.log('  ! ' + w);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
