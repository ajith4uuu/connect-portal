# CONNECT July 2026 Migration Status

Date verified: 2026-07-30

## Production deployment

- Frontend: `connect-frontend-00041-wnb` (100% traffic)
- Backend: `connect-backend-00039-tss` (100% traffic)
- Project: `cloudifyai-form-bq-looker`
- Region: `northamerica-northeast2`
- Service account: `breastcancercanada@cloudifyai-form-bq-looker.iam.gserviceaccount.com`

The application, Document AI integration, PDF storage, BigQuery persistence,
Gemini summary service, configuration, and admin API are running on BCC's Google
Cloud environment. Frontend logos, social images, and favicons are now local
application assets; the deployed frontend has no runtime references to
`progressconnect.ca`, `progresstracker.ca`, or `breastcancerprogress.ca`.

## Changes completed

- Corrected pathology extraction so "Stage 2" cannot become age 2.
- Patient location is populated only from an explicit patient address/location
  field; physician credentials such as MD are ignored.
- ER and PR are parsed independently from table or narrative findings.
- Explicit HER2 IHC score takes precedence over narrative wording. IHC 1+ or 2+
  maps to the survey's HER-2 Low option even when a reflex FISH result is
  negative.
- Positive lymph-node count is extracted and prefilled when the report provides
  an explicit count or pN0/node-negative finding.
- Mixed surgical pathology reports that contain a germline genetics section
  retain both pathology and BRCA findings instead of being treated as
  genetic-only reports.
- Added the exact `5 positive lymph nodes` answer and its French localization.
- The extraction summary displays the lymph-node finding.
- Replaced the English Stage II and Stage III lobular PDFs.
- Uploaded and activated all 21 supplied French scenario PDFs. The current v2
  use cases and their compatibility aliases point to the same canonical objects.
- Added the requested medical-advice disclaimer to the English and French
  privacy screen.
- The donation prompt no longer opens before report access. It opens after the
  patient selects the information-package download link.
- Email transport now supports Gmail/Google Workspace or provider-neutral SMTP,
  including Microsoft 365, through environment configuration.

## Exact report validation

Live upload of `Surgical Pathology Report M.MOUSE.pdf` returned:

- Age at diagnosis: 47
- Province/state: blank
- Stage: Stage II
- Cell type: Adenocarcinoma
- Positive lymph nodes: 0 (none)
- ER/PR: ER- and PR+
- HER2: HER-2 Low (1+ or 2+)

The report states that the patient is 47 and is dated before the October 2026
birthday. Therefore 47 is internally consistent; the email's expected age of 48
does not match the report date.

Live upload of `Surgical Pathology Report D.Duck.pdf` returned:

- Age at diagnosis: 47
- Stage: Stage III
- Cell type: Adenocarcinoma
- Positive lymph nodes: 5 positive lymph nodes
- ER/PR: ER- and PR+
- HER2: HER-2 Low (1+ or 2+)
- BRCA: BRCA1+

The production medical-rule preview selected `v2_stage3_brca`. Its French URL is
the newly uploaded `Stage III BRCA+ v2 French` package.

## Verification results

- Document extraction tests: 5/5 passed
- Allocation checks: 49/49 passed
- Frontend production build: passed
- Live backend health check: passed
- Live exact-PDF upload: passed
- Supplied PDF integrity checks: 24/24 passed
- New PDF public URL and byte-size checks: 23/23 passed
- English and French survey configuration endpoints: HTTP 200
- Deployed frontend bundle and local brand assets: HTTP 200
- Browser console errors on the deployed portal: none
- Cloud Run error logs for the deployed frontend/backend revisions: none
- Existing Cloud Run environment variables, secret references, service account,
  CPU, memory, timeout, ingress, and traffic settings were preserved.

## External handoffs still required

1. **BCC outbound mailbox credentials**

   The only available production sender credential still belongs to
   `tracker@breastcancerprogress.ca`. A BCC-owned mailbox username/password or
   SMTP/API credential must be provided before the From address can be changed
   without spoofing or breaking delivery. The application is ready for either
   Google Workspace (`EMAIL_USER`/`EMAIL_APP_PASSWORD`) or generic SMTP
   (`EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_SECURE`,
   `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASSWORD`, `EMAIL_FROM_ADDRESS`, and
   `EMAIL_REPLY_TO`).
