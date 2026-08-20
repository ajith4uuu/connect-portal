const fs = require('fs');
const path = require('path');
const { Storage } = require('@google-cloud/storage');
const {
  DONATION_DEFAULTS,
  MAY8_MEDICAL_LOGIC_RULES,
  MAY8_SPEC_VERSION,
  MAY8_SURVEY_QUESTIONS
} = require('./may8Spec');

const storage = new Storage();
const localConfigPath = path.join(__dirname, 'data', 'app-config.json');
let cachedConfig = null;
let cachedAt = 0;
const OLD_DONATION_PROMPT_BODIES = new Set([
  'Your CONNECT report is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Your CONNECT report is ready. Please consider supporting ongoing Breast Cancer Canada research and education.',
  'Your CONNECT information package is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.'
]);

const FR_SURVEY_COPY = {
  gender: {
    title: 'Quel est votre sexe designe a la naissance?',
    options: { Female: 'Femme', Male: 'Homme' }
  },
  country: {
    title: 'Dans quel pays vous trouvez-vous ?',
    options: { Canada: 'Canada', 'United States': 'États-Unis', Other: 'Autre' }
  },
  province: {
    title: 'Province/Etat',
    placeholder: 'Province ou Etat'
  },
  age: {
    title: 'Quel age aviez-vous lorsque votre cancer du sein a ete diagnostique?'
  },
  denseBreasts: {
    title: "Votre medecin ou radiologiste vous a-t-il dit que vos seins etaient denses?",
    options: { No: 'Non', Yes: 'Oui' }
  },
  laterality: {
    title: 'Quel sein a recu un diagnostic de cancer au moment de votre diagnostic?',
    options: {
      'Right breast': 'Sein droit',
      'Left breast': 'Sein gauche',
      'Both right and left breasts': 'Les deux seins'
    }
  },
  detectionMethod: {
    title: "Votre cancer du sein a-t-il ete remarque d'abord par vous ou detecte par une mammographie de depistage?",
    options: {
      'I found something first and told my doctor': "J'ai d'abord trouve quelque chose et j'en ai parle a mon medecin",
      'Routine screening mammogram detected my breast cancer': 'Une mammographie de depistage de routine a detecte mon cancer du sein'
    }
  },
  imagingTest: {
    title: 'Quel examen d’imagerie a revele le cancer du sein en premier?',
    options: {
      Ultrasound: 'Echographie',
      Mammogram: 'Mammographie',
      MRI: 'IRM',
      'Ultrasound + Mammogram': 'Echographie + mammographie',
      'Mammogram + MRI': 'Mammographie + IRM',
      'I had all 3 tests Mammogram + Ultrasound + MRI': 'J’ai eu les 3 examens: mammographie + echographie + IRM',
      Other: 'Autre'
    }
  },
  stage: {
    title: 'Quel est le stade de votre cancer du sein?',
    options: {
      'DCIS / Stage 0': 'CCIS / Stade 0',
      'LCIS / Stage 0': 'CLIS / Stade 0',
      'Stage 1': 'Stade 1',
      'Stage 2': 'Stade 2',
      'Stage 3': 'Stade 3',
      'Stage 4': 'Stade 4'
    }
  },
  cancerType: {
    title: 'Quel est le type cellulaire de votre cancer?',
    options: {
      Adenocarcinoma: 'Adénocarcinome',
      Lobular: 'Lobulaire',
      Sarcoma: 'Sarcome',
      'Inflammatory breast': 'Cancer du sein inflammatoire'
    }
  },
  lymphNodes: {
    title: "Combien de ganglions lymphatiques etaient detectes comme positifs pour des cellules de cancer du sein au moment de votre diagnostic?",
    options: {
      '0 (none)': '0 (aucun)',
      '1-2 positive lymph nodes': '1 à 2 ganglions lymphatiques positifs',
      '3-4 positive lymph nodes': '3 à 4 ganglions lymphatiques positifs',
      '5 positive lymph nodes': '5 ganglions lymphatiques positifs',
      '>5 positive lymph nodes': 'Plus de 5 ganglions lymphatiques positifs'
    }
  },
  ERPR: {
    title: "Quel est le statut hormonal ou endocrinien de votre cancer du sein? (Estrogene ou ER et progesterone ou PR)",
    options: {
      'ER+ and PR+': 'ER+ et PR+',
      'ER- and PR+': 'ER- et PR+',
      'ER+ and PR-': 'ER+ et PR-',
      'ER- and PR-': 'ER- et PR-',
      "I don't know": 'Je ne sais pas'
    }
  },
  HER2: {
    title: "Quel est le statut du biomarqueur HER-2 de votre cancer du sein?",
    options: {
      'HER-2 Negative (0)': 'HER-2 négatif (0)',
      'HER-2 Low (1+ or 2+)': 'HER-2 faible (1+ ou 2+)',
      'HER-2 Positive (3+)': 'HER-2 positif (3+)',
      "I don't know": 'Je ne sais pas'
    }
  },
  BRCA: {
    title: 'Avez-vous subi un test pour une mutation genetique BRCA 1 / BRCA 2?',
    options: {
      'Not tested for this genetic or genomic mutation': 'Non teste pour cette mutation genetique ou genomique',
      'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)': "BRCA 1- et BRCA 2- (test effectué; mutation non détectée; négatif)",
      'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)': "BRCA 1+ ou BRCA 2+ (test effectué; mutation détectée; positif)"
    }
  },
  spread: {
    title: 'Applicable au stade 4 metastatique seulement: lors de votre diagnostic de cancer du sein de stade IV (quatre), ou le cancer du sein s’est-il propage? Cochez tout ce qui s’applique',
    options: {
      'I do not have breast cancer that has spread to another organ in my body': "Je n'ai pas de cancer du sein qui s'est propage a un autre organe de mon corps",
      Bone: 'Os',
      Liver: 'Foie',
      'Lung(s)': 'Poumon(s)',
      Brain: 'Cerveau',
      'Lymph Nodes': 'Ganglions lymphatiques',
      Eye: 'Oeil',
      Other: 'Autre'
    }
  },
  PDL1: {
    title: 'Votre cancer du sein a-t-il ete teste pour le statut du biomarqueur PD-L1?',
    options: {
      'Not tested for this genomic mutation': 'Non teste pour cette mutation genomique',
      'Yes tested and result is PD-L1 low (or negative)': 'Oui, teste et le resultat est PD-L1 faible (ou negatif)',
      'Yes tested and result is PD-L1 high (or positive)': 'Oui, teste et le resultat est PD-L1 eleve (ou positif)'
    }
  },
  PIK3CA: {
    title: 'Votre cancer du sein a-t-il ete teste pour les biomarqueurs PIK3CA? (p. ex. PIK3CA, PTEN ou AKT)',
    options: {
      'Not tested for this genomic mutation': 'Non teste pour cette mutation genomique',
      'PIK3CA+ (positive or detected)': 'PIK3CA+ (positif ou detecte)',
      'PTEN+ (positive or detected)': 'PTEN+ (positif ou detecte)',
      'AKT + (positive or detected)': 'AKT+ (positif ou detecte)',
      'Tested and negative for these biomarkers': 'Teste et negatif pour ces biomarqueurs'
    }
  },
  ESR1: {
    title: 'Votre cancer du sein a-t-il ete teste pour le biomarqueur ESR1?',
    options: {
      'Not tested for this genomic mutation': 'Non teste pour cette mutation genomique',
      'Yes tested and result is ESR1 mutation+ (positive)': 'Oui, teste et le resultat est ESR1 mutation+ (positif)',
      'Yes tested and result is ESR1 wild type (negative)': 'Oui, teste et le resultat est ESR1 type sauvage (negatif)'
    }
  }
};

function optionWithLabel(value, labels = {}) {
  return { value, label: labels[value] || value };
}

function languageKey(lang = 'en') {
  return String(lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function localizeSurveyDefinition(questions = [], lang = 'en') {
  if (languageKey(lang) !== 'fr') return JSON.parse(JSON.stringify(questions));
  return JSON.parse(JSON.stringify(questions)).map((question) => {
    const copy = FR_SURVEY_COPY[question.id];
    if (!copy) return question;
    return {
      ...question,
      title: copy.title || question.title,
      placeholder: copy.placeholder || question.placeholder,
      options: Array.isArray(question.options)
        ? question.options.map((option) => optionWithLabel(option, copy.options || {}))
        : question.options
    };
  });
}

function getBucketName() {
  return process.env.GCS_PDF_BUCKET || process.env.APP_CONFIG_BUCKET || 'bcc-connect-pdfs';
}

function getConfigObjectName() {
  return process.env.APP_CONFIG_OBJECT || 'admin/app-config.json';
}

function canUseLocalFallback() {
  return process.env.NODE_ENV !== 'production' || process.env.APP_CONFIG_LOCAL_FALLBACK === 'true';
}

function buildDefaultSurveyDefinition(t) {
  return JSON.parse(JSON.stringify(MAY8_SURVEY_QUESTIONS));
}

function defaultConfig(t) {
  return {
    version: 1,
    sourceVersion: MAY8_SPEC_VERSION,
    sourceWorkbook: '2.0 CONNECT questions updated_MAY8.2026.xlsx',
    mode: 'default',
    updatedAt: null,
    updatedBy: null,
    survey: {
      questions: buildDefaultSurveyDefinition(t)
    },
    branching: {
      rules: [
        {
          id: 'show-spread-for-stage-iv',
          targetQuestionId: 'spread',
          visibleIf: { field: 'stage', operator: 'equals', value: 'Stage 4' }
        }
      ]
    },
    medicalLogic: {
      mode: 'custom_rules',
      strategy: 'first_match',
      fallbackToCompiled: true,
      rules: JSON.parse(JSON.stringify(MAY8_MEDICAL_LOGIC_RULES))
    },
    settings: {
      requireOtp: true,
      allowReportUpload: true,
      ...DONATION_DEFAULTS
    }
  };
}

function normalizeConfig(raw, t) {
  const fallback = defaultConfig(t);
  const config = raw && typeof raw === 'object' ? raw : {};
  const storedClinicalConfigIsCurrent = config.sourceVersion === MAY8_SPEC_VERSION;
  const clinicalConfig = storedClinicalConfigIsCurrent ? config : {};
  const settings = {
    ...fallback.settings,
    ...(config.settings || {})
  };
  if (!settings.donationPromptBody || OLD_DONATION_PROMPT_BODIES.has(settings.donationPromptBody)) {
    settings.donationPromptBody = DONATION_DEFAULTS.donationPromptBody;
  }
  if (!settings.donationPromptFollowUpBody) {
    settings.donationPromptFollowUpBody = DONATION_DEFAULTS.donationPromptFollowUpBody;
  }
  return {
    ...fallback,
    ...clinicalConfig,
    survey: {
      ...fallback.survey,
      ...(clinicalConfig.survey || {}),
      questions: Array.isArray(clinicalConfig.survey?.questions) && clinicalConfig.survey.questions.length
        ? clinicalConfig.survey.questions
        : fallback.survey.questions
    },
    branching: {
      ...fallback.branching,
      ...(clinicalConfig.branching || {}),
      rules: Array.isArray(clinicalConfig.branching?.rules) ? clinicalConfig.branching.rules : fallback.branching.rules
    },
    medicalLogic: {
      ...fallback.medicalLogic,
      ...(clinicalConfig.medicalLogic || {}),
      rules: Array.isArray(clinicalConfig.medicalLogic?.rules) ? clinicalConfig.medicalLogic.rules : fallback.medicalLogic.rules
    },
    settings
  };
}

async function readConfigFromGcs(t) {
  const file = storage.bucket(getBucketName()).file(getConfigObjectName());
  const [exists] = await file.exists();
  if (!exists) return defaultConfig(t);
  const [contents] = await file.download();
  return normalizeConfig(JSON.parse(contents.toString('utf8')), t);
}

function readConfigFromLocal(t) {
  if (!fs.existsSync(localConfigPath)) return defaultConfig(t);
  return normalizeConfig(JSON.parse(fs.readFileSync(localConfigPath, 'utf8')), t);
}

async function loadAppConfig(t, { force = false } = {}) {
  const now = Date.now();
  if (!force && cachedConfig && now - cachedAt < 30000) {
    return normalizeConfig(cachedConfig, t);
  }

  try {
    cachedConfig = await readConfigFromGcs(t);
  } catch (error) {
    if (!canUseLocalFallback()) throw error;
    cachedConfig = readConfigFromLocal(t);
  }

  cachedAt = now;
  return normalizeConfig(cachedConfig, t);
}

function validateQuestion(question) {
  if (!question || typeof question !== 'object' || !question.id || !question.title) {
    const err = new Error('Every question must have an id and title.');
    err.statusCode = 400;
    throw err;
  }
  const allowedTypes = new Set(['select', 'radio', 'checkbox', 'text', 'number', 'email', 'free_text']);
  if (!allowedTypes.has(question.type)) {
    const err = new Error(`Unsupported question type for ${question.id}.`);
    err.statusCode = 400;
    throw err;
  }
}

function validateConfig(config, t) {
  const normalized = normalizeConfig(config, t);
  normalized.survey.questions.forEach(validateQuestion);
  return normalized;
}

async function saveAppConfig(config, actorEmail, t) {
  const normalized = validateConfig(config, t);
  normalized.mode = 'custom';
  normalized.updatedAt = new Date().toISOString();
  normalized.updatedBy = actorEmail || 'admin';
  const body = JSON.stringify(normalized, null, 2);

  try {
    await storage.bucket(getBucketName()).file(getConfigObjectName()).save(body, {
      resumable: false,
      metadata: {
        contentType: 'application/json',
        cacheControl: 'no-store'
      }
    });
  } catch (error) {
    if (!canUseLocalFallback()) throw error;
    fs.mkdirSync(path.dirname(localConfigPath), { recursive: true });
    fs.writeFileSync(localConfigPath, body);
  }

  cachedConfig = normalized;
  cachedAt = Date.now();
  return normalized;
}

async function resetAppConfig(actorEmail, t) {
  const reset = defaultConfig(t);
  reset.updatedAt = new Date().toISOString();
  reset.updatedBy = actorEmail || 'admin';
  const body = JSON.stringify(reset, null, 2);
  try {
    await storage.bucket(getBucketName()).file(getConfigObjectName()).save(body, {
      resumable: false,
      metadata: {
        contentType: 'application/json',
        cacheControl: 'no-store'
      }
    });
  } catch (error) {
    if (!canUseLocalFallback()) throw error;
    fs.mkdirSync(path.dirname(localConfigPath), { recursive: true });
    fs.writeFileSync(localConfigPath, body);
  }
  cachedConfig = reset;
  cachedAt = Date.now();
  return cachedConfig;
}

function valueForField(input, field) {
  return input[field] ?? input[field.replace(/^answers\./, '')] ?? '';
}

function conditionMatches(input, condition) {
  if (!condition || !condition.field) return true;
  const actual = valueForField(input, condition.field);
  const operator = condition.operator || 'equals';
  const expected = condition.value;
  const actualText = String(actual || '').toLowerCase();
  const expectedText = String(expected || '').toLowerCase();

  if (operator === 'any' || expected === '*' || expected === 'any') return true;
  if (operator === 'truthy') return !!actual;
  if (operator === 'equals') return actualText === expectedText;
  if (operator === 'not_equals') return actualText !== expectedText;
  if (operator === 'contains') return actualText.includes(expectedText);
  if (operator === 'in') return Array.isArray(expected) && expected.map((item) => String(item).toLowerCase()).includes(actualText);
  if (operator === 'not_in') return Array.isArray(expected) && !expected.map((item) => String(item).toLowerCase()).includes(actualText);
  return false;
}

function ruleMatches(input, rule) {
  const conditions = Array.isArray(rule.conditions) ? rule.conditions : [];
  return conditions.every((condition) => conditionMatches(input, condition));
}

async function allocateWithConfiguredLogic(input, compiledAllocation, t) {
  const config = await loadAppConfig(t);
  const logic = config.medicalLogic || {};
  if (logic.mode !== 'custom_rules') return compiledAllocation;

  const activeRules = (logic.rules || [])
    .filter((rule) => rule && rule.active !== false)
    .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
  const matches = activeRules.filter((rule) => ruleMatches(input, rule));
  if (!matches.length) {
    return logic.fallbackToCompiled === false
      ? { packageIds: [], pdfKeys: [], pdfUrls: [], normalizedInput: compiledAllocation.normalizedInput || input }
      : compiledAllocation;
  }

  const selected = logic.strategy === 'collect_all' ? matches : [matches[0]];
  const packageIds = [...new Set(selected.flatMap((rule) => rule.packageIds || []))];
  const pdfKeys = [...new Set(selected.flatMap((rule) => rule.pdfKeys || rule.packageIds || []))];
  return {
    ...compiledAllocation,
    packageIds,
    pdfKeys,
    pdfUrls: [],
    matchedAdminRuleIds: selected.map((rule) => rule.id || rule.title || 'unnamed_rule')
  };
}

module.exports = {
  allocateWithConfiguredLogic,
  buildDefaultSurveyDefinition,
  defaultConfig,
  localizeSurveyDefinition,
  loadAppConfig,
  resetAppConfig,
  saveAppConfig
};
