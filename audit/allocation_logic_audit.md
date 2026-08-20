# Allocation Logic Audit

Sources audited:

- `spec/canonical_rules.json`
- `audit/canonical_url_map.json`
- `frontend/src/components/Survey.js`
- `backend/server.js`
- `backend/utils.js`

Important scope finding: there is no single implementation function that accepts canonical answers like `{ Q5: "Stage 2", Q6: "Lobular", Q11: "ER+ and PR+" }` and returns a list of PDF URLs. The app uses semantic field IDs (`stage`, `cancerType`, `ERPR`, `HER2`, `BRCA`, etc.), computes one `pdf_url` string, and separately stores `treatment_packages`.

## 1. Logic walkthrough

Actual allocation pseudocode:

```text
Frontend:
1. User selects stage into formData.stage.
2. User selects cancer type into formData.cancerType.
3. If cancerType is Lobular carcinoma and stage is set:
   selectedPdfName = LOBULAR_PDF_MAP[stage].name.
4. On submit:
   dynamicAnswers = answers from backend survey schema.
   biomarkerData = {
     ER_status: dynamicAnswers.ER || formData.ERPR || extractedData.ERPR || "Unknown",
     PR_status: dynamicAnswers.PR || formData.ERPR || extractedData.ERPR || "Unknown",
     HER2_status: dynamicAnswers.HER2 || formData.HER2 || extractedData.HER2 || "Unknown",
     BRCA_status: dynamicAnswers.BRCA || formData.BRCA || extractedData.BRCA || "Unknown"
   }.
   POST /api/submit with extracted, answers, lobularPdfName, biomarkers.

Backend /api/submit:
5. calculatedStage = calculateStageFromBiomarkers(extracted).
6. userStage = answers.stage || calculatedStage.
7. packages = computePackages(userStage, extracted).
   Note: this uses extracted report data, not merged survey answers.
8. If lobularPdfName exists in LOBULAR_PDF_MAPPING:
   pdfUrl = LOBULAR_PDF_MAPPING[lobularPdfName].
   This happens before biomarker PDF routing.
9. Else:
   er_status/pr_status/her2_status/brca_status are pulled from biomarkers, answers, or extracted.
   biomarkerRoute = routePdfByBiomarker(userStage, er_status, pr_status, her2_status, brca_status).
   If biomarkerRoute.url exists, pdfUrl = biomarkerRoute.url.
   Else pdfUrl = resolvePdfUrl(userStage, extracted).
10. resolvePdfUrl uses getPdfKey(userStage, extracted), probes GCS object names, and falls back to getPdfLink.
11. The response stores/sends exactly one pdf_url, not a list of URLs.
```

Order of evaluation:

- Lobular PDF override happens before biomarker PDF checks in the backend (`backend/server.js:457-483`).
- Core/add-on package labels are not selected by the same path as PDF routing. `computePackages(userStage, extracted)` runs before the lobular override and can still produce non-lobular package labels for a lobular user (`backend/server.js:454-455`, `backend/utils.js:475-520`).
- Biomarker PDF routing is exclusive: it chooses one scenario PDF by priority, not core first plus additive add-on PDFs (`backend/utils.js:621-641`).
- The code stores one `pdf_url`, not an array (`backend/server.js:458`, `backend/server.js:523`).

Primary evidence:

- Frontend lobular map and submit payload: `frontend/src/components/Survey.js:19-40`, `frontend/src/components/Survey.js:120-130`, `frontend/src/components/Survey.js:343-366`, `frontend/src/components/Survey.js:687-695`.
- Backend submit allocation path: `backend/server.js:441-483`.
- Package label logic: `backend/utils.js:475-520`.
- PDF routing helpers: `backend/utils.js:562-650`, `backend/server.js:720-775`.

## 2. Rule-by-rule conformance table

Counting method for coverage: only `✅ match` rows count as matching. `⚠️ partial` rows have some semantic behavior but diverge from canonical triggers, package IDs, URL map, additive model, or survey-answer handling.

| rule_id | spec_trigger | impl_trigger | match? | evidence (file:line) |
| --- | --- | --- | --- | --- |
| `core_dcis_stage0` | Q5 = DCIS / Stage 0; Q6 = any non-Lobular | Non-lobular is implicit. Stage 0/DCIS in `routePdfByBiomarker` returns `Stage0orDCIS_core info.pdf`; `resolvePdfUrl` could produce `dcis-stage-0.pdf` only as fallback, but route normally returns first. | ⚠️ partial | `backend/utils.js:648-649`, `backend/utils.js:54`, `backend/server.js:477-482` |
| `core_lcis_lobular` | Q5 = LCIS; Q6 = Lobular | No LCIS stage option. DCIS/Stage 0 + Lobular maps to `Stage 0 Lobular` / `LOBULAR_Stage0.pdf`, not the canonical LCIS URL. | ❌ no | `frontend/src/components/Survey.js:21-24`, `frontend/src/components/Survey.js:663-667`, `backend/utils.js:29-35` |
| `core_stage1` | Q5 = Stage 1; Q6 = any non-Lobular | Stage I non-lobular routes through `Stagel_BreastCancer_coreinfo.pdf` (letter l typo), not canonical `stage-i.pdf`; no explicit Q6 non-lobular branch. | ❌ no | `backend/utils.js:644-645`, `backend/utils.js:53`, `audit/canonical_url_map.json:4` |
| `core_stage1_lobular` | Q5 = Stage 1; Q6 = Lobular | `Stage I` + Lobular sets `Stage I Lobular`, backend maps to `LOBULAR_StageI.pdf`. | ✅ match | `frontend/src/components/Survey.js:25-28`, `frontend/src/components/Survey.js:687-695`, `backend/server.js:460-462`, `backend/utils.js:31` |
| `core_stage2_lobular` | Q5 = Stage 2; Q6 = Lobular | `Stage II` + Lobular sets `Stage II Lobular`, backend maps to `LOBULAR_StageII.pdf`. | ✅ match | `frontend/src/components/Survey.js:29-32`, `backend/server.js:460-462`, `backend/utils.js:32` |
| `core_stage2` | Q5 = Stage 2; Q6 = any non-Lobular | Stage II core is returned only after biomarker priority checks are false. It is implicit non-lobular and uses `StageII_BreastCancer _coreinfo.pdf`, not canonical map key directly. | ⚠️ partial | `backend/utils.js:636-641`, `backend/utils.js:52`, `audit/canonical_url_map.json:6` |
| `core_stage3_lobular` | Q5 = Stage 3; Q6 = Lobular | `Stage III` + Lobular sets `Stage III Lobular`, backend maps to `LOBULAR_StageIII.pdf`. | ✅ match | `frontend/src/components/Survey.js:33-36`, `backend/server.js:460-462`, `backend/utils.js:33` |
| `core_stage3` | Q5 = Stage 3; Q6 = any non-Lobular | Stage III core is returned only after biomarker priority checks are false. It is implicit non-lobular and uses `StageIII_BreastCancer_coreinfo.pdf`, not canonical map key directly. | ⚠️ partial | `backend/utils.js:628-633`, `backend/utils.js:44`, `audit/canonical_url_map.json:8` |
| `core_stage4_lobular` | Q5 = Stage 4; Q6 = Lobular | `Stage IV` + Lobular sets `Stage IV Lobular`, backend maps to `LOBULAR_StageIV.pdf`. | ✅ match | `frontend/src/components/Survey.js:37-40`, `backend/server.js:460-462`, `backend/utils.js:34` |
| `core_stage4` | Q5 = Stage 4; Q6 = any non-Lobular | Stage IV core is returned after ER/HER2 checks are false. It ignores BRCA/PIK3CA/ESR1/PD-L1/MSI/PTEN/AKT1 for PDF routing. | ⚠️ partial | `backend/utils.js:621-625`, `backend/utils.js:41`, `audit/canonical_url_map.json:10` |
| `addon_et_early_stage` | Q5 = Stage 1/2/3; Q11 = any ER or PR positive | No standalone early ET URL in canonical map. `computePackages` can label Stage II/III ER/PR+ from extracted data only; Stage I ET is absent; route helper does not recognize UI values like `ER+ & PR+` as positive. | ❌ no | `backend/server.js:455`, `backend/utils.js:478-480`, `backend/utils.js:495-503`, `backend/utils.js:563-565` |
| `addon_her2_stage2_3` | Q5 = Stage 2/3; Q12 = HER-2 Positive (3+) | No standalone Stage II/III HER2 add-on URL in canonical map. Code chooses combined scenario PDFs only when helper sees literal `Positive`; UI value `HER-2 High (3+)` is not recognized. | ❌ no | `backend/utils.js:572-575`, `backend/utils.js:630-639`, `audit/canonical_url_map.json` |
| `addon_brca_early_stage` | Q5 = Stage 2/3; Q14 = any BRCA+ | No standalone BRCA add-on URL in canonical map. Code chooses combined Stage II/III BRCA scenario only when helper sees literal `Positive`; UI values `BRCA1+`, `BRCA2+`, `Both` are not recognized by `routePdfByBiomarker`. | ❌ no | `backend/utils.js:563-565`, `backend/utils.js:629`, `backend/utils.js:637`, `audit/canonical_url_map.json` |
| `addon_stage4_erpr` | Q5 = Stage 4; Q11 = any ER/PR+; Q12 = HER-2 Negative or Low | Code routes Stage IV ER/PR+ only when both `ERp && PRp` are true and values equal literal `Positive`; any single receptor positive does not match. HER2 Low does not create a HER2 add-on path. | ❌ no | `backend/utils.js:621-625`, `backend/utils.js:563-575` |
| `addon_stage4_her2` | Q5 = Stage 4; Q11 = ER-/PR-; Q12 = HER-2 Positive (3+) | Code has Stage IV HER2+ branch but only for literal `Positive`; UI `HER-2 High (3+)` is not recognized. | ❌ no | `backend/utils.js:572-575`, `backend/utils.js:624` |
| `addon_stage4_erpr_her2` | Q5 = Stage 4; Q11 = any ER/PR+; Q12 = HER-2 Positive (3+) | Code has ER/HER2 combined branch but requires literal-positive checks and cannot detect UI strings. It also does not return a list containing core + add-on. | ❌ no | `backend/utils.js:621-623`, `backend/utils.js:563-575`, `backend/server.js:458-479` |

Matching rules: 4 / 16.

## 3. Specific high-risk checks

### Lobular override

Flag: partially correct.

- Correct: Lobular selection happens before biomarker PDF routing in the backend. If `lobularPdfName` is present, backend uses `LOBULAR_PDF_MAPPING` and skips `routePdfByBiomarker` (`backend/server.js:457-483`).
- Correct: Stage I/II/III/IV Lobular URLs exist and are mapped (`frontend/src/components/Survey.js:25-40`, `backend/utils.js:31-34`).
- Not correct: DCIS/Stage 0 + Lobular maps to `LOBULAR_Stage0.pdf`; canonical `core_lcis_lobular` expects Q5 = LCIS + Q6 = Lobular, and the canonical URL map chose `LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf`.
- Not correct: `computePackages(userStage, extracted)` still runs before the lobular override and can create non-lobular package labels from extracted biomarkers (`backend/server.js:454-455`, `backend/utils.js:475-520`). The delivered `pdf_url` is standalone Lobular, but the stored/displayed package list can still stack biomarker labels.

### Stage IV biomarker collapse

Flag: not implemented.

The requested collapse rule says Q14 BRCA+, Q15 PIK3CA+, Q16 ESR1+, Q17 PD-L1 high, Q18 MSI high, Q20 PTEN+, or Q21 AKT1+ with Stage IV should add exactly one "Targeted Therapy for positive biomarker in Metastatic BC" PDF.

- `canonical_rules.json` currently does not contain a package ID for this metastatic biomarker add-on, and `audit/canonical_url_map.json` has no URL for it.
- `routePdfByBiomarker` only accepts ER, PR, HER2, and BRCA inputs, but the Stage IV branch ignores BRCA and has no PIK3CA/ESR1/PD-L1/MSI/PTEN/AKT1 checks (`backend/utils.js:589-625`).
- `computePackages` can append several separate labels (`PARP inhibitors`, `PIK3CA-Targeted Therapy`, `ESR1-Targeted Therapy`, `PD-L1 Immunotherapy`, `MSI-High Targeted Therapy`, `AKT1 Inhibitors`) and does not collapse them to one add-on. PTEN has no branch (`backend/utils.js:511-518`).

### Stage IV ET-already-in-core

Flag: partially correct for early ET, incorrect for canonical Stage IV add-on IDs.

- The early-stage ET add-on is not explicitly implemented as a reusable add-on URL, so Stage IV does not add `addon_et_early_stage`.
- Stage IV ER/PR+ does route to a Stage IV ER/PR+ scenario only when `ERp && PRp` are true and values equal literal `Positive` (`backend/utils.js:621-624`).
- Spec says any ER or PR positive can trigger Stage IV ER/PR+ or ER/PR+/HER2+ depending on HER2; code requires both ER and PR positive for the non-HER2 Stage IV ER/PR+ PDF (`backend/utils.js:623`).

### HER-2 Low (1+/2+)

Flag: not conformant.

- For Stage II/III, code creates HER2 Low composite labels in `computePackages` when `anyHrPos && her2Low` (`backend/utils.js:495`, `backend/utils.js:502`), but canonical Stage II/III HER2 add-on requires HER-2 Positive (3+) only.
- For PDF routing, `her2IsPositive` explicitly treats Low as negative and only treats literal `Positive` as positive (`backend/utils.js:572-575`).
- For Stage IV, the user-specified check says HER2 Low should trigger the Stage IV HER2 add-on; implementation does not do that. It falls to ER/PR or core depending on other values (`backend/utils.js:621-625`).

### "Don't know" / "Not tested"

Flag: mostly safe against false positives, but brittle.

- `isPositive` only accepts literal `Positive` / `positive`, so `Not tested`, `Not sure`, and unknown-ish strings do not trigger `routePdfByBiomarker` positives (`backend/utils.js:563-565`).
- `her2IsPositive` only accepts literal `Positive` / `positive`, so `Not tested` / `Not sure` do not trigger HER2-positive routing (`backend/utils.js:572-575`).
- `computePackages` does not positively match `Not tested` for PIK3CA/ESR1/PD-L1/MSI/AKT1 (`backend/utils.js:514-518`).
- The `allUnknown` helper is exact-string and omits UI casing `Not sure`, but this usually still falls through to the plain core branch because all positive flags are false (`backend/utils.js:567-625`).

### DCIS / Stage 0 + LCIS

Flag: not conformant.

- LCIS is not selectable as Q5/stage in the implementation (`frontend/src/components/Survey.js:663-667`).
- DCIS/Stage 0 + Lobular maps to `Stage 0 Lobular` / `LOBULAR_Stage0.pdf`, not to `core_lcis_lobular` / `LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf` (`frontend/src/components/Survey.js:21-24`, `backend/utils.js:30`, `audit/canonical_url_map.json:3`).
- Non-lobular DCIS/Stage 0 uses `Stage0orDCIS_core info.pdf` through the biomarker router, while the canonical map chose `dcis-stage-0.pdf` (`backend/utils.js:54`, `backend/utils.js:648-649`, `audit/canonical_url_map.json:2`).

### Q22 metastasis sites (Stage IV only)

Flag: conformant.

- The frontend filters `spread` out unless `formData.stage === 'Stage IV'` (`frontend/src/components/Survey.js:97-100`).
- Submit stores `spread_locations` from `answers.spread` but allocation functions do not read `spread` (`backend/server.js:521`; allocation reads stage/biomarkers at `backend/server.js:451-481`).
- No package or PDF helper uses metastasis sites.

## 4. Bug list

### Critical

1. Biomarker-positive survey answers deliver the wrong PDF because `routePdfByBiomarker` positive checks only recognize literal `Positive`, not UI values such as `ER+ & PR+`, `HER-2 High (3+)`, `BRCA1+`, `BRCA2+`, or `Both` (`backend/utils.js:563-575`, `backend/utils.js:621-641`).
2. The app returns a single `pdf_url`, not the canonical list of core + add-on URLs. Additive rules in `canonical_rules.json` cannot be represented (`backend/server.js:458-479`, `backend/server.js:523`).
3. Package labels are computed from `extracted` instead of merged survey answers, so manual survey answers can be ignored in `treatment_packages` (`backend/server.js:454-455`).
4. LCIS cannot be selected and is not routed to `core_lcis_lobular`; DCIS/Stage 0 Lobular is mapped to a different Lobular Stage 0 asset (`frontend/src/components/Survey.js:21-24`, `frontend/src/components/Survey.js:663-667`).
5. Stage IV biomarker collapse to one metastatic biomarker add-on PDF is absent. Q15/Q16/Q17/Q18/Q20/Q21 are not inputs to PDF routing, BRCA is ignored in the Stage IV PDF branch, and `computePackages` can add multiple separate therapy labels (`backend/utils.js:589-625`, `backend/utils.js:511-518`).
6. Stage IV HER2 Low does not trigger the Stage IV HER2 add-on; Stage II/III HER2 Low can produce noncanonical composite labels (`backend/utils.js:495`, `backend/utils.js:502`, `backend/utils.js:572-575`).

### High

1. `audit/canonical_url_map.json` has no URLs for `addon_et_early_stage`, `addon_her2_stage2_3`, or `addon_brca_early_stage`, so even a corrected additive allocator could not deliver standalone early-stage add-on PDFs.
2. Stage I non-lobular routing uses `Stagel_BreastCancer_coreinfo.pdf` (letter `l`) in `BIOMARKER_PDF_URLS`, which is not one of the audited inventory URLs and likely produces a broken URL (`backend/utils.js:53`, `backend/utils.js:644-645`).
3. Stage II/III multiple-positive cases are exclusive and priority-based (`BRCA` before ER/HER2) instead of additive. A case that should receive multiple add-ons may get one combined scenario PDF or the wrong priority (`backend/utils.js:628-641`).
4. Stage IV ER/PR+ routing requires both ER and PR positive for the ER/PR+ PDF, while the spec trigger is any ER or PR positive (`backend/utils.js:623`).

### Medium

1. Lobular users receive the Lobular PDF, but stored/displayed `treatment_packages` can still include non-lobular biomarker-derived labels because `computePackages` runs before the lobular override (`backend/server.js:454-462`).
2. Plain core mappings are implicit fallbacks after biomarker checks rather than explicit `Q5 + Q6` package rules (`backend/utils.js:621-641`).
3. Implementation does not use package IDs from `canonical_rules.json`, which makes downstream comparison, analytics, and URL mapping fragile.
4. The canonical URL map is not imported or used anywhere in the allocation code; hardcoded legacy URL maps remain in `backend/utils.js`.

### Low

1. Stage labels use roman numerals in the UI (`Stage I`, `Stage II`, etc.) while canonical rules use numeric strings (`Stage 1`, `Stage 2`, etc.).
2. Alternate duplicate URLs are used in places where the audit selected cleaner canonical URLs, such as `Stage0orDCIS_core info.pdf` instead of `dcis-stage-0.pdf`.

## Coverage

Matching rules: 4 / 16.

Coverage percentage: `(4 / 16) * 100 = 25%`.
