const { MAY8_DEFAULT_PDF_URL_MAP, MAY8_PDF_USE_CASES } = require('./may8Spec');

const CANONICAL_URL_MAP = {
  core_dcis_stage0: 'https://storage.googleapis.com/bcc-connect-pdfs/con/dcis-stage-0.pdf',
  core_lcis_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf',
  core_stage1: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-i.pdf',
  core_stage1_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf',
  core_stage2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer%20_coreinfo.pdf',
  core_stage2_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf',
  core_stage3: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BreastCancer_coreinfo.pdf',
  core_stage3_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf',
  core_stage4: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iv.pdf',
  core_stage4_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf',
  addon_stage4_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+_PR+.pdf',
  addon_stage4_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_HER2+.pdf',
  addon_stage4_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+PR+_HER2+.pdf'
};

const COMBINED_SCENARIO_URLS = {
  stage2_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-ii-erprplus.pdf',
  stage2_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-ii-her2plus.pdf',
  stage2_brca: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-ii-brca-plus.pdf',
  stage2_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-ii-erprplus-her2plus.pdf',
  stage3_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-erprplus.pdf',
  stage3_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-her2plus.pdf',
  stage3_brca: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-brca-plus.pdf',
  stage3_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-erprplus-her2plus.pdf'
};

function gcsPdfUrl(filename) {
  return `https://storage.googleapis.com/bcc-connect-pdfs/con/${encodeURIComponent(filename)}`;
}

const MAY8_FRENCH_PDF_URL_MAP = {
  v2_stage0_dcis: gcsPdfUrl('Stage 0 or DCIS core info V2_French.pdf'),
  v2_lcis: gcsPdfUrl('Lobular Carcinoma In Situ (LCIS)_FR.pdf'),
  v2_stage1: gcsPdfUrl('Stage 1 Breast Cancer core info_v2_French.pdf'),
  v2_stage1_lobular: gcsPdfUrl('Stage 1 Lobular Breast Cancer_v2_FR.pdf'),
  v2_stage2_lobular: gcsPdfUrl('Lobular_Stage II_v2_FR.pdf'),
  v2_stage2_core_tnbc: gcsPdfUrl('Stage II Breast Cancer Core Info or TNBC_v2_French.pdf'),
  v2_stage2_erpr: gcsPdfUrl('Stage II ER+ or PR+_v2_French.pdf'),
  v2_stage2_erpr_her2: gcsPdfUrl('Stage II ERPR+_HER2+_v2_French.pdf'),
  v2_stage2_her2: gcsPdfUrl('Stage II HER2+__v2_French.pdf'),
  v2_stage2_brca: gcsPdfUrl('Stage II Breast Cancer_BRCA+_v2_French.pdf'),
  v2_stage3_lobular: gcsPdfUrl('LCIC_stage III_v2_FR.pdf'),
  v2_stage3_core_tnbc: gcsPdfUrl('Stage III Breast Cancer Core or TNBC_v2_French.pdf'),
  v2_stage3_erpr: gcsPdfUrl('Stage III ER+ or PR+_v2_French.pdf'),
  v2_stage3_erpr_her2: gcsPdfUrl('Stage III ERPR+_HER2+_v2_French.pdf'),
  v2_stage3_her2: gcsPdfUrl('Stage III HER2+__v2_French.pdf'),
  v2_stage3_brca: gcsPdfUrl('Stage III  BRCA+_v2_French.pdf'),
  v2_stage4_lobular: gcsPdfUrl('Stage IV ILC Breast Cancer_v2_FR.pdf'),
  v2_stage4_core_tnbc: gcsPdfUrl('Stage IV Breast Cancer core info and TNBC_v2_French.pdf'),
  v2_stage4_erpr: gcsPdfUrl('Stage IV Breast Cancer_ ER PR_v2_French.pdf'),
  v2_stage4_erpr_her2: gcsPdfUrl('Stage IV Breast Cancer_ ER PR_HER2_v2_French.pdf'),
  v2_stage4_her2: gcsPdfUrl('Stage IV Breast Cancer_HER_v2_French.pdf')
};

const DEFAULT_PDF_URL_MAP_FR = {
  ...MAY8_FRENCH_PDF_URL_MAP,
  core_dcis_stage0: MAY8_FRENCH_PDF_URL_MAP.v2_stage0_dcis,
  core_lcis_lobular: MAY8_FRENCH_PDF_URL_MAP.v2_lcis,
  core_stage1: MAY8_FRENCH_PDF_URL_MAP.v2_stage1,
  core_stage1_lobular: MAY8_FRENCH_PDF_URL_MAP.v2_stage1_lobular,
  core_stage2: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_core_tnbc,
  core_stage2_lobular: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_lobular,
  core_stage3: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_core_tnbc,
  core_stage3_lobular: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_lobular,
  core_stage4: MAY8_FRENCH_PDF_URL_MAP.v2_stage4_core_tnbc,
  core_stage4_lobular: MAY8_FRENCH_PDF_URL_MAP.v2_stage4_lobular,
  addon_stage4_erpr: MAY8_FRENCH_PDF_URL_MAP.v2_stage4_erpr,
  addon_stage4_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage4_her2,
  addon_stage4_erpr_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage4_erpr_her2,
  stage2_erpr: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_erpr,
  stage2_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_her2,
  stage2_brca: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_brca,
  stage2_erpr_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage2_erpr_her2,
  stage3_erpr: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_erpr,
  stage3_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_her2,
  stage3_brca: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_brca,
  stage3_erpr_her2: MAY8_FRENCH_PDF_URL_MAP.v2_stage3_erpr_her2
};

const DEFAULT_PDF_URL_MAP = {
  ...CANONICAL_URL_MAP,
  ...COMBINED_SCENARIO_URLS,
  ...MAY8_DEFAULT_PDF_URL_MAP
};

const PDF_USE_CASES = [
  { id: 'core_dcis_stage0', title: 'DCIS / Stage 0 core', type: 'core', stage: 'Stage 0 / DCIS' },
  { id: 'core_lcis_lobular', title: 'LCIS lobular core', type: 'core', stage: 'LCIS' },
  { id: 'core_stage1', title: 'Stage I core', type: 'core', stage: 'Stage I' },
  { id: 'core_stage1_lobular', title: 'Stage I lobular standalone', type: 'core', stage: 'Stage I' },
  { id: 'core_stage2', title: 'Stage II core', type: 'core', stage: 'Stage II' },
  { id: 'core_stage2_lobular', title: 'Stage II lobular standalone', type: 'core', stage: 'Stage II' },
  { id: 'core_stage3', title: 'Stage III core', type: 'core', stage: 'Stage III' },
  { id: 'core_stage3_lobular', title: 'Stage III lobular standalone', type: 'core', stage: 'Stage III' },
  { id: 'core_stage4', title: 'Stage IV core', type: 'core', stage: 'Stage IV' },
  { id: 'core_stage4_lobular', title: 'Stage IV lobular standalone', type: 'core', stage: 'Stage IV' },
  { id: 'stage2_erpr', title: 'Stage II ER/PR positive combined scenario', type: 'combined', stage: 'Stage II' },
  { id: 'stage2_her2', title: 'Stage II HER2 positive combined scenario', type: 'combined', stage: 'Stage II' },
  { id: 'stage2_brca', title: 'Stage II BRCA positive combined scenario', type: 'combined', stage: 'Stage II' },
  { id: 'stage2_erpr_her2', title: 'Stage II ER/PR positive + HER2 positive combined scenario', type: 'combined', stage: 'Stage II' },
  { id: 'stage3_erpr', title: 'Stage III ER/PR positive combined scenario', type: 'combined', stage: 'Stage III' },
  { id: 'stage3_her2', title: 'Stage III HER2 positive combined scenario', type: 'combined', stage: 'Stage III' },
  { id: 'stage3_brca', title: 'Stage III BRCA positive combined scenario', type: 'combined', stage: 'Stage III' },
  { id: 'stage3_erpr_her2', title: 'Stage III ER/PR positive + HER2 positive combined scenario', type: 'combined', stage: 'Stage III' },
  { id: 'addon_stage4_erpr', title: 'Stage IV ER/PR positive scenario', type: 'combined', stage: 'Stage IV' },
  { id: 'addon_stage4_her2', title: 'Stage IV HER2 positive or HER2 low scenario', type: 'combined', stage: 'Stage IV' },
  { id: 'addon_stage4_erpr_her2', title: 'Stage IV ER/PR positive + HER2 positive scenario', type: 'combined', stage: 'Stage IV' },
  ...MAY8_PDF_USE_CASES
].map((useCase) => ({
  ...useCase,
  defaultUrl: DEFAULT_PDF_URL_MAP[useCase.id] || ''
}));

function compactText(value) {
  return String(value || '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeStage(value) {
  const raw = compactText(value);
  const lower = raw.toLowerCase();

  if (!raw) return '';
  if (lower === 'lcis' || lower.includes('lcis') || lower.includes('lobular carcinoma in-situ')) return 'LCIS';
  if (lower.includes('dcis') || lower.includes('stage 0')) return 'DCIS / Stage 0';
  if (/\bstage\s*iv\b/i.test(raw) || /\bstage\s*4\b/i.test(raw)) return 'Stage 4';
  if (/\bstage\s*iii\b/i.test(raw) || /\bstage\s*3\b/i.test(raw)) return 'Stage 3';
  if (/\bstage\s*ii\b/i.test(raw) || /\bstage\s*2\b/i.test(raw)) return 'Stage 2';
  if (/\bstage\s*i\b/i.test(raw) || /\bstage\s*1\b/i.test(raw)) return 'Stage 1';
  return raw;
}

function normalizeCellType(value) {
  const text = compactText(value);
  const lower = text.toLowerCase();
  if (!lower) return 'Adenocarcinoma';
  if (
    lower.includes('non-lobular') ||
    lower.includes('non lobular') ||
    lower.includes('not lobular') ||
    lower.includes('any non-lobular') ||
    lower.includes('any non lobular') ||
    lower.includes('ductal') ||
    lower.includes('adenocarcinoma')
  ) {
    return 'Adenocarcinoma';
  }
  if (lower === 'ilc' || lower === 'lcis' || /\blobular\b/.test(lower)) return 'Lobular';
  return text;
}

function isLobular(value) {
  return normalizeCellType(value) === 'Lobular';
}

function erPrFlags(value) {
  const text = compactText(value).toLowerCase();
  return {
    er: /\ber\s*\+/.test(text),
    pr: /\bpr\s*\+/.test(text)
  };
}

function isErPrPositive(value) {
  const flags = erPrFlags(value);
  return flags.er || flags.pr;
}

function isHer2Positive(value) {
  const text = compactText(value).toLowerCase();
  return text.includes('3+') || text.includes('positive') || text.includes('high');
}

function isHer2Low(value) {
  const text = compactText(value).toLowerCase();
  return text.includes('1+ or 2+') || text.includes('low');
}

function isBrcaPositive(value) {
  const text = compactText(value).toLowerCase();
  if (!text || text.includes('not tested') || text.includes('not sure')) return false;
  if (text.includes('both')) return true;
  return /brca\s*1\s*\+|brca1\s*\+|brca\s*2\s*\+|brca2\s*\+/.test(text);
}

function isPositiveBiomarker(value, positivePatterns) {
  const text = compactText(value).toLowerCase();
  if (!text || text.includes('not tested') || text.includes('not sure') || text.includes('negative') || text.includes('wild type')) {
    return false;
  }
  return positivePatterns.some((pattern) => pattern.test(text));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function stageCoreId(stage) {
  switch (stage) {
    case 'DCIS / Stage 0': return 'core_dcis_stage0';
    case 'Stage 1': return 'core_stage1';
    case 'Stage 2': return 'core_stage2';
    case 'Stage 3': return 'core_stage3';
    case 'Stage 4': return 'core_stage4';
    default: return '';
  }
}

function lobularCoreId(stage) {
  switch (stage) {
    case 'LCIS':
    case 'DCIS / Stage 0': return 'core_lcis_lobular';
    case 'Stage 1': return 'core_stage1_lobular';
    case 'Stage 2': return 'core_stage2_lobular';
    case 'Stage 3': return 'core_stage3_lobular';
    case 'Stage 4': return 'core_stage4_lobular';
    default: return '';
  }
}

function earlyStageScenarioKeys(stage, erPrPositive, her2Positive, brcaPositive) {
  if (stage === 'Stage 1') return ['core_stage1'];

  const prefix = stage === 'Stage 2' ? 'stage2' : 'stage3';
  const keys = [];

  if (erPrPositive && her2Positive) {
    keys.push(`${prefix}_erpr_her2`);
  } else {
    if (erPrPositive) keys.push(`${prefix}_erpr`);
    if (her2Positive) keys.push(`${prefix}_her2`);
  }

  if (brcaPositive) keys.push(`${prefix}_brca`);
  if (keys.length) return keys;

  return [stageCoreId(stage)];
}

function urlsFromPdfKeys(pdfKeys, pdfUrlMap = DEFAULT_PDF_URL_MAP) {
  const map = { ...DEFAULT_PDF_URL_MAP, ...(pdfUrlMap || {}) };
  return unique((pdfKeys || []).map((key) => map[key]));
}

function applyPdfUrlMap(allocation, pdfUrlMap = {}) {
  const pdfKeys = allocation.pdfKeys && allocation.pdfKeys.length
    ? allocation.pdfKeys
    : allocation.packageIds;
  return {
    ...allocation,
    pdfUrls: urlsFromPdfKeys(pdfKeys, pdfUrlMap)
  };
}

function earlyStageScenarioUrls(stage, erPrPositive, her2Positive, brcaPositive, pdfUrlMap) {
  return urlsFromPdfKeys(earlyStageScenarioKeys(stage, erPrPositive, her2Positive, brcaPositive), pdfUrlMap);
}

function allocateFromCanonicalAnswers(input = {}) {
  const stage = normalizeStage(input.Q5 || input.stage);
  const cellType = normalizeCellType(input.Q6_cell_type || input.Q6 || input.cancerType);
  const packageIds = [];
  let pdfKeys = [];
  let pdfUrls = [];

  if (isLobular(cellType) || stage === 'LCIS') {
    const coreId = lobularCoreId(stage);
    if (coreId) {
      packageIds.push(coreId);
      pdfKeys = [coreId];
      pdfUrls = urlsFromPdfKeys(pdfKeys);
    }
    return {
      packageIds: unique(packageIds),
      pdfKeys: unique(pdfKeys),
      pdfUrls: unique(pdfUrls),
      normalizedInput: { ...input, Q5: stage, Q6_cell_type: 'Lobular' }
    };
  }

  const coreId = stageCoreId(stage);
  if (coreId) packageIds.push(coreId);

  const erPrPositive = isErPrPositive(input.Q11);
  const her2Positive = isHer2Positive(input.Q12);
  const her2Low = isHer2Low(input.Q12);
  const brcaPositive = isBrcaPositive(input.Q14);

  if (stage === 'Stage 1' || stage === 'Stage 2' || stage === 'Stage 3') {
    if (erPrPositive) packageIds.push('addon_et_early_stage');
    if ((stage === 'Stage 2' || stage === 'Stage 3') && her2Positive) packageIds.push('addon_her2_stage2_3');
    if ((stage === 'Stage 2' || stage === 'Stage 3') && brcaPositive) packageIds.push('addon_brca_early_stage');
    pdfKeys = earlyStageScenarioKeys(stage, erPrPositive, her2Positive, brcaPositive);
    pdfUrls = urlsFromPdfKeys(pdfKeys);
  } else if (stage === 'Stage 4') {
    if (erPrPositive && her2Positive) {
      packageIds.push('addon_stage4_erpr_her2');
      pdfKeys = ['addon_stage4_erpr_her2'];
      pdfUrls = urlsFromPdfKeys(pdfKeys);
    } else if (her2Positive || her2Low) {
      packageIds.push('addon_stage4_her2');
      pdfKeys = ['addon_stage4_her2'];
      pdfUrls = urlsFromPdfKeys(pdfKeys);
    } else if (erPrPositive) {
      packageIds.push('addon_stage4_erpr');
      pdfKeys = ['addon_stage4_erpr'];
      pdfUrls = urlsFromPdfKeys(pdfKeys);
    } else {
      pdfKeys = ['core_stage4'];
      pdfUrls = urlsFromPdfKeys(pdfKeys);
    }
  } else if (coreId) {
    pdfKeys = [coreId];
    pdfUrls = urlsFromPdfKeys(pdfKeys);
  }

  return {
    packageIds: unique(packageIds),
    pdfKeys: unique(pdfKeys),
    pdfUrls: unique(pdfUrls),
    normalizedInput: { ...input, Q5: stage, Q6_cell_type: cellType || 'Adenocarcinoma' }
  };
}

function canonicalErPr(value) {
  const flags = erPrFlags(value);
  if (flags.er && flags.pr) return 'ER+ and PR+';
  if (flags.er) return 'ER+ and PR-';
  if (flags.pr) return 'ER- and PR+';
  const text = compactText(value).toLowerCase();
  if (text.includes('not sure') || text.includes("don't know") || text.includes('unknown')) return "I don't know";
  return 'ER- and PR-';
}

function canonicalHer2(value) {
  const text = compactText(value).toLowerCase();
  if (isHer2Positive(value)) return 'HER-2 Positive (3+)';
  if (isHer2Low(value)) return 'HER-2 Low (1+ or 2+)';
  if (text.includes('not sure') || text.includes("don't know") || text.includes('unknown')) return "I don't know";
  return 'HER-2 Negative (0)';
}

function canonicalBrca(value) {
  const text = compactText(value).toLowerCase();
  const brca1Positive = /brca\s*1\s*\+|brca1\s*\+/.test(text);
  const brca2Positive = /brca\s*2\s*\+|brca2\s*\+/.test(text);
  if (text.includes('brca 1+ or brca 2+') || text.includes('brca1+ or brca2+')) {
    return 'BRCA 1+ or BRCA 2+';
  }
  if (text.includes('both') || (brca1Positive && brca2Positive)) {
    return 'BRCA1+ and BRCA 2+';
  }
  if (brca1Positive) return 'BRCA 1+ and BRCA 2-';
  if (brca2Positive) return 'BRCA 1- and BRCA 2+';
  if (text.includes('not tested')) return 'Not tested for this genetic or genomic mutation';
  return 'BRCA 1- and BRCA 2- (had testing for BRCA and this was not detected)';
}

function canonicalSimplePositive(value, positiveLabel, negativeLabel, notTestedLabel, positivePatterns) {
  const text = compactText(value).toLowerCase();
  if (isPositiveBiomarker(value, positivePatterns)) return positiveLabel;
  if (text.includes('not tested') || text.includes('not sure') || text.includes("don't know") || text.includes('unknown')) return notTestedLabel;
  return negativeLabel;
}

function canonicalPik3caPtenAkt(value, ptenValue, aktValue) {
  const text = compactText(value).toLowerCase();
  const ptenText = compactText(ptenValue).toLowerCase();
  const aktText = compactText(aktValue).toLowerCase();

  if (text.includes('pik3ca+') || text.includes('pik3ca positive') || /\bpik3ca\b.*positive/.test(text)) {
    return 'PIK3CA+ (positive or detected)';
  }
  if (text.includes('pten+') || text.includes('pten positive') || /\bpten\b.*positive/.test(text) || ptenText.includes('pten+') || ptenText.includes('positive')) {
    return 'PTEN+ (positive or detected)';
  }
  if (text.includes('akt +') || text.includes('akt+') || text.includes('akt1+') || text.includes('akt positive') || /\bakt1?\b.*positive/.test(text) || aktText.includes('akt1 mutation+') || aktText.includes('positive')) {
    return 'AKT + (positive or detected)';
  }
  if (text.includes('negative') || text.includes('not detected')) {
    return 'Tested and negative for these biomarkers';
  }
  return 'Not tested for this genomic mutation';
}

function buildCanonicalAnswersFromSurvey({ answers = {}, extracted = {}, biomarkers = {} } = {}) {
  const source = { ...extracted, ...answers };
  const erpr = source.ERPR || source.endocrineStatus || source.Q14 || biomarkers.ER_status || biomarkers.PR_status || extracted.ERPR;
  const her2 = source.HER2 || source.her2Status || source.Q15 || biomarkers.HER2_status || extracted.HER2;
  const brca = source.BRCA || source.brcaStatus || source.Q16 || biomarkers.BRCA_status || extracted.BRCA;
  const combinedPik3caPtenAkt = canonicalPik3caPtenAkt(source.PIK3CA || source.PIK3CA_PTEN_AKT || source.Q19, source.PTEN, source.AKT1);
  const pdl1 = source.PDL1 || source.pdl1Status || source.Q18;
  const esr1 = source.ESR1 || source.esr1Status || source.Q20;

  return {
    Q5: normalizeStage(source.stage || source.Q11_stage || extracted.stage),
    Q6_cell_type: normalizeCellType(source.cancerType || source.cellType || source.Q12_cell_type || extracted.cancerType),
    Q11: canonicalErPr(erpr),
    Q12: canonicalHer2(her2),
    Q14: canonicalBrca(brca),
    Q15: combinedPik3caPtenAkt === 'PIK3CA+ (positive or detected)' ? combinedPik3caPtenAkt : 'Not tested for this genomic mutation',
    Q16: canonicalSimplePositive(esr1, 'ESR1 mutation+ (positive)', 'ESR1 wild type (negative)', 'Not tested for this genomic mutation', [/positive/, /mutation\+/]),
    Q17: canonicalSimplePositive(pdl1, 'PD-L1 high', 'PD-L1 low', 'Not tested for this genomic mutation', [/high/]),
    Q18: canonicalSimplePositive(source.MSI, 'MSI high', 'MSI low', 'Not tested for this genomic mutation', [/high/]),
    Q19: combinedPik3caPtenAkt,
    Q20: combinedPik3caPtenAkt === 'PTEN+ (positive or detected)' ? combinedPik3caPtenAkt : canonicalSimplePositive(source.PTEN, 'PTEN+ (positive or detected)', 'PTEN- (negative or not detected)', 'Not tested for this genomic mutation', [/positive/, /pten\+/]),
    Q21: combinedPik3caPtenAkt === 'AKT + (positive or detected)' ? 'AKT1 mutation+ (positive or detected)' : canonicalSimplePositive(source.AKT1, 'AKT1 mutation+ (positive or detected)', 'AKT1- (negative or not detected)', 'Not tested for this genomic mutation', [/mutation/, /positive/, /akt1\+/]),
    Q22_other_gene_mutation: source.otherGeneMutation || source.Q22_other_gene_mutation || '',
    Q22_metastasis_sites: Array.isArray(source.spread) ? source.spread : []
  };
}

module.exports = {
  CANONICAL_URL_MAP,
  COMBINED_SCENARIO_URLS,
  DEFAULT_PDF_URL_MAP_FR,
  DEFAULT_PDF_URL_MAP,
  MAY8_FRENCH_PDF_URL_MAP,
  PDF_USE_CASES,
  applyPdfUrlMap,
  allocateFromCanonicalAnswers,
  buildCanonicalAnswersFromSurvey,
  normalizeStage,
  normalizeCellType
};
