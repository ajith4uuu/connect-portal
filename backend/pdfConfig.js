const fs = require('fs');
const path = require('path');
const { Storage } = require('@google-cloud/storage');
const { DEFAULT_PDF_URL_MAP, DEFAULT_PDF_URL_MAP_FR, PDF_USE_CASES } = require('./allocation');

const storage = new Storage();
const localConfigPath = path.join(__dirname, 'data', 'pdf-url-map.json');
let cachedConfig = null;
let cachedAt = 0;

function getBucketName() {
  return process.env.GCS_PDF_BUCKET || process.env.PDF_CONFIG_BUCKET || 'bcc-connect-pdfs';
}

function getConfigObjectName() {
  return process.env.PDF_CONFIG_OBJECT || 'admin/pdf-url-map.json';
}

function getPdfPrefix() {
  return (process.env.GCS_PDF_PREFIX || 'con').replace(/^\/+|\/+$/g, '');
}

function emptyConfig() {
  return {
    version: 1,
    updatedAt: null,
    updatedBy: null,
    mappings: {}
  };
}

function canUseLocalFallback() {
  return process.env.NODE_ENV !== 'production' || process.env.PDF_CONFIG_LOCAL_FALLBACK === 'true';
}

function knownUseCaseIds() {
  return new Set(PDF_USE_CASES.map((useCase) => useCase.id));
}

function languageKey(lang = 'en') {
  return String(lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
}

function assertKnownUseCase(useCaseId) {
  if (!knownUseCaseIds().has(useCaseId)) {
    const err = new Error(`Unknown PDF use case: ${useCaseId}`);
    err.statusCode = 400;
    throw err;
  }
}

function normalizeConfig(raw) {
  const config = raw && typeof raw === 'object' ? raw : emptyConfig();
  return {
    version: 1,
    updatedAt: config.updatedAt || null,
    updatedBy: config.updatedBy || null,
    mappings: config.mappings && typeof config.mappings === 'object' ? config.mappings : {}
  };
}

async function readConfigFromGcs() {
  const file = storage.bucket(getBucketName()).file(getConfigObjectName());
  const [exists] = await file.exists();
  if (!exists) return emptyConfig();
  const [contents] = await file.download();
  return normalizeConfig(JSON.parse(contents.toString('utf8')));
}

function readConfigFromLocal() {
  if (!fs.existsSync(localConfigPath)) return emptyConfig();
  return normalizeConfig(JSON.parse(fs.readFileSync(localConfigPath, 'utf8')));
}

async function loadPdfConfig({ force = false } = {}) {
  const now = Date.now();
  if (!force && cachedConfig && now - cachedAt < 30000) {
    return cachedConfig;
  }

  try {
    cachedConfig = await readConfigFromGcs();
  } catch (error) {
    if (!canUseLocalFallback()) throw error;
    cachedConfig = readConfigFromLocal();
  }

  cachedAt = now;
  return cachedConfig;
}

async function savePdfConfig(config) {
  const normalized = normalizeConfig(config);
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

async function getActivePdfUrlMap() {
  const config = await loadPdfConfig();
  return Object.fromEntries(
    Object.entries(config.mappings || {})
      .filter(([, mapping]) => mapping && mapping.url)
      .map(([id, mapping]) => [id, mapping.url])
  );
}

async function getActivePdfUrlMapFr() {
  const config = await loadPdfConfig();
  return Object.fromEntries(
    Object.entries(config.mappings || {})
      .filter(([, mapping]) => mapping && (mapping.urlFr || mapping.frUrl))
      .map(([id, mapping]) => [id, mapping.urlFr || mapping.frUrl])
  );
}

async function listPdfMappings() {
  const config = await loadPdfConfig({ force: true });
  const useCases = PDF_USE_CASES.map((useCase) => {
    const mapping = config.mappings[useCase.id] || null;
    return {
      ...useCase,
      defaultUrl: DEFAULT_PDF_URL_MAP[useCase.id] || '',
      activeUrl: mapping?.url || DEFAULT_PDF_URL_MAP[useCase.id] || '',
      activeUrlFr: mapping?.urlFr || mapping?.frUrl || DEFAULT_PDF_URL_MAP_FR[useCase.id] || '',
      defaultUrlFr: DEFAULT_PDF_URL_MAP_FR[useCase.id] || '',
      source: mapping ? mapping.source || 'custom' : 'default',
      sourceFr: mapping?.urlFr || mapping?.frUrl ? mapping.sourceFr || mapping.source || 'custom_fr' : 'default',
      custom: !!mapping,
      customFr: !!(mapping?.urlFr || mapping?.frUrl),
      objectName: mapping?.objectName || null,
      objectNameFr: mapping?.objectNameFr || null,
      originalFilename: mapping?.originalFilename || null,
      originalFilenameFr: mapping?.originalFilenameFr || null,
      updatedAt: mapping?.updatedAt || null,
      updatedAtFr: mapping?.updatedAtFr || null,
      updatedBy: mapping?.updatedBy || null,
      updatedByFr: mapping?.updatedByFr || null
    };
  });

  return {
    bucket: getBucketName(),
    configObject: getConfigObjectName(),
    updatedAt: config.updatedAt,
    updatedBy: config.updatedBy,
    useCases
  };
}

function validateUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

function removeEmptyMapping(config, useCaseId) {
  const mapping = config.mappings[useCaseId];
  if (!mapping) return;
  const hasEnglish = !!mapping.url;
  const hasFrench = !!(mapping.urlFr || mapping.frUrl);
  if (!hasEnglish && !hasFrench) {
    delete config.mappings[useCaseId];
  }
}

async function setPdfUrl(useCaseId, url, updatedBy = 'admin', lang = 'en') {
  assertKnownUseCase(useCaseId);
  if (!validateUrl(url)) {
    const err = new Error('URL must be a valid http(s) URL.');
    err.statusCode = 400;
    throw err;
  }

  const config = await loadPdfConfig({ force: true });
  const now = new Date().toISOString();
  const mapping = config.mappings[useCaseId] || {};
  if (languageKey(lang) === 'fr') {
    config.mappings[useCaseId] = {
      ...mapping,
      urlFr: url,
      sourceFr: 'manual_url',
      updatedAtFr: now,
      updatedByFr: updatedBy
    };
  } else {
    config.mappings[useCaseId] = {
      ...mapping,
      url,
      source: 'manual_url',
      updatedAt: now,
      updatedBy
    };
  }
  config.updatedAt = now;
  config.updatedBy = updatedBy;
  await savePdfConfig(config);
  return listPdfMappings();
}

async function resetPdfUrl(useCaseId, updatedBy = 'admin', lang = 'en') {
  assertKnownUseCase(useCaseId);
  const config = await loadPdfConfig({ force: true });
  if (languageKey(lang) === 'fr') {
    if (config.mappings[useCaseId]) {
      delete config.mappings[useCaseId].urlFr;
      delete config.mappings[useCaseId].frUrl;
      delete config.mappings[useCaseId].sourceFr;
      delete config.mappings[useCaseId].objectNameFr;
      delete config.mappings[useCaseId].originalFilenameFr;
      delete config.mappings[useCaseId].updatedAtFr;
      delete config.mappings[useCaseId].updatedByFr;
      removeEmptyMapping(config, useCaseId);
    }
  } else {
    if (config.mappings[useCaseId]) {
      delete config.mappings[useCaseId].url;
      delete config.mappings[useCaseId].source;
      delete config.mappings[useCaseId].objectName;
      delete config.mappings[useCaseId].originalFilename;
      delete config.mappings[useCaseId].updatedAt;
      delete config.mappings[useCaseId].updatedBy;
      removeEmptyMapping(config, useCaseId);
    }
  }
  config.updatedAt = new Date().toISOString();
  config.updatedBy = updatedBy;
  await savePdfConfig(config);
  return listPdfMappings();
}

function safeFilename(value) {
  const parsed = path.parse(String(value || 'document.pdf'));
  const base = parsed.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'document';
  return `${base}.pdf`;
}

function publicUrlForObject(objectName) {
  return `https://storage.googleapis.com/${getBucketName()}/${objectName}`;
}

async function uploadPdfForUseCase(useCaseId, file, updatedBy = 'admin', lang = 'en') {
  assertKnownUseCase(useCaseId);
  if (!file) {
    const err = new Error('Missing PDF file.');
    err.statusCode = 400;
    throw err;
  }

  const original = file.originalname || 'document.pdf';
  const looksLikePdf = file.mimetype === 'application/pdf' || original.toLowerCase().endsWith('.pdf');
  if (!looksLikePdf) {
    const err = new Error('Only PDF files can be uploaded.');
    err.statusCode = 400;
    throw err;
  }

  const now = new Date().toISOString();
  const timestamp = now.replace(/[-:.TZ]/g, '').slice(0, 14);
  const key = languageKey(lang);
  const objectName = `${getPdfPrefix()}/admin/${useCaseId}/${key}/${timestamp}-${safeFilename(original)}`;

  await storage.bucket(getBucketName()).file(objectName).save(file.buffer, {
    resumable: false,
    metadata: {
      contentType: 'application/pdf',
      cacheControl: 'public, max-age=3600',
      metadata: {
        useCaseId,
        language: key,
        originalFilename: original,
        updatedBy
      }
    }
  });

  const config = await loadPdfConfig({ force: true });
  const mapping = config.mappings[useCaseId] || {};
  if (key === 'fr') {
    config.mappings[useCaseId] = {
      ...mapping,
      urlFr: publicUrlForObject(objectName),
      sourceFr: 'uploaded_pdf',
      objectNameFr: objectName,
      originalFilenameFr: original,
      updatedAtFr: now,
      updatedByFr: updatedBy
    };
  } else {
    config.mappings[useCaseId] = {
      ...mapping,
      url: publicUrlForObject(objectName),
      source: 'uploaded_pdf',
      objectName,
      originalFilename: original,
      updatedAt: now,
      updatedBy
    };
  }
  config.updatedAt = now;
  config.updatedBy = updatedBy;
  await savePdfConfig(config);
  return listPdfMappings();
}

module.exports = {
  getActivePdfUrlMap,
  getActivePdfUrlMapFr,
  listPdfMappings,
  resetPdfUrl,
  setPdfUrl,
  uploadPdfForUseCase
};
