# CONNECT French QA Fixes - August 12, 2026

## Scope

This release addresses the August 11 French-language QA findings for pathology extraction, patient summaries, allocation labels, donation routing, and patient email content.

## Implemented

- Added a deterministic bilingual patient-summary fallback so truncated AI output is never shown or emailed.
- Expanded summary coverage to include stage, cell type, age, sex, laterality, ER/PR, HER-2, BRCA, PIK3CA/PTEN/AKT, PD-L1, ESR1, lymph nodes (including zero), dense-breast status, and Stage IV spread sites when available.
- Removed the legacy calculated biomarker label from patient emails. The stored calculated stage is now the normalized selected stage.
- Increased the Gemini response allowance and reject incomplete, mid-sentence, wrong-language, or fact-missing summaries before display.
- Localized extracted pathology values and the "Extracted from your report by AI" helper in the French extraction panel and survey controls.
- Routed French donation actions to `https://breastcancer.ca/fr/facons-de-donner/`.
- Added separate English and French donation URLs to the admin configuration screen.
- Locked report extraction to the verified CONNECT backend endpoint instead of the stale standalone Document AI service.

## D.Duck UI Verification

The supplied `Surgical Pathology Report D.Duck.pdf` was uploaded through the French survey UI. The extraction panel and subsequent controls were verified as prefilled with:

| Field | French UI value |
| --- | --- |
| Stage | Stade 3 |
| Cell type | Adénocarcinome |
| Positive lymph nodes | 5 ganglions lymphatiques positifs |
| ER / PR | ER- et PR+ |
| HER-2 | HER-2 faible (1+ ou 2+) |
| BRCA | BRCA 1+ ou BRCA 2+ (test effectué; mutation détectée; positif) |
| Age | 47 |

Each prefilled control displayed `Extrait de votre rapport par l'IA`.

## Regression Results

- Document extraction: 5/5 passed.
- PDF allocation: 49/49 checks passed across 48 cases.
- Patient summary: 4/4 passed, including complete D.Duck French content, zero-positive-node wording, English output, and rejection of truncated output.
- Production API scenario checks:
  - Stage 3 + BRCA positive selected the Stage 3 BRCA French package and generated a complete French summary.
  - Stage 1 + zero positive nodes selected the Stage 1 French package and included the zero-node statement.
- Frontend production build completed successfully.
- No error-level logs were found for the deployed frontend or backend revisions during verification.
- Temporary BigQuery QA rows were deleted after verification.

## Deployment

- Frontend: `connect-frontend-00043-4pb` (100% traffic)
- Backend: `connect-backend-00040-bpx` (100% traffic)
- Application: `https://connect-frontend-7nemmwnhua-pd.a.run.app`
