'use strict';
const { snippet } = require('./normalize');

/** Run a global regex and return every match. */
function allMatches(text, re) {
  const out = [];
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m;
  while ((m = g.exec(text)) !== null) {
    out.push(m);
    if (m[0].length === 0) g.lastIndex++;
  }
  return out;
}

/**
 * Text after a label match, limited to `window` chars and cut at the first
 * occurrence of `stopRe` (another label), so values never bleed across rows.
 */
function windowAfter(text, m, window, stopRe) {
  const start = m.index + m[0].length;
  let w = text.slice(start, start + window);
  if (stopRe) {
    const s = w.search(stopRe);
    if (s >= 0) w = w.slice(0, s);
  }
  return { text: w, start };
}

function textBefore(text, index, n) {
  return text.slice(Math.max(0, index - n), index);
}

/** Sentence-bounded look-back for negation words. */
const NEGATION_RE = /\b(?:no|not|without|negative for|absence of|absent|no evidence (?:of|for)|no (?:definite|radiographic|scintigraphic|clinical|pathologic(?:al)?) evidence of|rule out|r\/o|to exclude|exclude[sd]?|excluding|free of|denies|unremarkable for|screen(?:ing)? for|evaluate for|assess(?:ment)? for|suspicious for|concerning for|cannot exclude|question of|versus|vs\.?)\b\s*(?:[a-z0-9,'()/-]+\s+){0,6}$/i;

function isNegated(text, index, lookback = 70) {
  const before = textBefore(text, index, lookback);
  // do not cross sentence / line boundaries
  const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n'), before.lastIndexOf(';'));
  const clause = cut >= 0 ? before.slice(cut + 1) : before;
  return NEGATION_RE.test(clause);
}

const PENDING_RE = /\b(?:pending|to follow|will (?:be|follow)|sent (?:to|for|out)|awaiting|not (?:yet )?(?:available|performed|done|reported|completed|resulted)|in progress|reflex(?:ed)?|ordered|recommend(?:ed|s|ation)?|advised|consider(?:ed)?|suggest(?:ed)?|should be|to be (?:sent|performed|done|tested|evaluated)|initiate|refer(?:ral|red)?|offered|evaluate|planned|if\s+\w+\s+(?:mutated|positive))\b/i;

function isPendingContext(str) {
  return PENDING_RE.test(str);
}

/** Historical / prior-episode context. */
const HISTORICAL_RE = /\b(?:history of|hx of|previously|prior (?:diagnosis|primary|history|breast)|originally|years? ago|treated (?:in|for) (?:19|20)\d\d|in (?:19|20)\d\d(?: for)?|archival|remote)\b/i;

function isHistorical(text, index, lookback = 140) {
  const before = textBefore(text, index, lookback);
  const cut = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n\n'));
  const clause = cut >= 0 ? before.slice(cut + 1) : before;
  return HISTORICAL_RE.test(clause);
}

/** Guideline / boilerplate sentences that mention results generically, not for this patient. */
const BOILERPLATE_RE = /\b(?:for tumou?rs with|studies (?:indicate|show|suggest)|data on the benefit|patients are considered|are considered for|in general|guidelines?|ASCO\s*\/?\s*CAP|per (?:the )?(?:latest|current) (?:version|recommendations)|should be interpreted|may (?:be|exhibit)|often exhibit|resembling those of|please refer to|interpretation of|the significance of|low (?:ER|PR) expression \(|1-10%\)|is defined as|are defined as|threshold)/i;

function isBoilerplate(text, index, span = 220) {
  const before = textBefore(text, index, span);
  const after = text.slice(index, index + span);
  const start = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n'), 0);
  const endRel = after.search(/[.\n]/);
  const sentence = before.slice(start) + (endRel >= 0 ? after.slice(0, endRel) : after);
  return BOILERPLATE_RE.test(sentence);
}

function evidenceAt(text, index, length) {
  return snippet(text, index, length);
}

module.exports = { allMatches, windowAfter, textBefore, isNegated, isPendingContext, isHistorical, isBoilerplate, evidenceAt, NEGATION_RE, PENDING_RE };
