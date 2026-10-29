'use strict';

/**
 * Text normalization for pathology / genetics reports.
 *
 * Reports reach us as OCR output (Document AI), as a PDF text layer, or as
 * pasted text. They come from many hospitals, in English or French, and often
 * as faxes. Everything downstream works on the normalized text produced here.
 */

// French -> English canonical replacements. Applied case-insensitively.
// Order matters: longer phrases first.
const FRENCH_TERMS = [
  [/r[ée]cepteurs?\s+(?:des?|d')\s*(?:oe|œ|é|e)strog[èe]nes?/gi, 'Estrogen Receptor (ER)'],
  [/r[ée]cepteurs?\s+(?:de\s+la\s+|de\s+|à\s+la\s+)?progest[ée]rone/gi, 'Progesterone Receptor (PR)'],
  [/\bRE\s*\(?(?:oe|œ)strog[èe]nes?\)?/gi, 'ER'],
  [/\bRP\s*\(?progest[ée]rone\)?/gi, 'PR'],
  [/\bpositi(?:f|fs|ves)\b/gi, 'positive'],
  [/\bn[ée]gati(?:f|fs|ves)\b/gi, 'negative'],
  [/\bnégative\b/g, 'negative'],
  [/\b[ée]quivoque\b/gi, 'equivocal'],
  [/\bnon[\s-]amplifi[ée]e?s?\b/gi, 'non-amplified'],
  [/\bamplifi[ée]e?s?\b/gi, 'amplified'],
  [/\bstade\b/gi, 'Stage'],
  [/\bcarcinome\s+canalaire\s+(?:infiltrant|invasif)/gi, 'invasive ductal carcinoma'],
  [/\bcarcinome\s+lobulaire\s+(?:infiltrant|invasif)/gi, 'invasive lobular carcinoma'],
  [/\bcarcinome\s+canalaire\s+in\s+situ/gi, 'ductal carcinoma in situ'],
  [/\bcarcinome\s+lobulaire\s+in\s+situ/gi, 'lobular carcinoma in situ'],
  [/\bcarcinome\s+(?:mammaire\s+)?inflammatoire/gi, 'inflammatory carcinoma'],
  [/\bcanalaire\b/gi, 'ductal'],
  [/\blobulaire\b/gi, 'lobular'],
  [/\binfiltrant(?:e|s)?\b/gi, 'invasive'],
  [/\benvahissant(?:e|s)?\b/gi, 'invasive'],
  [/\bm[ée]tastatiques?\b/gi, 'metastatic'],
  [/\bm[ée]tastases?\b/gi, 'metastasis'],
  [/\bganglions?\s+(?:lymphatiques?\s+)?(?:axillaires?|sentinelles?)?/gi, 'lymph node'],
  [/\bganglionnaire\b/gi, 'nodal'],
  [/\bsein\s+droit\b/gi, 'right breast'],
  [/\bsein\s+gauche\b/gi, 'left breast'],
  [/\b[âa]ge\s*(?:au\s+diagnostic)?\s*:/gi, 'Age:'],
  [/\bdate\s+de\s+naissance\b/gi, 'Date of Birth'],
  [/\bmutation\s+d[ée]l[ée]t[èe]re\b/gi, 'deleterious mutation'],
  [/\bvariant\s+pathog[èe]ne\b/gi, 'pathogenic variant'],
  [/\bnon\s+test[ée]e?s?\b/gi, 'not tested'],
  [/\ben\s+attente\b/gi, 'pending'],
  [/\bnon\s+d[ée]tect[ée]e?s?\b/gi, 'not detected'],
  [/\bd[ée]tect[ée]e?s?\b/gi, 'detected'],
  [/\bfaible\b/gi, 'low'],
  [/\b[ée]lev[ée]e?s?\b/gi, 'high'],
  [/\bscore\s+de\s+(\d)\b/gi, 'score $1'],
  [/\bimmunohistochimie\b/gi, 'immunohistochemistry'],
  [/\bhybridation\s+in\s+situ\b/gi, 'in situ hybridization'],
  [/\bcellules\s+tumorales?\b/gi, 'tumor cells'],
  [/\bsurexpression\b/gi, 'overexpression'],
  [/\bcancer\s+du\s+sein\s+m[ée]tastatique\b/gi, 'metastatic breast cancer'],
  [/\bfoie\b/gi, 'liver'], [/\bpoumons?\b/gi, 'lung'], [/\bcerveau\b/gi, 'brain'], [/\bosseus(?:e|es)\b/gi, 'osseous'], [/\bh[ée]patiques?\b/gi, 'hepatic'], [/\bpulmonaires?\b/gi, 'pulmonary'], [/\bpl[èe]vre\b/gi, 'pleura'],
  [/\baucune?\b/gi, 'no'], [/\babsence\s+de\b/gi, 'absence of'], [/\bpas\s+de\b/gi, 'no'],
];

// Common OCR confusions inside score / marker contexts only.
const OCR_FIXES = [
  // "Score O" / "score o" -> "Score 0"
  [/(\bscore\s*)[oO](?=\s*[)\],.;\n]|\s*$)/g, '$10'],
  // "l+" -> "1+" (lowercase L or capital I read as 1)
  [/\b[lI]\s*\+(?=[\s)\],.;]|$)/g, '1+'],
  // "3 +" -> "3+" ; "2 +" -> "2+"
  [/\b([0-3])\s+\+(?=[\s)\],.;/]|$)/g, '$1+'],
  // OCR reads the digit 0 as the letter O inside TNM strings: "pT2 pNO MO", "T1c NO MO", "TO N1"
  [/\bT[oO]\b(?=[\s,]*[cpyCPY]{0,3}N[0-3oOxX])/g, 'T0'],
  [/(\b[cpyCPY]{0,3}T(?:is|[0-4][a-dA-D]?|1mi|X)\b[\s,]*)([cpyCPY]{0,3})N[oO]\b/g, '$1$2N0'],
  [/(\b[cpyCPY]{0,3}N(?:[0-3][a-cA-C]?|1mi|X)\b[\s,]*)([cpyCPY]{0,3})M[oO]\b/g, '$1$2M0'],
  [/\b([cpyCPY]{0,3})N[oO]\b(?=[\s,]*[cpyCPY]{0,3}M[oO01]\b)/g, '$1N0'],
  // "+++" style IHC scores
  [/\b(HER[\s-]*2(?:\s*\/\s*neu)?)\s*[:\-]?\s*\+\+\+/gi, '$1 3+'],
  // HER-2 / Her2 / HER 2 / HER2/neu / HER-2/neu -> HER2
  [/\bHER[\s-]*2(?:\s*\/\s*neu)?\b/gi, 'HER2'],
  [/\bc-?erb-?B-?2\b/gi, 'HER2'],
  [/\bPgR\b/g, 'PR'],
  [/\bK[il][\s-]*67\b/gi, 'Ki-67'],
  [/\bMIB[\s-]?1\b/gi, 'Ki-67'],
];

function stripLatex(text) {
  return text
    .replace(/\\text\{([^}]*)\}/g, '$1')
    .replace(/\\(?:ge|geq)\b/g, '>=')
    .replace(/\\(?:le|leq)\b/g, '<=')
    .replace(/\$+/g, ' ');
}

function normalizeText(raw) {
  if (!raw) return '';
  let t = String(raw);
  t = t.replace(/\r\n?/g, '\n');
  t = t.replace(/[   ]/g, ' ');
  t = t.replace(/[–—−‐‑]/g, '-');   // dashes
  t = t.replace(/[‘’‛]/g, "'").replace(/[“”]/g, '"');
  t = t.replace(/≥/g, '>=').replace(/≤/g, '<=');
  t = stripLatex(t);
  for (const [re, rep] of FRENCH_TERMS) t = t.replace(re, rep);
  for (const [re, rep] of OCR_FIXES) t = t.replace(re, rep);
  // Collapse runs of spaces/tabs but keep line structure (tables rely on it)
  t = t.replace(/[ \t]+/g, ' ');
  t = t.replace(/ *\n */g, '\n');
  t = t.replace(/\n{3,}/g, '\n\n');
  return t.trim();
}

/** A single-line version with all whitespace collapsed; useful for phrase search. */
function flatten(text) {
  return String(text || '').replace(/\s+/g, ' ').trim();
}

/** Snippet of text around an index for evidence display. */
function snippet(text, index, length, pad = 40) {
  const start = Math.max(0, index - pad);
  const end = Math.min(text.length, index + length + pad);
  return flatten(text.slice(start, end));
}

module.exports = { normalizeText, flatten, snippet, FRENCH_TERMS };
