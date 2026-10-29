'use strict';
const { allMatches, textBefore, isNegated, evidenceAt } = require('./scan');

/* ---------------- Dates ---------------- */
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11, janv: 0, fev: 1, févr: 1, mars: 2, avr: 3, mai: 4, juin: 5, juil: 6, aout: 7, août: 7, oct2: 9, déc: 11 };

function makeDate(y, mo, d) {
  if (y < 100) y += y < 30 ? 2000 : 1900;
  if (mo < 0 || mo > 11 || d < 1 || d > 31 || y < 1900 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, mo, d));
  return isNaN(dt.getTime()) ? null : dt;
}

/**
 * Parse a date token. `dayFirst` resolves dd/mm vs mm/dd ambiguity.
 */
function parseDateToken(tok, dayFirst = false) {
  if (!tok) return null;
  const s = String(tok).trim();
  let m;
  if ((m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s))) return makeDate(+m[1], +m[2] - 1, +m[3]);
  if ((m = /^(\d{4})[-/. ]([A-Za-zéû]{3,5})\.?[-/. ](\d{1,2})/.exec(s))) { const mo = MONTHS[m[2].toLowerCase().slice(0, 4)] ?? MONTHS[m[2].toLowerCase().slice(0, 3)]; return mo === undefined ? null : makeDate(+m[1], mo, +m[3]); }
  if ((m = /^(\d{1,2})[-/. ]([A-Za-zéû]{3,5})\.?[-/. ,]+(\d{2,4})/.exec(s))) { const mo = MONTHS[m[2].toLowerCase().slice(0, 4)] ?? MONTHS[m[2].toLowerCase().slice(0, 3)]; return mo === undefined ? null : makeDate(+m[3], mo, +m[1]); }
  if ((m = /^([A-Za-zéû]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(s))) { const mo = MONTHS[m[1].toLowerCase().slice(0, 4)] ?? MONTHS[m[1].toLowerCase().slice(0, 3)]; return mo === undefined ? null : makeDate(+m[3], mo, +m[2]); }
  if ((m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s))) {
    let a = +m[1], b = +m[2], y = +m[3];
    let day, mon;
    if (a > 12 && b <= 12) { day = a; mon = b; }
    else if (b > 12 && a <= 12) { day = b; mon = a; }
    else if (dayFirst) { day = a; mon = b; }
    else { mon = a; day = b; }
    return makeDate(y, mon - 1, day);
  }
  return null;
}

const DATE_TOKEN = '(\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}|\\d{4}[-/. ][A-Za-zéû]{3,5}\\.?[-/. ]\\d{1,2}|\\d{1,2}[-/. ][A-Za-zéû]{3,5}\\.?[-/. ,]+\\d{2,4}|[A-Za-zéû]{3,9}\\.?\\s+\\d{1,2},?\\s+\\d{4}|\\d{1,2}[-/.]\\d{1,2}[-/.]\\d{2,4})';

function extractDates(text) {
  const dayFirst = /\b(?:Ontario|Qu[ée]bec|Canada|British Columbia|Alberta|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland|Health Card|OHIP|HCN|RAMQ)\b/i.test(text)
    || /\b[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/.test(text);
  const labeled = { collected: [], reported: [], other: [] };
  const labelRe = new RegExp(`\\b(collected|collection|procedure|date of (?:procedure|service|surgery|biopsy|collection)|specimen (?:collected|received)|received|accession(?:ed)?|reported|report(?:ed)? date|date reported|date of report|sign(?:ed)?[- ]?out|verified|electronically signed|addendum|signed)\\b[^\\n\\d]{0,25}${DATE_TOKEN}`, 'gi');
  for (const m of allMatches(text, labelRe)) {
    const d = parseDateToken(m[2], dayFirst);
    if (!d) continue;
    const l = m[1].toLowerCase();
    if (/collect|procedure|surgery|biopsy|service/.test(l)) labeled.collected.push(d);
    else if (/report|sign|verified|addendum|accession/.test(l)) labeled.reported.push(d);
    else labeled.other.push(d);
  }
  const all = allMatches(text, new RegExp(DATE_TOKEN, 'g')).map(m => parseDateToken(m[1], dayFirst)).filter(Boolean);
  const min = (arr) => arr.length ? new Date(Math.min(...arr.map(d => d.getTime()))) : null;
  const max = (arr) => arr.length ? new Date(Math.max(...arr.map(d => d.getTime()))) : null;
  const collectionDate = min(labeled.collected) || min(labeled.other) || null;
  const reportDate = max(labeled.reported) || max(labeled.other) || max(all) || null;
  return { collectionDate, reportDate, allDates: all, dayFirst };
}

/* ---------------- Age ---------------- */
function extractAge(text, refDate) {
  const reject = (idx) => /\b(?:to|until|by|through|before|after|at)\s+age\s*$/i.test(textBefore(text, idx, 15)) || /\brisk\b|\bscreen(?:ing)?\s+(?:from|starting)|\blifetime\b/i.test(textBefore(text, idx, 40));
  const ok = (n) => n >= 15 && n <= 110;
  const tries = [
    { re: /\bage\s*(?:at|@)\s*(?:breast\s+cancer\s+)?(?:diagnosis|dx|presentation)\s*[:\-]?\s*(\d{1,3})\b/gi, conf: 'high', why: 'age at diagnosis' },
    { re: /\bage\s*(?:\/\s*(?:status|sex|gender))?\s*[:\-]?\s*(\d{1,3})\s*(?:years?|y\.?o\.?|yrs?|ans|yo)?\b(?!\s*%)/gi, conf: 'high', why: 'age field' },
    { re: /\b(\d{1,3})\s*[-\s]?\s*(?:year|yr|y)s?[-\s]old\b/gi, conf: 'high', why: 'years old' },
    { re: /\((\d{1,3})\s*(?:y|yo|yrs?|ans|years?)\)/gi, conf: 'high', why: 'parenthetical age' },
    { re: /\b(\d{1,3})\s*(?:years?|ans|yo)\b(?=[^.\n]{0,20}\b(?:female|woman|male|man|F\b|M\b|old|patient))/gi, conf: 'medium', why: 'years + sex' },
    { re: /\b(?:age|âge)\s*\/\s*(?:sex|gender)\s*[:\-]?\s*(\d{1,3})\s*\/\s*[FM]\b/gi, conf: 'high', why: 'age/sex' },
  ];
  for (const t of tries) {
    for (const m of allMatches(text, t.re)) {
      const n = parseInt(m[1], 10);
      if (!ok(n) || reject(m.index)) continue;
      return { value: String(n), confidence: t.conf, evidence: evidenceAt(text, m.index, m[0].length), detail: t.why, warnings: [] };
    }
  }
  // Derive from date of birth
  const dobRe = new RegExp(`\\b(?:DOB|D\\.O\\.B\\.?|date of birth|birth ?date|born|naissance)\\b[^\\n]{0,40}?${DATE_TOKEN}`, 'gi');
  for (const m of allMatches(text, dobRe)) {
    const dayFirst = extractDates(text).dayFirst;
    const dob = parseDateToken(m[1], dayFirst);
    if (!dob) continue;
    const ref = refDate || new Date();
    let age = ref.getUTCFullYear() - dob.getUTCFullYear();
    const md = (ref.getUTCMonth() - dob.getUTCMonth()) * 32 + (ref.getUTCDate() - dob.getUTCDate());
    if (md < 0) age--;
    if (ok(age)) return { value: String(age), confidence: refDate ? 'medium' : 'low', evidence: evidenceAt(text, m.index, m[0].length), detail: refDate ? 'computed from date of birth and report date' : 'computed from date of birth and today', warnings: [] };
  }
  return { value: '', confidence: '', evidence: '', detail: '', warnings: [] };
}

/* ---------------- Location ---------------- */
const CA_PROV = { AB: 'Alberta', BC: 'British Columbia', MB: 'Manitoba', NB: 'New Brunswick', NL: 'Newfoundland and Labrador', NS: 'Nova Scotia', NT: 'Northwest Territories', NU: 'Nunavut', ON: 'Ontario', PE: 'Prince Edward Island', QC: 'Quebec', SK: 'Saskatchewan', YT: 'Yukon' };
const CA_NAME_TO_CODE = { alberta: 'AB', 'british columbia': 'BC', 'colombie-britannique': 'BC', manitoba: 'MB', 'new brunswick': 'NB', 'nouveau-brunswick': 'NB', newfoundland: 'NL', 'nova scotia': 'NS', 'nouvelle-écosse': 'NS', 'northwest territories': 'NT', nunavut: 'NU', ontario: 'ON', 'prince edward island': 'PE', 'île-du-prince-édouard': 'PE', quebec: 'QC', 'québec': 'QC', saskatchewan: 'SK', yukon: 'YT' };
const POSTAL_TO_PROV = { A: 'NL', B: 'NS', C: 'PE', E: 'NB', G: 'QC', H: 'QC', J: 'QC', K: 'ON', L: 'ON', M: 'ON', N: 'ON', P: 'ON', R: 'MB', S: 'SK', T: 'AB', V: 'BC', X: 'NT', Y: 'YT' };
const CA_CITIES = { toronto: 'ON', ottawa: 'ON', mississauga: 'ON', hamilton: 'ON', london: 'ON', kingston: 'ON', oakville: 'ON', newmarket: 'ON', 'richmond hill': 'ON', sudbury: 'ON', 'thunder bay': 'ON', brampton: 'ON', markham: 'ON', vaughan: 'ON', barrie: 'ON', windsor: 'ON', kitchener: 'ON', waterloo: 'ON', oshawa: 'ON', 'north york': 'ON', scarborough: 'ON', etobicoke: 'ON', montreal: 'QC', 'montréal': 'QC', 'quebec city': 'QC', 'ville de québec': 'QC', laval: 'QC', sherbrooke: 'QC', gatineau: 'QC', vancouver: 'BC', victoria: 'BC', kelowna: 'BC', surrey: 'BC', burnaby: 'BC', calgary: 'AB', edmonton: 'AB', 'red deer': 'AB', winnipeg: 'MB', halifax: 'NS', regina: 'SK', saskatoon: 'SK', fredericton: 'NB', moncton: 'NB', "st. john's": 'NL', charlottetown: 'PE', whitehorse: 'YT', yellowknife: 'NT', iqaluit: 'NU' };
const US_STATES = 'AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC';
const US_NAMES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY' };

function extractLocation(text) {
  let province = '', country = '', confidence = '', evidence = '';
  let m;
  // Explicit label
  if ((m = /\bprovince(?:\s*\/\s*state)?\s*[:\-]\s*([A-Za-zÀ-ÿ .'-]{2,30}?)(?=[\n,;]|$)/i.exec(text))) {
    const v = m[1].trim();
    const code = CA_NAME_TO_CODE[v.toLowerCase()] || US_NAMES[v.toLowerCase()] || (/^[A-Z]{2}$/.test(v) ? v : '');
    if (code) { province = code; confidence = 'high'; evidence = evidenceAt(text, m.index, m[0].length); }
  }
  // Canadian postal code
  if (!province && (m = /\b([ABCEGHJ-NPRSTVXY])\d[ABCEGHJ-NPRSTV-Z][ -]?\d[ABCEGHJ-NPRSTV-Z]\d\b/.exec(text))) {
    province = POSTAL_TO_PROV[m[1]] || ''; confidence = 'high'; evidence = evidenceAt(text, m.index, m[0].length);
  }
  // Full province / state names
  if (!province) {
    for (const [name, code] of Object.entries(CA_NAME_TO_CODE)) {
      const re = new RegExp(`\\b${name.replace(/[-]/g, '\\-')}\\b`, 'i');
      if ((m = re.exec(text))) { province = code; confidence = 'medium'; evidence = evidenceAt(text, m.index, m[0].length); break; }
    }
  }
  if (!province) {
    for (const [name, code] of Object.entries(US_NAMES)) {
      const re = new RegExp(`\\b${name}\\b(?!\\s+(?:general|university|hospital|avenue|street|ave|st)\\b)`, 'i');
      if ((m = re.exec(text))) { province = code; confidence = 'low'; evidence = evidenceAt(text, m.index, m[0].length); break; }
    }
  }
  // "City, ON" followed by Canada / postal code, or US state + ZIP
  if (!province && (m = /,\s*(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)\b(?=[\s,]*(?:Canada|[ABCEGHJ-NPRSTVXY]\d[A-Z]))/.exec(text))) { province = m[1]; confidence = 'medium'; evidence = evidenceAt(text, m.index, m[0].length); }
  // Well-known Canadian city followed by a province code, or city alone
  if (!province && (m = new RegExp(`\\b(${Object.keys(CA_CITIES).join('|')})\\b\\s*,?\\s*(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)?\\b`, 'i').exec(text))) {
    province = m[2] ? m[2].toUpperCase() : CA_CITIES[m[1].toLowerCase()]; confidence = m[2] ? 'medium' : 'low'; evidence = evidenceAt(text, m.index, m[0].length);
  }
  if (!province && (m = new RegExp(`,\\s*(${US_STATES})\\s+\\d{5}(?:-\\d{4})?\\b`).exec(text))) { province = m[1]; confidence = 'medium'; evidence = evidenceAt(text, m.index, m[0].length); }

  if (province && CA_PROV[province]) country = 'Canada';
  else if (province) country = 'United States';
  if (!country) {
    if (/\bCanada\b|\bcanadian\b/i.test(text)) country = 'Canada';
    else if (/\bUSA\b|\bUnited States\b|\bU\.S\.A?\b/i.test(text)) country = 'United States';
  }
  return { province: { value: province, confidence, evidence, detail: '', warnings: [] }, country: { value: country, confidence: country ? (province ? confidence : 'medium') : '', evidence, detail: '', warnings: [] } };
}

/* ---------------- Laterality ---------------- */
function extractLaterality(text) {
  let m;
  if ((m = /\b(?:specimen\s+)?laterality\s*[:\-]\s*(right|left|bilateral|both)\b/i.exec(text))) {
    const v = /right/i.test(m[1]) ? 'Right' : /left/i.test(m[1]) ? 'Left' : 'Both';
    return { value: v, confidence: 'high', evidence: evidenceAt(text, m.index, m[0].length), detail: '', warnings: [] };
  }
  if (/\bbilateral\s+(?:breast|mastectom|invasive)|\bboth\s+breasts\b/i.test(text)) return { value: 'Both', confidence: 'medium', evidence: 'bilateral', detail: '', warnings: [] };
  const right = allMatches(text, /\bright\s+(?:breast|mastectomy|lumpectomy|axilla)|\bbreast,?\s+right\b|\bright\s+\d{1,2}\s*o'?clock/gi).length;
  const left = allMatches(text, /\bleft\s+(?:breast|mastectomy|lumpectomy|axilla)|\bbreast,?\s+left\b|\bleft\s+\d{1,2}\s*o'?clock/gi).length;
  if (right && !left) return { value: 'Right', confidence: 'high', evidence: 'right breast', detail: '', warnings: [] };
  if (left && !right) return { value: 'Left', confidence: 'high', evidence: 'left breast', detail: '', warnings: [] };
  if (right && left) {
    if (right >= left * 2) return { value: 'Right', confidence: 'low', evidence: 'right breast (left also mentioned)', detail: '', warnings: [] };
    if (left >= right * 2) return { value: 'Left', confidence: 'low', evidence: 'left breast (right also mentioned)', detail: '', warnings: [] };
  }
  return { value: '', confidence: '', evidence: '', detail: '', warnings: [] };
}

/* ---------------- Lymph nodes ---------------- */
function extractLymphNodes(text, tnm) {
  const counts = [];
  for (const m of allMatches(text, /\b(\d{1,2})\s*(?:of|\/)\s*(\d{1,2})\s*(?:lymph\s+)?(?:sentinel\s+|axillary\s+)?(?:lymph\s+)?nodes?/gi)) counts.push({ pos: +m[1], total: +m[2], index: m.index, len: m[0].length });
  for (const m of allMatches(text, /\b(?:lymph\s+)?nodes?\b[^.\n]{0,60}?\(\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\)/gi)) counts.push({ pos: +m[1], total: +m[2], index: m.index, len: m[0].length });
  for (const m of allMatches(text, /\bmetastatic\s+carcinoma\s*\(\s*(\d{1,2})\s*\/\s*(\d{1,2})\s*\)/gi)) counts.push({ pos: +m[1], total: +m[2], index: m.index, len: m[0].length });
  // "Sentinel lymph nodes: 0/3 positive", "Lymph nodes 2/12"
  for (const m of allMatches(text, /\bnodes?\s*(?:examined|status|involvement)?\s*[:\-]?\s*(\d{1,2})\s*\/\s*(\d{1,2})\b(?!\s*(?:mm|cm|%))/gi)) counts.push({ pos: +m[1], total: +m[2], index: m.index, len: m[0].length });
  for (const m of allMatches(text, /\bnumber\s+of\s+(?:lymph\s+)?nodes?\s+with\s+(?:macro|micro)?metasta\w*\s*[:\-]?\s*(\d{1,2})\b/gi)) counts.push({ pos: +m[1], total: null, index: m.index, len: m[0].length });
  for (const m of allMatches(text, /\b(?:positive|involved)\s+(?:lymph\s+)?nodes?\s*[:\-]?\s*(\d{1,2})\b(?!\s*-\s*\d)|(?<![\d-]\s*)\b(\d{1,2})\s+(?:positive|involved)\s+(?:lymph\s+)?nodes?/gi)) {
    if (/[\d]\s*-\s*$/.test(text.slice(Math.max(0, m.index - 4), m.index))) continue; // "1-3 nodes" is a range
    counts.push({ pos: +(m[1] || m[2]), total: null, index: m.index, len: m[0].length });
  }
  const valid = counts.filter(c => c.pos <= 60 && (c.total === null || c.pos <= c.total));
  let value = '', confidence = '', evidence = '', count = null;
  if (valid.length) {
    const best = valid.sort((a, b) => b.pos - a.pos)[0];
    count = best.pos;
    value = best.pos === 0 ? '0 (none)' : best.pos >= 4 ? '4+' : String(best.pos);
    confidence = 'high'; evidence = evidenceAt(text, best.index, best.len);
  } else if (tnm && tnm.N) {
    const n = tnm.N.toLowerCase();
    if (n === '0') { value = '0 (none)'; count = 0; confidence = 'medium'; evidence = `N0`; }
    else if (n === '1mi') { value = '1'; count = 1; confidence = 'low'; evidence = 'N1mi'; }
  } else if (/\bno\s+(?:lymph\s+)?nodes?\s+(?:involved|positive|metasta)|\bnodes?\s+negative\b|\bnode[\s-]negative\b|\bno\s+(?:regional\s+)?(?:lymph\s+)?node\s+metasta/i.test(text)) {
    value = '0 (none)'; count = 0; confidence = 'medium'; evidence = 'node negative';
  }
  return { value, count, confidence, evidence, detail: '', warnings: [] };
}

module.exports = { extractDates, extractAge, extractLocation, extractLaterality, extractLymphNodes, parseDateToken, CA_PROV };
