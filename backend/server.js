const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const fs = require('fs');
const crypto = require('crypto');
require('dotenv').config();

if (process.env.GOOGLE_APPLICATION_CREDENTIALS && !fs.existsSync(process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
  console.warn('GOOGLE_APPLICATION_CREDENTIALS points to a missing file; falling back to application default credentials.');
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
}

const { BigQuery } = require('@google-cloud/bigquery');
const { DocumentProcessorServiceClient } = require('@google-cloud/documentai');
const { Storage } = require('@google-cloud/storage');
const { GoogleAuth } = require('google-auth-library');
const nodemailer = require('nodemailer');
const { VertexAI } = require('@google-cloud/aiplatform');

const translations = require('./translations');
const { extractDataFromText, calculateStageFromBiomarkers, computePackages, getPdfLink, getPdfKey, parseReportDate, detectReportType, getLobularPdfUrl, LOBULAR_PDF_MAPPING, routePdfByBiomarker } = require('./utils');
const { extractReportDetails, toProductionData } = require('./utils');
const { mergeReports } = require('./lib/merge');
const { getDocumentText, isMimeAllowed } = require('./lib/documents');
const { llmExtract, reconcile } = require('./lib/llm');
const { allocateFromCanonicalAnswers, applyPdfUrlMap, buildCanonicalAnswersFromSurvey, DEFAULT_PDF_URL_MAP_FR, normalizeStage } = require('./allocation');
const { getActivePdfUrlMap, getActivePdfUrlMapFr, listPdfMappings, resetPdfUrl, setPdfUrl, uploadPdfForUseCase } = require('./pdfConfig');
const { allocateWithConfiguredLogic, buildDefaultSurveyDefinition, localizeSurveyDefinition, loadAppConfig, resetAppConfig, saveAppConfig } = require('./appConfig');
const { buildPatientSummary, isCompletePatientSummary } = require('./patientSummary');
const {
  authenticateAdmin,
  changeOwnPassword,
  completePasswordReset,
  countAdmins,
  createAdminUser,
  createPasswordReset,
  ensureAdminTables,
  listAdminUsers,
  listAuditLogs,
  logAdminAction,
  setPasswordByEmail,
  updateAdminUser,
  verifySessionToken
} = require('./adminAuth');

const app = express();
const PORT = process.env.PORT || 8080;

// Initialize Google Cloud clients (use Application Default Credentials on Cloud Run)
const bigquery = new BigQuery();
const storage = new Storage();
const documentAI = new DocumentProcessorServiceClient();

// Trust proxy (required for accurate client IPs behind proxy)
app.set('trust proxy', 1);

// Middleware
app.use(helmet());
app.use(compression());
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
    files: 10 // max 10 files
  }
});

const adminPdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
    files: 1
  }
});

// Email configuration
const emailUser = process.env.EMAIL_SMTP_USER || process.env.EMAIL_USER;
const emailPassword = process.env.EMAIL_SMTP_PASSWORD || process.env.EMAIL_APP_PASSWORD;
const smtpPort = Number(process.env.EMAIL_SMTP_PORT || 587);
const transporter = nodemailer.createTransport(
  process.env.EMAIL_SMTP_HOST
    ? {
        host: process.env.EMAIL_SMTP_HOST,
        port: smtpPort,
        secure: String(process.env.EMAIL_SMTP_SECURE || '').toLowerCase() === 'true' || smtpPort === 465,
        auth: {
          user: emailUser,
          pass: emailPassword
        }
      }
    : {
        service: process.env.EMAIL_SERVICE || 'gmail',
        auth: {
          user: emailUser,
          pass: emailPassword
        }
      }
);

const PATIENT_PACKAGE_LABELS = {
  v2_stage0_dcis: 'DCIS / Stage 0 breast cancer information',
  v2_lcis: 'Lobular Carcinoma In Situ (LCIS) information',
  v2_stage1: 'Stage 1 breast cancer information',
  v2_stage1_lobular: 'Stage 1 lobular breast cancer information',
  v2_stage2_lobular: 'Stage 2 lobular breast cancer information',
  v2_stage2_core_tnbc: 'Stage 2 breast cancer core information',
  v2_stage2_erpr: 'Stage 2 ER-positive or PR-positive breast cancer information',
  v2_stage2_erpr_her2: 'Stage 2 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage2_her2: 'Stage 2 HER2-positive breast cancer information',
  v2_stage2_brca: 'Stage 2 BRCA-positive breast cancer information',
  v2_stage3_lobular: 'Stage 3 lobular breast cancer information',
  v2_stage3_core_tnbc: 'Stage 3 breast cancer core information',
  v2_stage3_erpr: 'Stage 3 ER-positive or PR-positive breast cancer information',
  v2_stage3_erpr_her2: 'Stage 3 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage3_her2: 'Stage 3 HER2-positive breast cancer information',
  v2_stage3_brca: 'Stage 3 BRCA-positive breast cancer information',
  v2_stage4_lobular: 'Stage 4 lobular breast cancer information',
  v2_stage4_core_tnbc: 'Stage 4 breast cancer core information',
  v2_stage4_erpr: 'Stage 4 ER-positive or PR-positive breast cancer information',
  v2_stage4_erpr_her2: 'Stage 4 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage4_her2: 'Stage 4 HER2-positive breast cancer information'
};

const PATIENT_PACKAGE_LABELS_FR = {
  v2_stage0_dcis: 'Information sur le cancer du sein CCIS / stade 0',
  v2_lcis: 'Information sur le carcinome lobulaire in situ (CLIS)',
  v2_stage1: 'Information sur le cancer du sein de stade 1',
  v2_stage1_lobular: 'Information sur le cancer du sein lobulaire de stade 1',
  v2_stage2_lobular: 'Information sur le cancer du sein lobulaire de stade 2',
  v2_stage2_core_tnbc: 'Information de base sur le cancer du sein de stade 2',
  v2_stage2_erpr: 'Information sur le cancer du sein de stade 2 ER positif ou PR positif',
  v2_stage2_erpr_her2: 'Information sur le cancer du sein de stade 2 ER positif ou PR positif et HER2 positif',
  v2_stage2_her2: 'Information sur le cancer du sein de stade 2 HER2 positif',
  v2_stage2_brca: 'Information sur le cancer du sein de stade 2 BRCA positif',
  v2_stage3_lobular: 'Information sur le cancer du sein lobulaire de stade 3',
  v2_stage3_core_tnbc: 'Information de base sur le cancer du sein de stade 3',
  v2_stage3_erpr: 'Information sur le cancer du sein de stade 3 ER positif ou PR positif',
  v2_stage3_erpr_her2: 'Information sur le cancer du sein de stade 3 ER positif ou PR positif et HER2 positif',
  v2_stage3_her2: 'Information sur le cancer du sein de stade 3 HER2 positif',
  v2_stage3_brca: 'Information sur le cancer du sein de stade 3 BRCA positif',
  v2_stage4_lobular: 'Information sur le cancer du sein lobulaire de stade 4',
  v2_stage4_core_tnbc: 'Information de base sur le cancer du sein de stade 4',
  v2_stage4_erpr: 'Information sur le cancer du sein de stade 4 ER positif ou PR positif',
  v2_stage4_erpr_her2: 'Information sur le cancer du sein de stade 4 ER positif ou PR positif et HER2 positif',
  v2_stage4_her2: 'Information sur le cancer du sein de stade 4 HER2 positif'
};

const ANSWER_LABELS_FR = {
  Female: 'femme',
  Male: 'homme',
  Canada: 'Canada',
  'United States': 'États-Unis',
  Other: 'Autre',
  No: 'Non',
  Yes: 'Oui',
  'Right breast': 'sein droit',
  'Left breast': 'sein gauche',
  'Both right and left breasts': 'les deux seins',
  'DCIS / Stage 0': 'CCIS / stade 0',
  'LCIS / Stage 0': 'CLIS / stade 0',
  'Stage 1': 'stade 1',
  'Stage 2': 'stade 2',
  'Stage 3': 'stade 3',
  'Stage 4': 'stade 4',
  Adenocarcinoma: 'adénocarcinome',
  Lobular: 'lobulaire',
  Sarcoma: 'sarcome',
  'Inflammatory breast': 'cancer du sein inflammatoire',
  '0 (none)': '0 (aucun)',
  '1-2 positive lymph nodes': '1 à 2 ganglions lymphatiques positifs',
  '3-4 positive lymph nodes': '3 à 4 ganglions lymphatiques positifs',
  '5 positive lymph nodes': '5 ganglions lymphatiques positifs',
  '>5 positive lymph nodes': 'plus de 5 ganglions lymphatiques positifs',
  'ER+ and PR+': 'ER+ et PR+',
  'ER- and PR+': 'ER- et PR+',
  'ER+ and PR-': 'ER+ et PR-',
  'ER- and PR-': 'ER- et PR-',
  "I don't know": 'je ne sais pas',
  'HER-2 Negative (0)': 'HER-2 négatif (0)',
  'HER-2 Low (1+ or 2+)': 'HER-2 faible (1+ ou 2+)',
  'HER-2 Positive (3+)': 'HER-2 positif (3+)',
  'Not tested for this genetic or genomic mutation': 'non teste pour cette mutation genetique ou genomique',
  'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)': 'BRCA 1- et BRCA 2- (test effectué; mutation non détectée; négatif)',
  'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)': 'BRCA 1+ ou BRCA 2+ (test effectué; mutation détectée; positif)',
  'Not tested for this genomic mutation': 'non teste pour cette mutation genomique',
  'PIK3CA+ (positive or detected)': 'PIK3CA+ (positif ou detecte)',
  'PTEN+ (positive or detected)': 'PTEN+ (positif ou detecte)',
  'AKT + (positive or detected)': 'AKT+ (positif ou detecte)',
  'Tested and negative for these biomarkers': 'teste et negatif pour ces biomarqueurs',
  'Yes tested and result is ESR1 mutation+ (positive)': 'oui, teste et le resultat est ESR1 mutation+ (positif)',
  'Yes tested and result is ESR1 wild type (negative)': 'oui, teste et le resultat est ESR1 type sauvage (negatif)',
  'Yes tested and result is PD-L1 low (or negative)': 'oui, teste et le resultat est PD-L1 faible (ou negatif)',
  'Yes tested and result is PD-L1 high (or positive)': 'oui, teste et le resultat est PD-L1 eleve (ou positif)'
};

function mailFrom(displayName = 'BCC CONNECT') {
  const address = process.env.EMAIL_FROM_ADDRESS || emailUser;
  const safeName = String(displayName || 'BCC CONNECT').replace(/"/g, '');
  return `"${safeName}" <${address}>`;
}

function mailReplyTo() {
  return process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM_ADDRESS || emailUser;
}

function languageKey(lang = 'en') {
  return String(lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function patientPackageLabels(packageIds = [], lang = 'en') {
  const labels = languageKey(lang) === 'fr' ? PATIENT_PACKAGE_LABELS_FR : PATIENT_PACKAGE_LABELS;
  return (Array.isArray(packageIds) ? packageIds : [])
    .map((id) => labels[id] || PATIENT_PACKAGE_LABELS[id] || id)
    .filter(Boolean);
}

const localizedPdfAvailabilityCache = new Map();

function parseGcsPublicUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname !== 'storage.googleapis.com') return null;
    const parts = parsed.pathname.replace(/^\/+/, '').split('/');
    const bucket = parts.shift();
    const objectName = decodeURIComponent(parts.join('/'));
    if (!bucket || !objectName) return null;
    return { bucket, objectName };
  } catch (_) {
    return null;
  }
}

async function publicGcsObjectExists(url) {
  const parsed = parseGcsPublicUrl(url);
  if (!parsed) return true;

  const cacheKey = `${parsed.bucket}/${parsed.objectName}`;
  const cached = localizedPdfAvailabilityCache.get(cacheKey);
  if (cached && Date.now() - cached.checkedAt < 5 * 60 * 1000) {
    return cached.exists;
  }

  try {
    const [exists] = await storage.bucket(parsed.bucket).file(parsed.objectName).exists();
    localizedPdfAvailabilityCache.set(cacheKey, { exists, checkedAt: Date.now() });
    return exists;
  } catch (error) {
    console.warn('Unable to check localized PDF object:', cacheKey, error.message || error);
    localizedPdfAvailabilityCache.set(cacheKey, { exists: false, checkedAt: Date.now() });
    return false;
  }
}

async function localizedDownloadPayload(allocation, englishPdfUrls = [], activeLang = 'en', frenchPdfUrlMap = DEFAULT_PDF_URL_MAP_FR) {
  const pdfKeys = allocation.pdfKeys && allocation.pdfKeys.length
    ? allocation.pdfKeys
    : allocation.packageIds || [];
  const englishUrls = Array.isArray(englishPdfUrls) ? englishPdfUrls.filter(Boolean) : [];
  const result = {
    downloadUrls: englishUrls,
    downloadUrl: englishUrls[0] || '',
    downloadUrlsByLanguage: {
      en: englishUrls,
      fr: englishUrls
    },
    pdfLanguageByLanguage: {
      en: 'en',
      fr: 'en_fallback'
    },
    missingLocalizedPdfKeys: []
  };

  const frenchCandidates = pdfKeys
    .map((key) => ({ key, url: frenchPdfUrlMap[key] || DEFAULT_PDF_URL_MAP_FR[key] }))
    .filter((item) => item.url);

  if (frenchCandidates.length !== pdfKeys.length) {
    const mapped = new Set(frenchCandidates.map((item) => item.key));
    result.missingLocalizedPdfKeys.push(...pdfKeys.filter((key) => !mapped.has(key)));
  }

  if (frenchCandidates.length) {
    const availability = await Promise.all(frenchCandidates.map(async (item) => ({
      ...item,
      exists: await publicGcsObjectExists(item.url)
    })));
    const missing = availability.filter((item) => !item.exists).map((item) => item.key);
    result.missingLocalizedPdfKeys.push(...missing);

    if (!result.missingLocalizedPdfKeys.length) {
      const frenchUrls = [...new Set(availability.map((item) => item.url).filter(Boolean))];
      result.downloadUrlsByLanguage.fr = frenchUrls;
      result.pdfLanguageByLanguage.fr = 'fr';
      if (String(activeLang || '').toLowerCase().startsWith('fr')) {
        result.downloadUrls = frenchUrls;
        result.downloadUrl = frenchUrls[0] || '';
      }
    }
  }

  result.missingLocalizedPdfKeys = [...new Set(result.missingLocalizedPdfKeys)];
  return result;
}

function isLobularCellType(value) {
  return String(value || '').toLowerCase().includes('lobular');
}

function diagnosisStageLabel(stage, cancerType, lang = 'en') {
  const key = languageKey(lang);
  const text = String(stage || '').trim();
  if (!text) return '';
  if (/lcis/i.test(text) || (isLobularCellType(cancerType) && (/dcis/i.test(text) || /stage\s*0/i.test(text)))) {
    return key === 'fr' ? 'CLIS / stade 0' : 'LCIS / Stage 0';
  }
  if (key === 'fr') return ANSWER_LABELS_FR[text] || text;
  return text;
}

function localizedAnswer(value, lang = 'en') {
  if (Array.isArray(value)) return value.map((item) => localizedAnswer(item, lang)).join(', ');
  if (languageKey(lang) !== 'fr') return value;
  return ANSWER_LABELS_FR[value] || value;
}

function buildDiagnosisDisplay(stage, answers = {}, lang = 'en') {
  const stageLabel = diagnosisStageLabel(stage || answers.stage, answers.cancerType, lang);
  const cancerType = String(answers.cancerType || '').trim();
  return [stageLabel, localizedAnswer(cancerType, lang)].filter(Boolean).join(', ');
}

// In-memory OTP store fallback (for local/dev)
const otpStore = new Map();

// Resolve GCP project ID when running on Cloud Run (ADC) or locally
let __cachedProjectId = null;
async function getProjectIdSafe() {
  if (__cachedProjectId) return __cachedProjectId;
  try {
    __cachedProjectId = await bigquery.getProjectId();
    return __cachedProjectId;
  } catch (e) {
    return process.env.GCP_PROJECT_ID || '';
  }
}

// Initialize BigQuery schema
async function initializeBigQuery() {
  const datasetId = process.env.BQ_DATASET_ID || 'bcc_portal';
  const tableId = process.env.BQ_TABLE_ID || 'survey_responses';
  
  try {
    // Create dataset if it doesn't exist
    const [datasets] = await bigquery.getDatasets();
    const datasetExists = datasets.some(d => d.id === datasetId);
    
    if (!datasetExists) {
      await bigquery.createDataset(datasetId, {
        location: 'US'
      });
      console.log(`Dataset ${datasetId} created.`);
    }
    
    // Create table with schema if it doesn't exist
    const dataset = bigquery.dataset(datasetId);
    const [tables] = await dataset.getTables();
    const tableExists = tables.some(t => t.id === tableId);
    
    if (!tableExists) {
      const schema = [
        { name: 'id', type: 'STRING', mode: 'REQUIRED' },
        { name: 'timestamp', type: 'TIMESTAMP', mode: 'REQUIRED' },
        { name: 'language', type: 'STRING', mode: 'NULLABLE' },
        { name: 'email', type: 'STRING', mode: 'NULLABLE' },
        { name: 'age', type: 'INTEGER', mode: 'NULLABLE' },
        { name: 'gender', type: 'STRING', mode: 'NULLABLE' },
        { name: 'country', type: 'STRING', mode: 'NULLABLE' },
        { name: 'province', type: 'STRING', mode: 'NULLABLE' },
        { name: 'year_diagnosis', type: 'INTEGER', mode: 'NULLABLE' },
        { name: 'selected_stage', type: 'STRING', mode: 'NULLABLE' },
        { name: 'calculated_stage', type: 'STRING', mode: 'NULLABLE' },
        { name: 'lymph_nodes', type: 'STRING', mode: 'NULLABLE' },
        { name: 'laterality', type: 'STRING', mode: 'NULLABLE' },
        { name: 'dense_breasts', type: 'STRING', mode: 'NULLABLE' },
        { name: 'erpr_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'her2_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'luminal_subtype', type: 'STRING', mode: 'NULLABLE' },
        { name: 'brca_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'pik3ca_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'esr1_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'pdl1_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'msi_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'ki67_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'pten_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'akt1_status', type: 'STRING', mode: 'NULLABLE' },
        { name: 'spread_locations', type: 'STRING', mode: 'REPEATED' },
        { name: 'treatment_packages', type: 'STRING', mode: 'REPEATED' },
        { name: 'pdf_url', type: 'STRING', mode: 'NULLABLE' },
        { name: 'ai_summary', type: 'STRING', mode: 'NULLABLE' },
        { name: 'extracted_data', type: 'JSON', mode: 'NULLABLE' },
        { name: 'raw_responses', type: 'JSON', mode: 'NULLABLE' }
      ];

      await dataset.createTable(tableId, { schema });
      console.log(`Table ${tableId} created with schema.`);
    }

    // Ensure OTP table exists
    const [tablesOtp] = await dataset.getTables();
    const otpExists = tablesOtp.some(t => t.id === 'otp_codes');
    if (!otpExists) {
      const otpSchema = [
        { name: 'email', type: 'STRING', mode: 'REQUIRED' },
        { name: 'code', type: 'STRING', mode: 'REQUIRED' },
        { name: 'expires_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
        { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
        { name: 'used', type: 'BOOL', mode: 'REQUIRED' },
        { name: 'attempts', type: 'INTEGER', mode: 'REQUIRED' }
      ];
      await dataset.createTable('otp_codes', { schema: otpSchema });
      console.log('Table otp_codes created with schema.');
    }

    const donationTableId = process.env.BQ_DONATION_TABLE_ID || 'donation_events';
    const [tablesDonation] = await dataset.getTables();
    const donationExists = tablesDonation.some(t => t.id === donationTableId);
    if (!donationExists) {
      const donationSchema = [
        { name: 'id', type: 'STRING', mode: 'REQUIRED' },
        { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
        { name: 'submission_id', type: 'STRING', mode: 'NULLABLE' },
        { name: 'email', type: 'STRING', mode: 'NULLABLE' },
        { name: 'event_type', type: 'STRING', mode: 'REQUIRED' },
        { name: 'donation_url', type: 'STRING', mode: 'NULLABLE' },
        { name: 'ip', type: 'STRING', mode: 'NULLABLE' },
        { name: 'user_agent', type: 'STRING', mode: 'NULLABLE' },
        { name: 'metadata', type: 'JSON', mode: 'NULLABLE' }
      ];
      await dataset.createTable(donationTableId, { schema: donationSchema });
      console.log(`Table ${donationTableId} created with schema.`);
    }
    await ensureAdminTables();
  } catch (error) {
    console.error('Error initializing BigQuery:', error);
  }
}

// Initialize BigQuery on startup (let ADC provide credentials on Cloud Run)
if (process.env.BQ_DISABLE_INIT === 'true' || (!process.env.GCP_PROJECT_ID && !process.env.GOOGLE_APPLICATION_CREDENTIALS)) {
  console.warn('BigQuery initialization skipped: no credentials configured.');
} else {
  initializeBigQuery();
}

// API Routes

function safeTokenEqual(provided, expected) {
  const providedBuffer = Buffer.from(String(provided || ''));
  const expectedBuffer = Buffer.from(String(expected || ''));
  if (providedBuffer.length !== expectedBuffer.length || expectedBuffer.length === 0) return false;
  return crypto.timingSafeEqual(providedBuffer, expectedBuffer);
}

function getAdminToken(req) {
  const auth = req.get('authorization') || '';
  if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
  return req.get('x-admin-token') || '';
}

async function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_API_TOKEN || process.env.ADMIN_TOKEN || '';
  const token = getAdminToken(req);
  if (expected && safeTokenEqual(token, expected)) {
    req.admin = { email: req.get('x-admin-user') || 'legacy-token', role: 'super_admin', legacy: true };
    return next();
  }
  try {
    const session = verifySessionToken(token);
    if (!session) return res.status(401).json({ error: 'Unauthorized' });
    req.admin = session;
    return next();
  } catch (_) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

function requireSuperAdmin(req, res, next) {
  if (req.admin?.role !== 'super_admin' && !req.admin?.legacy) {
    return res.status(403).json({ error: 'Super admin access is required.' });
  }
  next();
}

function adminActor(req) {
  return req.admin?.email || req.get('x-admin-user') || 'admin';
}

function sendAdminError(res, error) {
  const status = error.statusCode || 500;
  if (status >= 500) console.error('Admin PDF config error:', error);
  res.status(status).json({ error: error.message || 'Admin PDF update failed' });
}

function getDatasetId() {
  return process.env.BQ_DATASET_ID || 'bcc_portal';
}

function getDonationTableId() {
  return process.env.BQ_DONATION_TABLE_ID || 'donation_events';
}

function getSurveyTableId() {
  return process.env.BQ_TABLE_ID || 'survey_responses';
}

function tableRef(datasetId, tableId) {
  return `\`${datasetId.replace(/[^a-zA-Z0-9_]/g, '')}.${tableId.replace(/[^a-zA-Z0-9_]/g, '')}\``;
}

async function insertDonationEvent(req, payload = {}) {
  const allowedEvents = new Set(['shown', 'clicked', 'dismissed', 'contribution_reported']);
  const eventType = String(payload.eventType || '').trim();
  if (!allowedEvents.has(eventType)) {
    const err = new Error('Unsupported donation event type.');
    err.statusCode = 400;
    throw err;
  }

  const row = {
    id: uuidv4(),
    created_at: new Date().toISOString(),
    submission_id: payload.submissionId || null,
    email: payload.email || null,
    event_type: eventType,
    donation_url: payload.donationUrl || 'https://breastcancer.ca/ways-to-give/',
    ip: req.ip || null,
    user_agent: req.get('user-agent') || null,
    metadata: JSON.stringify(payload.metadata || {})
  };

  await bigquery
    .dataset(getDatasetId())
    .table(getDonationTableId())
    .insert([row], { ignoreUnknownValues: true });

  return row;
}

async function listDonationEvents(limit = 200) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 1000);
  try {
    const [rows] = await bigquery.query({
      query: `
        SELECT id, created_at AS createdAt, submission_id AS submissionId, email, event_type AS eventType,
               donation_url AS donationUrl, ip, user_agent AS userAgent, metadata
        FROM ${tableRef(getDatasetId(), getDonationTableId())}
        ORDER BY created_at DESC
        LIMIT @limit
      `,
      params: { limit: safeLimit }
    });
    return rows;
  } catch (error) {
    console.warn('Donation events query skipped:', error.message || error);
    return [];
  }
}

async function donationSummary() {
  let rows = [];
  try {
    [rows] = await bigquery.query({
      query: `
        SELECT event_type AS eventType,
               COUNT(*) AS events,
               COUNT(DISTINCT submission_id) AS submissions,
               COUNT(DISTINCT email) AS people
        FROM ${tableRef(getDatasetId(), getDonationTableId())}
        GROUP BY event_type
      `
    });
  } catch (error) {
    console.warn('Donation summary query skipped:', error.message || error);
  }
  const byType = Object.fromEntries(rows.map((row) => [row.eventType, {
    events: Number(row.events || 0),
    submissions: Number(row.submissions || 0),
    people: Number(row.people || 0)
  }]));
  return {
    shown: byType.shown || { events: 0, submissions: 0, people: 0 },
    clicked: byType.clicked || { events: 0, submissions: 0, people: 0 },
    dismissed: byType.dismissed || { events: 0, submissions: 0, people: 0 },
    contribution_reported: byType.contribution_reported || { events: 0, submissions: 0, people: 0 },
    clickThroughRate: byType.shown?.events ? Number(((byType.clicked?.events || 0) / byType.shown.events * 100).toFixed(1)) : 0,
    reportedContributionRate: byType.clicked?.events ? Number(((byType.contribution_reported?.events || 0) / byType.clicked.events * 100).toFixed(1)) : 0
  };
}

async function surveySubmissionSummary() {
  const base = {
    total: 0,
    today: 0,
    people: 0,
    byStage: [],
    byPackage: [],
    byLanguage: []
  };

  try {
    const [totals] = await bigquery.query({
      query: `
        SELECT COUNT(*) AS total,
               COUNTIF(DATE(timestamp) = CURRENT_DATE()) AS today,
               COUNT(DISTINCT email) AS people
        FROM ${tableRef(getDatasetId(), getSurveyTableId())}
      `
    });
    if (totals[0]) {
      base.total = Number(totals[0].total || 0);
      base.today = Number(totals[0].today || 0);
      base.people = Number(totals[0].people || 0);
    }

    const [byStage] = await bigquery.query({
      query: `
        SELECT COALESCE(selected_stage, 'Unknown') AS stage, COUNT(*) AS count
        FROM ${tableRef(getDatasetId(), getSurveyTableId())}
        GROUP BY stage
        ORDER BY count DESC, stage
      `
    });
    base.byStage = byStage.map((row) => ({ stage: row.stage, count: Number(row.count || 0) }));

    const [byPackage] = await bigquery.query({
      query: `
        SELECT packageId, COUNT(*) AS count
        FROM ${tableRef(getDatasetId(), getSurveyTableId())}, UNNEST(treatment_packages) AS packageId
        GROUP BY packageId
        ORDER BY count DESC, packageId
        LIMIT 50
      `
    });
    base.byPackage = byPackage.map((row) => ({ packageId: row.packageId, count: Number(row.count || 0) }));

    const [byLanguage] = await bigquery.query({
      query: `
        SELECT COALESCE(language, 'Unknown') AS language, COUNT(*) AS count
        FROM ${tableRef(getDatasetId(), getSurveyTableId())}
        GROUP BY language
        ORDER BY count DESC, language
      `
    });
    base.byLanguage = byLanguage.map((row) => ({ language: row.language, count: Number(row.count || 0) }));
  } catch (error) {
    console.warn('Survey summary query skipped:', error.message || error);
  }

  return base;
}

async function listSurveySubmissions(limit = 200) {
  const safeLimit = Math.min(Math.max(parseInt(limit, 10) || 200, 1), 1000);
  try {
    const [rows] = await bigquery.query({
      query: `
        SELECT id,
               timestamp,
               language,
               email,
               age,
               gender,
               country,
               province,
               selected_stage AS selectedStage,
               calculated_stage AS calculatedStage,
               treatment_packages AS packages,
               pdf_url AS pdfUrl,
               raw_responses AS rawResponses
        FROM ${tableRef(getDatasetId(), getSurveyTableId())}
        ORDER BY timestamp DESC
        LIMIT @limit
      `,
      params: { limit: safeLimit }
    });
    return rows.map((row) => ({
      id: row.id,
      timestamp: row.timestamp?.value || row.timestamp,
      language: row.language || '',
      email: row.email || '',
      age: row.age || null,
      gender: row.gender || '',
      country: row.country || '',
      province: row.province || '',
      selectedStage: row.selectedStage || '',
      calculatedStage: row.calculatedStage || '',
      packages: row.packages || [],
      pdfUrl: row.pdfUrl || '',
      rawResponses: row.rawResponses || null
    }));
  } catch (error) {
    console.warn('Survey submissions query skipped:', error.message || error);
    return [];
  }
}

// Get translations
app.get('/api/translations/:lang', (req, res) => {
  const lang = languageKey(req.params.lang);
  res.json(translations[lang] || translations.en);
});

app.get('/api/app-config/:lang', async (req, res) => {
  const lang = languageKey(req.params.lang);
  const t = translations[lang] || translations.en;
  try {
    const config = await loadAppConfig(t);
    res.json({
      survey: { questions: localizeSurveyDefinition(config.survey.questions || buildDefaultSurveyDefinition(t), lang) },
      branching: config.branching || {},
      settings: config.settings || {}
    });
  } catch (error) {
    console.error('App config load error:', error);
    res.json({
      survey: { questions: localizeSurveyDefinition(buildDefaultSurveyDefinition(t), lang) },
      branching: {},
      settings: {}
    });
  }
});

app.post('/api/admin/auth/bootstrap', requireAdmin, async (req, res) => {
  try {
    const existing = await countAdmins();
    if (existing > 0 && !req.admin?.legacy) {
      return res.status(403).json({ error: 'Bootstrap is only available before admins exist or with the legacy admin token.' });
    }
    const { email, password, name = 'Primary Admin' } = req.body || {};
    const user = await createAdminUser({
      email,
      password,
      name,
      role: 'super_admin',
      actorEmail: adminActor(req),
      ip: req.ip
    });
    res.json({ success: true, user });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    res.json(await authenticateAdmin(email, password, req.ip));
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/auth/me', requireAdmin, async (req, res) => {
  res.json({ user: req.admin });
});

app.post('/api/admin/auth/forgot-password', async (req, res) => {
  try {
    const { email } = req.body || {};
    const reset = await createPasswordReset(email, req.ip);
    if (reset.token) {
      const origin = req.get('origin') || process.env.FRONTEND_URL || 'https://connect-frontend-820551327432.northamerica-northeast2.run.app';
      const resetUrl = `${origin.replace(/\/$/, '')}/admin?resetToken=${encodeURIComponent(reset.token)}`;
      try {
        await transporter.sendMail({
          from: mailFrom(process.env.ADMIN_EMAIL_FROM_NAME || 'BCC CONNECT'),
          replyTo: mailReplyTo(),
          to: reset.email,
          subject: 'Reset your BCC CONNECT admin password',
          text: `Use this link to reset your admin password. It expires in 30 minutes.\n\n${resetUrl}`
        });
      } catch (mailError) {
        console.error('Admin password reset email error:', mailError);
      }
    }
    res.json({ success: true, message: 'If the email is an active admin, a reset link has been sent.' });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/auth/reset-password', async (req, res) => {
  try {
    const { token, password } = req.body || {};
    await completePasswordReset(token, password, req.ip);
    res.json({ success: true });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/auth/change-password', requireAdmin, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    await changeOwnPassword(adminActor(req), currentPassword, newPassword, req.ip);
    res.json({ success: true });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/users', requireAdmin, requireSuperAdmin, async (req, res) => {
  try {
    res.json({ users: await listAdminUsers() });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/users', requireAdmin, requireSuperAdmin, async (req, res) => {
  try {
    const user = await createAdminUser({
      ...req.body,
      actorEmail: adminActor(req),
      ip: req.ip
    });
    res.json({ success: true, user, users: await listAdminUsers() });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.put('/api/admin/users/:id', requireAdmin, requireSuperAdmin, async (req, res) => {
  try {
    res.json({ users: await updateAdminUser(req.params.id, req.body || {}, adminActor(req), req.ip) });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/users/password', requireAdmin, requireSuperAdmin, async (req, res) => {
  try {
    const { email, password } = req.body || {};
    await setPasswordByEmail(email, password, adminActor(req), req.ip);
    res.json({ success: true });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/logs', requireAdmin, async (req, res) => {
  try {
    res.json({ logs: await listAuditLogs(req.query.limit || 200) });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/donation-summary', requireAdmin, async (req, res) => {
  try {
    res.json(await donationSummary());
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/donation-events', requireAdmin, async (req, res) => {
  try {
    res.json({ events: await listDonationEvents(req.query.limit || 200) });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/submission-summary', requireAdmin, async (req, res) => {
  try {
    res.json(await surveySubmissionSummary());
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/submissions', requireAdmin, async (req, res) => {
  try {
    res.json({ submissions: await listSurveySubmissions(req.query.limit || 200) });
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.get('/api/admin/app-config', requireAdmin, async (req, res) => {
  try {
    res.json(await loadAppConfig(translations.en, { force: true }));
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.put('/api/admin/app-config', requireAdmin, async (req, res) => {
  try {
    const config = await saveAppConfig(req.body || {}, adminActor(req), translations.en);
    await logAdminAction({
      actorEmail: adminActor(req),
      action: 'admin.app_config.save',
      target: 'app-config',
      detail: {
        questions: config.survey?.questions?.length || 0,
        medicalLogicMode: config.medicalLogic?.mode || 'compiled'
      },
      ip: req.ip
    });
    res.json(config);
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/app-config/reset', requireAdmin, requireSuperAdmin, async (req, res) => {
  try {
    const config = await resetAppConfig(adminActor(req), translations.en);
    await logAdminAction({ actorEmail: adminActor(req), action: 'admin.app_config.reset', target: 'app-config', ip: req.ip });
    res.json(config);
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/app-config/preview-allocation', requireAdmin, async (req, res) => {
  try {
    const input = req.body || {};
    const compiled = allocateFromCanonicalAnswers(input);
    const configured = await allocateWithConfiguredLogic(input, compiled, translations.en);
    res.json(applyPdfUrlMap(configured, await getActivePdfUrlMap()));
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/donation/events', async (req, res) => {
  try {
    const event = await insertDonationEvent(req, req.body || {});
    res.json({ success: true, id: event.id });
  } catch (error) {
    const status = error.statusCode || 500;
    if (status >= 500) console.error('Donation event error:', error);
    res.status(status).json({ error: error.message || 'Unable to record donation event.' });
  }
});

// Get survey definition
app.get('/api/survey/:lang', async (req, res) => {
  const lang = languageKey(req.params.lang);
  const t = translations[lang] || translations.en;
  try {
    const config = await loadAppConfig(t);
    res.json(localizeSurveyDefinition(config.survey.questions || buildDefaultSurveyDefinition(t), lang));
  } catch (error) {
    console.error('App config load error:', error);
    res.json(localizeSurveyDefinition(buildDefaultSurveyDefinition(t), lang));
  }
});

app.get('/api/admin/pdf-map', requireAdmin, async (req, res) => {
  try {
    res.json(await listPdfMappings());
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.put('/api/admin/pdf-map/:useCaseId', requireAdmin, async (req, res) => {
  try {
    const { url, lang } = req.body || {};
    res.json(await setPdfUrl(req.params.useCaseId, url, adminActor(req), lang));
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/pdf-map/:useCaseId/reset', requireAdmin, async (req, res) => {
  try {
    res.json(await resetPdfUrl(req.params.useCaseId, adminActor(req), req.body?.lang || req.query?.lang));
  } catch (error) {
    sendAdminError(res, error);
  }
});

app.post('/api/admin/pdf-map/:useCaseId/upload', requireAdmin, adminPdfUpload.single('pdf'), async (req, res) => {
  try {
    res.json(await uploadPdfForUseCase(req.params.useCaseId, req.file, adminActor(req), req.body?.lang || req.query?.lang));
  } catch (error) {
    sendAdminError(res, error);
  }
});

// Process PDF upload with Document AI
app.post('/api/upload', upload.array('files', 10), async (req, res) => {
  const lang = languageKey(req.body?.lang);
  const t = translations[lang] || translations.en;

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: t.no_files_uploaded });
    }

    const projectId = await getProjectIdSafe();
    const processorId = process.env.DOCAI_PROCESSOR_ID;
    const docai = (processorId && projectId)
      ? {
          client: documentAI,
          name: `projects/${projectId}/locations/${process.env.DOCAI_LOCATION || 'us'}/processors/${processorId}`,
          maxPages: parseInt(process.env.DOCAI_MAX_PAGES || '15', 10)
        }
      : null;
    if (!docai) console.warn('Document AI not configured: scanned PDFs and images cannot be read; PDF text layers still work.');

    const bucketName = process.env.GCS_BUCKET || 'bcc-documentai-pdfs';
    const archive = process.env.GCS_ARCHIVE_UPLOADS !== 'false';

    // 1. Read every file (OCR / text layer), extract, optionally AI-check
    const reports = [];
    const files = [];
    for (const file of req.files) {
      const info = { name: file.originalname, size: file.size, mimeType: file.mimetype, status: 'ok', warnings: [] };
      if (!isMimeAllowed(file.mimetype, file.originalname)) {
        info.status = 'unsupported';
        info.warnings.push(`Unsupported file type (${file.mimetype}). Please upload a PDF, PNG, JPEG or TIFF.`);
        files.push(info);
        continue;
      }
      if (archive) {
        try {
          await storage.bucket(bucketName).file(`reports/${Date.now()}_${file.originalname}`).save(file.buffer, { metadata: { contentType: file.mimetype } });
        } catch (e) {
          console.warn('Upload archive skipped:', e.message || e);
        }
      }

      const doc = await getDocumentText(file.buffer, file.mimetype, file.originalname, { docai });
      info.pages = doc.pages;
      info.textSource = doc.source;
      if (doc.warning) info.warnings.push(doc.warning);
      if (!doc.text || doc.text.trim().length < 20) {
        info.status = 'unreadable';
        files.push(info);
        continue;
      }

      let report = extractReportDetails(doc.text, { lang: 'en' });
      const llm = await llmExtract(doc.text);
      if (llm) report = reconcile(report, llm);
      report.file = file.originalname;
      info.reportType = report.reportType;
      info.isBreastReport = report.isBreastReport;
      info.fieldsFound = Object.entries(report.fields).filter(([, f]) => f && f.value).map(([k]) => k);
      info.llm = !!report.llm;
      if (!report.isBreastReport) info.status = 'not-breast-report';
      reports.push(report);
      files.push(info);
    }

    // 2. Merge documents (addendum resolves HER2, genetics supplies BRCA, metastasis wins on stage)
    const merged = mergeReports(reports, 'en');
    const mergedData = toProductionData(merged);
    const combinedData = {};
    for (const k of ['province', 'country', 'age', 'stage', 'cancerType', 'lymphNodes', 'laterality', 'ERPR', 'HER2', 'luminal', 'BRCA', 'PIK3CA', 'ESR1', 'PDL1', 'MSI', 'Ki67', 'PTEN', 'AKT1']) {
      const val = mergedData[k];
      combinedData[k] = val && val !== t.not_available && val !== translations.en.not_available ? val : '';
    }

    // 3. Provenance for the UI: 'report' (rules), 'ai' (model filled a gap), 'default' (not mentioned)
    const origins = {};
    const FIELD_FOR = { age: 'age', province: 'province', country: 'country', stage: 'stage', cancerType: 'histology', lymphNodes: 'lymphNodes', laterality: 'laterality', HER2: 'HER2', luminal: 'luminal', BRCA: 'BRCA', PIK3CA: 'PIK3CA', ESR1: 'ESR1', PDL1: 'PDL1', MSI: 'MSI', Ki67: 'Ki67', PTEN: 'PTEN', AKT1: 'AKT1' };
    for (const [k, fk] of Object.entries(FIELD_FOR)) {
      const f = merged.fields[fk];
      if (combinedData[k] && f && f.value) origins[k] = f.source === 'llm' ? 'ai' : 'report';
    }
    if (combinedData.ERPR) origins.ERPR = (merged.fields.ER && merged.fields.ER.source === 'llm') || (merged.fields.PR && merged.fields.PR.source === 'llm') ? 'ai' : 'report';

    // Metastatic disease: any document with non-negated distant metastasis makes the
    // merged stage "Stage IV" (merge.js) and contributes sites for the "spread" question.
    const metastatic = {
      isMetastatic: !!(merged.stage && merged.stage.isMetastatic),
      sites: Array.isArray(mergedData.spread) ? mergedData.spread : [],
      evidence: (merged.stage && merged.stage.metastasisEvidence) || [],
      siteEvidence: (merged.stage && merged.stage.metastaticSiteEvidence) || {},
      files: (merged.stage && merged.stage.metastaticFiles) || []
    };
    combinedData.spread = metastatic.sites;
    if (metastatic.sites.length) origins.spread = 'report';

    // 4. Default biomarkers to valid option labels only when a readable pathology-type
    //    report was processed. Imaging and lab reports never carry receptor results, so an
    //    imaging-only upload must not overwrite answers with "I don't know" / "Not tested".
    const processedCount = reports.filter(r => r.isBreastReport).length;
    const defaultsEligible = reports.some(r => r.isBreastReport && r.reportType !== 'imaging' && r.reportType !== 'lab');
    if (defaultsEligible) {
      const biomarkerDefaults = {
        ERPR: "I don't know",
        HER2: "I don't know",
        luminal: t.not_tested,
        BRCA: 'Not tested for this genetic or genomic mutation',
        PIK3CA: 'Not tested for this genomic mutation',
        ESR1: 'Not tested for this genomic mutation',
        PDL1: 'Not tested for this genomic mutation',
        MSI: t.not_tested,
        Ki67: t.not_tested,
        PTEN: t.not_tested,
        AKT1: t.not_tested
      };
      for (const [k, fallback] of Object.entries(biomarkerDefaults)) {
        if (!combinedData[k] || String(combinedData[k]).trim() === '') {
          const pending = (k === 'ERPR' && ((merged.fields.ER && merged.fields.ER.pending) || (merged.fields.PR && merged.fields.PR.pending)))
            || (merged.fields[FIELD_FOR[k]] && merged.fields[FIELD_FOR[k]].pending);
          combinedData[k] = fallback;
          origins[k] = pending ? 'pending' : 'default';
        }
      }
    }

    const evidence = {};
    for (const [k, fk] of Object.entries({ ...FIELD_FOR, ER: 'ER', PR: 'PR' })) {
      const f = merged.fields[fk];
      if (f && f.value) evidence[k] = { value: f.value, confidence: f.confidence || '', detail: f.detail || '', evidence: f.evidence || '', source: f.source || '', file: f.file || '' };
    }

    res.json({
      success: true,
      data: combinedData,
      details: {
        origins,
        evidence,
        stage: merged.stage ? { label: merged.stage.label, detail: merged.stage.detail, method: merged.stage.method, confidence: merged.stage.confidence, isMetastatic: merged.stage.isMetastatic } : null,
        metastatic,
        warnings: merged.warnings,
        files,
        readable: processedCount > 0,
        llmUsed: reports.some(r => r.llm)
      }
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: t.upload_error });
  }
});

// Submit survey
app.post('/api/submit', async (req, res) => {
  const { extracted, answers, lang = 'en', lobularPdfName, biomarkers } = req.body;
  const langKey = languageKey(lang);
  const t = translations[langKey] || translations.en;

  try {
    // Generate unique ID
    const responseId = uuidv4();

    // Determine stages
    const calculatedStage = calculateStageFromBiomarkers(extracted);
    const userStage = answers.stage || calculatedStage;

    const allocationInput = buildCanonicalAnswersFromSurvey({ answers, extracted, biomarkers });
    const compiledAllocation = allocateFromCanonicalAnswers(allocationInput);
    const configuredAllocation = await allocateWithConfiguredLogic(allocationInput, compiledAllocation, t);
    const allocation = applyPdfUrlMap(configuredAllocation, await getActivePdfUrlMap());
    const packages = allocation.packageIds;
    const pdfUrls = allocation.pdfUrls;
    const localizedDownloads = await localizedDownloadPayload(allocation, pdfUrls, langKey, await getActivePdfUrlMapFr());
    const activePdfUrls = localizedDownloads.downloadUrls;
    const activePdfUrl = localizedDownloads.downloadUrl;
    const selectedPdfName = packages.join('; ');
    const diagnosisDisplayByLanguage = {
      en: buildDiagnosisDisplay(userStage, answers, 'en'),
      fr: buildDiagnosisDisplay(userStage, answers, 'fr')
    };
    const diagnosisDisplay = diagnosisDisplayByLanguage[langKey] || diagnosisDisplayByLanguage.en;
    const patientFacingPackagesByLanguage = {
      en: patientPackageLabels(packages, 'en'),
      fr: patientPackageLabels(packages, 'fr')
    };
    const patientFacingPackages = patientFacingPackagesByLanguage[langKey] || patientFacingPackagesByLanguage.en;

    // Generate AI summary. The helper returns a deterministic fallback if the
    // Gemini API is unavailable so the response/email never lose the summary.
    const summaryPairs = await Promise.all(['en', 'fr'].map(async (summaryLang) => [
      summaryLang,
      await generateGeminiSummary(
        userStage,
        answers,
        packages,
        summaryLang,
        diagnosisDisplayByLanguage[summaryLang],
        patientFacingPackagesByLanguage[summaryLang]
      )
    ]));
    const summaryByLanguage = Object.fromEntries(summaryPairs);
    const aiSummary = summaryByLanguage[langKey] || summaryByLanguage.en;
    
    // Save to BigQuery
    const datasetId = process.env.BQ_DATASET_ID || 'bcc_portal';
    const tableId = process.env.BQ_TABLE_ID || 'survey_responses';
    
    const row = {
      id: responseId,
      timestamp: new Date().toISOString(),
      language: langKey,
      email: answers.email || null,
      age: parseInt(answers.age) || null,
      gender: answers.gender || null,
      country: answers.country || null,
      province: answers.province || null,
      year_diagnosis: parseInt(answers.year) || null,
      selected_stage: userStage,
      calculated_stage: normalizeStage(userStage) || userStage || calculatedStage,
      lymph_nodes: answers.lymphNodes || null,
      laterality: answers.laterality || null,
      dense_breasts: answers.denseBreasts || null,
      erpr_status: answers.ERPR || null,
      her2_status: answers.HER2 || null,
      luminal_subtype: answers.luminal || null,
      brca_status: answers.BRCA || null,
      pik3ca_status: answers.PIK3CA || null,
      esr1_status: answers.ESR1 || null,
      pdl1_status: answers.PDL1 || null,
      msi_status: answers.MSI || null,
      ki67_status: answers.Ki67 || null,
      pten_status: answers.PTEN || null,
      akt1_status: answers.AKT1 || null,
      spread_locations: Array.isArray(answers.spread) ? answers.spread : [],
      treatment_packages: packages,
      pdf_url: activePdfUrl || null,
      lobular_pdf_name: lobularPdfName || null,
      selected_pdf_name: selectedPdfName || null,
      ai_summary: aiSummary || null,
      extracted_data: JSON.stringify(extracted),
      raw_responses: JSON.stringify(answers)
    };
    
    try {
      await bigquery
        .dataset(datasetId)
        .table(tableId)
        .insert([row], { ignoreUnknownValues: true });
    } catch (e) {
      console.warn('BigQuery insert skipped:', e.message || e);
    }
    
    // Send email if provided. Delivery issues should not block the on-screen PDF response.
    if (answers.email) {
      try {
        await sendEmail(answers.email, userStage, packages, activePdfUrls, aiSummary, langKey, diagnosisDisplay, patientFacingPackages);
      } catch (emailError) {
        console.error('Submission email send error:', emailError);
      }
    }
    
    res.json({
      success: true,
      data: {
        responseId,
        userStage,
        diagnosisDisplay,
        diagnosisDisplayByLanguage,
        calculatedStage: normalizeStage(userStage) || calculatedStage,
        packages: packages.join('; '),
        packageIds: packages,
        patientFacingPackages,
        patientFacingPackagesByLanguage,
        pdfUseCases: allocation.pdfKeys,
        selectedPdfName: selectedPdfName,
        downloadUrl: activePdfUrl,
        downloadUrls: activePdfUrls,
        downloadUrlsByLanguage: localizedDownloads.downloadUrlsByLanguage,
        pdfLanguageByLanguage: localizedDownloads.pdfLanguageByLanguage,
        missingLocalizedPdfKeys: localizedDownloads.missingLocalizedPdfKeys,
        geminiSummary: aiSummary,
        summaryByLanguage
      }
    });
  } catch (error) {
    console.error('Submit error:', error);
    res.status(500).json({ error: t.submission_failed });
  }
});

// OTP: send code
app.post('/api/otp/send', async (req, res) => {
  if (process.env.OTP_ENABLED === 'false') {
    return res.status(501).json({ error: 'OTP disabled' });
  }
  try {
    const rawEmail = (req.body && req.body.email) ? String(req.body.email) : '';
    const email = rawEmail.trim().toLowerCase();
    const lang = languageKey(req.body?.lang);
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return res.status(400).json({ error: 'Invalid email' });
    }

    const code = (Math.floor(100000 + Math.random() * 900000)).toString();
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    // Always store in memory to guarantee fallback on environments without BigQuery or multi-instance timing issues
    otpStore.set(email, { code, expiresAt, attempts: 0, used: false });

    try {
      const datasetId = process.env.BQ_DATASET_ID || 'bcc_portal';
      const otpRow = {
        email,
        code,
        expires_at: expiresAt.toISOString(),
        created_at: new Date().toISOString(),
        used: false,
        attempts: 0
      };
      await bigquery.dataset(datasetId).table('otp_codes').insert([otpRow]);
    } catch (e) {
      // ignore; memory fallback already set
    }

    try {
      const otpSubject = lang === 'fr'
        ? "Votre code d'accès unique (OTP)"
        : 'Your one time access code (OTP)';
      const otpText = lang === 'fr'
        ? `Veuillez utiliser ce code d'accès unique (OTP) pour accéder à votre compte Progress CONNECT lié à votre adresse courriel.\n\nCode OTP : ${code}\nCe code expire dans 10 minutes.`
        : `Please use this as your one time access code (OTP) to enter your account on Progress Connect Registry that is linked to your email address.\n\nOTP: ${code}\nThis code expires in 10 minutes.`;
      await transporter.sendMail({
        from: mailFrom(process.env.OTP_EMAIL_FROM_NAME || 'BCC CONNECT'),
        replyTo: mailReplyTo(),
        to: email,
        subject: otpSubject,
        text: otpText
      });
      return res.json({ success: true });
    } catch (mailErr) {
      console.error('OTP email send error:', mailErr);
      if (process.env.OTP_DEBUG === 'true') {
        return res.json({ success: true, debugCode: code });
      }
      return res.status(500).json({ error: 'Email delivery failed' });
    }
  } catch (err) {
    console.error('OTP send error:', err);
    res.status(500).json({ error: 'Failed to send code' });
  }
});

// OTP: verify code
app.post('/api/otp/verify', async (req, res) => {
  if (process.env.OTP_ENABLED === 'false') {
    return res.status(501).json({ error: 'OTP disabled' });
  }
  try {
    const rawEmail = (req.body && req.body.email) ? String(req.body.email) : '';
    const rawCode = (req.body && req.body.code) ? String(req.body.code) : '';
    const email = rawEmail.trim().toLowerCase();
    const code = rawCode.replace(/\s+/g, '');
    if (!email || !code) return res.status(400).json({ error: 'Missing email or code' });

    let bgReason = '';
    try {
      const datasetId = process.env.BQ_DATASET_ID || 'bcc_portal';
      const projectId = await getProjectIdSafe();
      if (projectId) {
        const tableFqn = `\`${projectId}.${datasetId}.otp_codes\``;
        const query = {
          query: `SELECT email, code, expires_at, used FROM ${tableFqn} WHERE email=@email ORDER BY created_at DESC LIMIT 1`,
          params: { email }
        };
        const [rows] = await bigquery.query(query);
        const match = rows && rows[0] ? rows[0] : null;
        if (match) {
          if (new Date(match.expires_at) < new Date()) {
            bgReason = 'Code expired';
          } else if (match.used) {
            bgReason = 'Code already used';
          } else if (String(match.code) === code) {
            await bigquery.query({
              query: `UPDATE ${tableFqn} SET used=true WHERE email=@email AND code=@code`,
              params: { email, code }
            });
            return res.json({ success: true });
          } else {
            bgReason = 'Invalid code';
          }
        }
      }
    } catch (e) {
      // ignore and fall back to memory store
    }

    const rec = otpStore.get(email);
    if (rec && !rec.used && rec.expiresAt >= new Date() && String(rec.code) === code) {
      rec.used = true;
      otpStore.set(email, rec);
      return res.json({ success: true });
    }

    // If we reach here, both BigQuery and memory verification failed
    const errorMsg = bgReason || (rec ? (rec.used ? 'Code already used' : (rec.expiresAt < new Date() ? 'Code expired' : 'Invalid code')) : 'No code found');
    return res.status(400).json({ error: errorMsg });
  } catch (err) {
    console.error('OTP verify error:', err);
    res.status(500).json({ error: 'Verification failed' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// PDF key -> GCS object name
function pdfKeyToObjectName(key) {
  if (!key) return '';
  const normalized = key
    .toLowerCase()
    .replace(/dcis\s*\/\s*stage\s*0/g, 'dcis-stage-0')
    .replace(/stage\s*iv\b/g, 'stage-iv')
    .replace(/stage\s*iii\b/g, 'stage-iii')
    .replace(/stage\s*ii\b/g, 'stage-ii')
    .replace(/stage\s*i\b/g, 'stage-i')
    .replace(/stage\s*0\b/g, 'stage-0')
    .replace(/er\+\s*\/\s*pr\+/g, 'erprplus')
    .replace(/er\s*\/\s*pr\+/g, 'erprplus')
    .replace(/er\+\s*\/\s*pr\s*\+/g, 'erprplus')
    .replace(/her[-\s]?2\s*\+/g, 'her2plus')
    .replace(/her[-\s]?2\s*low/g, 'her2-low')
    .replace(/brca\s*\+/g, 'brca-plus')
    .replace(/\s*\+\s*/g, 'plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return `${normalized}.pdf`;
}

function buildGcsPublicUrl(bucket, objectPath) {
  return `https://storage.googleapis.com/${bucket}/${objectPath}`;
}

async function fileExistsInGcs(bucketName, objectPath) {
  try {
    const [exists] = await storage.bucket(bucketName).file(objectPath).exists();
    return !!exists;
  } catch (_) {
    return false;
  }
}

async function resolvePdfUrl(userStage, extracted) {
  const bucketName = process.env.GCS_PDF_BUCKET;
  if (!bucketName) {
    return getPdfLink(userStage, extracted) || '';
  }

  const prefix = (process.env.GCS_PDF_PREFIX || '').replace(/^\/+|\/+$/g, '');
  const access = (process.env.GCS_PDF_ACCESS || 'public').toLowerCase(); // 'public' | 'signed'
  const ttlSeconds = parseInt(process.env.GCS_SIGNED_URL_TTL || '604800', 10); // default 7 days

  const key = getPdfKey(userStage, extracted);
  const candidateNames = [];

  const primary = pdfKeyToObjectName(key);
  if (primary) candidateNames.push(primary);

  // Base stage fallback, e.g., 'Stage II'
  const baseMatch = key && key.match(/^(dcis\s*\/\s*stage\s*0|stage\s*(?:0|i{1,3}|iv))/i);
  if (baseMatch) {
    const baseKey = baseMatch[1]
      .replace(/\s+/g, ' ')
      .replace(/dcis\s*\/\s*stage\s*0/i, 'DCIS / Stage 0')
      .replace(/stage\s*iv/i, 'Stage IV')
      .replace(/stage\s*iii/i, 'Stage III')
      .replace(/stage\s*ii/i, 'Stage II')
      .replace(/stage\s*i(?!v)/i, 'Stage I')
      .replace(/stage\s*0/i, 'Stage 0');
    const baseObj = pdfKeyToObjectName(baseKey);
    if (baseObj && baseObj !== primary) candidateNames.push(baseObj);
  }

  for (const name of candidateNames) {
    const objectPath = prefix ? `${prefix}/${name}` : name;
    const exists = await fileExistsInGcs(bucketName, objectPath);
    if (!exists) continue;

    if (access === 'signed') {
      try {
        const options = {
          version: 'v4',
          action: 'read',
          expires: Date.now() + ttlSeconds * 1000
        };
        const [url] = await storage.bucket(bucketName).file(objectPath).getSignedUrl(options);
        return url;
      } catch (e) {
        // Fall back to public URL if signing fails
        return buildGcsPublicUrl(bucketName, objectPath);
      }
    } else {
      return buildGcsPublicUrl(bucketName, objectPath);
    }
  }

  // If no object found, fall back to Drive mapping
  return getPdfLink(userStage, extracted) || '';
}

function summaryAnswers(answers = {}, lang = 'en') {
  const key = languageKey(lang);
  if (key !== 'fr') return answers;
  const mapped = {};
  Object.entries(answers || {}).forEach(([key, value]) => {
    mapped[key] = Array.isArray(value)
      ? value.map((item) => localizedAnswer(item, lang)).join(', ')
      : localizedAnswer(value, lang);
  });
  return mapped;
}

function extractGeminiText(data) {
  return data?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || '')
    .join('')
    .trim() || '';
}

async function callVertexGemini(model, requestBody) {
  const projectId = process.env.GCP_PROJECT_ID || await getProjectIdSafe();
  const location = process.env.GEMINI_VERTEX_LOCATION || 'global';
  if (!projectId) throw new Error('Missing GCP project for Vertex AI Gemini summary.');

  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse?.token;
  if (!token) throw new Error('Unable to obtain Google auth token for Vertex AI Gemini summary.');

  const url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${model}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Vertex Gemini API error: ${response.status} ${response.statusText} ${errorBody.slice(0, 400)}`);
  }

  return response.json();
}

async function callGenerativeLanguageGemini(model, requestBody) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Missing GEMINI_API_KEY.');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const response = await fetch(`${url}?key=${process.env.GEMINI_API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Gemini API key error: ${response.status} ${response.statusText} ${errorBody.slice(0, 400)}`);
  }

  return response.json();
}

// Gemini summary generation
async function generateGeminiSummary(userStage, answers, packages, lang = 'en', diagnosisDisplay = '', packageLabels = []) {
  const key = languageKey(lang);
  const t = translations[key] || translations.en;
  const langName = key === 'fr' ? 'Quebec French' : 'English';
  const fallbackSummary = buildPatientSummary(userStage, answers, key);
  const displayAnswers = summaryAnswers(answers, key);

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    const pathologyData = `
${t.gender_title}: ${displayAnswers.gender || t.not_specified}
${t.age_label}: ${displayAnswers.age || t.not_specified}
${t.country_label}: ${displayAnswers.country || t.not_specified}
${t.province_label}: ${displayAnswers.province || t.not_specified}

${t.selected_stage}: ${localizedAnswer(userStage, key) || t.not_specified}
Selected diagnosis: ${diagnosisDisplay || buildDiagnosisDisplay(userStage, answers, key) || t.not_specified}
Cancer cell type: ${displayAnswers.cancerType || t.not_specified}
${t.year_title}: ${displayAnswers.year || t.unknown}
${t.lymphNodes_title}: ${displayAnswers.lymphNodes || t.not_specified}
${t.laterality_title}: ${displayAnswers.laterality || t.not_specified}
${t.denseBreasts_title}: ${displayAnswers.denseBreasts || t.not_specified}

${t.ERPR_title}: ${displayAnswers.ERPR || t.not_tested}
${t.HER2_title}: ${displayAnswers.HER2 || t.not_tested}
${t.BRCA_title}: ${displayAnswers.BRCA || t.not_tested}
${t.PIK3CA_title}: ${displayAnswers.PIK3CA || t.not_tested}
${t.PDL1_title}: ${displayAnswers.PDL1 || t.not_tested}
${t.ESR1_title}: ${displayAnswers.ESR1 || t.not_tested}
${answers.spread ? `${t.spread_title}: ${Array.isArray(answers.spread) ? answers.spread.map((item) => localizedAnswer(item, key)).join(', ') : localizedAnswer(answers.spread || '', key)}` : ''}`;

    const prompt = `${t.summary_text}\n\n${t.bcc_package} ${(packageLabels.length ? packageLabels : patientPackageLabels(packages, key)).join(', ')}\n\n` +
                  `Generate a concise patient-facing summary in ${langName}. Use the structure below. Do not mention raw package IDs. Keep it informational and avoid treatment directives.\n\n` +
                  `Required content:\n` +
                  `- First line after "${key === 'fr' ? 'Selon les renseignements fournis :' : 'Based on the information provided:'}" must summarize age, laterality, cell type, and stage/diagnosis.\n` +
                  `- Include ER/PR, HER2, PD-L1, PIK3CA/PTEN/AKT, ESR1, BRCA1/2, lymph-node, and dense-breast status in plain language whenever supplied.\n` +
                  `- Return a complete response in plain text with no Markdown. Never stop mid-sentence.\n` +
                  `- End with this medical-advice sentence translated if needed: Information provided by the CONNECT portal does not substitute medical advice. Please discuss the description of your type of breast cancer diagnosis with your care team for personalized guidance and to understand the full treatment pathway and follow-up care.\n\n` +
                  pathologyData;

    const requestBody = {
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      safetySettings: [
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
      ],
      generationConfig: {
        temperature: 0.2,
        topP: 0.8,
        topK: 40,
        maxOutputTokens: 4096,
        thinkingConfig: { thinkingBudget: 0 }
      }
    };

    let data;
    try {
      data = await callVertexGemini(model, requestBody);
    } catch (vertexError) {
      console.error('Vertex Gemini API error:', vertexError.message || vertexError);
      if (process.env.GEMINI_API_KEY_FALLBACK_ENABLED === 'true') {
        data = await callGenerativeLanguageGemini(model, requestBody);
      } else {
        return fallbackSummary;
      }
    }

    const summary = extractGeminiText(data);
    const finishReason = data?.candidates?.[0]?.finishReason || '';
    if (isCompletePatientSummary(summary, answers, key, finishReason)) {
      return String(summary).trim();
    }

    console.warn('Gemini summary was incomplete; using the deterministic patient summary.', { finishReason });
    return fallbackSummary;
  } catch (error) {
    console.error('Gemini API error:', error);
    return fallbackSummary;
  }
}

// Send email function
async function sendEmail(email, userStage, packages, pdfUrls, summary, lang = 'en', diagnosisDisplay = '', packageLabels = []) {
  const key = languageKey(lang);
  const t = translations[key] || translations.en;
  const urls = Array.isArray(pdfUrls) ? pdfUrls.filter(Boolean) : [pdfUrls].filter(Boolean);
  const labels = Array.isArray(packageLabels) && packageLabels.length ? packageLabels : patientPackageLabels(packages, key);
  const packageText = labels.length ? labels.join('; ') : (packages || []).join(', ');
  const downloadText = urls.length
    ? urls.map((url, index) => `${t.download_btn}${urls.length > 1 ? ` ${index + 1}` : ''}: ${url}`).join('\n') + '\n\n'
    : '';
  
  try {
    const subject = `${t.email_subject} - ${localizedAnswer(userStage, key)}`;
    const body = `${t.hello}\n\n` +
                 `${t.email_sent}\n\n` +
                 `${t.selected_diagnosis_label || t.selected_stage} ${diagnosisDisplay || userStage}\n` +
                 `${t.bcc_package} ${packageText}\n\n` +
                 downloadText +
                 `${t.ai_summary}:\n${summary || t.no_summary}\n\n` +
                 `${t.important_note}\n${t.consult_doctor}\n\n` +
                 `${t.best_regards}\n${t.team_name}`;
    
    await transporter.sendMail({
      from: mailFrom(process.env.PACKAGE_EMAIL_FROM_NAME || 'BCC CONNECT'),
      replyTo: mailReplyTo(),
      to: email,
      subject: subject,
      text: body
    });
    
    console.log('Email sent successfully to:', email);
  } catch (error) {
    console.error('Email error:', error);
  }
}

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
