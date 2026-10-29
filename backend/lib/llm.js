'use strict';
/*
 * Optional second-opinion extraction with a Gemini model.
 *
 * Rules-based extraction always runs. When GEMINI_API_KEY is set (and
 * LLM_EXTRACTION is not "false"), the report text is also sent to Gemini
 * with a strict JSON schema. The two results are reconciled:
 *   - fields the rules could not fill are taken from the model (confidence "medium")
 *   - agreement raises confidence
 *   - disagreement keeps the rules value, lowers confidence and adds a warning
 * The model never overrides an explicit rules-based result.
 */

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const TIMEOUT_MS = parseInt(process.env.LLM_TIMEOUT_MS || '25000', 10);

const SCHEMA = {
  type: 'object',
  properties: {
    is_breast_cancer_report: { type: 'boolean' },
    report_type: { type: 'string', enum: ['pathology', 'genetics', 'clinical_note', 'imaging', 'lab', 'other'] },
    stage: { type: 'string', enum: ['0', 'I', 'II', 'III', 'IV', 'unknown'] },
    stage_detail: { type: 'string' },
    tnm: { type: 'string' },
    distant_metastasis: { type: 'string', enum: ['yes', 'no', 'unknown'] },
    metastatic_sites: { type: 'array', items: { type: 'string' } },
    histology: { type: 'string', enum: ['ductal', 'lobular', 'mixed', 'inflammatory', 'sarcoma', 'other', 'unknown'] },
    in_situ_only: { type: 'boolean' },
    er: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    pr: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    her2_ihc_score: { type: 'string', enum: ['0', '1+', '2+', '3+', 'unknown'] },
    her2_ish: { type: 'string', enum: ['amplified', 'not_amplified', 'pending', 'not_done', 'unknown'] },
    her2_final: { type: 'string', enum: ['positive', 'low', 'negative', 'equivocal', 'pending', 'unknown'] },
    ki67_percent: { type: 'number' },
    pdl1: { type: 'string', enum: ['high', 'low', 'pending', 'unknown'] },
    brca: { type: 'string', enum: ['BRCA1+', 'BRCA2+', 'Both', 'Negative', 'Not tested', 'pending', 'unknown'] },
    pik3ca: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    esr1: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    akt1: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    pten: { type: 'string', enum: ['positive', 'negative', 'pending', 'unknown'] },
    msi: { type: 'string', enum: ['high', 'low', 'pending', 'unknown'] },
    age_at_diagnosis: { type: 'integer' },
    laterality: { type: 'string', enum: ['Left', 'Right', 'Both', 'unknown'] },
    positive_lymph_nodes: { type: 'integer' },
    province_or_state: { type: 'string' },
    country: { type: 'string' },
    year_of_diagnosis: { type: 'integer' },
    evidence: { type: 'object', properties: { stage: { type: 'string' }, er: { type: 'string' }, pr: { type: 'string' }, her2: { type: 'string' }, brca: { type: 'string' }, histology: { type: 'string' } } }
  },
  required: ['is_breast_cancer_report', 'stage', 'er', 'pr', 'her2_final', 'histology', 'distant_metastasis']
};

const PROMPT = `You are extracting structured facts from a breast cancer pathology, genetics or oncology document for a patient information portal.
Read the document text and fill the JSON schema. Rules:
- Report only what the document states. Use "unknown" when a value is not stated. Use "pending" when the document says a test is pending, ordered, recommended or will follow.
- Stage: use the presenting AJCC stage group (0, I, II, III, IV). Non-negated distant metastasis (M1, bone/liver/lung/brain/pleural metastasis, "metastatic breast cancer") means stage IV. Metastatic carcinoma in axillary or sentinel lymph nodes is NOT distant metastasis. A prior stage from years ago is not the current stage if the document describes recurrence or metastasis.
- If no invasive carcinoma is present and only DCIS/LCIS is found, stage is "0" and in_situ_only is true.
- ER/PR positive means >=1% nuclear staining; "<1%" or "0%" is negative. HER2: IHC 3+ or ISH amplified = positive; IHC 2+ with ISH not amplified = low; IHC 1+ = low; IHC 0 = negative; IHC 2+ without an ISH result = equivocal.
- Ignore treatment recommendations, differential diagnoses and family history when deciding results.
- Age must be the patient's age (compute from date of birth and specimen date if needed); ignore ages in risk tables.
- Evidence fields: quote the exact short phrase (max 120 chars) that supports the value.
Document text:
`;

/**
 * Two transports, same request body:
 *   - Vertex AI (production): Application Default Credentials of the Cloud Run
 *     service account, GCP_PROJECT_ID + GEMINI_VERTEX_LOCATION (default "global").
 *     GOOGLE_OAUTH_ACCESS_TOKEN can supply a token for local checks.
 *   - Generative Language API: GEMINI_API_KEY.
 */
async function vertexAccessToken() {
  if (process.env.GOOGLE_OAUTH_ACCESS_TOKEN) return process.env.GOOGLE_OAUTH_ACCESS_TOKEN.trim();
  const { GoogleAuth } = require('google-auth-library');
  const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });
  const client = await auth.getClient();
  const tokenResponse = await client.getAccessToken();
  const token = typeof tokenResponse === 'string' ? tokenResponse : tokenResponse && tokenResponse.token;
  if (!token) throw new Error('no Google auth token available');
  return token;
}

async function callGemini(text, apiKey) {
  const body = {
    contents: [{ role: 'user', parts: [{ text: PROMPT + '\n"""\n' + text.slice(0, 60000) + '\n"""' }] }],
    generationConfig: { temperature: 0, responseMimeType: 'application/json', responseSchema: SCHEMA, maxOutputTokens: 2048 }
  };
  let url, headers = { 'Content-Type': 'application/json' };
  if (apiKey) {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  } else {
    const projectId = process.env.GCP_PROJECT_ID;
    if (!projectId) throw new Error('GCP_PROJECT_ID is required for Vertex AI extraction');
    const location = process.env.GEMINI_VERTEX_LOCATION || 'global';
    url = `https://aiplatform.googleapis.com/v1/projects/${projectId}/locations/${location}/publishers/google/models/${MODEL}:generateContent`;
    headers.Authorization = `Bearer ${await vertexAccessToken()}`;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = await res.json();
    const raw = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts[0] && data.candidates[0].content.parts[0].text;
    if (!raw) throw new Error('Gemini returned no content');
    return JSON.parse(raw);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Enabled when LLM_EXTRACTION=true (Vertex via ADC, or API key), or when
 * GEMINI_API_KEY is set and LLM_EXTRACTION is not "false".
 */
function llmEnabled() {
  const flag = String(process.env.LLM_EXTRACTION || '').toLowerCase();
  if (flag === 'false' || flag === '0' || flag === 'off') return false;
  if (flag === 'true' || flag === '1' || flag === 'on') return true;
  return !!process.env.GEMINI_API_KEY;
}

/** Ask the model; returns null on any failure (the caller keeps the rules result). */
async function llmExtract(text, opts = {}) {
  if (!llmEnabled() && !opts.call) return null;
  if (!text || text.trim().length < 40) return null;
  const apiKey = opts.apiKey || process.env.GEMINI_API_KEY || '';
  try {
    const caller = opts.call || callGemini;
    const out = await caller(text, apiKey);
    return out && typeof out === 'object' ? out : null;
  } catch (e) {
    console.warn('LLM extraction skipped:', e.message);
    return null;
  }
}

const STAGE_LABEL = { '0': 'DCIS / Stage 0', I: 'Stage I', II: 'Stage II', III: 'Stage III', IV: 'Stage IV' };
const HIST_LABEL = { ductal: 'Ductal', lobular: 'Lobular', mixed: 'Mixed', inflammatory: 'Inflammatory', sarcoma: 'Sarcoma' };

/**
 * Reconcile an LLM result into a rules-based extraction (mutates and returns it).
 */
function reconcile(extraction, llm) {
  if (!llm || !extraction || !extraction.fields) return extraction;
  const f = extraction.fields;
  const warnings = extraction.warnings || (extraction.warnings = []);
  const known = (v) => v && v !== 'unknown' && v !== 'pending';

  const apply = (key, llmValue, label = (v) => v, evidence = '') => {
    const cur = f[key] || (f[key] = { value: '', confidence: '', evidence: '', detail: '', source: '' });
    if (!known(llmValue)) return;
    const v = label(llmValue);
    if (!v) return;
    if (!cur.value) {
      if (cur.pending) return; // rules found an explicit "pending"; do not fill from the model
      f[key] = { ...cur, value: v, confidence: 'medium', evidence: evidence || cur.evidence || '', detail: (cur.detail ? cur.detail + '; ' : '') + 'from AI reading of the report', source: 'llm' };
    } else if (String(cur.value).toLowerCase() === String(v).toLowerCase()) {
      if (cur.confidence !== 'high') cur.confidence = cur.confidence === 'medium' ? 'high' : 'medium';
      cur.agreed = true;
    } else {
      cur.confidence = 'low';
      cur.conflictLlm = v;
      warnings.push(`${key}: the report reads "${cur.value}" by rules but "${v}" by AI; please confirm.`);
    }
  };

  const ev = llm.evidence || {};
  apply('stage', llm.stage, (v) => STAGE_LABEL[v] || '', ev.stage);
  apply('ER', llm.er, (v) => v, ev.er);
  apply('PR', llm.pr, (v) => v, ev.pr);
  apply('HER2', llm.her2_final === 'equivocal' ? 'unknown' : llm.her2_final, (v) => v, ev.her2);
  apply('histology', llm.histology, (v) => HIST_LABEL[v] || '', ev.histology);
  apply('BRCA', llm.brca, (v) => v, ev.brca);
  apply('PDL1', llm.pdl1);
  apply('PIK3CA', llm.pik3ca); apply('ESR1', llm.esr1); apply('AKT1', llm.akt1); apply('PTEN', llm.pten); apply('MSI', llm.msi);
  if (typeof llm.ki67_percent === 'number' && llm.ki67_percent >= 0 && llm.ki67_percent <= 100) apply('Ki67', llm.ki67_percent >= 20 ? 'high' : 'low');
  if (Number.isInteger(llm.age_at_diagnosis) && llm.age_at_diagnosis >= 15 && llm.age_at_diagnosis <= 110) apply('age', String(llm.age_at_diagnosis));
  apply('laterality', llm.laterality);
  if (Number.isInteger(llm.positive_lymph_nodes) && llm.positive_lymph_nodes >= 0) apply('lymphNodes', llm.positive_lymph_nodes === 0 ? '0 (none)' : llm.positive_lymph_nodes >= 4 ? '4+' : String(llm.positive_lymph_nodes));
  if (Number.isInteger(llm.year_of_diagnosis) && llm.year_of_diagnosis > 1950) apply('yearOfDiagnosis', String(llm.year_of_diagnosis));
  if (llm.province_or_state && /^[A-Z]{2}$/.test(llm.province_or_state)) apply('province', llm.province_or_state);
  if (llm.country && /canada|united states/i.test(llm.country)) apply('country', /canada/i.test(llm.country) ? 'Canada' : 'United States');

  // Stage IV safety net: model sees distant metastasis the rules missed
  if (llm.distant_metastasis === 'yes' && extraction.stage && !extraction.stage.isMetastatic && f.stage.value !== 'Stage IV') {
    warnings.push(`AI reading suggests distant metastasis (${(llm.metastatic_sites || []).join(', ') || 'site not stated'}), which would mean Stage IV; please confirm your stage.`);
    f.stage.confidence = 'low';
  }
  extraction.llm = { model: MODEL, applied: true };
  return extraction;
}

module.exports = { llmExtract, reconcile, llmEnabled, SCHEMA, MODEL };
