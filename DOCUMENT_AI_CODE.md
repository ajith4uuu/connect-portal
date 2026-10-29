# CONNECT Document AI Code Guide

**Last verified:** August 20, 2026
**Production backend:** `connect-backend`
**Processor:** `bcc-proconnect` (`OCR_PROCESSOR`)
**Processor ID:** `e27fafeb89eed6ec`

## 1. Canonical Source Files

The live Document AI implementation is split across these files:

| Concern | Canonical source |
| --- | --- |
| Google clients and upload API | `backend/server.js` |
| Pathology text parsing | `backend/utils.js` |
| Frontend upload and prefill | `frontend/src/components/Survey.js` |
| French and English UI strings | `frontend/src/i18n.js` |
| Localized survey option labels | `backend/appConfig.js` |
| Extraction regression tests | `tests/test_document_extraction.js` |
| Cloud deployment variables | `cloudbuild.yaml` |
| Runtime access and operations | `DOCUMENT_AI_ACCESS_AND_OPERATIONS.md` |

This guide explains the implementation. The source files above remain the executable source of truth and should be edited directly when behavior changes.

## 2. Runtime Configuration

Production uses these values:

```dotenv
GCP_PROJECT_ID=cloudifyai-form-bq-looker
DOCAI_LOCATION=us
DOCAI_PROCESSOR_ID=e27fafeb89eed6ec
GCS_BUCKET=bcc-documentai-pdfs
```

The production frontend uses the main CONNECT backend:

```dotenv
REACT_APP_API_URL=https://connect-backend-7nemmwnhua-pd.a.run.app
REACT_APP_DOC_API_URL=
```

`REACT_APP_DOC_API_URL` must stay blank. The old `docai-backend` service contains obsolete behavior and is not the canonical extraction API.

## 3. Backend Client Initialization

The backend imports the Google Cloud clients in `backend/server.js`:

```js
const { DocumentProcessorServiceClient } = require('@google-cloud/documentai');
const { Storage } = require('@google-cloud/storage');

const storage = new Storage();
const documentAI = new DocumentProcessorServiceClient();
```

No username, password, or key is passed into these constructors. In Cloud Run, both clients use Application Default Credentials from the attached runtime service account:

```text
breastcancercanada@cloudifyai-form-bq-looker.iam.gserviceaccount.com
```

For local development, the same constructors use credentials created by:

```powershell
gcloud auth application-default login your-gcp-user@example.com
gcloud auth application-default set-quota-project cloudifyai-form-bq-looker
```

## 4. Upload API Contract

### Request

```http
POST /api/upload
Content-Type: multipart/form-data
```

Multipart fields:

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `files` | File[] | Yes | PDF, JPG, or PNG reports |
| `lang` | String | No | UI language such as `en`, `en-CA`, `fr`, or `fr-CA` |

Limits configured with Multer:

```js
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10
  }
});
```

### Success response

```json
{
  "success": true,
  "data": {
    "province": "",
    "age": "47",
    "stage": "Stage III",
    "cancerType": "Adenocarcinoma",
    "lymphNodes": "5 positive lymph nodes",
    "ERPR": "ER- and PR+",
    "HER2": "HER-2 Low (1+ or 2+)",
    "luminal": "",
    "BRCA": "BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)",
    "PIK3CA": "Not tested for this genomic mutation",
    "ESR1": "Not tested for this genomic mutation",
    "PDL1": "Not tested for this genomic mutation",
    "MSI": "Not tested",
    "Ki67": "Not tested",
    "PTEN": "Not tested",
    "AKT1": "Not tested"
  }
}
```

The API returns canonical English option values even when `lang=fr`. The frontend displays the matching French labels while retaining canonical values for allocation logic.

### Error responses

```json
{ "error": "No files uploaded" }
```

or:

```json
{ "error": "Error uploading report" }
```

The exact message is localized from `backend/translations.js`.

## 5. Backend Processing Code

The active route is `POST /api/upload` in `backend/server.js`.

### Step 1: Initialize the result shape

```js
let combinedData = {
  province: '',
  age: '',
  stage: '',
  cancerType: '',
  lymphNodes: '',
  ERPR: '',
  HER2: '',
  luminal: '',
  BRCA: '',
  PIK3CA: '',
  ESR1: '',
  PDL1: '',
  MSI: '',
  Ki67: '',
  PTEN: '',
  AKT1: ''
};
```

### Step 2: Verify Document AI configuration

```js
const projectId = await getProjectIdSafe();
const hasDocAi = !!process.env.DOCAI_PROCESSOR_ID && !!projectId;

if (!hasDocAi) {
  console.warn('Document AI disabled: missing processor or project id.');
  return res.json({ success: true, data: combinedData });
}
```

The route returns an empty, valid result when Document AI is not configured. This keeps the survey usable for manual answers while making the configuration problem visible in logs.

### Step 3: Store the original report

```js
const bucketName = process.env.GCS_BUCKET || 'bcc-documentai-pdfs';
const bucket = storage.bucket(bucketName);
const fileName = `reports/${Date.now()}_${file.originalname}`;
const blob = bucket.file(fileName);

await blob.save(file.buffer, {
  metadata: { contentType: file.mimetype }
});
```

The original report is written to:

```text
gs://bcc-documentai-pdfs/reports/<timestamp>_<original-name>
```

### Step 4: Build the processor resource

```js
const location = process.env.DOCAI_LOCATION || 'us';
const processorId = process.env.DOCAI_PROCESSOR_ID;
const name = `projects/${projectId}/locations/${location}/processors/${processorId}`;
```

Production resolves this to:

```text
projects/cloudifyai-form-bq-looker/locations/us/processors/e27fafeb89eed6ec
```

Document AI may return the project number in resource responses, but the project ID is valid in API requests.

### Step 5: Send the file to Document AI

```js
const request = {
  name,
  rawDocument: {
    content: file.buffer.toString('base64'),
    mimeType: file.mimetype
  }
};

const [result] = await documentAI.processDocument(request);
const { document } = result;
const text = document.text || '';
```

CONNECT sends the in-memory file bytes as `rawDocument`. It does not ask Document AI to read the object back from Cloud Storage.

### Step 6: Parse the OCR text

```js
const fileDataRaw = extractDataFromText(text);
const reportType = detectReportType(text);
const fileDate = parseReportDate(text) || new Date();
```

These functions are implemented in `backend/utils.js`:

- `extractDataFromText(text)` converts OCR text into canonical survey values.
- `detectReportType(text)` distinguishes pathology, genetics, and combined reports.
- `parseReportDate(text)` determines per-field precedence when several reports are uploaded.

### Step 7: Limit fields by report type

```js
const GENETIC_FIELDS = ['BRCA'];
const PATHOLOGY_FIELDS = [
  'province', 'age', 'country', 'stage', 'cancerType',
  'lymphNodes', 'ERPR', 'HER2', 'luminal', 'PIK3CA',
  'ESR1', 'PDL1', 'MSI', 'Ki67', 'PTEN', 'AKT1'
];

const allowed = reportType === 'genetic'
  ? GENETIC_FIELDS
  : reportType === 'combined'
    ? [...PATHOLOGY_FIELDS, ...GENETIC_FIELDS]
    : PATHOLOGY_FIELDS;

const fileData = Object.fromEntries(
  Object.entries(fileDataRaw).filter(([key]) => allowed.includes(key))
);
```

This prevents a genetics-only report from overwriting unrelated pathology fields with accidental OCR matches.

### Step 8: Merge multiple reports

For each field, CONNECT prefers a meaningful value. When two meaningful reports provide the same field, the value from the newest dated report wins.

Values such as `not tested`, `not sure`, `not specified`, and `unknown` are not considered meaningful for replacement purposes.

Conceptually:

```js
if (currentValueIsMeaningful &&
    (!previousValueIsMeaningful || currentReportIsNewer)) {
  combinedData[field] = currentValue;
  fieldTimestamps[field] = reportDate;
}
```

### Step 9: Apply fallbacks

If OCR did not find a stage, CONNECT calls:

```js
combinedData.stage = calculateStageFromBiomarkers(combinedData);
```

Missing biomarker values are then filled with valid survey options such as `I don't know` or `Not tested for this genomic mutation`. This prevents the frontend from receiving values that cannot be selected in its controls.

### Step 10: Return the merged result

```js
res.json({ success: true, data: combinedData });
```

## 6. Medical Text Parser

The parser in `backend/utils.js` always extracts canonical English values:

```js
function extractDataFromText(txt) {
  const t = translations.en;
  // Normalize OCR punctuation and whitespace, then parse each field.
}
```

This is deliberate. Medical logic and PDF allocation operate on stable canonical values; presentation localization happens later.

### Parsing strategy

1. Normalize line endings and Unicode dash characters.
2. Preserve a line-oriented version for report sections.
3. Create a compact whitespace-normalized version for nearby-label searches.
4. Use label-aware patterns before broad patterns.
5. Normalize matches to exact survey option values.
6. Return `Not available` when no defensible value exists.

### Stage

The parser looks for explicit pathologic, anatomic, or clinical stage labels first, then general stage mentions and DCIS. Roman and numeric stages are normalized:

| OCR value | Canonical value |
| --- | --- |
| `0` or `DCIS` | `DCIS / Stage 0` |
| `I` or `1` | `Stage I` |
| `II` or `2` | `Stage II` |
| `III` or `3` | `Stage III` |
| `IV` or `4` | `Stage IV` |

### Cell type

| OCR finding | Canonical value |
| --- | --- |
| Invasive lobular carcinoma, ILC, lobular | `Lobular` |
| Invasive ductal carcinoma, IDC, ductal, adenocarcinoma | `Adenocarcinoma` |
| Sarcoma | `Sarcoma` |
| Inflammatory breast | `Inflammatory breast` |

### ER/PR

ER and PR are parsed independently from labeled receptor sections. Positive percentages and explicit positive/reactive terms map to positive; zero percent, less than one percent, absent, negative, or not detected map to negative.

The pair is returned as one exact survey option:

- `ER+ and PR+`
- `ER+ and PR-`
- `ER- and PR+`
- `ER- and PR-`
- `I don't know`

### HER-2

The parser distinguishes:

- `HER-2 Positive (3+)`
- `HER-2 Low (1+ or 2+)`
- `HER-2 Negative (0)`
- `I don't know`

HER-2 Low remains distinct because Stage IV allocation treats it differently from earlier stages.

### Lymph nodes

The parser looks for positive, involved, or metastatic node counts and normalizes them to survey options:

- `0 (none)`
- `1-2 positive lymph nodes`
- `3-4 positive lymph nodes`
- `5 positive lymph nodes`
- `>5 positive lymph nodes`

### BRCA and other biomarkers

The parser uses explicit test labels and positive, negative, detected, mutation, wild-type, or not-tested context. It returns only values accepted by the survey schema.

## 7. Frontend Upload Code

The frontend code is in `frontend/src/components/Survey.js`.

### Endpoint selection

```js
const DOC_API_URL = process.env.REACT_APP_DOC_API_URL || '';

const configuredDocEndpoint = String(DOC_API_URL || '').replace(/\/+$/, '');
const endpoint = configuredDocEndpoint
  ? (/\/extract$/i.test(configuredDocEndpoint)
      ? configuredDocEndpoint
      : `${configuredDocEndpoint}/extract`)
  : `${API_URL}/api/upload`;
```

In production, `DOC_API_URL` is blank, so the resolved endpoint is:

```text
https://connect-backend-7nemmwnhua-pd.a.run.app/api/upload
```

### Multipart request

```js
const formData = new FormData();

uploadFiles.forEach((file) => {
  formData.append('files', file);
});

formData.append('lang', i18n.language);

const response = await axios.post(endpoint, formData, {
  headers: { 'Content-Type': 'multipart/form-data' }
});
```

### Normalize API values

The frontend maps OCR output to exact configured option values before setting state:

```js
const normalizedPayload = {
  ...payload,
  ERPR: normalizeExtractedSurveyValue('ERPR', payload.ERPR, optionsFor('ERPR')),
  HER2: normalizeExtractedSurveyValue('HER2', payload.HER2, optionsFor('HER2')),
  BRCA: normalizeExtractedSurveyValue('BRCA', payload.BRCA, optionsFor('BRCA')),
  PIK3CA: normalizeExtractedSurveyValue('PIK3CA', payload.PIK3CA, optionsFor('PIK3CA')),
  ESR1: normalizeExtractedSurveyValue('ESR1', payload.ESR1, optionsFor('ESR1')),
  PDL1: normalizeExtractedSurveyValue('PDL1', payload.PDL1, optionsFor('PDL1')),
  cancerType: normalizeExtractedSurveyValue('cancerType', payload.cancerType, optionsFor('cancerType')),
  lymphNodes: normalizeExtractedSurveyValue('lymphNodes', payload.lymphNodes, optionsFor('lymphNodes'))
};
```

Stage receives additional normalization so legacy labels such as `Stage II TNBC` cannot become a dropdown value:

```js
if (/\bStage\s*(IV|4)\b/i.test(stage)) return 'Stage 4';
if (/\bStage\s*(III|3)\b/i.test(stage)) return 'Stage 3';
if (/\bStage\s*(II|2)\b/i.test(stage)) return 'Stage 2';
if (/\bStage\s*(I|1)\b/i.test(stage)) return 'Stage 1';
```

### Auto-populate survey state

```js
setFormData((previous) => ({
  ...previous,
  age: normalizedPayload.age || previous.age,
  province: normalizedPayload.province || previous.province,
  country: normalizedPayload.country || previous.country,
  stage: normalizedStage || previous.stage,
  cancerType: normalizedPayload.cancerType || previous.cancerType,
  lymphNodes: normalizedPayload.lymphNodes || previous.lymphNodes,
  ERPR: normalizedPayload.ERPR || previous.ERPR,
  HER2: normalizedPayload.HER2 || previous.HER2,
  BRCA: normalizedPayload.BRCA || previous.BRCA,
  PIK3CA: normalizedPayload.PIK3CA || previous.PIK3CA,
  ESR1: normalizedPayload.ESR1 || previous.ESR1,
  PDL1: normalizedPayload.PDL1 || previous.PDL1
}));
```

Each populated field is marked with an AI origin so the UI can show:

```text
Extracted from your report by AI
```

or:

```text
Extrait de votre rapport par l'IA
```

## 8. French Display Logic

Canonical English values are converted to the current survey option label by `displayAnswer()`:

```js
function displayAnswer(question, value) {
  if (!question || value === undefined || value === null || value === '') {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => displayAnswer(question, item)).join(', ');
  }

  const matched = (question.options || [])
    .find((option) => optionTextMatches(option, value));

  return matched ? optionLabel(matched) : value;
}
```

Example:

```json
{
  "value": "Stage 3",
  "label": "Stade 3"
}
```

Allocation continues to receive `Stage 3`; the French UI displays `Stade 3`.

## 9. Separation from Personalized Summary Code

Document AI is responsible for OCR only. After the patient submits the survey:

1. Extracted and manually reviewed answers are passed to `/api/submit`.
2. PDF allocation is computed from canonical answers.
3. Vertex AI/Gemini generates a patient-facing summary.
4. A deterministic bilingual fallback replaces incomplete, truncated, or wrong-language AI output.

The summary implementation is in:

```text
backend/patientSummary.js
```

Changing the Document AI processor does not automatically change summary generation.

## 10. Regression Tests

Run:

```powershell
Set-Location D:\connect-portal-main
node tests/test_document_extraction.js
node tests/test_allocation.js
node tests/test_patient_summary.js
```

Verified results:

```text
document extraction: 5/5 passed
allocation: 49/49 checks passed
patient summaries: 4/4 passed
```

An extraction change is incomplete until it has:

1. A de-identified or synthetic report-text fixture.
2. Expected canonical field values.
3. A parser regression test.
4. Allocation regression coverage when stage or biomarkers change.
5. An English UI prefill check.
6. A French UI prefill and localization check.

## 11. Production Smoke Test

Use only an approved test report because `/api/upload` stores the file in the production report bucket.

```powershell
$backend = 'https://connect-backend-7nemmwnhua-pd.a.run.app'
$report = 'C:\path\to\approved-test-report.pdf'

curl.exe -sS -X POST "$backend/api/upload" `
  -F "lang=fr" `
  -F "files=@$report;type=application/pdf"
```

Expected checks:

- HTTP 200
- `success` is `true`
- Stage is taken from the report when explicitly present
- Cell type is populated
- Lymph-node count is populated
- ER/PR is populated
- HER-2 is populated
- BRCA is populated when the report contains a result
- The corresponding French UI controls show translated labels

## 12. Safe Change Checklist

When modifying Document AI behavior:

1. Keep the OCR processor resource unchanged unless the processor migration is intentional.
2. Make parser changes in `backend/utils.js`, not in the frontend.
3. Return exact canonical survey values.
4. Do not invent values when report text is ambiguous.
5. Keep missing values non-triggering for medical allocation.
6. Preserve report-type field filtering.
7. Preserve latest-report precedence for multiple uploads.
8. Add regression tests before deployment.
9. Build the frontend if normalization or display code changed.
10. Deploy `connect-backend`, never the legacy service.
11. Verify the active Cloud Run revision and traffic.
12. Test actual prefill in both languages.
13. Confirm the correct PDF allocation after submission.
14. Check Cloud Run error logs.

## 13. Current Verified D.Duck Result

The supplied D.Duck pathology report was verified through the French UI with these auto-populated values:

| Field | Canonical value | French display |
| --- | --- | --- |
| Age | `47` | `47` |
| Stage | `Stage 3` | `Stade 3` |
| Cell type | `Adenocarcinoma` | `Adénocarcinome` |
| Lymph nodes | `5 positive lymph nodes` | `5 ganglions lymphatiques positifs` |
| ER/PR | `ER- and PR+` | `ER- et PR+` |
| HER-2 | `HER-2 Low (1+ or 2+)` | `HER-2 faible (1+ ou 2+)` |
| BRCA | BRCA-positive canonical option | BRCA-positive French option |

These values were visible both in the extraction summary and in their corresponding survey controls.

## 12. September 2026: `backend/lib` Extraction Pipeline

`backend/utils.js` still exports `extractDataFromText`, but the parsing is performed by `backend/lib/extract.js`:

| Module | Role |
| --- | --- |
| `lib/documents.js` | Document AI call with page chunking (`DOCAI_MAX_PAGES`), `pdf-parse` text-layer fallback, MIME validation |
| `lib/normalize.js` | OCR clean-up (`Score O`, `3 +`, `HER-2/neu`, `pNO MO`), dash/quote unification, French to English terms |
| `lib/biomarkers.js` | ER/PR/HER2 (IHC + ISH), Ki-67, PD-L1, BRCA, PIK3CA/ESR1/AKT1/PTEN/MSI with negation, pending and boilerplate handling |
| `lib/staging.js` | Metastasis scan, explicit stage, TNM to AJCC 8, in-situ-only, histology |
| `lib/demographics.js` | Age (incl. from DOB and specimen date), province/country, laterality, positive lymph nodes, dates |
| `lib/merge.js` | Multi-document merge with conflict warnings |
| `lib/llm.js` | Optional Gemini second opinion (Vertex AI via ADC, or `GEMINI_API_KEY`); fills gaps, flags disagreement, never overrides rules or pending tests |

`utils.toProductionData()` maps the canonical result back to the survey vocabulary documented above. Every field carries `confidence`, an `evidence` snippet and a `detail`, returned to the frontend in `details.evidence`.

Local dry run against report files (no upload, nothing stored):

```powershell
$env:DOCAI_ACCESS_TOKEN = (gcloud auth print-access-token)
$env:DOCAI_PROJECT = "820551327432"; $env:DOCAI_LOCATION = "us"; $env:DOCAI_PROCESSOR_ID = "e27fafeb89eed6ec"
node scripts/scan-reports.js C:\path\to\reports --docai
```
