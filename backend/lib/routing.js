'use strict';
const labels = require('./labels');

/*
 * PDF package catalog and routing.
 *
 * All object names below were verified against the bcc-connect-pdfs bucket
 * listing. `scripts/verify-pdf-links.js` re-checks them (HTTP HEAD).
 */
const GCS = 'https://storage.googleapis.com/bcc-connect-pdfs/con/';
const ADMIN = GCS + 'admin/';
const u = (name) => GCS + encodeURIComponent(name).replace(/%2F/g, '/');

const CATALOG = {
  stage0_dcis:      { name: 'Stage 0 / DCIS core information',           url: u('Stage0orDCIS_core info.pdf'),            urlFr: ADMIN + 'v2_stage0_dcis/fr/20260730084713-stage-0-or-dcis-core-info-v2-french.pdf' },
  stage0_lcis:      { name: 'Stage 0 Lobular (LCIS)',                     url: u('LOBULAR_Stage0.pdf'),                    urlFr: ADMIN + 'v2_lcis/fr/20260730084722-lobular-carcinoma-in-situ-lcis-fr.pdf' },
  stage1:           { name: 'Stage I core information',                   url: u('StageI_BreastCancer_coreinfo.pdf'),      urlFr: ADMIN + 'v2_stage1/fr/20260730084726-stage-i-breast-cancer-core-info-v2-french.pdf' },
  stage1_lobular:   { name: 'Stage I Lobular',                            url: u('LOBULAR_StageI.pdf'),                    urlFr: ADMIN + 'v2_stage1_lobular/fr/20260730084733-stage-1-lobular-breast-cancer-v2-fr.pdf' },
  stage2_core:      { name: 'Stage II core information (incl. TNBC)',     url: u('StageII_BreastCancer _coreinfo.pdf'),    urlFr: ADMIN + 'v2_stage2_core_tnbc/fr/20260730084745-stage-ii-breast-cancer-core-or-tnbc-v2-french.pdf' },
  stage2_erpr:      { name: 'Stage II ER+ or PR+',                        url: u('StageII_ER+orPR+.pdf'),                  urlFr: ADMIN + 'v2_stage2_erpr/fr/20260730084748-stage-ii-er-or-pr-v2-french.pdf' },
  stage2_erpr_her2: { name: 'Stage II ER+/PR+ and HER2+',                 url: u('StageII_ER+orPR+_HER2+.pdf'),            urlFr: ADMIN + 'v2_stage2_erpr_her2/fr/20260730084753-stage-ii-erpr-her2-v2-french.pdf' },
  stage2_her2:      { name: 'Stage II HER2+',                             url: u('StageII_HER2+.pdf'),                     urlFr: ADMIN + 'v2_stage2_her2/fr/20260730084756-stage-ii-her2-v2-french.pdf' },
  stage2_brca:      { name: 'Stage II BRCA+',                             url: u('StageII_BreastCancer_BRCA+.pdf'),        urlFr: ADMIN + 'v2_stage2_brca/fr/20260730084802-stage-ii-breast-cancer-brca-v2-french.pdf' },
  stage2_lobular:   { name: 'Stage II Lobular',                           url: u('LOBULAR_StageII.pdf'),                   urlFr: ADMIN + 'v2_stage2_lobular/fr/20260730084738-lobular-stage-ii-v2-fr.pdf' },
  stage3_core:      { name: 'Stage III core information (incl. TNBC)',    url: u('StageIII_BreastCancer_coreinfo.pdf'),    urlFr: ADMIN + 'v2_stage3_core_tnbc/fr/20260730084814-stage-iii-breast-cancer-core-or-tnbc-v2-french.pdf' },
  stage3_erpr:      { name: 'Stage III ER+ or PR+',                       url: u('StageIII_ER+orPR+.pdf'),                 urlFr: ADMIN + 'v2_stage3_erpr/fr/20260730084817-stage-iii-er-or-pr-v2-french.pdf' },
  stage3_erpr_her2: { name: 'Stage III ER+/PR+ and HER2+',                url: u('StageIII_ER+orPR+HER2+.pdf'),            urlFr: ADMIN + 'v2_stage3_erpr_her2/fr/20260730084822-stage-iii-erpr-her2-v2-french.pdf' },
  stage3_her2:      { name: 'Stage III HER2+',                            url: u('StageIII_HER2+.pdf'),                    urlFr: ADMIN + 'v2_stage3_her2/fr/20260730084825-stage-iii-her2-v2-french.pdf' },
  stage3_brca:      { name: 'Stage III BRCA+',                            url: u('StageIII_BRCA+.pdf'),                    urlFr: ADMIN + 'v2_stage3_brca/fr/20260730084830-stage-iii-brca-v2-french.pdf' },
  stage3_lobular:   { name: 'Stage III Lobular',                          url: u('LOBULAR_StageIII.pdf'),                  urlFr: ADMIN + 'v2_stage3_lobular/fr/20260730084807-lcic-stage-iii-v2-fr.pdf' },
  stage4_core:      { name: 'Stage IV core information (incl. TNBC)',     url: u('StageIV_BreastCancer_core_info.pdf'),    urlFr: ADMIN + 'v2_stage4_core_tnbc/fr/20260730084852-stage-iv-breast-cancer-core-info-and-tnbc-v2-french.pdf' },
  stage4_erpr:      { name: 'Stage IV ER+ or PR+',                        url: u('StageIV_BreastCancer_ER+_PR+.pdf'),      urlFr: ADMIN + 'v2_stage4_erpr/fr/20260730084856-stage-iv-breast-cancer-er-pr-v2-french.pdf' },
  stage4_erpr_her2: { name: 'Stage IV ER+/PR+ and HER2+',                 url: u('StageIV_BreastCancer_ER+PR+_HER2+.pdf'), urlFr: ADMIN + 'v2_stage4_erpr_her2/fr/20260730084900-stage-iv-breast-cancer-er-pr-her-v2-french.pdf' },
  stage4_her2:      { name: 'Stage IV HER2+',                             url: u('StageIV_BreastCancer_HER2+.pdf'),        urlFr: ADMIN + 'v2_stage4_her2/fr/20260730084903-stage-iv-breast-cancer-her-v2-french.pdf' },
  stage4_lobular:   { name: 'Stage IV Lobular',                           url: u('LOBULAR_StageIV.pdf'),                   urlFr: ADMIN + 'v2_stage4_lobular/fr/20260730084843-stage-iv-ilc-breast-cancer-v2-fr.pdf' },
};

/** Legacy file-name keys used by the old routePdfByBiomarker() and stored in BigQuery. */
const LEGACY_FILE_NAMES = {
  stage0_dcis: 'Stage0orDCIS_core info.pdf', stage1: 'StageI_BreastCancer_coreinfo.pdf',
  stage2_core: 'StageII_BreastCancer _coreinfo.pdf', stage2_erpr: 'StageII_ER+orPR+.pdf', stage2_erpr_her2: 'StageII_ER+orPR+_HER2+.pdf', stage2_her2: 'StageII_HER2+.pdf', stage2_brca: 'StageII_BreastCancer_BRCA+.pdf',
  stage3_core: 'StageIII_BreastCancer_coreinfo.pdf', stage3_erpr: 'StageIII_ER+orPR+.pdf', stage3_erpr_her2: 'StageIII_ER+orPR+HER2+.pdf', stage3_her2: 'StageIII_HER2+.pdf', stage3_brca: 'StageIII_BRCA+.pdf',
  stage4_core: 'StageIV_BreastCancer_core_info.pdf', stage4_erpr: 'StageIV_BreastCancer_ER+_PR+.pdf', stage4_erpr_her2: 'StageIV_BreastCancer_ER+PR+_HER2+.pdf', stage4_her2: 'StageIV_BreastCancer_HER2+.pdf',
  stage0_lcis: 'LOBULAR_Stage0.pdf', stage1_lobular: 'LOBULAR_StageI.pdf', stage2_lobular: 'LOBULAR_StageII.pdf', stage3_lobular: 'LOBULAR_StageIII.pdf', stage4_lobular: 'LOBULAR_StageIV.pdf'
};

const LOBULAR_NAMES = { '0': 'Stage 0 Lobular', I: 'Stage I Lobular', II: 'Stage II Lobular', III: 'Stage III Lobular', IV: 'Stage IV Lobular' };

/* ---------------- Profile resolution ---------------- */

function firstKnown(...vals) {
  for (const v of vals) if (v && v !== 'unknown' && v !== 'not_tested') return v;
  for (const v of vals) if (v) return v;
  return '';
}

/**
 * Build a normalized clinical profile from user answers (highest priority),
 * explicit biomarker payload, and the merged extraction (fills gaps only).
 *
 * @returns {{ stage:'0'|'I'|'II'|'III'|'IV'|'', lobular:boolean, ER, PR, HER2, BRCA, PDL1, PIK3CA, ESR1, AKT1, PTEN, MSI, sources:{} }}
 */
function resolveProfile({ answers = {}, biomarkers = {}, extracted = {}, extractedFields = {} } = {}) {
  const sources = {};
  const pickField = (name, userVals, extractedVal) => {
    for (const uv of userVals) {
      const c = labels.fromLabel(name, uv);
      if (c && c !== 'unknown' && c !== 'not_tested') { sources[name] = 'user'; return c; }
    }
    if (extractedVal && extractedVal !== 'unknown') { sources[name] = 'report'; return extractedVal; }
    for (const uv of userVals) { const c = labels.fromLabel(name, uv); if (c) { sources[name] = 'user'; return c; } }
    sources[name] = '';
    return '';
  };

  // ER / PR
  const erprUser = labels.fromLabel('ERPR', answers.ERPR);
  let ER = '', PR = '';
  if (erprUser && erprUser !== 'unknown') { [ER, PR] = erprUser.split('/'); sources.ER = sources.PR = 'user'; }
  if (!ER) { const b = labels.fromLabel('ERPR', biomarkers.ER_status); if (b && b !== 'unknown') { ER = b.split('/')[0]; sources.ER = 'user'; } }
  if (!PR) { const b = labels.fromLabel('ERPR', biomarkers.PR_status); if (b && b !== 'unknown') { PR = b.split('/')[1]; sources.PR = 'user'; } }
  if (!ER && /^(positive|negative)$/i.test(String(biomarkers.ER_status || ''))) { ER = String(biomarkers.ER_status).toLowerCase(); sources.ER = 'user'; }
  if (!PR && /^(positive|negative)$/i.test(String(biomarkers.PR_status || ''))) { PR = String(biomarkers.PR_status).toLowerCase(); sources.PR = 'user'; }
  if (!ER) { const e = (extractedFields.ER && extractedFields.ER.value) || extracted.ER || ''; if (e) { ER = e; sources.ER = 'report'; } }
  if (!PR) { const e = (extractedFields.PR && extractedFields.PR.value) || extracted.PR || ''; if (e) { PR = e; sources.PR = 'report'; } }
  if (!ER && !PR) { const e = labels.fromLabel('ERPR', extracted.ERPR); if (e && e !== 'unknown') { [ER, PR] = e.split('/'); sources.ER = sources.PR = 'report'; } }

  const HER2 = pickField('HER2', [answers.HER2, biomarkers.HER2_status], (extractedFields.HER2 && extractedFields.HER2.value) || labels.fromLabel('HER2', extracted.HER2));
  const brcaExtracted = (extractedFields.BRCA && extractedFields.BRCA.value) || extracted.BRCA_result || labels.fromLabel('BRCA', extracted.BRCA);
  const BRCA = pickField('BRCA', [answers.BRCA, biomarkers.BRCA_status], brcaExtracted);
  const PDL1 = pickField('PDL1', [answers.PDL1], (extractedFields.PDL1 && extractedFields.PDL1.value) || labels.fromLabel('PDL1', extracted.PDL1));
  const PIK3CA = pickField('PIK3CA', [answers.PIK3CA], (extractedFields.PIK3CA && extractedFields.PIK3CA.value) || labels.fromLabel('PIK3CA', extracted.PIK3CA));
  const ESR1 = pickField('ESR1', [answers.ESR1], (extractedFields.ESR1 && extractedFields.ESR1.value) || labels.fromLabel('ESR1', extracted.ESR1));
  const AKT1 = pickField('AKT1', [answers.AKT1], (extractedFields.AKT1 && extractedFields.AKT1.value) || labels.fromLabel('AKT1', extracted.AKT1));
  const PTEN = pickField('PTEN', [answers.PTEN], (extractedFields.PTEN && extractedFields.PTEN.value) || labels.fromLabel('PTEN', extracted.PTEN));
  const MSI = pickField('MSI', [answers.MSI], (extractedFields.MSI && extractedFields.MSI.value) || labels.fromLabel('MSI', extracted.MSI));

  // Stage: user selection wins
  let stage = labels.stageLabelToBase(answers.stage);
  if (stage) sources.stage = 'user';
  else { stage = labels.stageLabelToBase(extracted.stage) || (extractedFields.stage ? labels.stageLabelToBase(extractedFields.stage.value) : ''); if (stage) sources.stage = 'report'; }

  // Lobular: user cancer type wins; extracted histology fills gaps
  const ct = String(answers.cancerType || '');
  let lobular;
  if (/lobul/i.test(ct)) { lobular = true; sources.lobular = 'user'; }
  else if (ct && !/know|sais|unknown|sure/i.test(ct)) { lobular = false; sources.lobular = 'user'; }
  else { const h = (extractedFields.histology && extractedFields.histology.value) || extracted.histology || ''; lobular = /lobular/i.test(h); sources.lobular = h ? 'report' : ''; }
  if (/lcis/i.test(String(answers.stage || ''))) lobular = true;

  return { stage, lobular, ER, PR, HER2, BRCA, PDL1, PIK3CA, ESR1, AKT1, PTEN, MSI, sources };
}

/* ---------------- Package selection ---------------- */

function selectPackage(profile, lang = 'en') {
  const s = profile.stage;
  if (!s) return { key: '', name: '', url: '', packages: [], reason: 'stage unknown' };
  const hr = profile.ER === 'positive' || profile.PR === 'positive';
  const her2 = profile.HER2 === 'positive';
  const brca = /^(BRCA1\+|BRCA2\+|Both|BRCA\+)$/.test(profile.BRCA);
  let key, reason;

  if (s === '0') { key = profile.lobular ? 'stage0_lcis' : 'stage0_dcis'; reason = profile.lobular ? 'Stage 0 lobular (LCIS)' : 'Stage 0 / DCIS'; }
  else if (s === 'I') { key = profile.lobular ? 'stage1_lobular' : 'stage1'; reason = profile.lobular ? 'Stage I lobular' : 'Stage I'; }
  else if (s === 'II' || s === 'III') {
    const p = s === 'II' ? 'stage2' : 'stage3';
    if (profile.lobular) { key = `${p}_lobular`; reason = 'lobular carcinoma'; }
    else if (brca) { key = `${p}_brca`; reason = 'BRCA positive'; }
    else if (hr && her2) { key = `${p}_erpr_her2`; reason = 'ER/PR positive and HER2 positive'; }
    else if (her2) { key = `${p}_her2`; reason = 'HER2 positive, ER/PR negative'; }
    else if (hr) { key = `${p}_erpr`; reason = 'ER/PR positive, HER2 negative or low'; }
    else { key = `${p}_core`; reason = (profile.ER === 'negative' && profile.HER2) ? 'triple negative' : 'core information (receptor status unknown)'; }
  }
  else { // IV
    if (profile.lobular) { key = 'stage4_lobular'; reason = 'lobular carcinoma'; }
    else if (hr && her2) { key = 'stage4_erpr_her2'; reason = 'ER/PR positive and HER2 positive'; }
    else if (hr) { key = 'stage4_erpr'; reason = 'ER/PR positive, HER2 negative or low'; }
    else if (her2) { key = 'stage4_her2'; reason = 'HER2 positive, ER/PR negative'; }
    else { key = 'stage4_core'; reason = brca ? 'BRCA positive (core Stage IV package)' : (profile.ER === 'negative' && profile.HER2) ? 'triple negative' : 'core information (receptor status unknown)'; }
  }
  const entry = CATALOG[key];
  const url = (lang === 'fr' && entry.urlFr) ? entry.urlFr : entry.url;
  return { key, name: entry.name, url, urlEn: entry.url, urlFr: entry.urlFr || '', fileName: LEGACY_FILE_NAMES[key] || '', lobularName: profile.lobular ? LOBULAR_NAMES[s] : '', packages: computePackagesFromProfile(profile), reason };
}

function computePackagesFromProfile(profile) {
  const pkgs = [];
  const s = profile.stage;
  const hr = profile.ER === 'positive' || profile.PR === 'positive';
  const her2 = profile.HER2 === 'positive';
  const brca = /^(BRCA1\+|BRCA2\+|Both|BRCA\+)$/.test(profile.BRCA);
  const roman = { '0': 'DCIS / Stage 0', I: 'Stage I', II: 'Stage II', III: 'Stage III', IV: 'Stage IV' }[s] || '';
  if (!s) return pkgs;
  if (profile.lobular) pkgs.push(`${roman} Lobular package`);
  else if (s === 'IV') {
    if (hr && her2) pkgs.push('Stage IV ER/PR+/HER2+ package');
    else if (hr) pkgs.push('Stage IV ER/PR+ package');
    else if (her2) pkgs.push('Stage IV HER-2+ package');
    else pkgs.push('Core package for Stage IV');
  } else if (s === 'III' || s === 'II') {
    if (brca) pkgs.push(`${roman} BRCA+ package`);
    else if (hr && her2) pkgs.push(`${roman} ER/PR+/HER2+ package`);
    else if (her2) pkgs.push(`${roman} HER-2+ package`);
    else if (hr && profile.HER2 === 'low') pkgs.push(`${roman} ER/PR+/HER2 Low package`);
    else if (hr) pkgs.push(`${roman} ER/PR+ package`);
    else pkgs.push(`Core package for ${roman}${profile.ER === 'negative' ? ' (TNBC)' : ''}`);
  } else pkgs.push(`Core package for ${roman}`);

  if (brca) pkgs.push('PARP inhibitors');
  if (her2) pkgs.push('HER2-targeted therapy');
  if (profile.HER2 === 'low' && s === 'IV') pkgs.push('HER2-low targeted therapy');
  if (profile.PIK3CA === 'positive') pkgs.push('PIK3CA-Targeted Therapy');
  if (profile.ESR1 === 'positive') pkgs.push('ESR1-Targeted Therapy');
  if (profile.PDL1 === 'high') pkgs.push('PD-L1 Immunotherapy');
  if (profile.MSI === 'high') pkgs.push('MSI-High Targeted Therapy');
  if (profile.AKT1 === 'positive') pkgs.push('AKT1 Inhibitors');
  if (profile.PTEN === 'positive') pkgs.push('PTEN-altered Targeted Therapy');
  return pkgs;
}

module.exports = { CATALOG, LEGACY_FILE_NAMES, LOBULAR_NAMES, resolveProfile, selectPackage, computePackagesFromProfile };
