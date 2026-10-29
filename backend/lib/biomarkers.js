'use strict';
const { allMatches, windowAfter, textBefore, isNegated, isPendingContext, isHistorical, isBoilerplate, evidenceAt } = require('./scan');

/*
 * Every extractor returns { value, confidence, evidence, detail, warnings }
 * where value is a canonical token:
 *   ER/PR:  'positive' | 'negative' | 'pending' | ''            ('' = not mentioned)
 *   HER2:   'positive' | 'low' | 'negative' | 'equivocal' | 'pending' | ''
 *   others: see each function
 */

const RECEPTOR_STOP = /\bprogesterone\b|\bo?estrogen\b|\bHER2\b|\bKi-67\b|\bPD-?L1\b|\b(?:PR|ER)\b\s*(?:\(|status|:)|biomarker summary|pathologic(?:al)? summary|\bcomment\b|\bmethods?\b|primary antibody|test type/i;

function receptorValueFromWindow(w) {
  // returns { value, how, score }
  const s = w.text;
  let m;
  // Immediate sign: "ER(+)", "ER+", "ER (-)", "ER-/PR-", "{ER}(+)"
  if ((m = /^[\s}]*\(?\s*([+-])\s*\)?(?=[\s/,;.)}\]]|$)/.exec(s))) {
    return { value: m[1] === '+' ? 'positive' : 'negative', how: 'sign', score: 3 };
  }
  // Status keyword: ": POSITIVE", " Positive (91-100%)", "-positive", "Result Negative", "status: Negative"
  if ((m = /^[\s:\-()]*(?:status|result|interpretation|expression)?\s*[:\-]?\s*(?:is\s+)?(positive|negative|pos|neg)\b/i.exec(s))) {
    return { value: /^pos/i.test(m[1]) ? 'positive' : 'negative', how: 'status', score: 5 };
  }
  // Percent of cells: "<1%" / "0%" negative; ">=1%" positive
  if ((m = /^[^%\n]{0,45}?(?:<\s*1|0)\s*%/.exec(s)) && !/\d\s*-\s*(?:<\s*1|0)\s*%/.test(m[0])) {
    return { value: 'negative', how: 'percent', score: 4 };
  }
  if ((m = /^[^%\n]{0,45}?(\d{1,3})\s*(?:-\s*\d{1,3}\s*)?%/.exec(s))) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 100) return { value: 'positive', how: 'percent', score: 4 };
    if (n === 0) return { value: 'negative', how: 'percent', score: 4 };
  }
  // Allred score
  if ((m = /allred[^\d\n]{0,20}(\d)\s*(?:\/\s*8)?/i.exec(s))) {
    return { value: parseInt(m[1], 10) >= 3 ? 'positive' : 'negative', how: 'allred', score: 3 };
  }
  // Late status keyword within the window (e.g. "Positive\n\nWeak to Moderate (20%)")
  if ((m = /\b(positive|negative)\b/i.exec(s)) && m.index < 60) {
    return { value: /^pos/i.test(m[1]) ? 'positive' : 'negative', how: 'status-late', score: 2 };
  }
  return null;
}

function extractReceptor(text, which) {
  const labelRe = which === 'ER'
    ? /\b(?:o?estrogen\s+receptors?(?:\s*\(\s*ERs?\s*\))?|ERs?\b(?!\s*(?:visit|dept|department|physician)))/gi
    : /\b(?:progesterone\s+receptors?(?:\s*\(\s*(?:PR|PgR)\s*\))?|PR\b(?!\s*(?:interval|visit|dept)))/gi;
  const candidates = [];
  const warnings = [];
  let pending = false;

  for (const m of allMatches(text, labelRe)) {
    if (isBoilerplate(text, m.index)) continue;
    // "Positive for estrogen receptor protein"
    const before = textBefore(text, m.index, 30);
    const pb = /(positive|negative)\s+for\s+(?:the\s+)?$/i.exec(before);
    if (pb) {
      candidates.push({ value: /^pos/i.test(pb[1]) ? 'positive' : 'negative', score: 5, index: m.index, len: m[0].length, historical: isHistorical(text, m.index) });
      continue;
    }
    const w = windowAfter(text, m, 90, RECEPTOR_STOP);
    // pending / not done statements
    const wide = text.slice(m.index, m.index + 160);
    if (/\b(?:pending|not (?:yet )?(?:performed|available|done|reported)|to follow|will be reported|rush)\b/i.test(wide) && !receptorValueFromWindow(w)) {
      pending = true;
      continue;
    }
    const v = receptorValueFromWindow(w);
    if (v) {
      // ER/PR mentioned as part of a treatment phrase, e.g. "ER-directed" – not a result
      if (/^[\s-]*(?:directed|targeted|positive disease|negative disease)/i.test(w.text)) continue;
      const full = /receptor/i.test(m[0]);
      candidates.push({ value: v.value, score: v.score + (full ? 2 : 0), index: m.index, len: m[0].length + Math.min(w.text.length, 30), historical: isHistorical(text, m.index) });
    }
  }

  return summarizeCandidates(candidates, warnings, pending, text, which);
}

function summarizeCandidates(candidates, warnings, pending, text, name) {
  if (!candidates.length) {
    if (pending) return { value: 'pending', confidence: 'high', evidence: '', detail: `${name} result pending`, warnings: [`${name} result is reported as pending`] };
    return { value: '', confidence: '', evidence: '', detail: '', warnings };
  }
  const current = candidates.filter(c => !c.historical);
  const pool = current.length ? current : candidates;
  const tally = {};
  for (const c of pool) tally[c.value] = (tally[c.value] || 0) + c.score;
  const values = Object.keys(tally).sort((a, b) => tally[b] - tally[a]);
  const best = values[0];
  const bestCand = pool.filter(c => c.value === best).sort((a, b) => b.score - a.score)[0];
  let confidence = bestCand.score >= 5 ? 'high' : bestCand.score >= 3 ? 'medium' : 'low';
  if (values.length > 1) {
    const ratio = tally[values[1]] / tally[best];
    if (ratio >= 0.6) { confidence = 'low'; warnings.push(`${name} has conflicting statements in the report (${values.join(' vs ')}); please confirm`); }
    else if (confidence === 'high') confidence = 'medium';
  }
  if (!current.length) { confidence = 'low'; warnings.push(`${name} result appears in a historical context`); }
  return { value: best, confidence, evidence: evidenceAt(text, bestCand.index, bestCand.len), detail: '', warnings };
}

/* ---------------- HER2 ---------------- */

const HER2_STOP = /\bo?estrogen\b|\bprogesterone\b|\bPD-?L1\b|biomarker summary|pathologic(?:al)? summary|\bER\b\s*[(:+-]|\bPR\b\s*[(:+-]|primary antibody|test type|\bmethods?\b/i;

function extractHER2(text) {
  const labelRe = /\bHER2\b/g;
  const ihc = [];   // {score:0..3, index, len, hist}
  const ish = [];   // {value:'amplified'|'not_amplified'|'pending', index}
  const qual = [];  // {value:'positive'|'negative'|'low'|'equivocal', index}
  let pending = false;
  const warnings = [];

  for (const m of allMatches(text, labelRe)) {
    const after = text.slice(m.index + 4, m.index + 60);
    // therapy / generic mentions – skip
    if (/^[\s-]*(?:directed|targeted|therap|blockade|antibod|based|positive (?:disease|breast cancer)|negative (?:disease|breast cancer)|testing (?:is|was) (?:recommended|advised)|status (?:is )?unknown)/i.test(after)) continue;
    if (isBoilerplate(text, m.index)) continue;

    const before = textBefore(text, m.index, 40);
    const pb = /(positive|negative)\s+for\s+(?:the\s+)?$/i.exec(before);
    const hist = isHistorical(text, m.index);
    if (pb) {
      const neg = /^neg/i.test(pb[1]);
      if (/^[^.\n]{0,40}?(?:gene\s+amplification|amplification|in situ hybrid|\bISH\b|\bFISH\b)/i.test(after)) ish.push({ value: neg ? 'not_amplified' : 'amplified', index: m.index, hist });
      else qual.push({ value: neg ? 'negative' : 'positive', index: m.index, len: 30, hist });
      continue;
    }

    const w = windowAfter(text, m, 130, HER2_STOP);
    const s = w.text;
    let mm;

    // Immediate sign: "HER2+", "HER2(-)", "HER2 (+)", "HER2-)" ; not "HER2-low" / "HER2-negative"
    if ((mm = /^[\s}]*\(?\s*([+-])\s*\)?(?=[\s/,;.)}\]]|$)/.exec(s))) {
      qual.push({ value: mm[1] === '+' ? 'positive' : 'negative', index: m.index, len: 8, hist });
    }
    // "HER2-low", "HER2 low"
    if (/^[\s-]*low\b/i.test(s)) qual.push({ value: 'low', index: m.index, len: 10, hist });

    // IHC score tokens anywhere in window: "3+", "(Score 0)", "Score 2+", "IHC 2+", "1+ (HER2-LOW)"
    const scoreRe = /\b([0-3])\s*\+(?![\d%])|\bscore\s*(?:of\s*)?([0-3])\b(?!\s*[%\/])|\bIHC\s*(?:score\s*)?([0-3])\b(?!\s*[%\/+])|\(\s*([0-3])\s*\)/gi;
    let firstScore = null;
    let sm;
    while ((sm = scoreRe.exec(s)) !== null) {
      const v = sm[1] ?? sm[2] ?? sm[3] ?? sm[4];
      if (v === undefined) continue;
      firstScore = { score: parseInt(v, 10), at: sm.index };
      break;
    }
    // standalone 0 as a table value (e.g. "Negative\n\n0\n\nKi-67")
    if (!firstScore && (mm = /(?:^|\n|\s)0(?=\s*(?:\n|$|Ki-67|\)))/.exec(s)) && mm.index < 40) firstScore = { score: 0, at: mm.index };
    if (firstScore) ihc.push({ score: firstScore.score, index: m.index, len: Math.min(s.length, firstScore.at + 10), hist });

    // ISH tokens
    if (/\b(?:non[\s-]?amplified|not\s+amplified|no\s+(?:gene\s+)?amplification|negative\s+for\s+(?:HER2\s+)?(?:gene\s+)?amplification|(?:ISH|FISH|CISH|DISH|hybridization)[^.\n]{0,25}?\b(?:negative|not amplified|non-amplified)|FISH-|ratio\s*(?:<|below)\s*[12](?:\.\d+)?)/i.test(s)) {
      ish.push({ value: 'not_amplified', index: m.index, hist });
    } else if (/\b(?:amplified|amplification\s+(?:present|detected|positive)|(?:ISH|FISH|CISH|DISH|hybridization)[^.\n]{0,25}?\b(?:positive|amplified)|ratio\s*(?:>=|>|≥)\s*2)/i.test(s) && !/\bno\s+amplification|not\s+amplified|non-amplified/i.test(s)) {
      ish.push({ value: 'amplified', index: m.index, hist });
    } else if (/\b(?:ISH|FISH|CISH|hybridization)\b[^.\n]{0,40}?\b(?:pending|to follow|ordered|will be|sent)/i.test(s) || /\b(?:pending|to follow)\b[^.\n]{0,30}?\b(?:ISH|FISH)\b/i.test(s)) {
      ish.push({ value: 'pending', index: m.index, hist });
    }

    // Qualitative status words near the label (within 45 chars, before any score token)
    const qlimit = firstScore ? firstScore.at : 45;
    const qs = s.slice(0, Math.min(qlimit + 12, 60));
    if ((mm = /\b(positive|negative|equivocal|indeterminate|overexpress(?:ion|ed)?)\b/i.exec(qs)) && !/^(?:positive|negative)\s+for\b/i.test(qs.slice(mm.index))) {
      const t = mm[1].toLowerCase();
      const v = /^pos|^overexp/.test(t) ? 'positive' : /^neg/.test(t) ? 'negative' : 'equivocal';
      qual.push({ value: v, index: m.index, len: mm.index + mm[0].length + 4, hist });
    }
    if (!firstScore && !ish.length && /\b(?:pending|testing is pending|not (?:yet )?(?:performed|available)|to follow)\b/i.test(s.slice(0, 80))) pending = true;
  }

  // Also catch "ISH/FISH: negative/positive" statements that don't name HER2 on the same line
  for (const m of allMatches(text, /\b(?:FISH|ISH|CISH|DISH|in situ hybridization)\b[^.\n]{0,40}?\b(negative|positive|amplified|non[\s-]?amplified|not amplified|no amplification|pending)\b/gi)) {
    const t = m[1].toLowerCase();
    const v = /pending/.test(t) ? 'pending' : /non|not|no /.test(t) ? 'not_amplified' : /negative/.test(t) ? 'not_amplified' : 'amplified';
    ish.push({ value: v, index: m.index, hist: isHistorical(text, m.index) });
  }

  const cur = (arr) => (arr.some(x => !x.hist) ? arr.filter(x => !x.hist) : arr);
  const ihcC = cur(ihc), ishC = cur(ish), qualC = cur(qual);

  // Resolve IHC score by frequency
  let score = null;
  if (ihcC.length) {
    const t = {};
    for (const x of ihcC) t[x.score] = (t[x.score] || 0) + 1;
    const ranked = Object.keys(t).sort((a, b) => t[b] - t[a]);
    score = parseInt(ranked[0], 10);
    if (ranked.length > 1 && t[ranked[1]] === t[ranked[0]]) warnings.push(`HER2 IHC score is stated inconsistently (${ranked.join(' vs ')}); please confirm`);
  }
  let ishFinal = null;
  if (ishC.length) {
    if (ishC.some(x => x.value === 'amplified') && !ishC.some(x => x.value === 'not_amplified')) ishFinal = 'amplified';
    else if (ishC.some(x => x.value === 'not_amplified')) ishFinal = 'not_amplified';
    else ishFinal = 'pending';
  }
  const qualFinal = (() => {
    if (!qualC.length) return null;
    const t = {};
    for (const x of qualC) t[x.value] = (t[x.value] || 0) + 1;
    return Object.keys(t).sort((a, b) => t[b] - t[a])[0];
  })();

  let value = '', detail = '', confidence = '';
  if (ishFinal === 'amplified') { value = 'positive'; detail = score !== null ? `IHC ${score}+, ISH amplified` : 'ISH amplified'; confidence = 'high'; }
  else if (score === 3) { value = 'positive'; detail = 'IHC 3+'; confidence = 'high'; }
  else if (score === 2) {
    if (ishFinal === 'not_amplified') { value = 'low'; detail = 'IHC 2+, ISH not amplified (HER2-low)'; confidence = 'high'; }
    else if (ishFinal === 'pending') { value = 'pending'; detail = 'IHC 2+ (equivocal), ISH pending'; confidence = 'high'; warnings.push('HER2 is equivocal (IHC 2+) and the ISH/FISH result is pending; please confirm when available'); }
    else { value = 'equivocal'; detail = 'IHC 2+ (equivocal), no ISH result found'; confidence = 'medium'; warnings.push('HER2 is equivocal (IHC 2+) and no ISH/FISH result was found in the report'); }
  }
  else if (score === 1) { value = 'low'; detail = 'IHC 1+ (HER2-low)'; confidence = 'high'; }
  else if (score === 0) { value = 'negative'; detail = 'IHC 0'; confidence = 'high'; }
  else if (qualFinal) {
    value = qualFinal === 'equivocal' ? 'equivocal' : qualFinal;
    detail = qualFinal === 'negative' ? 'reported negative (score not stated)' : `reported ${qualFinal}`;
    confidence = 'medium';
    if (qualFinal === 'negative' && ishFinal === 'not_amplified') { detail = 'negative (ISH not amplified)'; confidence = 'high'; }
    if (qualFinal === 'equivocal') warnings.push('HER2 is reported as equivocal; please confirm with your care team');
  }
  else if (ishFinal === 'not_amplified') { value = 'negative'; detail = 'ISH not amplified (IHC score not found)'; confidence = 'medium'; }
  else if (pending || ishFinal === 'pending') { value = 'pending'; detail = 'HER2 result pending'; confidence = 'high'; warnings.push('HER2 result is reported as pending'); }

  const ev = ihcC[0] || qualC[0];
  return { value, confidence, detail, evidence: ev ? evidenceAt(text, ev.index, ev.len || 20) : '', warnings, ihcScore: score, ish: ishFinal };
}

/* ---------------- Ki-67 ---------------- */
function extractKi67(text) {
  for (const m of allMatches(text, /\bKi-67\b/g)) {
    const s = text.slice(m.index, m.index + 320);
    // stop only at the next *label* (not at "HER2/CEP17 ratio" or "(HER2-LOW)" inside a values row)
    const stop = s.search(/\bo?estrogen\s+receptor|\bprogesterone\s+receptor|\bHER2\s*(?:by|IHC\b|immunohisto|status|:|\(\s*IHC)|\bPD-?L1\b\s*[(:]/i);
    const w = stop > 6 ? s.slice(0, stop) : s;
    if (/^Ki-67[^\n]{0,30}?(?:not (?:performed|done|available|assessed|evaluated|applicable)|N\/A|pending|insufficient)/i.test(w)) continue;
    // Column-major synoptic tables put every value on one row; skip percentages that
    // belong to receptors ("0% nuclear staining", ">10% of cells") and take the first
    // free-standing percentage.
    const pctRe = /(?:^|[^\d.>=<])(\d{1,3}(?:\.\d)?)\s*%/g;
    let p;
    while ((p = pctRe.exec(w)) !== null) {
      const tail = w.slice(p.index + p[0].length, p.index + p[0].length + 25);
      const head = w.slice(Math.max(0, p.index - 12), p.index);
      if (/^\s*(?:of\s+(?:cells|tumou?r)|nuclear|staining|cells\s+with|positivity)/i.test(tail)) continue;
      if (/(?:positive|negative)\s*\(\s*$/i.test(head + p[0].slice(0, 1))) continue;
      if (p.index > 260 && !/^\s*\(?\s*(?:high|low|intermediate|very high|elevated)/i.test(tail)) continue;
      const n = parseFloat(p[1]);
      if (n >= 0 && n <= 100) return { value: n >= 20 ? 'high' : 'low', percent: n, confidence: 'high', evidence: evidenceAt(text, m.index + p.index, p[0].length), detail: `${n}%`, warnings: [] };
    }
    const q = /\b(high|low|intermediate|elevated)\b/i.exec(w.slice(0, 60));
    if (q) {
      const t = q[1].toLowerCase();
      return { value: t === 'low' || t === 'intermediate' ? 'low' : 'high', percent: null, confidence: 'low', evidence: evidenceAt(text, m.index, q.index + q[0].length), detail: t, warnings: [] };
    }
  }
  return { value: '', percent: null, confidence: '', evidence: '', detail: '', warnings: [] };
}

/* ---------------- PD-L1 ---------------- */
function extractPDL1(text) {
  let best = null;
  for (const m of allMatches(text, /\bPD-?L1\b/gi)) {
    if (isNegated(text, m.index, 30)) continue;
    const s = text.slice(m.index, m.index + 160);
    const stop = s.search(/\bo?estrogen\b|\bprogesterone\b|\bHER2\b|\bKi-67\b|\bBRCA\b/i);
    const w = stop > 5 ? s.slice(0, stop) : s;
    let mm;
    if ((mm = /^[^.\n]{0,40}?\b(positive|negative|high|low)\b/i.exec(w))) {
      const t = mm[1].toLowerCase();
      const v = /pos|high/.test(t) ? 'high' : 'low';
      const c = { value: v, confidence: 'high', detail: `PD-L1 ${t}`, evidence: evidenceAt(text, m.index, mm.index + mm[0].length), score: 5, warnings: [] };
      if (!best || c.score > best.score) best = c;
      continue;
    }
    if ((mm = /\bCPS\b[^\d<>=]{0,12}(?:>=|=|>|<|≥)?\s*(\d{1,3})/i.exec(w))) {
      const n = parseInt(mm[1], 10);
      const c = { value: n >= 10 ? 'high' : 'low', confidence: 'medium', detail: `CPS ${n}`, evidence: evidenceAt(text, m.index, mm.index + mm[0].length), score: 4, warnings: [] };
      if (!best || c.score > best.score) best = c;
      continue;
    }
    if ((mm = /(?:IC|immune cells?|TC|tumou?r cells?)[^\d%\n]{0,20}(\d{1,3})\s*%|(\d{1,3})\s*%/i.exec(w))) {
      const n = parseInt(mm[1] || mm[2], 10);
      const c = { value: n >= 1 ? 'high' : 'low', confidence: 'medium', detail: `${n}%`, evidence: evidenceAt(text, m.index, mm.index + mm[0].length), score: 3, warnings: [] };
      if (!best || c.score > best.score) best = c;
      continue;
    }
    if (isPendingContext(w)) {
      const c = { value: 'pending', confidence: 'medium', detail: 'PD-L1 testing pending/recommended', evidence: evidenceAt(text, m.index, 30), score: 1, warnings: [] };
      if (!best) best = c;
    }
  }
  return best || { value: '', confidence: '', evidence: '', detail: '', warnings: [] };
}

/* ---------------- BRCA ---------------- */
const BRCA_POS_RE = /\b(?:pathogenic|likely pathogenic|deleterious|(?:mutation|variant|alteration)s?\s+(?:was\s+|were\s+)?(?:detected|identified|present|found|confirmed)|positive(?!\s+(?:predictive|control))|carrier|germline mutation|c\.\d+[A-Za-z0-9_+>-]*|p\.[A-Z][a-z]{2}\d+|-?associated|mutated|heterozygous for)\b/i;
const BRCA_NEG_RE = /\b(?:negative|no (?:pathogenic|deleterious|clinically significant|known)?\s*(?:mutations?|variants?|alterations?)\s*(?:was\s+|were\s+)?(?:detected|identified|found)?|wild[\s-]?type|not detected|no mutation|normal|benign|uninformative negative)\b/i;

function extractBRCA(text) {
  const warnings = [];
  const results = []; // {gene:'1'|'2'|'both'|'', value, index, len}
  for (const m of allMatches(text, /\bBRCA\s*([12])?(?:\s*(?:\/|and|or|&|,)\s*(?:BRCA\s*)?([12]))?\b/gi)) {
    const gene = m[1] && m[2] ? 'both' : (m[1] || m[2] || '');
    const before = textBefore(text, m.index, 80);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 110);
    const around = before.slice(-50) + ' ' + m[0] + after;
    const immediate = after.slice(0, 30);
    const clause = after.slice(0, Math.max(0, (after.search(/[.;\n]/) + 1 || after.length + 1) - 1));
    const negBefore = /\b(?:no|negative for|not|without)\b[^.\n]{0,30}$/i.test(before);
    // Conditional / hypothetical mentions ("if BRCA mutated", "whether BRCA...") are not results
    if (/\b(?:if|whether|should|when|unless)\s*$/i.test(before.slice(-12))) continue;
    let value = '';
    if (/\b(?:not tested|no testing|has not been tested|never tested|untested)\b/i.test(around)) value = 'not_tested';
    else if (/\b(?:variant of (?:uncertain|unknown) significance|\bVUS\b)/i.test(around)) value = 'vus';
    // "BRCA1/2 testing", "BRCA status", "BRCA analysis" -> a test being discussed, not a result
    else if (/^\s*(?:germline\s+|genetic\s+|gene\s+|mutation\s+)?(?:testing|test|status|analysis|screening|evaluation|referral|counsel\w*|assessment)\b/i.test(immediate) && !BRCA_NEG_RE.test(clause) && !/\b(?:positive|detected|identified|pathogenic|deleterious)\b/i.test(clause)) value = 'pending';
    else if (BRCA_NEG_RE.test(clause.slice(0, 70)) || negBefore) value = 'negative';
    else if (BRCA_POS_RE.test(clause.slice(0, 90)) && !isNegated(text, m.index, 40)) value = 'positive';
    else if (/\b(?:positive for a deleterious mutation|deleterious mutation)\b/i.test(before.slice(-80))) value = 'positive';
    else if (isPendingContext(around) || /\b(?:testing|status|test)\b/i.test(immediate)) value = 'pending';
    if (value) results.push({ gene, value, index: m.index, len: m[0].length + Math.min(after.length, 40) });
  }
  // Genetics report-level summary statements
  if (/\bno (?:clinically significant|pathogenic|deleterious) (?:mutation|variant)s? (?:was |were )?(?:identified|detected|found)\b/i.test(text) && !results.some(r => r.value === 'positive')) {
    results.push({ gene: '', value: 'negative', index: text.search(/\bno (?:clinically significant|pathogenic|deleterious)/i), len: 60 });
  }
  if (!results.length) return { value: '', confidence: '', evidence: '', detail: '', warnings };
  const pos = results.filter(r => r.value === 'positive');
  let value, detail = '', confidence = 'high', ev;
  if (pos.length) {
    const genes = new Set(pos.map(p => p.gene).filter(Boolean));
    if (genes.has('both') || (genes.has('1') && genes.has('2'))) value = 'Both';
    else if (genes.has('1')) value = 'BRCA1+';
    else if (genes.has('2')) value = 'BRCA2+';
    else value = 'BRCA+';
    ev = pos[0];
    detail = 'pathogenic/deleterious variant reported';
    if (results.some(r => r.value === 'negative')) { confidence = 'medium'; warnings.push('BRCA statements in the report conflict (positive and negative); please confirm'); }
  } else if (results.some(r => r.value === 'negative')) { value = 'Negative'; ev = results.find(r => r.value === 'negative'); detail = 'no pathogenic variant reported'; }
  else if (results.some(r => r.value === 'vus')) { value = 'Negative'; ev = results.find(r => r.value === 'vus'); detail = 'variant of uncertain significance (treated as negative)'; confidence = 'medium'; warnings.push('BRCA result is a variant of uncertain significance; discuss with your genetics team'); }
  else if (results.some(r => r.value === 'not_tested')) { value = 'Not tested'; ev = results.find(r => r.value === 'not_tested'); }
  else { value = ''; ev = results[0]; detail = 'BRCA testing mentioned but no result found (recommended/pending)'; confidence = ''; warnings.push('BRCA testing is mentioned as recommended or pending; no result was found'); }
  return { value, confidence, detail, evidence: ev ? evidenceAt(text, ev.index, ev.len) : '', warnings };
}

/* ---------------- Genomic markers (PIK3CA / ESR1 / AKT1 / PTEN / MSI) ---------------- */
const RESULT_VERB_RE = /\b(?:detected|identified|present|found|positive|mutated|pathogenic|loss|lost|deficien|deleted|deletion|H1047|E54[25]K|D538G|Y537|E17K|MSI-?H|dMMR|instab|high)/i;
const GENOMIC = {
  PIK3CA: { label: /\bPIK3CA\b/gi, pos: /\b(?:mutation|variant|alteration)s?\s+(?:was\s+|were\s+)?(?:detected|identified|present|found|positive)|\bpositive\b(?!\s+control)|\bdetected\b|\bmutated\b|\bH1047[RL]\b|\bE54[25]K\b|\bpathogenic\b/i, neg: /\bnot detected\b|\bnegative\b|\bwild[\s-]?type\b|\babsent\b|\bno (?:mutation|alteration|variant)s?\b|\bnone detected\b/i },
  ESR1: { label: /\bESR1\b/gi, pos: /\b(?:mutation|variant|alteration)s?\s+(?:was\s+|were\s+)?(?:detected|identified|present|found|positive)|\bpositive\b|\bdetected\b|\bmutated\b|\bD538G\b|\bY537[SNC]\b|\bpathogenic\b/i, neg: /\bnot detected\b|\bnegative\b|\bwild[\s-]?type\b|\babsent\b|\bno (?:mutation|alteration|variant)s?\b/i },
  AKT1: { label: /\bAKT1?\b(?!\s*inhibitor)/gi, pos: /\b(?:mutation|variant|alteration)s?\s+(?:was\s+|were\s+)?(?:detected|identified|present|found|positive)|\bpositive\b|\bdetected\b|\bmutated\b|\bE17K\b|\bpathogenic\b/i, neg: /\bnot detected\b|\bnegative\b|\bwild[\s-]?type\b|\babsent\b|\bno (?:mutation|alteration|variant)s?\b/i },
  PTEN: { label: /\bPTEN\b/gi, pos: /\b(?:loss|lost|absent|deficien(?:t|cy)|deleted|deletion|mutation|mutated|alteration|altered|detected|positive for (?:loss|mutation))\b/i, neg: /\bretained\b|\bintact\b|\bpreserved\b|\bwild[\s-]?type\b|\bnot detected\b|\bnegative\b|\bno (?:loss|mutation|alteration)\b|\bnormal\b/i },
  MSI: { label: /\b(?:MSI|microsatellite|MMR|mismatch repair)\b/gi, pos: /\bMSI-?H(?:igh)?\b|\bhigh\b|\binstab(?:le|ility)(?:\s+high)?\b|\bdeficient\b|\bdMMR\b|\bloss of (?:MLH1|MSH2|MSH6|PMS2)\b/i, neg: /\bMSI-?L(?:ow)?\b|\blow\b|\bstable\b|\bMSS\b|\bproficient\b|\bpMMR\b|\bintact\b|\bretained\b/i }
};

function extractGenomic(text, key) {
  const cfg = GENOMIC[key];
  const hits = [];
  for (const m of allMatches(text, cfg.label)) {
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 90);
    const stop = after.search(/\b(?:PIK3CA|ESR1|AKT1|PTEN|MSI|BRCA|HER2|Ki-67|PD-?L1|o?estrogen|progesterone)\b/i);
    const w = stop > 3 ? after.slice(0, stop) : after;
    const p = cfg.pos.exec(w), n = cfg.neg.exec(w);
    let value = '';
    if (p && n) value = p.index < n.index ? 'positive' : 'negative';
    else if (p) value = 'positive';
    else if (n) value = 'negative';
    if (value === 'positive' && isNegated(text, m.index, 40)) value = 'negative';
    // "mutation testing recommended" / list mentions -> not a result
    if (value === 'positive' && !RESULT_VERB_RE.test(p[0])) value = '';
    if (value === 'positive' && isPendingContext(w.slice(0, p.index + p[0].length + 25)) && !/\b(?:detected|identified|present|found|positive)\b/i.test(p[0])) value = '';
    if (!value && isPendingContext(w)) value = 'pending';
    if (value) hits.push({ value, index: m.index, len: m[0].length + Math.min(w.length, 40) });
  }
  if (!hits.length) return { value: '', confidence: '', evidence: '', detail: '', warnings: [] };
  const firm = hits.filter(h => h.value !== 'pending');
  if (!firm.length) return { value: 'pending', confidence: 'medium', evidence: evidenceAt(text, hits[0].index, hits[0].len), detail: `${key} testing mentioned as pending/recommended`, warnings: [] };
  const t = {};
  for (const h of firm) t[h.value] = (t[h.value] || 0) + 1;
  const ranked = Object.keys(t).sort((a, b) => t[b] - t[a]);
  const warnings = ranked.length > 1 ? [`${key} statements conflict; please confirm`] : [];
  const h = firm.find(x => x.value === ranked[0]);
  return { value: ranked[0], confidence: ranked.length > 1 ? 'low' : 'high', evidence: evidenceAt(text, h.index, h.len), detail: '', warnings };
}

/* ---------------- Luminal subtype ---------------- */
function extractLuminal(text) {
  const m = /\bluminal\s*[-\s]?\s*(A|B)\b(?:-like)?/i.exec(text);
  if (!m) return { value: '', confidence: '', evidence: '', detail: '', warnings: [] };
  return { value: `Luminal ${m[1].toUpperCase()}`, confidence: 'high', evidence: evidenceAt(text, m.index, m[0].length), detail: '', warnings: [] };
}

/* ---------------- Summary-phrase fallbacks ---------------- */
function extractSummaryPhenotype(text) {
  const out = { er: '', pr: '', her2: '', evidence: '', confidence: 'low' };
  let m;
  if ((m = /\b(?:triple[\s-]negative|TNBC)\b/i.exec(text)) && !isNegated(text, m.index, 40) && !/\bnot\s+triple/i.test(text)) {
    out.er = 'negative'; out.pr = 'negative'; out.her2 = 'negative'; out.evidence = evidenceAt(text, m.index, m[0].length);
    return out;
  }
  if ((m = /\bHER2[\s-]?enriched\b/i.exec(text))) { out.er = 'negative'; out.pr = 'negative'; out.her2 = 'positive'; out.evidence = evidenceAt(text, m.index, m[0].length); return out; }
  if ((m = /\b(?:HR|hormone[\s-]receptor)[\s-]?(?:\+|positive)\b/i.exec(text)) && !isNegated(text, m.index, 30)) { out.er = 'positive'; out.evidence = evidenceAt(text, m.index, m[0].length); }
  else if ((m = /\b(?:HR|hormone[\s-]receptor)[\s-]?(?:-(?=[\s/,)])|negative)\b/i.exec(text))) { out.er = 'negative'; out.pr = 'negative'; out.evidence = evidenceAt(text, m.index, m[0].length); }
  if ((m = /\bHER2[\s-]?(?:negative|-(?=[\s/,)]))/i.exec(text)) && !out.her2) out.her2 = 'negative';
  if ((m = /\bHER2[\s-]?(?:positive|\+(?=[\s/,)]))/i.exec(text)) && !out.her2) out.her2 = 'positive';
  return out;
}

module.exports = { extractReceptor, extractHER2, extractKi67, extractPDL1, extractBRCA, extractGenomic, extractLuminal, extractSummaryPhenotype };
