const MAY8_SPEC_VERSION = 'connect-questions-may21-2026-testing-fixes-v1';

const DONATION_DEFAULTS = {
  donationPromptEnabled: true,
  donationUrl: 'https://breastcancer.ca/ways-to-give/',
  donationUrlFr: 'https://breastcancer.ca/fr/facons-de-donner/',
  donationPromptTitle: 'Support Breast Cancer Canada',
  donationPromptBody: 'Your tailored CONNECT information package has been provided. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  donationPromptFollowUpBody: 'Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.'
};

const MAY8_SURVEY_QUESTIONS = [
  {
    id: 'gender',
    specId: 'Q4',
    type: 'radio',
    title: 'What is your gender designated at birth?',
    required: true,
    options: ['Female', 'Male']
  },
  {
    id: 'country',
    specId: 'Q5',
    type: 'select',
    title: 'What country are you located in?',
    required: true,
    options: ['Canada', 'United States', 'Other']
  },
  {
    id: 'province',
    specId: 'Q5',
    type: 'text',
    title: 'Province/State',
    required: true,
    placeholder: 'Province or state'
  },
  {
    id: 'age',
    specId: 'Q6',
    type: 'number',
    title: 'How old were you when your breast cancer was diagnosed?',
    required: true,
    min: 10,
    max: 110
  },
  {
    id: 'denseBreasts',
    specId: 'Q7',
    type: 'select',
    title: "Have you had your breasts described as 'dense breasts' by your doctor or radiologist?",
    required: true,
    options: ['No', 'Yes']
  },
  {
    id: 'laterality',
    specId: 'Q8',
    type: 'select',
    title: 'What breast was diagnosed with cancer at the time of your diagnosis?',
    required: true,
    options: ['Right breast', 'Left breast', 'Both right and left breasts']
  },
  {
    id: 'detectionMethod',
    specId: 'Q9',
    type: 'select',
    title: 'Was your breast cancer first noticed by you or by routine screening mammogram?',
    required: true,
    options: [
      'I found something first and told my doctor',
      'Routine screening mammogram detected my breast cancer'
    ]
  },
  {
    id: 'imagingTest',
    specId: 'Q10',
    type: 'select',
    title: 'What imaging test first showed the breast cancer?',
    required: true,
    options: [
      'Ultrasound',
      'Mammogram',
      'MRI',
      'Ultrasound + Mammogram',
      'Mammogram + MRI',
      'I had all 3 tests Mammogram + Ultrasound + MRI',
      'Other'
    ]
  },
  {
    id: 'stage',
    specId: 'Q11',
    type: 'select',
    title: 'What stage is your breast cancer?',
    required: true,
    options: ['DCIS / Stage 0', 'LCIS / Stage 0', 'Stage 1', 'Stage 2', 'Stage 3', 'Stage 4']
  },
  {
    id: 'cancerType',
    specId: 'Q12',
    type: 'select',
    title: 'What cancer cell type is your cancer?',
    required: true,
    options: ['Adenocarcinoma', 'Lobular', 'Sarcoma', 'Inflammatory breast']
  },
  {
    id: 'lymphNodes',
    specId: 'Q13',
    type: 'select',
    title: "How many lymph nodes were detected (or 'positive') for breast cancer cells at the time of your diagnosis?",
    required: true,
    options: ['0 (none)', '1-2 positive lymph nodes', '3-4 positive lymph nodes', '5 positive lymph nodes', '>5 positive lymph nodes']
  },
  {
    id: 'ERPR',
    specId: 'Q14',
    type: 'select',
    title: "What is your breast cancer's hormonal or 'endocrine' status? (Estrogen or ER and Progesterone or PR)",
    required: true,
    options: ['ER+ and PR+', 'ER- and PR+', 'ER+ and PR-', 'ER- and PR-', "I don't know"]
  },
  {
    id: 'HER2',
    specId: 'Q15',
    type: 'select',
    title: "What is your breast cancer's HER-2 biomarker status?",
    required: true,
    options: ['HER-2 Negative (0)', 'HER-2 Low (1+ or 2+)', 'HER-2 Positive (3+)', "I don't know"]
  },
  {
    id: 'BRCA',
    specId: 'Q16',
    type: 'select',
    title: 'Have you been tested for BRCA 1 / BRCA 2 gene mutation?',
    required: true,
    options: [
      'Not tested for this genetic or genomic mutation',
      'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)',
      'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)'
    ]
  },
  {
    id: 'spread',
    specId: 'Q17',
    type: 'checkbox',
    title: 'Applicable for Stage 4 Metastatic Only: At your discovery of stage IV (four) breast cancer, where has the breast cancer spread to? Pick all that apply',
    required: false,
    options: [
      'I do not have breast cancer that has spread to another organ in my body',
      'Bone',
      'Liver',
      'Lung(s)',
      'Brain',
      'Lymph Nodes',
      'Eye',
      'Other'
    ],
    visibleIf: { field: 'stage', operator: 'equals', value: 'Stage 4' }
  },
  {
    id: 'PDL1',
    specId: 'Q18',
    type: 'select',
    title: 'Has your breast cancer been tested for PD-L1 biomarker status?',
    required: true,
    options: [
      'Not tested for this genomic mutation',
      'Yes tested and result is PD-L1 low (or negative)',
      'Yes tested and result is PD-L1 high (or positive)'
    ]
  },
  {
    id: 'PIK3CA',
    specId: 'Q19',
    type: 'select',
    title: 'Has your breast cancer been tested for PIK3CA biomarkers? (i.e. PIK3CA or PTEN or AKT)',
    required: true,
    options: [
      'Not tested for this genomic mutation',
      'PIK3CA+ (positive or detected)',
      'PTEN+ (positive or detected)',
      'AKT + (positive or detected)',
      'Tested and negative for these biomarkers'
    ]
  },
  {
    id: 'ESR1',
    specId: 'Q20',
    type: 'select',
    title: 'Has your breast cancer been tested for ESR1 biomarker?',
    required: true,
    options: [
      'Not tested for this genomic mutation',
      'Yes tested and result is ESR1 mutation+ (positive)',
      'Yes tested and result is ESR1 wild type (negative)'
    ]
  }
];

const MAY8_DEFAULT_PDF_URL_MAP = {
  v2_stage0_dcis: 'https://storage.googleapis.com/bcc-connect-pdfs/con/dcis-stage-0.pdf',
  v2_lcis: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf',
  v2_stage1: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-i.pdf',
  v2_stage1_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/STAGE_1_LOBULAR_BREAST_CANCER_2.pdf',
  v2_stage2_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf',
  v2_stage2_core_tnbc: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer%20_coreinfo.pdf',
  v2_stage2_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_ER+orPR+.pdf',
  v2_stage2_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_ER+orPR+_HER2+.pdf',
  v2_stage2_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_HER2+.pdf',
  v2_stage2_brca: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer_BRCA+.pdf',
  v2_stage3_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf',
  v2_stage3_core_tnbc: 'https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-tnbc.pdf',
  v2_stage3_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_ER+orPR+.pdf',
  v2_stage3_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_ER+orPR+HER2+.pdf',
  v2_stage3_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_HER2+.pdf',
  v2_stage3_brca: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BRCA+.pdf',
  v2_stage4_lobular: 'https://storage.googleapis.com/bcc-connect-pdfs/con/Stage_IV_ILC_Breast_Cancer_2.pdf',
  v2_stage4_core_tnbc: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_core_info.pdf',
  v2_stage4_erpr: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+_PR+.pdf',
  v2_stage4_erpr_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+PR+_HER2+.pdf',
  v2_stage4_her2: 'https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_HER2+.pdf'
};

const MAY8_PDF_USE_CASES = [
  { id: 'v2_stage0_dcis', title: 'Stage 0 or DCIS_V2', type: 'scenario', stage: 'DCIS / Stage 0' },
  { id: 'v2_lcis', title: 'Lobular Carcinoma In Situ (LCIS)_2', type: 'scenario', stage: 'DCIS / Stage 0' },
  { id: 'v2_stage1', title: 'Stage 1 Breast Cancer_V2', type: 'scenario', stage: 'Stage 1' },
  { id: 'v2_stage1_lobular', title: 'Stage 1 Lobular Breast Cancer_2', type: 'scenario', stage: 'Stage 1' },
  { id: 'v2_stage2_lobular', title: 'Lobular_Stage II_2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage2_core_tnbc', title: 'Stage II Breast Cancer Core Info or TNBC_V2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage2_erpr', title: 'Stage II ER+ or PR+_V2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage2_erpr_her2', title: 'Stage II ERPR+_HER2+_V2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage2_her2', title: 'Stage II HER2+__v2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage2_brca', title: 'Stage II Breast Cancer_BRCA+_V2', type: 'scenario', stage: 'Stage 2' },
  { id: 'v2_stage3_lobular', title: 'Lobular_Stage III_2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage3_core_tnbc', title: 'Stage III Breast Cancer Core Info or TNBC_V2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage3_erpr', title: 'Stage III ER+ or PR+_V2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage3_erpr_her2', title: 'Stage III ERPR+_HER2+_V2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage3_her2', title: 'Stage III HER2+__v2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage3_brca', title: 'Stage III Breast Cancer_BRCA+_V2', type: 'scenario', stage: 'Stage 3' },
  { id: 'v2_stage4_lobular', title: 'Stage IV ILC Breast Cancer_2', type: 'scenario', stage: 'Stage 4' },
  { id: 'v2_stage4_core_tnbc', title: 'Stage IV Breast Cancer core info and TNBC_V2', type: 'scenario', stage: 'Stage 4' },
  { id: 'v2_stage4_erpr', title: 'Stage IV Breast Cancer_ ER PR_v2', type: 'scenario', stage: 'Stage 4' },
  { id: 'v2_stage4_erpr_her2', title: 'Stage IV Breast Cancer_ ER PR_HER2_v2', type: 'scenario', stage: 'Stage 4' },
  { id: 'v2_stage4_her2', title: 'Stage IV Breast Cancer_HER_v2', type: 'scenario', stage: 'Stage 4' }
];

const NON_LOBULAR = ['Adenocarcinoma', 'Sarcoma', 'Inflammatory breast'];
const ER_PR_POSITIVE = ['ER+ and PR+', 'ER- and PR+', 'ER+ and PR-'];
const HER2_NEGATIVE_OR_LOW = ['HER-2 Negative (0)', 'HER-2 Low (1+ or 2+)'];

function condition(field, operator, value) {
  return { field, operator, value };
}

function stageCell(stage, cells) {
  return [
    condition('Q5', 'equals', stage),
    condition('Q6_cell_type', 'in', cells)
  ];
}

function rule(id, order, title, conditions, pdfKey) {
  return {
    id,
    title,
    active: true,
    order,
    conditions,
    packageIds: [pdfKey],
    pdfKeys: [pdfKey]
  };
}

const MAY8_MEDICAL_LOGIC_RULES = [
  rule('may8_stage0_lcis', 10, 'LCIS / Stage 0 or Stage 0 with Lobular cell type', [condition('Q5', 'in', ['DCIS / Stage 0', 'LCIS']), condition('Q6_cell_type', 'equals', 'Lobular')], 'v2_lcis'),
  rule('may8_stage0_dcis', 11, 'DCIS / Stage 0 non-lobular', stageCell('DCIS / Stage 0', NON_LOBULAR), 'v2_stage0_dcis'),
  rule('may8_stage1_lobular', 20, 'Stage 1 Lobular', stageCell('Stage 1', ['Lobular']), 'v2_stage1_lobular'),
  rule('may8_stage1_non_lobular', 21, 'Stage 1 non-lobular', stageCell('Stage 1', NON_LOBULAR), 'v2_stage1'),

  rule('may8_stage2_lobular', 30, 'Stage 2 Lobular', stageCell('Stage 2', ['Lobular']), 'v2_stage2_lobular'),
  rule('may8_stage2_brca_positive', 31, 'Stage 2 BRCA positive', [...stageCell('Stage 2', NON_LOBULAR), condition('Q14', 'equals', 'BRCA 1+ or BRCA 2+')], 'v2_stage2_brca'),
  rule('may8_stage2_erpr_her2_positive', 32, 'Stage 2 ER/PR positive and HER-2 positive', [...stageCell('Stage 2', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage2_erpr_her2'),
  rule('may8_stage2_erpr_positive', 33, 'Stage 2 ER/PR positive and HER-2 negative or low', [...stageCell('Stage 2', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'in', HER2_NEGATIVE_OR_LOW)], 'v2_stage2_erpr'),
  rule('may8_stage2_her2_positive', 34, 'Stage 2 ER-/PR- and HER-2 positive', [...stageCell('Stage 2', NON_LOBULAR), condition('Q11', 'equals', 'ER- and PR-'), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage2_her2'),
  rule('may8_stage2_core_unknown', 35, 'Stage 2 unknown endocrine and HER-2', [...stageCell('Stage 2', NON_LOBULAR), condition('Q11', 'equals', "I don't know"), condition('Q12', 'equals', "I don't know")], 'v2_stage2_core_tnbc'),
  rule('may8_stage2_core_tnbc', 36, 'Stage 2 ER-/PR- and HER-2 negative or low', [...stageCell('Stage 2', NON_LOBULAR), condition('Q11', 'equals', 'ER- and PR-'), condition('Q12', 'in', HER2_NEGATIVE_OR_LOW)], 'v2_stage2_core_tnbc'),
  rule('may8_stage2_core_fallback', 39, 'Stage 2 non-lobular fallback', stageCell('Stage 2', NON_LOBULAR), 'v2_stage2_core_tnbc'),

  rule('may8_stage3_lobular', 40, 'Stage 3 Lobular', stageCell('Stage 3', ['Lobular']), 'v2_stage3_lobular'),
  rule('may8_stage3_brca_positive', 41, 'Stage 3 BRCA positive', [...stageCell('Stage 3', NON_LOBULAR), condition('Q14', 'equals', 'BRCA 1+ or BRCA 2+')], 'v2_stage3_brca'),
  rule('may8_stage3_erpr_her2_positive', 42, 'Stage 3 ER/PR positive and HER-2 positive', [...stageCell('Stage 3', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage3_erpr_her2'),
  rule('may8_stage3_erpr_positive', 43, 'Stage 3 ER/PR positive and HER-2 negative or low', [...stageCell('Stage 3', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'in', HER2_NEGATIVE_OR_LOW)], 'v2_stage3_erpr'),
  rule('may8_stage3_her2_positive', 44, 'Stage 3 ER-/PR- and HER-2 positive', [...stageCell('Stage 3', NON_LOBULAR), condition('Q11', 'equals', 'ER- and PR-'), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage3_her2'),
  rule('may8_stage3_core_unknown', 45, 'Stage 3 unknown endocrine and HER-2', [...stageCell('Stage 3', NON_LOBULAR), condition('Q11', 'equals', "I don't know"), condition('Q12', 'equals', "I don't know")], 'v2_stage3_core_tnbc'),
  rule('may8_stage3_core_tnbc', 46, 'Stage 3 ER-/PR- and HER-2 negative or low', [...stageCell('Stage 3', NON_LOBULAR), condition('Q11', 'equals', 'ER- and PR-'), condition('Q12', 'in', HER2_NEGATIVE_OR_LOW)], 'v2_stage3_core_tnbc'),
  rule('may8_stage3_core_fallback', 49, 'Stage 3 non-lobular fallback', stageCell('Stage 3', NON_LOBULAR), 'v2_stage3_core_tnbc'),

  rule('may8_stage4_lobular', 50, 'Stage 4 Lobular', stageCell('Stage 4', ['Lobular']), 'v2_stage4_lobular'),
  rule('may8_stage4_brca_positive', 51, 'Stage 4 BRCA positive targeted scenario', [...stageCell('Stage 4', NON_LOBULAR), condition('Q14', 'equals', 'BRCA 1+ or BRCA 2+')], 'v2_stage4_core_tnbc'),
  rule('may8_stage4_pdl1_positive', 52, 'Stage 4 PD-L1 high targeted scenario', [...stageCell('Stage 4', NON_LOBULAR), condition('Q17', 'equals', 'PD-L1 high')], 'v2_stage4_core_tnbc'),
  rule('may8_stage4_pik3ca_pten_akt_positive', 53, 'Stage 4 PIK3CA, PTEN, or AKT positive targeted scenario', [...stageCell('Stage 4', NON_LOBULAR), condition('Q19', 'in', ['PIK3CA+ (positive or detected)', 'PTEN+ (positive or detected)', 'AKT + (positive or detected)'])], 'v2_stage4_core_tnbc'),
  rule('may8_stage4_esr1_positive', 54, 'Stage 4 ESR1 positive targeted scenario', [...stageCell('Stage 4', NON_LOBULAR), condition('Q16', 'equals', 'ESR1 mutation+ (positive)')], 'v2_stage4_core_tnbc'),
  rule('may8_stage4_erpr_her2_positive', 55, 'Stage 4 ER/PR positive and HER-2 positive', [...stageCell('Stage 4', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage4_erpr_her2'),
  rule('may8_stage4_erpr_positive', 56, 'Stage 4 ER/PR positive and HER-2 negative or low', [...stageCell('Stage 4', NON_LOBULAR), condition('Q11', 'in', ER_PR_POSITIVE), condition('Q12', 'in', HER2_NEGATIVE_OR_LOW)], 'v2_stage4_erpr'),
  rule('may8_stage4_her2_positive', 57, 'Stage 4 ER-/PR- and HER-2 positive', [...stageCell('Stage 4', NON_LOBULAR), condition('Q11', 'equals', 'ER- and PR-'), condition('Q12', 'equals', 'HER-2 Positive (3+)')], 'v2_stage4_her2'),
  rule('may8_stage4_core_fallback', 59, 'Stage 4 non-lobular fallback', stageCell('Stage 4', NON_LOBULAR), 'v2_stage4_core_tnbc')
];

module.exports = {
  DONATION_DEFAULTS,
  MAY8_DEFAULT_PDF_URL_MAP,
  MAY8_MEDICAL_LOGIC_RULES,
  MAY8_PDF_USE_CASES,
  MAY8_SPEC_VERSION,
  MAY8_SURVEY_QUESTIONS
};
