'use strict';
/*
 * Compatibility layer. The extraction and routing logic now lives in ./lib.
 * These exports keep the original function names working for any caller
 * (server.js, scripts, tests) while delegating to the new implementation.
 */
const { extractReport, detectReportType: detectType } = require('./lib/extract');
const { extractDates } = require('./lib/demographics');
const routing = require('./lib/routing');
const labels = require('./lib/labels');

/** Flat extraction with survey option labels ('' when unknown). */
function extractDataFromText(txt, lang = 'en') {
  const r = extractReport(txt || '', { lang });
  return { ...r.legacy, _details: r };
}

/**
 * Historically this guessed a "Stage II ..." label from biomarkers, which is
 * medically meaningless. It now returns the stage found in the report or ''.
 */
function calculateStageFromBiomarkers(data) {
  return (data && data.stage) || '';
}

function computePackages(userStage, resp = {}, answers = {}) {
  const profile = routing.resolveProfile({ answers: { ...answers, stage: userStage || answers.stage }, extracted: resp, extractedFields: resp._details ? resp._details.fields : {} });
  return routing.computePackagesFromProfile(profile);
}

function getPdfKey(userStage, resp = {}) {
  const profile = routing.resolveProfile({ answers: { stage: userStage }, extracted: resp });
  return routing.selectPackage(profile).key;
}

function getPdfLink(userStage, resp = {}, lang = 'en') {
  const profile = routing.resolveProfile({ answers: { stage: userStage }, extracted: resp });
  return routing.selectPackage(profile, lang).url;
}

function parseReportDate(txt) {
  const d = extractDates(txt || '');
  return d.reportDate || d.collectionDate || null;
}

function detectReportType(txt) {
  const t = detectType(txt || '');
  return t === 'genetics' ? 'genetic' : t;
}

const LOBULAR_PDF_MAPPING = {
  'Stage 0 Lobular': routing.CATALOG.stage0_lcis.url,
  'Stage I Lobular': routing.CATALOG.stage1_lobular.url,
  'Stage II Lobular': routing.CATALOG.stage2_lobular.url,
  'Stage III Lobular': routing.CATALOG.stage3_lobular.url,
  'Stage IV Lobular': routing.CATALOG.stage4_lobular.url
};

function getLobularPdfUrl(pdfName) {
  return LOBULAR_PDF_MAPPING[pdfName] || '';
}

const BIOMARKER_PDF_URLS = Object.fromEntries(
  Object.entries(routing.LEGACY_FILE_NAMES).filter(([k]) => !/lobular|lcis/.test(k)).map(([k, name]) => [name, routing.CATALOG[k].url])
);

/**
 * Biomarker-based PDF routing. Accepts survey labels ("ER+ & PR–",
 * "HER-2 High (3+)", "BRCA1+") in either language as well as plain
 * "Positive"/"Negative" tokens.
 */
function routePdfByBiomarker(stage, ER_status, PR_status, HER2_status, BRCA_status, opts = {}) {
  const profile = routing.resolveProfile({
    answers: { stage, cancerType: opts.cancerType },
    biomarkers: { ER_status, PR_status, HER2_status, BRCA_status },
    extracted: opts.extracted || {},
    extractedFields: opts.extractedFields || {}
  });
  const pkg = routing.selectPackage(profile, opts.lang || 'en');
  if (!pkg.key) return null;
  return { selected_pdf: pkg.fileName || pkg.key, url: pkg.url, key: pkg.key, name: pkg.name, reason: pkg.reason, packages: pkg.packages, profile };
}

module.exports = {
  extractDataFromText,
  calculateStageFromBiomarkers,
  computePackages,
  getPdfLink,
  getPdfKey,
  parseReportDate,
  detectReportType,
  getLobularPdfUrl,
  LOBULAR_PDF_MAPPING,
  routePdfByBiomarker,
  BIOMARKER_PDF_URLS,
  labels,
  routing
};
