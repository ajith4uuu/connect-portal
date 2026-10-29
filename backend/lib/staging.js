'use strict';
const { allMatches, textBefore, isNegated, isHistorical, evidenceAt } = require('./scan');

/*
 * Stage determination.
 *
 * Priority (highest first):
 *   1. Non-negated distant metastasis / M1  -> Stage IV
 *   2. Explicit "Stage X" statement (current episode, pathologic preferred)
 *   3. TNM -> AJCC 8th anatomic stage group
 *   4. In-situ only (DCIS/LCIS, Tis) -> Stage 0
 *   5. Historical explicit stage (low confidence)
 * Biomarkers never determine stage.
 */

const BASE_LABEL = { '0': 'DCIS / Stage 0', 'I': 'Stage I', 'II': 'Stage II', 'III': 'Stage III', 'IV': 'Stage IV' };

const ORGANS = 'bone|bones|osseous|skeletal|skeleton|liver|hepatic|lung|lungs|pulmonary|brain|cerebral|cerebellar|cerebellum|intracranial|CNS|central nervous system|pleura|pleural|peritoneal|peritoneum|adrenal|spine|spinal|vertebra|vertebral|leptomeningeal|ocular|orbital|distant skin|contralateral|mediastinal|omentum|omental|ovary|ovarian|pancreas|kidney|renal|marrow|skull|rib|ribs|femur|pelvis|pelvic bone|sternum|humerus|(?:L[1-5]|T(?:1[0-2]|[1-9])|S1)\\s+vertebr\\w*';
// "bone scan", "liver enzymes", "lung window" are not metastases
const ORGAN_NOISE = '(?!\\s*(?:scan|scintigraphy|imaging|window|density|function|enzymes?|panel|marrow biopsy|biopsy\\s+negative))';

const MET_PATTERNS = [
  { re: /\b[cpyr]{0,2}M1\b(?![-\s]*(?:weighted|sequence))/gi, why: 'M1', score: 5 },
  { re: /\bstage\s*(?:IV|4)\b(?!\s*(?:\/|-|to)\s*\w)/gi, why: 'Stage IV', score: 5 },
  // A bare "Distant metastasis" is a synoptic heading; require an affirmative phrasing
  { re: /\b(?:metastatic|metastasized)\s+breast\s+(?:cancer|carcinoma|disease)\b|\bMBC\b|\bde\s+novo\s+metasta\w*|\bdistant\s+metasta(?:sis|ses|tic)\b(?=\s*(?:present|identified|confirmed|detected|to\b|in\b|involving|of the|disease|at\b|with|\(|-\s*(?:biopsy|present|confirmed)))|\b(?:with|has|have|developed|evidence of|consistent with|biopsy[\s-]proven|new|multiple|extensive|diffuse)\s+distant\s+metasta\w*|\bmetastatic\s+(?:disease|recurrence|spread)\b|\bsystemic\s+metasta\w*|\bwidespread\s+metasta\w*|\bstage\s+(?:IV|4)\s+(?:disease|breast)/gi, why: 'metastatic disease statement', score: 4 },
  { re: new RegExp(`\\b(?:${ORGANS})[\\s-]*(?:only\\s+)?(?:metasta(?:sis|ses|tic)|mets\\b|recurrence|lesions?\\s+(?:consistent|compatible)\\s+with\\s+metasta\\w*)`, 'gi'), why: 'organ metastasis', score: 5 },
  { re: new RegExp(`\\bmetasta(?:sis|ses|tic)\\b[^.;\\n]{0,70}?\\b(?:to|in|involving|of|within)\\s+(?:the\\s+)?(?:${ORGANS})\\b${ORGAN_NOISE}`, 'gi'), why: 'metastasis to organ', score: 5 },
  { re: new RegExp(`\\bmetastatic\\b[^.;\\n]{0,60}?\\b(?:${ORGANS})\\b${ORGAN_NOISE}`, 'gi'), why: 'metastatic + organ', score: 3 },
  { re: /\b(?:malignant|positive)\s+pleural\s+effusion|\bpleural\s+(?:fluid|effusion)[^.;\n]{0,80}?\b(?:positive for|malignant|carcinoma|breast cancer)|\b(?:carcinoma|breast cancer|malignant cells)[^.;\n]{0,60}?\b(?:from|in)\s+(?:the\s+)?pleural\s+(?:fluid|effusion)/gi, why: 'malignant pleural effusion', score: 4 },
  { re: /\bmultiple\s+(?:bilateral\s+)?(?:pulmonary|lung|hepatic|liver|bone|osseous|lytic|sclerotic)\s+(?:nodules|lesions|metastases)\b[^.;\n]{0,60}?\b(?:metasta|consistent with|secondary)/gi, why: 'multiple organ lesions', score: 3 },
];

const NODAL_CONTEXT_RE = /\b(?:lymph\s+node|axilla|axillary|sentinel|nodal|node\b|supraclavicular|infraclavicular|internal mammary)/i;

function scanMetastasis(text) {
  const hits = [];
  const negatedHits = [];
  for (const p of MET_PATTERNS) {
    for (const m of allMatches(text, p.re)) {
      const idx = m.index;
      const after = text.slice(idx + m[0].length, idx + m[0].length + 70);
      const negated = isNegated(text, idx, 80)
        || /^\s*(?:not identified|absent|negative|:\s*(?:none|no|absent)|\(?\s*-\s*\)?)/i.test(after)
        // CAP synoptic headings: "DISTANT METASTASIS  Distant Site(s) Involved: Not applicable / cannot be assessed"
        || /^[^\n]{0,3}\n?[^\n]{0,50}?\b(?:not applicable|not identified|not assessed|cannot be (?:determined|assessed)|\bnone\b|pM\s*not|\(pM\)\s*:?\s*not)/i.test(after);
      if (negated) { negatedHits.push({ why: p.why, evidence: evidenceAt(text, idx, m[0].length) }); continue; }
      // generic "metastatic + organ" may be nodal ("metastatic carcinoma in axillary node ... rib" is rare) – require no nodal words in the span
      if (p.score <= 3 && NODAL_CONTEXT_RE.test(m[0])) continue;
      hits.push({ why: p.why, score: p.score, index: idx, len: m[0].length, evidence: evidenceAt(text, idx, m[0].length), historical: isHistorical(text, idx) });
    }
  }
  const m0 = allMatches(text, /\b[cpy]{0,2}M0\b/g).map(m => ({ index: m.index, historical: isHistorical(text, m.index), evidence: evidenceAt(text, m.index, 2) }));
  const noDistant = allMatches(text, /\bno\s+(?:evidence\s+of\s+|definite\s+)?(?:distant\s+)?metasta\w*|\bM0\b|\bno\s+distant\s+(?:disease|spread)|\bfree of metasta\w*/gi).map(m => ({ index: m.index, evidence: evidenceAt(text, m.index, m[0].length) }));
  return { hits, negatedHits, m0, noDistant };
}

/* ---------------- Explicit stage ---------------- */
const STAGE_RE = /\b(?:(AJCC|clinical|pathologic(?:al)?|anatomic|prognostic|overall|final|post[- ]?(?:treatment|neoadjuvant)|[cpyr]{1,3})\s*)?stage\s*(?:group(?:ing)?|clinique|pathologique|clinical|pathologic(?:al)?|at (?:diagnosis|presentation))?\s*[:\-]?\s*(?:group\s*)?(0|IV|IIIA|IIIB|IIIC|III|IIA|IIB|II|IA|IB|I|4|3A|3B|3C|3|2A|2B|2|1A|1B|1)(?![A-Za-z0-9])/gi;

function normalizeStageToken(tok) {
  const t = tok.toUpperCase().replace(/^4/, 'IV').replace(/^3/, 'III').replace(/^2/, 'II').replace(/^1/, 'I');
  const base = t === '0' ? '0' : t.startsWith('IV') ? 'IV' : t.startsWith('III') ? 'III' : t.startsWith('II') ? 'II' : 'I';
  return { base, detail: t };
}

function scanExplicitStages(text) {
  const out = [];
  for (const m of allMatches(text, STAGE_RE)) {
    const qual = (m[1] || '').toLowerCase();
    const { base, detail } = normalizeStageToken(m[2]);
    // "Stage IV (four)" title-like mention is fine; skip "stage 1 of 4" page markers
    const tail = text.slice(m.index + m[0].length, m.index + m[0].length + 8);
    if (/^\s*(?:of|\/)\s*\d/.test(tail)) continue;
    const before = textBefore(text, m.index, 20);
    if (/\b(?:page|p\.)\s*$/i.test(before)) continue;
    const pathologic = /^(?:p|yp|pathologic|pathological|final|post)/.test(qual);
    const post = /^(?:yp|post)/.test(qual);
    const historical = isHistorical(text, m.index);
    let score = 3;
    if (detail.length > base.length) score += 1;        // substage given
    if (pathologic) score += 2;
    if (post) score -= 2;                                 // post-neoadjuvant restaging is not the presenting stage
    if (/\b(?:initial|presenting|at diagnosis|diagnosed (?:as|with))\b/i.test(before) || /^\s*(?:\(|-)?\s*(?:[cp]T)/i.test(tail)) score += 1;
    out.push({ base, detail, score, historical, index: m.index, len: m[0].length, evidence: evidenceAt(text, m.index, m[0].length) });
  }
  return out;
}

/* ---------------- TNM ---------------- */
const TNM_RE = /\b([cpyr]{0,3})\s*T\s*(is|0|1mi|1[abc]?|2|3|4[abcd]?|X)(?![0-9])[\s,;/()-]{0,6}(?:([cpyr]{0,3})\s*N\s*([0-3](?:mi|[abc])?|X)(?![0-9]))?[\s,;/()-]{0,6}(?:([cpyr]{0,3})\s*M\s*([01X])\b)?/gi;

function ajccStage(T, N, M) {
  if (M === '1') return { base: 'IV', detail: 'IV' };
  const t = T.toLowerCase(), n = N.toLowerCase();
  if (t === 'x' || n === 'x') return null;
  if (t === 'is' && n === '0') return { base: '0', detail: '0' };
  const tn = t.startsWith('4') ? 4 : t.startsWith('3') ? 3 : t.startsWith('2') ? 2 : t.startsWith('1') ? 1 : 0;
  const n3 = n.startsWith('3'), n2 = n.startsWith('2'), n1mi = n === '1mi', n1 = n.startsWith('1') && !n1mi, n0 = n === '0';
  if (n3) return { base: 'III', detail: 'IIIC' };
  if (tn === 4) return { base: 'III', detail: 'IIIB' };
  if (n2) return { base: 'III', detail: 'IIIA' };
  if (tn === 3 && n1) return { base: 'III', detail: 'IIIA' };
  if (tn === 3 && n0) return { base: 'II', detail: 'IIB' };
  if (tn === 2 && n1) return { base: 'II', detail: 'IIB' };
  if (tn === 2 && n0) return { base: 'II', detail: 'IIA' };
  if (tn <= 1 && n1) return { base: 'II', detail: 'IIA' };
  if (tn <= 1 && n1mi) return { base: 'I', detail: 'IB' };
  if (tn === 1 && n0) return { base: 'I', detail: 'IA' };
  if (tn === 0 && n0) return null;
  return null;
}

/** Mask Canadian postal codes (e.g. "T2N 2T9" looks like T2 N2) keeping string offsets. */
function maskPostalCodes(text) {
  return text.replace(/\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/g, (m) => ' '.repeat(m.length));
}

function scanTNM(rawText) {
  const out = [];
  const text = maskPostalCodes(rawText);
  for (const m of allMatches(text, TNM_RE)) {
    const T = m[2], N = m[4], M = m[6];
    if (!N && !M) continue; // lone "T2" is too ambiguous
    const prefix = (m[1] || m[3] || m[5] || '').toLowerCase();
    const post = prefix.startsWith('y');
    const stage = ajccStage(T, N || 'X', M || '0');
    out.push({ T, N: N || '', M: M || '', prefix, post, stage, historical: isHistorical(text, m.index), index: m.index, len: m[0].length, evidence: evidenceAt(text, m.index, m[0].length) });
  }
  // CAP synoptic layout: "Primary Tumor (pT): pT1c" ... "Regional Lymph Nodes (pN): pN1a" on separate lines
  if (!out.length) {
    const tm = /\b(?:primary\s+tumou?r|\(\s*[cpy]*T\s*\))\s*[^\n]{0,20}?\b([cpy]{0,3})T\s*(is|0|1mi|1[abc]?|2|3|4[abcd]?|X)(?![0-9])/i.exec(text);
    const nm = /\b(?:regional\s+lymph\s+nodes?|\(\s*[cpy]*N\s*\))\s*[^\n]{0,20}?\b([cpy]{0,3})N\s*([0-3](?:mi|[abc])?|X)(?![0-9])/i.exec(text);
    const mm = /\b(?:distant\s+metastasis|\(\s*[cpy]*M\s*\))\s*[^\n]{0,20}?\b([cpy]{0,3})M\s*([01])\b/i.exec(text);
    if (tm && nm) {
      const prefix = (tm[1] || nm[1] || '').toLowerCase();
      const stage = ajccStage(tm[2], nm[2], mm ? mm[2] : '0');
      out.push({ T: tm[2], N: nm[2], M: mm ? mm[2] : '', prefix, post: prefix.startsWith('y'), stage, historical: false, index: tm.index, len: tm[0].length, evidence: `${tm[0].trim()} / ${nm[0].trim()}` });
    }
  }
  return out;
}

/* ---------------- Invasive vs in-situ ---------------- */
function scanInvasiveness(text) {
  const invasive = allMatches(text, /\b(?:invasive|infiltrating|micro-?invasi\w*|metasta\w+)\b/gi).filter(m => !isNegated(text, m.index, 40) && !/^\s+(?:carcinoma\s+)?(?:not identified|absent|is absent|: absent|:\s*not)/i.test(text.slice(m.index + m[0].length, m.index + m[0].length + 30)));
  const inSitu = allMatches(text, /\b(?:carcinoma\s+in\s+situ|\bDCIS\b|\bLCIS\b|\bTis\b|intraductal carcinoma)/gi).filter(m => !isNegated(text, m.index, 40) && !/^\s*(?:\(?\s*(?:LCIS|DCIS)\s*\)?\s*)?[:\-]?\s*(?:not identified|absent|not seen|none|: no)/i.test(text.slice(m.index + m[0].length, m.index + m[0].length + 30)));
  const lcisOnly = inSitu.length > 0 && inSitu.every(m => /LCIS|lobular/i.test(text.slice(Math.max(0, m.index - 12), m.index + m[0].length)));
  return { invasiveCount: invasive.length, inSituCount: inSitu.length, lcisOnly };
}

/* ---------------- Main ---------------- */
function extractStage(text) {
  const warnings = [];
  const met = scanMetastasis(text);
  const explicit = scanExplicitStages(text);
  const tnms = scanTNM(text);
  const inv = scanInvasiveness(text);

  let result = null;

  // 1. Distant metastasis
  const metCurrent = met.hits.filter(h => h.score >= 4 || !h.historical);
  if (metCurrent.length) {
    const best = metCurrent.sort((a, b) => b.score - a.score)[0];
    result = { base: 'IV', detail: 'IV', method: 'metastasis', confidence: best.score >= 4 ? 'high' : 'medium', evidence: best.evidence };
    const lowerExplicit = explicit.filter(e => !e.historical && e.base !== 'IV');
    if (lowerExplicit.length && met.m0.some(x => !x.historical)) {
      warnings.push(`The report mentions ${lowerExplicit[0].detail ? 'Stage ' + lowerExplicit[0].detail : 'a lower stage'} but also describes distant metastasis; Stage IV was selected. Please confirm with your care team.`);
      result.confidence = 'medium';
    }
  }

  // 2. Explicit stage (current)
  if (!result) {
    const cur = explicit.filter(e => !e.historical);
    if (cur.length) {
      const bases = {};
      for (const e of cur) bases[e.base] = (bases[e.base] || 0) + e.score;
      const ranked = Object.keys(bases).sort((a, b) => bases[b] - bases[a]);
      const best = cur.filter(e => e.base === ranked[0]).sort((a, b) => b.score - a.score || (b.detail.length - a.detail.length))[0];
      result = { base: best.base, detail: best.detail, method: 'explicit', confidence: 'high', evidence: best.evidence };
      if (ranked.length > 1 && bases[ranked[1]] >= bases[ranked[0]] * 0.75) {
        result.confidence = 'low';
        warnings.push(`The report mentions more than one stage (${ranked.map(b => 'Stage ' + b).join(', ')}); please confirm your stage.`);
      }
    }
  }

  // 3. TNM
  if (!result) {
    const usable = tnms.filter(t => t.stage && !t.historical);
    const primary = usable.filter(t => !t.post);
    const pick = (primary.length ? primary : usable)[0];
    if (pick) {
      result = { base: pick.stage.base, detail: pick.stage.detail, method: 'tnm', confidence: pick.post ? 'low' : (pick.N ? 'high' : 'medium'), evidence: pick.evidence, tnm: { T: pick.T, N: pick.N, M: pick.M, prefix: pick.prefix } };
      if (pick.post) warnings.push('Stage was derived from post-treatment (yp) TNM, which may differ from the stage at diagnosis.');
    }
  }

  // 4. In-situ only
  if (!result && inv.inSituCount > 0 && inv.invasiveCount === 0) {
    result = { base: '0', detail: inv.lcisOnly ? 'LCIS' : 'DCIS', method: 'in-situ', confidence: 'medium', evidence: '' };
  }

  // 5. Historical explicit stage as a last resort
  if (!result) {
    const hist = explicit.filter(e => e.historical).sort((a, b) => b.score - a.score)[0];
    if (hist) {
      result = { base: hist.base, detail: hist.detail, method: 'explicit-historical', confidence: 'low', evidence: hist.evidence };
      warnings.push('The only stage found in the report refers to a previous diagnosis; please confirm your current stage.');
    }
  }

  const tnmPrimary = tnms.find(t => !t.post && !t.historical) || tnms[0];
  if (result && !result.tnm && tnmPrimary) result.tnm = { T: tnmPrimary.T, N: tnmPrimary.N, M: tnmPrimary.M, prefix: tnmPrimary.prefix };

  return {
    base: result ? result.base : '',
    label: result ? BASE_LABEL[result.base] : '',
    detail: result ? (result.detail === result.base ? '' : result.detail) : '',
    method: result ? result.method : '',
    confidence: result ? result.confidence : '',
    evidence: result ? result.evidence : '',
    tnm: result && result.tnm ? result.tnm : null,
    isMetastatic: !!(metCurrent.length),
    metastasisEvidence: metCurrent.map(h => h.evidence).slice(0, 4),
    negatedMetastasis: met.negatedHits.map(h => h.evidence).slice(0, 4),
    inSituOnly: inv.inSituCount > 0 && inv.invasiveCount === 0,
    warnings
  };
}

/* ---------------- Histology ---------------- */
function extractHistology(rawText) {
  const w = [];
  // Protocol names are not diagnoses
  const text = rawText.replace(/\b(?:CAP\s+)?protocol\s*(?:for|:)?\s*(?:invasive\s+)?carcinoma\s+of\s+the\s+breast\b/gi, 'PROTOCOL');
  const lob = allMatches(text, /\b(?:invasive|infiltrating|metastatic)\s+(?:\w+\s+){0,2}?lobular\b|\blobular\s+(?:carcinoma|breast cancer)\b(?!\s+in\s+situ)|\bILC\b|\bpleomorphic lobular\b/gi).filter(m => !isNegated(text, m.index, 30));
  const duc = allMatches(text, /\b(?:invasive|infiltrating|metastatic)\s+(?:\w+\s+){0,2}?(?:ductal|mammary)\b|\bductal\s+carcinoma\b(?!\s+in\s+situ)|\bno\s+special\s+type\b|\bNST\b|\bNOS\b|\bIDC\b|\binvasive\s+(?:breast\s+|mammary\s+)?carcinoma\b/gi).filter(m => !isNegated(text, m.index, 30));
  const mixed = /\bmixed\s+(?:invasive\s+)?(?:ductal|lobular)\s+and\s+(?:ductal|lobular)|\bductal\s+and\s+lobular\s+features|\bmixed\s+ducto-?lobular/i.test(text);
  const infl = /\binflammatory\s+(?:breast\s+)?(?:carcinoma|cancer)\b|\bT4d\b/i.test(text) && !/\bchronic inflammatory|\binflammatory (?:cells|infiltrate|response)/i.test(text.slice(0, 0));
  const sarc = /\b(?:angiosarcoma|sarcoma|malignant phyllodes|phyllodes tumou?r,? malignant)\b/i.test(text);
  const present = (re) => allMatches(text, re).filter(m => !isNegated(text, m.index, 40) && !/^\s*(?:\(\s*(?:LCIS|DCIS)\s*\)\s*)?[:\-]?\s*(?:not identified|absent|not seen|none|negative|is absent)/i.test(text.slice(m.index + m[0].length, m.index + m[0].length + 30))).length;
  const dcisMentions = present(/\bDCIS\b|ductal carcinoma in situ/gi);
  const lcisMentions = present(/\bLCIS\b|lobular carcinoma in situ/gi);
  const lcisOnly = lcisMentions > 0 && !lob.length && !duc.length && dcisMentions === 0;
  const dcisOnly = dcisMentions > 0 && !lob.length && !duc.length;
  let value = '', confidence = '', evidence = '';
  if (mixed) { value = 'Mixed'; confidence = 'high'; }
  else if (infl) { value = 'Inflammatory'; confidence = 'medium'; }
  else if (sarc) { value = 'Sarcoma'; confidence = 'medium'; }
  else if (lob.length && duc.length) {
    // "Histologic Type: Invasive Lobular Carcinoma" wins over incidental mentions
    const lobType = /histolog\w*\s+type[^.\n]{0,40}lobular|diagnosis[^.\n]{0,60}lobular/i.test(text);
    const ducType = /histolog\w*\s+type[^.\n]{0,40}(?:ductal|no special type|mammary)|diagnosis[^.\n]{0,60}(?:ductal|no special type)/i.test(text);
    if (lobType && !ducType) { value = 'Lobular'; confidence = 'medium'; evidence = evidenceAt(text, lob[0].index, lob[0][0].length); }
    else if (ducType && !lobType) { value = 'Ductal'; confidence = 'medium'; evidence = evidenceAt(text, duc[0].index, duc[0][0].length); }
    else { value = lob.length > duc.length ? 'Lobular' : 'Ductal'; confidence = 'low'; w.push('Both ductal and lobular carcinoma are mentioned; please confirm your cancer type.'); }
  }
  else if (lob.length) { value = 'Lobular'; confidence = 'high'; evidence = evidenceAt(text, lob[0].index, lob[0][0].length); }
  else if (duc.length) { value = 'Ductal'; confidence = 'high'; evidence = evidenceAt(text, duc[0].index, duc[0][0].length); }
  else if (lcisOnly) { value = 'Lobular'; confidence = 'medium'; evidence = 'LCIS'; }
  else if (dcisOnly) { value = 'Ductal'; confidence = 'medium'; evidence = 'DCIS'; }
  return { value, confidence, evidence, detail: lcisOnly ? 'LCIS' : dcisOnly ? 'DCIS' : '', warnings: w };
}

/* ---------------- Metastatic sites (survey "spread" options) ---------------- */
// Order matches the survey option order. Patterns are tested on the clause that
// contains a non-negated metastasis statement, and each organ word is itself
// checked for negation ("liver metastases; no bone lesions" -> Liver only).
const SITE_GROUPS = [
  ['Bone', /\b(?:bone|bones|osseous|skeletal|skeleton|vertebra\w*|spine|spinal|sacr\w*|pelvis|pelvic bone|femur|femoral|humerus|humeral|rib|ribs|sternum|skull|iliac|acetabul\w*|lytic|sclerotic|blastic|L[1-5]|T(?:1[0-2]|[1-9]))\b/gi],
  ['Liver', /\b(?:liver|hepatic)\b/gi],
  ['Lung(s)', /\b(?:lung|lungs|pulmonary)\b/gi],
  ['Brain', /\b(?:brain|cerebral|cerebellar|cerebellum|intracranial|CNS|central nervous system|leptomeningeal|dural)\b/gi],
  ['Lymph Nodes', /\b(?:supraclavicular|mediastinal|hilar|retroperitoneal|para-?aortic|cervical|internal mammary|distant (?:lymph )?nodes?|contralateral axill\w*)\b/gi],
  ['Eye', /\b(?:ocular|orbital|choroidal|uveal|eye)\b/gi],
  ['Other', /\b(?:pleura|pleural|peritoneal|peritoneum|adrenal|omentum|omental|ovary|ovarian|pancrea\w*|kidney|renal|marrow|chest wall|soft tissue|contralateral breast|cutaneous|skin nodules?)\b/gi]
];

function clauseAround(text, index) {
  const start = Math.max(text.lastIndexOf('. ', index), text.lastIndexOf('\n', index), text.lastIndexOf(';', index), 0);
  let end = text.length;
  for (const d of ['. ', '\n', ';']) { const e = text.indexOf(d, index); if (e >= 0 && e < end) end = e; }
  return { start: start === 0 ? 0 : start + 1, end };
}

/**
 * Sites of distant metastasis stated (not negated) in the text.
 * @returns {{ sites: string[], evidence: Object<string,string> }}
 */
function extractMetastaticSites(text) {
  const met = scanMetastasis(text);
  const found = new Map();
  for (const hit of met.hits) {
    if (hit.historical && hit.score < 4) continue;
    const { start, end } = clauseAround(text, hit.index);
    const clause = text.slice(start, end);
    for (const [site, re] of SITE_GROUPS) {
      if (found.has(site)) continue;
      const g = new RegExp(re.source, 'gi');
      let m;
      while ((m = g.exec(clause)) !== null) {
        const abs = start + m.index;
        if (isNegated(text, abs, 60)) continue;
        if (/^\s*(?:scan|scintigraphy|window|function|enzymes?|panel|biopsy|marrow biopsy)/i.test(text.slice(abs + m[0].length, abs + m[0].length + 20))) continue;
        found.set(site, evidenceAt(text, abs, m[0].length));
        break;
      }
    }
  }
  const sites = SITE_GROUPS.map(([s]) => s).filter(s => found.has(s));
  return { sites, evidence: Object.fromEntries(sites.map(s => [s, found.get(s)])) };
}

module.exports = { extractStage, extractHistology, extractMetastaticSites, ajccStage, scanMetastasis, scanTNM, BASE_LABEL };
