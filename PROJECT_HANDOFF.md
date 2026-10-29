# Progress CONNECT Project Handoff

**Repository:** `ajith4uuu/connect-portal`
**Cloud project:** `cloudifyai-form-bq-looker`
**Production region:** `northamerica-northeast2`
**Last updated:** August 20, 2026

## Purpose

This document is the sanitized continuation record for the CONNECT project. It captures the requirements, architecture, implementation decisions, deployment state, testing, and operating procedures needed to continue work from another computer.

Raw chat transcripts, browser profiles, passwords, API keys, access tokens, patient reports, and patient-identifying screenshots are intentionally excluded from Git. They are not required to continue development and must not be placed in source control.

## Production Services

| Component | Service | URL |
| --- | --- | --- |
| Patient portal and admin UI | `connect-frontend` | `https://connect-frontend-7nemmwnhua-pd.a.run.app` |
| API, extraction, allocation, email, admin | `connect-backend` | `https://connect-backend-7nemmwnhua-pd.a.run.app` |
| Google Cloud project | `cloudifyai-form-bq-looker` | `https://console.cloud.google.com/?project=cloudifyai-form-bq-looker` |

Verified deployment revisions on August 12, 2026:

- Frontend: `connect-frontend-00043-4pb`
- Backend: `connect-backend-00040-bpx`

Always check the current revision before deployment because these identifiers change with every release.

## Current Product Scope

The application provides:

- English and Quebec French patient survey flows.
- Email OTP verification and privacy consent.
- Pathology report upload and Document AI OCR.
- Medical field extraction and visible survey auto-population.
- Configurable question sequencing and branching.
- Canonical medical allocation logic and localized PDF delivery.
- Complete English and French patient summaries.
- Patient email delivery with localized package links.
- Donation prompt after the information package is provided.
- Donation click and self-reported contribution tracking.
- Multi-admin email/password authentication.
- Password reset and admin user management.
- Admin audit logs.
- Question, branching, medical-rule, PDF, and settings administration.
- BigQuery-backed survey and analytics data.

## Primary Requirements and Decisions

### Survey and allocation

- `spec/canonical_rules.json` is the canonical rule artifact created from the clinical workbook.
- Medical rules must not be invented when a source cell is ambiguous.
- Lobular scenarios use stage-specific standalone Lobular packages.
- Stage IV positive biomarkers collapse to the configured metastatic targeted-therapy behavior.
- Unknown and not-tested answers must not trigger positive biomarker packages.
- The application uses canonical English values internally and localized labels for presentation.
- Admin-configured survey and allocation rules can override compiled defaults after validation.

### PDF delivery

- `audit/canonical_url_map.json` records the audited package-to-PDF mapping baseline.
- The admin dashboard can upload replacement PDFs and assign them to use cases.
- English and French package URLs are separate.
- Patient-facing copy uses “tailored information package,” not “recommended package.”

### Pathology extraction

- The active endpoint is `connect-backend/api/upload`.
- `REACT_APP_DOC_API_URL` must remain blank.
- The legacy standalone `docai-backend` service must not be reconnected.
- Document AI performs OCR; CONNECT parses the OCR text in `backend/utils.js`.
- Extracted values are displayed immediately and pre-populated in their survey fields.
- French users see French option labels and the helper `Extrait de votre rapport par l'IA`.

See:

- `DOCUMENT_AI_ACCESS_AND_OPERATIONS.md`
- `DOCUMENT_AI_CODE.md`

### Patient summaries

- Vertex AI/Gemini is used for patient-friendly summaries.
- `backend/patientSummary.js` provides a deterministic bilingual fallback.
- Truncated, wrong-language, or fact-missing AI output is rejected.
- The final screen and patient email use the same complete summary payload.
- Zero positive lymph nodes must be stated when supplied.
- Legacy calculated labels such as `Stage II TNBC` must never appear as the selected stage.

### Donation flow

- The donation prompt appears after the tailored package is available.
- English donation URL: `https://breastcancer.ca/ways-to-give/`
- French donation URL: `https://breastcancer.ca/fr/facons-de-donner/`
- Donation clicks and self-reported gifts are tracked; payment completion cannot be proven without an integration with the donation/payment platform.

## Source Map

| Area | Files |
| --- | --- |
| Backend API | `backend/server.js` |
| Medical extraction | `backend/utils.js` |
| Canonical allocation | `backend/allocation.js` |
| Configurable survey/rules | `backend/appConfig.js` |
| PDF configuration | `backend/pdfConfig.js` |
| Admin authentication/logging | `backend/adminAuth.js` |
| Patient summaries | `backend/patientSummary.js` |
| Survey UI | `frontend/src/components/Survey.js` |
| Final screen | `frontend/src/components/ThankYou.js` |
| Admin UI | `frontend/src/components/AdminDashboard.js` |
| Localization | `frontend/src/i18n.js` |
| Canonical clinical rules | `spec/canonical_rules.json` |
| Allocation cases | `tests/allocation_cases.json` |
| Audits | `audit/*.md` and `audit/*.json` |

## Secrets and Authentication

No secret value is stored in Git.

Production uses the Cloud Run service account:

```text
breastcancercanada@cloudifyai-form-bq-looker.iam.gserviceaccount.com
```

Current Cloud Run Secret Manager references:

| Environment variable | Secret Manager reference |
| --- | --- |
| `ADMIN_API_TOKEN` | `connect-admin-api-token:latest` |
| `EMAIL_USER` | `EMAIL_USER:latest` |
| `EMAIL_APP_PASSWORD` | `EMAIL_PASS:latest` |

Other production settings are Cloud Run environment variables. Use the live service configuration as the source of truth rather than copying a local `.env.production` file.

Human Google Cloud access currently uses:

```text
your-gcp-user@example.com
```

Passwords and MFA recovery use the organization's Google Workspace process.

## Continue From Another Computer

### 1. Clone

```powershell
git clone https://github.com/ajith4uuu/connect-portal.git
Set-Location connect-portal
```

### 2. Install prerequisites

- Git
- Node.js 18 or newer
- Google Cloud CLI
- Docker, if building containers locally

### 3. Install dependencies

```powershell
Set-Location backend
npm ci
Set-Location ..\frontend
npm ci
Set-Location ..
```

### 4. Authenticate to Google Cloud

```powershell
gcloud auth login your-gcp-user@example.com
gcloud auth application-default login your-gcp-user@example.com
gcloud auth application-default set-quota-project cloudifyai-form-bq-looker
gcloud config set project cloudifyai-form-bq-looker
gcloud config set run/region northamerica-northeast2
```

### 5. Create local environment files

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env.local
```

Populate only the values required for local work. Prefer Application Default Credentials and Secret Manager over local key files.

### 6. Run locally

Backend:

```powershell
Set-Location backend
npm run dev
```

Frontend in a second terminal:

```powershell
Set-Location frontend
npm start
```

## Verification Commands

```powershell
node tests/test_document_extraction.js
node tests/test_allocation.js
node tests/test_patient_summary.js
```

Most recently verified:

- Document extraction: 5/5 passed.
- Allocation: 49/49 checks passed across 48 cases.
- Patient summaries: 4/4 passed.
- Production backend health: healthy.
- Production revisions: no error-level Cloud Run logs during the August 12 verification window.

## Deployment Procedure

1. Run the three regression suites.
2. Build the frontend and backend images.
3. Deploy to `northamerica-northeast2`.
4. Preserve existing Cloud Run environment variables and secret references.
5. Confirm the new revisions are ready.
6. Explicitly confirm 100% traffic routes to the intended revisions.
7. Call the backend `/health` endpoint.
8. Test an English and French survey path.
9. Test an approved pathology upload and visible prefill.
10. Confirm the selected English and French PDFs.
11. Check email delivery and Cloud Run error logs.

Do not use a deployment command that replaces all environment variables with only a partial list. Prefer image-only deployment or `--update-env-vars` for targeted changes.

## Audits and Requirements History

These repository artifacts replace the need to publish the raw chat transcript:

- `audit/admin_dashboard_plan.md`
- `audit/allocation_logic_audit.md`
- `audit/survey_audit.md`
- `audit/pdf_inventory_audit.md`
- `audit/july_2026_migration_status.md`
- `audit/july_30_2026_dduck_pdf_refresh.md`
- `audit/august_12_2026_french_qa_fixes.md`
- `DEPLOYMENT_SUMMARY.md`
- `DOCUMENT_AI_ACCESS_AND_OPERATIONS.md`
- `DOCUMENT_AI_CODE.md`

## Known Operational Risks

- The GitHub repository is public. Never commit secrets, reports, user exports, browser profiles, or screenshots containing patient/admin data.
- The pathology bucket currently retains live report objects; retention should be reviewed against the approved privacy policy.
- The runtime service account has broad historical roles. Reduce them only after auditing all backend dependencies.
- The legacy `docai-backend` service still exists and should be retired only after confirming no external consumer uses it.
- Donation completion is self-reported unless a payment-platform webhook or API is integrated.
- The backend dependency audit currently reports inherited vulnerabilities, including the deprecated Multer 1.x line. Upgrade dependencies in a dedicated change and rerun the full regression suite before deployment.

## Rules for Future Changes

- Never commit `.env` files or service-account keys.
- Never commit patient pathology reports or raw OCR output.
- Never use production patient data as a test fixture.
- Add regression coverage for every medical parser or allocation change.
- Keep canonical values stable and localize only their labels.
- Record ambiguous clinical-source material as an issue instead of guessing.
- Update this handoff and the relevant audit whenever production behavior changes.

## September 5, 2026 Release - Resilient Report Extraction

Deployed revisions (100% traffic):

- Backend: `connect-backend-00042-juy` (image `gcr.io/cloudifyai-form-bq-looker/connect-backend:resilient-extraction-20260905-2`)
- Frontend: `connect-frontend-00067-wav` (image `gcr.io/cloudifyai-form-bq-looker/connect-frontend:resilient-extraction-20260905`)
- New backend environment variables: `LLM_EXTRACTION=true` (Gemini second-opinion pass over Vertex AI with the runtime service account), `DOCAI_MAX_PAGES=15` (PDFs above this are split before Document AI).

What changed:

- Report parsing moved from regexes in `backend/utils.js` to `backend/lib/` (normalize, biomarkers, staging, demographics, merge, documents, llm). `extractDataFromText`, `detectReportType`, `parseReportDate` and `calculateStageFromBiomarkers` keep their names and production vocabulary; the old implementations remain as `legacy*` functions.
- Stage is never inferred from biomarkers. Non-negated distant metastasis / M1 gives Stage IV; explicit stage, then TNM (AJCC 8), then DCIS/LCIS-only Stage 0. Nodal metastasis never means Stage IV.
- HER2 combines IHC and ISH (2+ with ISH not amplified = HER-2 Low; 2+ with ISH pending is left blank with a warning). OCR artefacts such as `Score O`, `3 +`, `pNO MO` and French terminology are normalized.
- Multiple uploads are merged: an ISH addendum resolves an equivocal core biopsy, a genetics report supplies BRCA, a metastatic note overrides an older stage with a warning.
- `/api/upload` now also returns `details` (`origins`, `evidence`, `warnings`, `files`, `stage`). The survey shows warnings and unreadable files, prefills laterality, and only labels values actually read from the report as "extracted by AI".
- Allocation (`backend/allocation.js`, `appConfig.js`, `pdfConfig.js`) is unchanged.

Verification:

```powershell
Set-Location backend
npm test                       # 53 extraction/merge tests (1 skipped in production layout)
npm run test:all               # + tests/test_document_extraction.js, test_allocation.js, test_patient_summary.js
npm run scan:reports -- <folder> --docai   # dry run over report files with Document AI (needs ADC or DOCAI_ACCESS_TOKEN)
```

## October 29, 2026 Release - Metastatic Imaging Reports

- Backend image `gcr.io/cloudifyai-form-bq-looker/connect-backend:metastatic-imaging-20261029`, frontend image `connect-frontend:metastatic-imaging-20261029`.
- Imaging reports (CT, MRI, PET, bone scan, ultrasound) are now recognised (`lib/extract.js detectReportType`), accepted even when they never mention the breast, and read for distant metastasis. `lib/staging.js extractMetastaticSites` maps non-negated statements to the survey "spread" options (Bone, Liver, Lung(s), Brain, Lymph Nodes, Eye, Other); negated findings ("no evidence of bone metastases") and locoregional nodes are ignored.
- Any uploaded document with distant metastasis makes the merged stage Stage IV, whatever the pathology report says, with a warning; `/api/upload` returns `data.spread` and `details.metastatic`.
- Biomarker defaults ("I don't know", "Not tested") are only applied when a pathology-type report is present, and the survey never lets a later upload overwrite an earlier report value with a default.
- Survey: a "Stage 4: upload your imaging reports" panel appears under the stage question when Stage 4 is selected; metastatic evidence sets the stage to Stage 4, pre-fills the spread question, and shows a mismatch warning if a different stage is chosen.
- Tests: `backend/test/fixtures/format-imaging-*.txt` with five cases in `backend/test/extract.test.js` (57 passing, 1 skipped).
- Operational: `admin-ops.ps1` (repo root, uncommitted) performs token-gated admin tasks (PDF uploads by use case and language, role changes, user creation with reset email). `strix-scan.sh` runs a Strix assessment from Cloud Shell.
