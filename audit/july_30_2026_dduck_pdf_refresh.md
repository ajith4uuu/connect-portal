# D.Duck Extraction and PDF Refresh

Date completed: 2026-07-30

## Root cause and correction

`Surgical Pathology Report D.Duck.pdf` contains both surgical pathology findings
and a germline BRCA section. The previous report classifier treated any report
containing the word `germline` as genetic-only. The upload merge therefore kept
BRCA but discarded stage, cell type, lymph nodes, ER/PR, and HER2. With no stage
remaining, the fallback produced a Stage II BRCA label.

The backend now identifies reports containing both pathology and genetics
signals as `combined` and retains both field sets. Stage parsing also recognizes
`Pathologic Stage Group: Stage III A`, and the positive-node parser recognizes
`Number of Positive Nodes: 5`.

## Exact production result

The exact supplied PDF was posted to the production Document AI upload endpoint
after deployment. The result was:

```json
{
  "age": "47",
  "stage": "Stage III",
  "cancerType": "Adenocarcinoma",
  "lymphNodes": "5 positive lymph nodes",
  "ERPR": "ER- and PR+",
  "HER2": "HER-2 Low (1+ or 2+)",
  "BRCA": "BRCA1+"
}
```

The frontend normalization converts these values to the current May 8 survey
options. The production medical logic then matches
`may8_stage3_brca_positive` and selects `v2_stage3_brca`.

## PDF collection

- Updated English uploads: Stage II lobular and Stage III lobular.
- Updated French uploads: 21 files covering Stage 0/DCIS, LCIS, Stage I,
  Stage II, Stage III, Stage IV, lobular variants, and biomarker scenarios.
- Upload model: one canonical object per supplied file. Each v2 use case and its
  compatibility alias reference the same URL.
- Integrity: 24 supplied PDFs opened successfully and had readable page trees.
- Visual QA: representative English and French lobular first pages rendered
  correctly.
- Production access: all 23 newly uploaded package URLs returned HTTP 200 and
  their downloaded byte sizes matched the local source files.

## Deployment and verification

- Backend revision: `connect-backend-00039-tss`, 100% traffic.
- Frontend revision: `connect-frontend-00041-wnb`, unchanged, 100% traffic.
- Document extraction tests: 5/5 passed.
- Allocation checks: 49/49 passed.
- Backend health, frontend root, EN survey, and FR survey: HTTP 200.
- Live English and French five-node survey options: verified.
- New backend revision error-level Cloud Run logs: none.
- Deployed portal browser console errors: none.

The browser walkthrough was intentionally stopped at the email/OTP gate to avoid
sending an unsolicited OTP or writing a synthetic patient submission to
BigQuery. The clinical path was instead verified with the exact production
Document AI upload, frontend normalization code, production rule preview, and
live PDF URL map.
