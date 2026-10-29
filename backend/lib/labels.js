'use strict';
const translations = require('../translations');

/*
 * Survey option labels differ by language (and the same option is sometimes
 * written with an en dash or a hyphen). Everything internal uses canonical
 * tokens; these helpers convert to / from the user-facing strings by option
 * index so both languages stay in sync with translations.js.
 */

const LANGS = Object.keys(translations);

// canonical -> option index in translations[lang].<field>_options
const INDEX = {
  ERPR: { 'positive/positive': 0, 'positive/negative': 1, 'negative/positive': 2, 'negative/negative': 3, unknown: 4 },
  HER2: { positive: 0, low: 1, negative: 2, unknown: 3 },
  luminal: { 'Luminal A': 0, 'Luminal B': 1, unknown: 2 },
  BRCA: { not_tested: 0, 'BRCA1+': 1, 'BRCA2+': 2, Both: 3, unknown: 4 },
  PIK3CA: { not_tested: 0, positive: 1, negative: 2, unknown: 3 },
  ESR1: { not_tested: 0, positive: 1, negative: 2, unknown: 3 },
  PDL1: { not_tested: 0, high: 1, low: 2, unknown: 3 },
  MSI: { not_tested: 0, high: 1, low: 2, unknown: 3 },
  Ki67: { not_tested: 0, low: 1, high: 2, unknown: 3 },
  PTEN: { not_tested: 0, positive: 1, negative: 2, unknown: 3 },
  AKT1: { not_tested: 0, positive: 1, unknown: 2 },
  lymphNodes: { '0 (none)': 0, '1': 1, '2': 2, '3': 3, '4+': 4 },
  laterality: { Left: 0, Right: 1, Both: 2 },
};

function options(field, lang) {
  const t = translations[lang] || translations.en;
  return t[`${field}_options`] || translations.en[`${field}_options`] || [];
}

/** canonical token -> label in the requested language ('' if unknown). */
function toLabel(field, canonical, lang = 'en') {
  if (!canonical) return '';
  const idx = INDEX[field] ? INDEX[field][canonical] : undefined;
  if (idx === undefined) return '';
  return options(field, lang)[idx] || options(field, 'en')[idx] || '';
}

function erprLabel(er, pr, lang = 'en') {
  if (!er || !pr || !/^(positive|negative)$/.test(er) || !/^(positive|negative)$/.test(pr)) return '';
  return toLabel('ERPR', `${er}/${pr}`, lang);
}

function norm(s) {
  return String(s || '').toLowerCase().replace(/[–—−]/g, '-').replace(/\s+/g, ' ').trim();
}

/** label in any language -> canonical token ('' if not recognised). */
function fromLabel(field, label) {
  if (!label) return '';
  const n = norm(label);
  for (const lang of LANGS) {
    const opts = options(field, lang);
    const idx = opts.findIndex(o => norm(o) === n);
    if (idx >= 0) {
      const entry = Object.entries(INDEX[field] || {}).find(([, i]) => i === idx);
      if (entry) return entry[0];
    }
  }
  // Tolerant parsing for values typed or stored in other formats
  if (field === 'ERPR') {
    const er = /er\s*\+|er\s*positive|er\s*pos/.test(n) ? 'positive' : /er\s*-|er\s*negative|er\s*neg/.test(n) ? 'negative' : '';
    const pr = /pr\s*\+|pr\s*positive|pr\s*pos/.test(n) ? 'positive' : /pr\s*-|pr\s*negative|pr\s*neg/.test(n) ? 'negative' : '';
    if (er && pr) return `${er}/${pr}`;
    if (/not sure|don't know|unknown|je ne sais/.test(n)) return 'unknown';
    return '';
  }
  if (field === 'HER2') {
    if (/3\s*\+|high|positive|positif|amplified/.test(n) && !/negative|n[ée]gati/.test(n)) return 'positive';
    if (/low|faible|1\s*\+|2\s*\+/.test(n)) return 'low';
    if (/negative|n[ée]gati|\b0\b/.test(n)) return 'negative';
    if (/not sure|don't know|unknown|je ne sais/.test(n)) return 'unknown';
    return '';
  }
  if (field === 'BRCA') {
    if (/brca\s*1\s*\+\s*(?:and|&|,|\/)\s*brca\s*2\s*\+|\bboth\b|les deux/.test(n)) return 'Both';
    if (/brca\s*1\s*\+\s*(?:or|ou)\s*brca\s*2\s*\+/.test(n)) return 'BRCA+';
    if (/brca\s*1\s*\+|brca\s*1\s*positive/.test(n) && !/brca\s*1\s*-/.test(n)) return 'BRCA1+';
    if (/brca\s*2\s*\+|brca\s*2\s*positive/.test(n) && !/brca\s*2\s*-/.test(n)) return 'BRCA2+';
    if (/brca\s*\+|positive|detected|d[ée]tect/.test(n) && !/not detected|non d[ée]tect|negative|n[ée]gati/.test(n)) return 'BRCA+';
    if (/brca\s*1\s*-|negative|n[ée]gati|not detected|wild/.test(n)) return 'Negative';
    if (/not tested|non test/.test(n)) return 'not_tested';
    if (/not sure|don't know|unknown|je ne sais/.test(n)) return 'unknown';
    return '';
  }
  if (/not tested|non test/.test(n)) return 'not_tested';
  if (/not sure|don't know|unknown|je ne sais/.test(n)) return 'unknown';
  if (/positive|positif|detected|mutation|high|[ée]lev/.test(n) && !/negative|n[ée]gati|not detected|low|faible/.test(n)) return field === 'PDL1' || field === 'MSI' || field === 'Ki67' ? 'high' : 'positive';
  if (/negative|n[ée]gati|not detected|low|faible|wild/.test(n)) return field === 'PDL1' || field === 'MSI' || field === 'Ki67' ? 'low' : 'negative';
  return '';
}

/** Stage label used by the stage <Select> (language independent). */
function stageLabelToBase(label) {
  const s = String(label || '').trim();
  if (!s) return '';
  if (/dcis|lcis|stage\s*0|stade\s*0|in\s*situ/i.test(s)) return '0';
  const m = /stage\s*(IV|III|II|I|4|3|2|1)\b/i.exec(s) || /stade\s*(IV|III|II|I|4|3|2|1)\b/i.exec(s);
  if (!m) return '';
  const t = m[1].toUpperCase();
  return t === '4' ? 'IV' : t === '3' ? 'III' : t === '2' ? 'II' : t === '1' ? 'I' : t;
}

module.exports = { toLabel, fromLabel, erprLabel, stageLabelToBase, INDEX, options };
