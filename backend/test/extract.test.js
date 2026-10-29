'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { extractReport } = require('../lib/extract');
const { mergeReports } = require('../lib/merge');
const { resolveProfile, selectPackage, CATALOG } = require('../lib/routing');
const labels = require('../lib/labels');
const { reconcile } = require('../lib/llm');
const utils = require('../utils');

const FIX = path.join(__dirname, 'fixtures');
const read = (name) => fs.readFileSync(path.join(FIX, name + '.txt'), 'utf8');

function run(name, lang = 'en') {
  const r = extractReport(read(name), { lang });
  r.file = name;
  return r;
}

function pdfFor(r, lang = 'en') {
  return selectPackage(resolveProfile({ extracted: r.legacy, extractedFields: r.fields }), lang).key;
}

/*
 * Expected values per fixture. Every fixture is synthetic (no real patient
 * data); the "format-*" ones mirror the layouts of real Ontario / Quebec /
 * US reports (CAP synoptic, faxed supplementary reports, biomarker
 * consultations, oncology notes, genetics panels).
 */
const CASES = {
  'synthetic-her2-stage-ia':            { stage: 'Stage I',   ER: 'negative', PR: 'negative', HER2: 'positive', histology: 'Ductal', age: '38', laterality: 'Right', lymphNodes: '0 (none)', pdf: 'stage1' },
  'synthetic-her2-hr-stage-iia':        { stage: 'Stage II',  ER: 'positive', PR: 'positive', HER2: 'positive', age: '54', laterality: 'Left', pdf: 'stage2_erpr_her2' },
  'synthetic-her2-fish-stage-iiib':     { stage: 'Stage III', ER: 'negative', PR: 'negative', HER2: 'positive', her2Detail: /ISH amplified/, pdf: 'stage3_her2' },
  'synthetic-her2-stage-iv-m1':         { stage: 'Stage IV',  ER: 'positive', PR: 'negative', HER2: 'positive', pdf: 'stage4_erpr_her2' },
  'synthetic-ilc-brain-met':            { stage: 'Stage IV',  ER: 'positive', PR: 'negative', HER2: 'negative', histology: 'Lobular', pdf: 'stage4_lobular' },
  'synthetic-hr-stage-iib':             { stage: 'Stage II',  ER: 'positive', PR: 'positive', HER2: 'low', Ki67: 'high', pdf: 'stage2_erpr' },
  'synthetic-hr-stage-ia':              { stage: 'Stage I',   ER: 'positive', PR: 'positive', HER2: 'negative', Ki67: 'low', pdf: 'stage1' },
  'synthetic-hr-bone-only-denovo':      { stage: 'Stage IV',  ER: 'positive', PR: 'positive', HER2: 'low', pdf: 'stage4_erpr' },
  'synthetic-hr-stage-iiic-fish-neg':   { stage: 'Stage III', ER: 'positive', PR: 'positive', HER2: 'low', her2Detail: /not amplified/, pdf: 'stage3_erpr' },
  'synthetic-ilc-stage-ib':             { stage: 'Stage I',   ER: 'positive', PR: 'positive', HER2: 'low', histology: 'Lobular', pdf: 'stage1_lobular' },
  'synthetic-hr-stage-iiia':            { stage: 'Stage III', ER: 'positive', PR: 'positive', HER2: 'negative', pdf: 'stage3_erpr' },
  'synthetic-hr-liver-recurrence-her2low': { stage: 'Stage IV', ER: 'positive', PR: 'negative', HER2: 'low', pdf: 'stage4_erpr' },
  'synthetic-hr-stage-iia':             { stage: 'Stage II',  ER: 'positive', PR: 'positive', HER2: 'negative', pdf: 'stage2_erpr' },
  'synthetic-hr-stage-iiib-skin':       { stage: 'Stage III', ER: 'positive', PR: 'negative', HER2: 'low', pdf: 'stage3_erpr' },
  'synthetic-pleural-met-tnbc-switch':  { stage: 'Stage IV',  ER: 'negative', PR: 'negative', HER2: 'negative', pdf: 'stage4_core' },
  'synthetic-tnbc-stage-i':             { stage: 'Stage I',   ER: 'negative', PR: 'negative', HER2: 'negative', pdf: 'stage1' },
  'synthetic-tnbc-stage-iv-pdl1':       { stage: 'Stage IV',  ER: 'negative', PR: 'negative', HER2: 'negative', PDL1: 'high', pdf: 'stage4_core' },
  'synthetic-tnbc-stage-ii-pcr':        { stage: 'Stage II',  ER: 'negative', PR: 'negative', HER2: 'low', pdf: 'stage2_core' },
  'synthetic-tnbc-stage-iiia-rcb':      { stage: 'Stage III', ER: 'negative', PR: 'negative', HER2: 'negative', BRCA: '', pdf: 'stage3_core' },
  'synthetic-oncosphere-multipart-her2': { stage: 'Stage II', ER: 'negative', PR: 'negative', HER2: 'positive', age: '45', province: 'ON', country: 'Canada', Ki67: 'high', pdf: 'stage2_her2' },
  'synthetic-oncosphere-bone-recurrence': { stage: 'Stage IV', ER: 'positive', PR: 'positive', HER2: 'low', province: 'QC', Ki67: 'low', pdf: 'stage4_erpr' },
  'synthetic-oncosphere-ish-pending':   { stage: 'Stage II',  ER: 'negative', PR: 'negative', HER2: '', her2Pending: true, Ki67: 'high', province: 'BC', pdf: 'stage2_core' },
  'format-wch-lumpectomy-cap':          { stage: 'Stage II',  ER: 'positive', PR: 'negative', HER2: 'negative', histology: 'Ductal', age: '61', laterality: 'Right', lymphNodes: '1', province: 'ON', country: 'Canada', pdf: 'stage2_erpr' },
  'format-halton-core-her2-equivocal':  { stage: '',          ER: 'positive', PR: 'positive', HER2: '', her2Pending: true, histology: 'Ductal', age: '47', laterality: 'Right', province: 'ON', year: '2026', pdf: '' },
  'format-halton-addendum-ish-negative': { HER2: 'negative', her2Detail: /ISH not amplified/ },
  'format-southlake-fax-pending':       { stage: '',          ER: '', PR: '', HER2: '', erPending: true, histology: 'Ductal', age: '53', laterality: 'Right', province: 'ON', pdf: '' },
  'format-sunnybrook-biomarker-consult': { ER: 'positive', PR: 'positive', HER2: 'low', age: '53' },
  'format-oncology-clinic-note-metastatic': { stage: 'Stage IV', ER: 'positive', PR: 'negative', HER2: 'negative', histology: 'Ductal', age: '70', laterality: 'Left', province: 'ON', pdf: 'stage4_erpr' },
  'format-quebec-french':               { stage: 'Stage II',  ER: 'positive', PR: 'negative', HER2: 'positive', histology: 'Ductal', age: '58', laterality: 'Left', province: 'QC', country: 'Canada', Ki67: 'high', pdf: 'stage2_erpr_her2' },
  'format-genetics-myriad-positive':    { reportType: 'genetics', BRCA: 'BRCA2+' },
  'format-genetics-negative':           { reportType: 'genetics', BRCA: 'Negative' },
  'format-dcis-only':                   { stage: 'DCIS / Stage 0', ER: 'positive', PR: 'positive', histology: 'Ductal', age: '56', province: 'BC', pdf: 'stage0_dcis' },
  'format-lcis-only':                   { stage: 'DCIS / Stage 0', histology: 'Lobular', age: '49', province: 'AB', pdf: 'stage0_lcis' },
};

for (const [name, exp] of Object.entries(CASES)) {
  test(`extract: ${name}`, () => {
    const r = run(name, name.includes('french') ? 'fr' : 'en');
    const f = r.fields;
    if ('stage' in exp) assert.equal(f.stage.value, exp.stage, `stage (${f.stage.detail}; method ${r.stage.method}; ${f.stage.evidence})`);
    if ('ER' in exp) assert.equal(f.ER.value, exp.ER, `ER (${f.ER.evidence})`);
    if ('PR' in exp) assert.equal(f.PR.value, exp.PR, `PR (${f.PR.evidence})`);
    if ('HER2' in exp) assert.equal(f.HER2.value, exp.HER2, `HER2 (${f.HER2.detail}; ${f.HER2.evidence})`);
    if (exp.her2Detail) assert.match(f.HER2.detail, exp.her2Detail);
    if (exp.her2Pending) assert.equal(f.HER2.pending, true, 'HER2 should be flagged pending');
    if (exp.erPending) assert.equal(f.ER.pending, true, 'ER should be flagged pending');
    if ('histology' in exp) assert.equal(f.histology.value, exp.histology, `histology (${f.histology.evidence})`);
    if ('age' in exp) assert.equal(f.age.value, exp.age, `age (${f.age.evidence})`);
    if ('laterality' in exp) assert.equal(f.laterality.value, exp.laterality);
    if ('lymphNodes' in exp) assert.equal(f.lymphNodes.value, exp.lymphNodes, `nodes (${f.lymphNodes.evidence})`);
    if ('province' in exp) assert.equal(f.province.value, exp.province, `province (${f.province.evidence})`);
    if ('country' in exp) assert.equal(f.country.value, exp.country);
    if ('year' in exp) assert.equal(f.yearOfDiagnosis.value, exp.year);
    if ('Ki67' in exp) assert.equal(f.Ki67.value, exp.Ki67, `Ki67 (${f.Ki67.detail}; ${f.Ki67.evidence})`);
    if ('PDL1' in exp) assert.equal(f.PDL1.value, exp.PDL1);
    if ('BRCA' in exp) assert.equal(f.BRCA.value, exp.BRCA, `BRCA (${f.BRCA.detail}; ${f.BRCA.evidence})`);
    if ('reportType' in exp) assert.equal(r.reportType, exp.reportType);
    if ('pdf' in exp) assert.equal(pdfFor(r, name.includes('french') ? 'fr' : 'en'), exp.pdf);
    assert.ok(Array.isArray(r.warnings));
  });
}

test('imaging: CT with liver and bone metastases -> Stage IV with sites, nodal/pulmonary negatives excluded', () => {
  const r = run('format-imaging-ct-liver-bone');
  assert.equal(r.reportType, 'imaging');
  assert.equal(r.isBreastReport, true);
  assert.equal(r.fields.stage.value, 'Stage IV');
  assert.deepEqual(r.stage.metastaticSites, ['Bone', 'Liver']);
});

test('imaging: negative bone scan is not metastatic and does not override a Stage II pathology report', () => {
  const scan = run('format-imaging-bone-scan-negative');
  assert.equal(scan.stage.isMetastatic, false);
  assert.deepEqual(scan.stage.metastaticSites, []);
  const m = mergeReports([run('synthetic-hr-stage-iia'), scan]);
  assert.equal(m.fields.stage.value, 'Stage II');
  assert.deepEqual(m.metastaticSites, []);
});

test('imaging: brain MRI -> Stage IV with Brain', () => {
  const r = run('format-imaging-mri-brain');
  assert.equal(r.fields.stage.value, 'Stage IV');
  assert.deepEqual(r.stage.metastaticSites, ['Brain']);
});

test('imaging: PET with supraclavicular nodes only is locoregional, not Stage IV', () => {
  const r = run('format-imaging-pet-no-distant');
  assert.equal(r.stage.isMetastatic, false);
  assert.notEqual(r.fields.stage.value, 'Stage IV');
  assert.deepEqual(r.stage.metastaticSites, []);
});

test('merge: metastatic imaging overrides the pathology stage and keeps receptor results', () => {
  const m = mergeReports([run('synthetic-hr-stage-iia'), run('format-imaging-ct-liver-bone')]);
  assert.equal(m.fields.stage.value, 'Stage IV');
  assert.deepEqual(m.metastaticSites, ['Bone', 'Liver']);
  assert.equal(m.fields.ER.value, 'positive');
  assert.equal(m.fields.HER2.value, 'negative');
  assert.ok(m.warnings.some(w => /Stage IV/.test(w)));
  const key = selectPackage(resolveProfile({ extracted: m.legacy, extractedFields: m.fields })).key;
  assert.equal(key, 'stage4_erpr');
});

test('legacy labels use survey option strings in the requested language', () => {
  const en = run('format-quebec-french', 'en').legacy;
  const fr = run('format-quebec-french', 'fr').legacy;
  assert.equal(en.ERPR, 'ER+ & PR–');
  assert.equal(en.HER2, 'HER-2 High (3+)');
  assert.equal(fr.HER2, 'HER-2 Élevé (3+)');
  assert.equal(fr.Ki67, 'Élevé (≥20%)');
  assert.equal(fr.laterality, 'Gauche');
});

test('nothing is guessed from an unrelated document', () => {
  const r = extractReport('Invoice #123\nThank you for your purchase. Total: $45.00\nDue date: 2026-01-01');
  assert.equal(r.isBreastReport, false);
  assert.equal(r.fields.stage.value, '');
  assert.equal(r.fields.ER.value, '');
  assert.equal(r.fields.BRCA.value, '');
  assert.ok(r.warnings.some(w => /does not look like a breast cancer report/.test(w)));
});

test('nodal metastasis alone never produces Stage IV', () => {
  const r = extractReport('Right breast core biopsy: invasive ductal carcinoma. Right axillary lymph node core biopsy: metastatic carcinoma consistent with breast origin. cT2 cN1.');
  assert.equal(r.stage.isMetastatic, false);
  assert.equal(r.fields.stage.value, 'Stage II');
});

test('negated metastasis statements are ignored', () => {
  const r = extractReport('Invasive ductal carcinoma, pT2 pN0. Staging CT: no evidence of distant metastasis. Bone scan negative for osseous metastases. ER positive, PR positive, HER2 negative (score 0).');
  assert.equal(r.fields.stage.value, 'Stage II');
  assert.equal(r.stage.isMetastatic, false);
});

test('historical stage does not override a current metastatic recurrence', () => {
  const r = extractReport('History of Stage IIA breast cancer in 2018 treated with lumpectomy. Now presents with biopsy-proven liver metastases. ER positive, PR negative, HER2 1+.');
  assert.equal(r.fields.stage.value, 'Stage IV');
  assert.equal(r.fields.HER2.value, 'low');
});

test('"HER2 3 +" / "Score O" OCR variants and HER-2/neu spellings are normalized', () => {
  const r = extractReport('Estrogen receptor: negative (0%). Progesterone receptor: negative (0%). HER-2/neu by IHC: 3 + (positive). Invasive ductal carcinoma, pT1c pN0.');
  assert.equal(r.fields.HER2.value, 'positive');
  const r2 = extractReport('ER: Positive (95%). PR: Positive (40%). HER2 by Immunohistochemistry: Negative (Score O). Invasive lobular carcinoma, pT2 pN1.');
  assert.equal(r2.fields.HER2.value, 'negative');
  assert.equal(r2.fields.histology.value, 'Lobular');
});

test('OCR letter-O confusion inside TNM strings is repaired ("pT2 pNO MO", "T1c NO MO")', () => {
  const r = extractReport('HER2+ PATHOLOGY REPORT: STAGE II (STAGE IIA - PT2 pNO MO)\nHistologic Type: Invasive Carcinoma of No Special Type (Invasive Ductal Carcinoma).\nER Positive 80%. PR Positive 65%. HER2 3+.\nInvasive Ductal Carcinoma (Stage IIA: CT2 CNO MO).');
  assert.equal(r.fields.stage.value, 'Stage II');
  assert.equal(r.fields.lymphNodes.value, '0 (none)', `nodes (${r.fields.lymphNodes.evidence})`);
  assert.equal(r.stage.tnm && r.stage.tnm.N, '0');
  assert.equal(r.fields.histology.value, 'Ductal', 'the words "No Special Type" must not be altered');
  const r2 = extractReport('CASE 1: Stage I TNBC (Stage T1c NO MO). Estrogen Receptor (ER) Negative (<1%). Progesterone Receptor (PR) Negative (<1%). HER2/neu (IHC) Negative (Score 0). Invasive ductal carcinoma.');
  assert.equal(r2.fields.stage.value, 'Stage I');
  assert.equal(r2.fields.lymphNodes.value, '0 (none)');
});

test('"mutation testing recommended" is not a positive genomic result', () => {
  const r = extractReport('Invasive ductal carcinoma, ER positive, PR positive, HER2 negative (0). PIK3CA mutation testing is recommended. ESR1 mutation detected by ctDNA (D538G). Germline BRCA1/2 testing advised.');
  assert.equal(r.fields.PIK3CA.value, '');
  assert.equal(r.fields.ESR1.value, 'positive');
  assert.equal(r.fields.BRCA.value, '');
});

test('merge: an ISH addendum resolves an equivocal HER2 core biopsy', () => {
  const core = run('format-halton-core-her2-equivocal');
  const addendum = run('format-halton-addendum-ish-negative');
  const m = mergeReports([core, addendum]);
  assert.equal(m.fields.HER2.value, 'low');
  assert.match(m.fields.HER2.detail, /not amplified/);
  assert.equal(m.fields.ER.value, 'positive');
  assert.equal(m.legacy.HER2, 'HER-2 Low (1+ or 2+)');
});

test('merge: a biomarker consult fills a pending pathology report', () => {
  const m = mergeReports([run('format-southlake-fax-pending'), run('format-sunnybrook-biomarker-consult')]);
  assert.equal(m.fields.ER.value, 'positive');
  assert.equal(m.fields.PR.value, 'positive');
  assert.equal(m.fields.HER2.value, 'low');
  assert.equal(m.fields.stage.value, '');
  assert.equal(m.fields.histology.value, 'Ductal');
});

test('merge: metastatic note overrides an earlier Stage II pathology and warns', () => {
  const m = mergeReports([run('synthetic-hr-stage-iia'), run('format-oncology-clinic-note-metastatic')]);
  assert.equal(m.fields.stage.value, 'Stage IV');
  assert.ok(m.warnings.some(w => /Stage IV/.test(w)));
});

test('merge: genetics report supplies BRCA to a pathology report', () => {
  const m = mergeReports([run('synthetic-hr-stage-iib'), run('format-genetics-myriad-positive')]);
  assert.equal(m.fields.BRCA.value, 'BRCA2+');
  assert.equal(m.fields.stage.value, 'Stage II');
  const key = selectPackage(resolveProfile({ extracted: m.legacy, extractedFields: m.fields })).key;
  assert.equal(key, 'stage2_brca');
});

test('routing: user answers override extracted values', () => {
  const r = run('synthetic-hr-stage-iia'); // ER+/PR+/HER2- Stage II by report
  const profile = resolveProfile({ answers: { stage: 'Stage III', ERPR: 'ER– & PR–', HER2: 'HER-2 High (3+)', BRCA: 'Not tested', cancerType: 'Ductal carcinoma' }, extracted: r.legacy, extractedFields: r.fields });
  assert.equal(profile.ER, 'negative');
  assert.equal(profile.HER2, 'positive');
  assert.equal(profile.stage, 'III');
  assert.equal(selectPackage(profile).key, 'stage3_her2');
});

test('routing: "Not sure" answers fall back to the report', () => {
  const r = run('synthetic-her2-hr-stage-iia');
  const profile = resolveProfile({ answers: { stage: 'Stage II', ERPR: 'Not sure', HER2: 'Not sure', BRCA: 'Not sure' }, extracted: r.legacy, extractedFields: r.fields });
  assert.equal(profile.ER, 'positive');
  assert.equal(profile.HER2, 'positive');
  assert.equal(profile.sources.HER2, 'report');
  assert.equal(selectPackage(profile).key, 'stage2_erpr_her2');
});

test('routing: French labels, lobular type and French PDF', () => {
  const profile = resolveProfile({ answers: { stage: 'Stage IV', ERPR: 'ER+ & PR+', HER2: 'HER-2 Faible (1+ ou 2+)', cancerType: 'Carcinome lobulaire' } });
  const pkg = selectPackage(profile, 'fr');
  assert.equal(pkg.key, 'stage4_lobular');
  assert.equal(pkg.url, CATALOG.stage4_lobular.urlFr);
});

test('routing: BRCA positive at stage II/III, core at stage IV; HER2 low routes as negative', () => {
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage II', ERPR: 'ER+ & PR+', HER2: 'HER-2 Low (1+ or 2+)', BRCA: 'BRCA1+' } })).key, 'stage2_brca');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage III', ERPR: 'ER– & PR–', HER2: 'HER-2 Negative (0)', BRCA: 'Both' } })).key, 'stage3_brca');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage IV', ERPR: 'ER– & PR–', HER2: 'HER-2 Negative (0)', BRCA: 'BRCA2+' } })).key, 'stage4_core');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage IV', ERPR: 'ER– & PR+', HER2: 'HER-2 Low (1+ or 2+)' } })).key, 'stage4_erpr');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage I', ERPR: 'ER+ & PR+', HER2: 'HER-2 High (3+)' } })).key, 'stage1');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'DCIS / Stage 0' } })).key, 'stage0_dcis');
  assert.equal(selectPackage(resolveProfile({ answers: { stage: 'Stage II', ERPR: 'Not sure', HER2: 'Not sure' } })).key, 'stage2_core');
});

test('routing: every catalog entry has a well-formed URL and unique file', () => {
  const urls = new Set();
  for (const [k, e] of Object.entries(CATALOG)) {
    assert.match(e.url, /^https:\/\/storage\.googleapis\.com\/bcc-connect-pdfs\/con\//, k);
    assert.ok(!urls.has(e.url), `duplicate url for ${k}`);
    urls.add(e.url);
  }
  assert.ok(!CATALOG.stage1.url.includes('Stagel'), 'Stage I file name must not use a lowercase L');
  assert.equal(CATALOG.stage3_erpr_her2.url, 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_ER%2BorPR%2BHER2%2B.pdf');
});

// In the production backend utils.js keeps its own canonical allocation (allocation.js); this shim only exists in the standalone repo.
test('legacy utils.routePdfByBiomarker understands survey labels', { skip: !utils.routing && 'production utils keeps its own allocation' }, () => {
  const r = utils.routePdfByBiomarker('Stage II', 'ER+ & PR–', 'ER+ & PR–', 'HER-2 High (3+)', 'Not tested');
  assert.equal(r.selected_pdf, 'StageII_ER+orPR+_HER2+.pdf');
  const r2 = utils.routePdfByBiomarker('Stage I', 'Unknown', 'Unknown', 'Unknown', 'Unknown');
  assert.equal(r2.selected_pdf, 'StageI_BreastCancer_coreinfo.pdf');
  const r3 = utils.routePdfByBiomarker('Stage IV', 'Positive', 'Negative', 'Negative', 'Positive');
  assert.equal(r3.selected_pdf, 'StageIV_BreastCancer_ER+_PR+.pdf');
  assert.equal(utils.routePdfByBiomarker('', 'Positive', 'Positive', 'Positive', 'Positive'), null);
});

test('labels: tolerant parsing of user-entered values', () => {
  assert.equal(labels.fromLabel('HER2', 'HER-2 Élevé (3+)'), 'positive');
  assert.equal(labels.fromLabel('HER2', 'HER-2 Positive (3+)'), 'positive');
  assert.equal(labels.fromLabel('ERPR', 'ER- and PR+'), 'negative/positive');
  assert.equal(labels.fromLabel('BRCA', 'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)'), 'BRCA+');
  assert.equal(labels.fromLabel('BRCA', 'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)'), 'Negative');
  assert.equal(labels.fromLabel('PDL1', 'Yes tested and result is PD-L1 high (or positive)'), 'high');
  assert.equal(labels.stageLabelToBase('Stage 3'), 'III');
  assert.equal(labels.stageLabelToBase('LCIS / Stage 0'), '0');
});

test('llm reconcile fills gaps, confirms agreement, flags conflicts, never overrides pending', () => {
  const r = extractReport('Right breast core biopsy: invasive ductal carcinoma. ER positive (90%). PR positive (70%). HER2 testing is pending.');
  assert.equal(r.fields.stage.value, '');
  assert.equal(r.fields.HER2.pending, true);
  reconcile(r, { stage: 'II', er: 'positive', pr: 'negative', her2_final: 'positive', histology: 'ductal', distant_metastasis: 'no', evidence: { stage: 'cT2 N0' } });
  assert.equal(r.fields.stage.value, 'Stage II');
  assert.equal(r.fields.stage.source, 'llm');
  assert.equal(r.fields.HER2.value, '', 'pending HER2 must not be filled by the model');
  assert.equal(r.fields.PR.value, 'positive');
  assert.equal(r.fields.PR.confidence, 'low');
  assert.ok(r.warnings.some(w => /^PR:/.test(w)));
  assert.equal(r.fields.ER.confidence, 'high');
});
