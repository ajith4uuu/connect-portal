# Survey Audit

Sources audited:

- `BCC CONNECT Clinical Scenarios and Info Allocations v2.0 (1).xlsx`, sheet `Connect Survey Questions v1`
- `spec/canonical_rules.json`
- `frontend/src/components/Survey.js`
- `backend/server.js`
- `backend/translations.js`
- `backend/utils.js`

Implementation model found:

- The survey UI does not use `Q1` to `Q22` IDs. It uses app IDs such as `stage`, `cancerType`, `ERPR`, `HER2`, `BRCA`, and `spread`.
- Static screens are rendered in `frontend/src/components/Survey.js`; dynamic questions are returned by `GET /api/survey/:lang` in `backend/server.js`.
- Package labels are computed in `backend/utils.js` through `computePackages(userStage, extracted)`, which receives extracted report data, not merged survey answers.
- PDF routing uses `routePdfByBiomarker(stage, ER_status, PR_status, HER2_status, BRCA_status)`, but its positive checks expect literal `"Positive"` values and do not match UI option values like `"ER+ & PR+"`, `"HER-2 High (3+)"`, or `"BRCA1+"`.

## 1. Question-by-question diff table

| id | spec_text | impl_text | spec_options | impl_options | match? | notes |
| --- | --- | --- | --- | --- | --- | --- |
| Q1 | Opening statement, report disclaimer, and consent to continue | `Let's Get Started!`; consent screen includes intro and disclaimer text plus `Do you wish to continue?` | Yes, please continue; No, please exit | Yes, please continue; No, I do not wish to continue | ⚠️ semantic match but wording differs | Workbook has Q1 Opening and Q2 Report Disclaimer as separate rows; canonical combined these into Q1. Implementation exits on `no`. |
| Q2 | Privacy statement consent | `Privacy Statement`; `Do you consent?` | Yes, please continue; No, please exit | Yes, I consent; No, I do not wish to continue | ⚠️ semantic match but wording differs | Implementation exits on privacy `no`. It also inserts an app-only email/OTP screen before privacy. |
| Q3 | What is your gender designated at birth? | What is your gender designated at birth? | Female; Male | Male; Female | ⚠️ semantic match but option order differs | Exact wording; option set matches, order differs. |
| Q4 | What province/state and country are you located? | Province/State; Country | free text province/state; free text country | Province text; Country select: Canada, United States, Other | ⚠️ semantic match but input model differs | Country is not free text. Implementation also collects age on this screen, which is not in the canonical spec. |
| Q5 | What stage is your cancer? | Select Your Cancer Stage | DCIS / Stage 0; LCIS; Stage 1; Stage 2; Stage 3; Stage 4 | DCIS / Stage 0; Stage I; Stage II; Stage III; Stage IV | ⚠️ semantic match but options differ | Missing LCIS. Uses roman numerals in stored values, while spec uses numeric labels. |
| Q6 | What cell type is your cancer? | What cancer type was your breast cancer? | Lobular; Adenocarcinoma; Sarcoma; Inflammatory breast | Ductal carcinoma; Lobular carcinoma; Sarcoma; Inflammatory; Don't know | ⚠️ semantic match but options materially differ | Implementation split stage and cell type into `stage` and `cancerType`, which is good. Option mismatch remains: Adenocarcinoma missing; Ductal carcinoma and Don't know added. |
| Q7 | What year was your cancer diagnosed? | Year of diagnosis | scroll/free text | Generated year select, current year down to 1980 | ⚠️ semantic match but input model differs | Not free text; bounded select. |
| Q8 | Have you had your breasts described as 'dense breasts' by your doctor or radiologist? | Have you been told you have dense breasts? | No; Yes | Yes; No | ⚠️ semantic match but wording/order differs | Stored under `denseBreasts`; no allocation logic. |
| Q9 | How many lymph nodes were detected (or 'positive') for breast cancer cells at the time of your diagnosis? | # of positive lymph nodes at diagnosis? | 0 (none); 1-2 positive lymph nodes; 3-4 positive lymph nodes; >5 positive lymph nodes | 0 (none); 1; 2; 3; 4+ | ❌ mismatch | Buckets differ. Spec has grouped ranges, implementation has individual 1/2/3 and `4+`; `>5` is not representable. |
| Q10 | Which breast was been dianosed with cancer at the time of your diagnosis? | Which breast was diagnosed? | Right breast; Left breast; Both right and left breasts | Left; Right; Both | ⚠️ semantic match but wording/order differs | Same meaning, shorter implementation labels. |
| Q11 | What is your breast cancer's hormonal or 'endocrine' status? (Estrogen or ER and Progesterone or PR) | Hormonal/endocrine status (ER & PR)? | ER+ and PR+; ER- and PR+; ER+ and PR-; ER- and PR- | ER+ & PR+; ER+ & PR-; ER- & PR+; ER- & PR-; Not sure | ⚠️ semantic match but options differ | Adds `Not sure`. Implementation route logic does not recognize these UI values as positive in `routePdfByBiomarker`. |
| Q12 | What is your breast cancer's HER-2 biomarker status? | HER-2 biomarker status? | HER-2 Negative (0); HER-2 Low (1+ or 2+); HER-2 Positive (3+) | HER-2 High (3+); HER-2 Low (1+ or 2+); HER-2 Negative (0); Not sure | ⚠️ semantic match but options differ | `High (3+)` is semantically `Positive (3+)`; adds `Not sure`. PDF routing does not recognize the UI value as positive. |
| Q13 | What is your breast cancer's luminal subtype? | Luminal subtype? | Luminal A; Luminal B; Not sure or it is not reported on pathology report | Luminal A; Luminal B; Not sure | ⚠️ semantic match but wording differs | Implementation also has extra `Ki67`, which is mentioned in workbook notes but is not a canonical question. |
| Q14 | What is your breast cancer's BRCA 1 / BRCA 2 biomarker status? | BRCA1 / BRCA2 status? | BRCA 1- and BRCA 2-; BRCA 1+ and BRCA 2-; BRCA1+ and BRCA 2+; BRCA 1- and BRCA 2+; Not tested for this genetic or genomic mutation | Not tested; BRCA1+; BRCA2+; Both; Not sure | ⚠️ semantic match but options differ | Compact labels lose explicit negative partner status. `Both` maps to BRCA1+ and BRCA2+. Adds `Not sure`. |
| Q15 | What is your breast cancer's PIK3CA biomarker status? | PIK3CA status? | PIK3CA+; PIK3CA-; Not tested | Not tested; Positive; Negative; Not sure | ⚠️ semantic match but options differ | Canonical marks info_only; implementation adds targeted therapy from extracted data when positive. |
| Q16 | What is your breast cancer's ESR1 biomarker status? | ESR1 status? | ESR1 mutation+; ESR1 wild type; Not tested | Not tested; Positive; Negative; Not sure | ⚠️ semantic match but options differ | Canonical marks info_only; implementation adds targeted therapy from extracted data when positive. |
| Q17 | What is your breast cancer's PD-L1 biomarker status? | PD-L1 status? | PD-L1 low; PD-L1 high; Not tested | Not tested; High expression; Low expression; Not sure | ⚠️ semantic match but options differ | Canonical marks info_only; implementation adds PD-L1 therapy from extracted data when high. |
| Q18 | What is your breast cancer's MSI biomarker status? | MSI status? | MSI low; MSI high; Not tested | Not tested; MSI-High; MSI-Low; Not sure | ⚠️ semantic match but options differ | Canonical marks info_only; implementation adds MSI targeted therapy from extracted data when high. |
| Q19 | Missing from spec numbering | No Q19 field | N/A | N/A | ✅ exact skip | Implementation does not use Q-number IDs and does not define Q19. |
| Q20 | What is your breast cancer's PTEN biomarker status? | PTEN status? | PTEN+; PTEN-; Not tested | Not tested; Positive; Negative; Not sure | ⚠️ semantic match but options differ | Canonical marks info_only. Implementation stores PTEN but has no package branch for PTEN. |
| Q21 | What is your breast cancer's AKT1 biomarker status? | AKT1 status? | AKT1 mutation+; AKT1-; Not tested | Not tested; Mutation detected; Not sure | ❌ mismatch | Cannot select explicit AKT1 negative. Implementation adds AKT1 inhibitors from extracted data when mutation is detected. |
| Q22a | Have you been told your breast cancer has another gene mutation that has not been listed here? | Missing | free text | Missing | ❌ missing in implementation | Not stored; not available for future updates. |
| Q22b | Applicable for Stage 4 Metastatic Only: where has the breast cancer spread? Pick all that apply | If Stage IV: where has it spread? (Optional) | I do not have breast cancer that has spread to another organ in my body; Bone; Liver; Lung(s); Brain; Lymph Nodes; Eye; Other | Same list | ⚠️ semantic match but wording differs | Correctly split from Q22a as `spread`; hidden unless Stage IV. |
| extra:email | Not in spec | Email Consent with OTP | N/A | Email Address; OTP code | ❌ extra in implementation | App-only identity/communication flow. Not a spec question. |
| extra:upload | Not in spec | Pathology Report upload | N/A | Yes; No; file upload | ❌ extra in implementation | App-only document upload flow. |
| extra:age | Not in spec | Age at breast cancer diagnosis | N/A | number input | ❌ extra in implementation | Stored and extracted, but not in canonical questions. |
| extra:stageConfirm | Not in spec | Confirm Your Cancer Stage | N/A | Yes, proceed; No, let me change | ❌ extra in implementation | App-only confirmation step. |
| extra:Ki67 | Mentioned only as workbook note, not canonical question | Ki-67 status? | N/A | Not tested; Low (<20%); High (>=20%); Not sure | ❌ extra in implementation | Not in `canonical_rules.json`. |

## 2. Trigger logic diff

Important implementation caveat: `treatment_packages` are computed from `extracted`, not from merged survey answers. A user manually selecting `ERPR`, `HER2`, `BRCA`, etc. can affect `biomarkers` passed to PDF routing, but the current route helper's positive checks do not match the UI option strings.

| question | answer | spec trigger | implementation trigger | divergence |
| --- | --- | --- | --- | --- |
| Q5 | DCIS / Stage 0 | `core_dcis_stage0` | `Core package for DCIS / Stage 0`; PDF core | ⚠️ Maps semantically, but package ID not used. |
| Q5 | LCIS | `core_lcis_lobular` with Q6 Lobular | Missing from stage dropdown | ❌ LCIS cannot be selected. |
| Q5 | Stage 1 | `core_stage1`; plus `addon_et_early_stage` if Q11 ER/PR+ | `Core package for Stage I`; no endocrine add-on branch for Stage I | ❌ Stage I endocrine add-on missing. |
| Q5 | Stage 2 | `core_stage2`; add-ons from Q11/Q12/Q14 | Chooses one composite Stage II package from extracted biomarkers, then appends generic therapy labels | ❌ Exclusive/priority scenario model differs from additive spec model. |
| Q5 | Stage 3 | `core_stage3`; add-ons from Q11/Q12/Q14 | Chooses one composite Stage III package from extracted biomarkers, then appends generic therapy labels | ❌ Exclusive/priority scenario model differs from additive spec model. |
| Q5 | Stage 4 | `core_stage4`; Stage IV Q11/Q12 add-ons | Chooses one Stage IV scenario package; BRCA can become Stage IV BRCA package even though not canonical add-on | ❌ Stage IV BRCA package exists in code but not canonical rules. |
| Q6 | Lobular | Lobular core variant for selected stage | Frontend sets `lobularPdfName` and backend chooses lobular PDF | ⚠️ PDF handled, but `treatment_packages` still computed from non-lobular `computePackages`. |
| Q6 | any non-Lobular | Non-lobular core package by selected stage | No explicit non-lobular branch; falls through when no `lobularPdfName` | ⚠️ Implicit branch, not explicit. |
| Q6 | Adenocarcinoma | Non-lobular | Missing option | ❌ Cannot select. |
| Q6 | Sarcoma | Non-lobular | Stored as `cancerType`; no package-specific branch | ⚠️ Falls through implicitly. |
| Q6 | Inflammatory breast | Non-lobular | Option label is `Inflammatory`; no package-specific branch | ⚠️ Falls through implicitly and wording differs. |
| Q11 | ER+ and PR+ | `addon_et_early_stage` for Stage 1/2/3; `addon_stage4_erpr` or `addon_stage4_erpr_her2` for Stage 4 depending Q12 | `computePackages` detects `ER+` from extracted `ERPR`; route helper does not detect UI value | ❌ Survey answer routing broken for PDF helper; treatment package uses extracted only. |
| Q11 | ER+ and PR- | Same as ER/PR+ positive | Same extracted-only package behavior; route helper does not detect UI value | ❌ Same divergence. |
| Q11 | ER- and PR+ | Same as ER/PR+ positive | Same extracted-only package behavior; route helper does not detect UI value | ❌ Same divergence. |
| Q11 | ER- and PR- | No endocrine add-on; can combine with HER2+ for `addon_stage4_her2` | Extracted `ERPR` with no positives can produce HER2/core branches | ⚠️ Depends on extracted data, not survey answer. |
| Q12 | HER-2 Negative (0) | No Stage II/III HER2 add-on; supports Stage IV ER/PR+ path when Q11 positive | Extracted negative mostly falls to ERPR/core branches | ⚠️ Semantically okay only when extracted data matches. |
| Q12 | HER-2 Low (1+ or 2+) | No Stage II/III HER2 add-on; canonical Stage IV ER/PR+ path if Q11 positive | `computePackages` can create Stage II/III `ER/PR+/HER2 Low package`; route helper treats low as negative | ❌ Stage II/III HER2 Low scenario is not in canonical spec. |
| Q12 | HER-2 Positive (3+) | `addon_her2_stage2_3` for Stage 2/3; Stage IV HER2 paths | Extracted `(3+)` triggers HER2 labels; route helper does not detect UI `HER-2 High (3+)` | ❌ UI option mismatch breaks answer-based PDF positive detection. |
| Q14 | BRCA negative/not tested | No BRCA add-on | `brcaPos` false if extracted lacks `+` | ⚠️ Semantically okay only for extracted/package labels. |
| Q14 | Any BRCA+ | `addon_brca_early_stage` for Stage 2/3 only | Stage II/III BRCA package; Stage IV BRCA package; generic `PARP inhibitors` for any stage | ❌ Stage IV BRCA and global PARP behavior are not canonical add-on rules. |
| Q15 | PIK3CA+ | Canonical `info_only` | Adds `PIK3CA-Targeted Therapy` from extracted data when `/Positive/i` | ❌ Implementation creates non-canonical package effect. |
| Q15 | PIK3CA- or not tested | Canonical `info_only` | No package branch | ✅ No allocation. |
| Q16 | ESR1 mutation+ | Canonical `info_only` | Adds `ESR1-Targeted Therapy` from extracted data when `/Positive/i` | ❌ Implementation creates non-canonical package effect. |
| Q16 | ESR1 wild type or not tested | Canonical `info_only` | No package branch | ✅ No allocation. |
| Q17 | PD-L1 high | Canonical `info_only` | Adds `PD-L1 Immunotherapy` from extracted data when `/High/i` | ❌ Implementation creates non-canonical package effect. |
| Q17 | PD-L1 low or not tested | Canonical `info_only` | No package branch | ✅ No allocation. |
| Q18 | MSI high | Canonical `info_only` | Adds `MSI-High Targeted Therapy` from extracted data when `/High/i` | ❌ Implementation creates non-canonical package effect. |
| Q18 | MSI low or not tested | Canonical `info_only` | No package branch | ✅ No allocation. |
| Q20 | PTEN+ | Canonical `info_only` | Stored but no package branch | ✅ No allocation. |
| Q20 | PTEN- or not tested | Canonical `info_only` | No package branch | ✅ No allocation. |
| Q21 | AKT1 mutation+ | Canonical `info_only` | Adds `AKT1 Inhibitors` from extracted data when `/Mutation/i` | ❌ Implementation creates non-canonical package effect. |
| Q21 | AKT1- or not tested | Canonical `info_only` | No explicit AKT1 negative option in UI | ❌ Missing branch/value for AKT1-. |

## 3. Known spec quality issues to handle in code

| issue | status | audit finding |
| --- | --- | --- |
| Q6 is used for two things: stage and cell type. Implementation must split or rename. | ✅ handled | Implementation uses `stage` for stage and `cancerType` for cell type. It does not use Q6 IDs, but it does split the concepts. |
| Q19 is missing from spec numbering. Implementation should skip 19 or renumber cleanly. | ✅ handled | Implementation uses semantic IDs and has no Q19 field. |
| Q22 is used for two things: other gene mutation and Stage IV metastasis sites. Implementation should split these. | ❌ partially handled | Stage IV metastasis sites are split as `spread`; the "other gene mutation" free-text field is missing and not stored. |
| Q1, Q2, Q3 are exit-survey screens in the workbook. Verify they do not drive allocation logic. | ⚠️ partially handled | Consent and privacy screens exit and do not drive allocation. The report disclaimer is folded into the consent screen. Implementation's Q3-equivalent privacy does not drive allocation. Gender does not drive allocation. |
| Q22 other gene mutation is collected for future use only. Verify it is stored but does not affect package selection. | ❌ not handled | It does not affect package selection, but it is not collected or stored. |

## 4. Coverage matrix

| question | option | implementation handler | status |
| --- | --- | --- | --- |
| Q1 | Yes, please continue | Advances from consent screen | ✅ explicit |
| Q1 | No, please exit | Redirects to Breast Cancer Canada | ✅ explicit |
| Q2 | Yes, please continue / I consent | Advances from privacy screen | ✅ explicit |
| Q2 | No, please exit | Redirects to Breast Cancer Canada | ✅ explicit |
| Q3 | Female | Stored as `gender` | ✅ explicit |
| Q3 | Male | Stored as `gender` | ✅ explicit |
| Q4 | Province/state free text | Stored as `province` | ✅ explicit |
| Q4 | Country free text | Replaced by country dropdown | ⚠️ partial |
| Q5 | DCIS / Stage 0 | Stored as `stage`; package/pdf core branch exists | ✅ explicit |
| Q5 | LCIS | Missing from dropdown | ❌ missing |
| Q5 | Stage 1 | Stored as `Stage I`; core branch exists | ⚠️ semantic only |
| Q5 | Stage 2 | Stored as `Stage II`; composite scenario branches exist | ⚠️ model differs |
| Q5 | Stage 3 | Stored as `Stage III`; composite scenario branches exist | ⚠️ model differs |
| Q5 | Stage 4 | Stored as `Stage IV`; composite scenario branches exist | ⚠️ model differs |
| Q6 | Lobular | `cancerType` triggers lobular PDF map | ✅ explicit |
| Q6 | Adenocarcinoma | No option | ❌ missing |
| Q6 | Sarcoma | Stored but no explicit package branch | ⚠️ implicit non-lobular |
| Q6 | Inflammatory breast | Stored as `Inflammatory`; no explicit package branch | ⚠️ implicit non-lobular |
| Q7 | Diagnosis year | Generated select from current year to 1980 | ✅ explicit, but not free text |
| Q8 | No | Stored as `denseBreasts` | ✅ explicit |
| Q8 | Yes | Stored as `denseBreasts` | ✅ explicit |
| Q9 | 0 (none) | Stored as `lymphNodes` | ✅ explicit |
| Q9 | 1-2 positive lymph nodes | No exact grouped option; user must choose `1` or `2` | ❌ missing exact branch |
| Q9 | 3-4 positive lymph nodes | No exact grouped option; user must choose `3` or `4+` | ❌ missing exact branch |
| Q9 | >5 positive lymph nodes | No exact option; `4+` is broader | ❌ missing exact branch |
| Q10 | Right breast | Stored as `Right` | ⚠️ semantic only |
| Q10 | Left breast | Stored as `Left` | ⚠️ semantic only |
| Q10 | Both right and left breasts | Stored as `Both` | ⚠️ semantic only |
| Q11 | ER+ and PR+ | UI option exists as `ER+ & PR+`; route helper does not treat as positive | ❌ handler mismatch |
| Q11 | ER- and PR+ | UI option exists as `ER- & PR+`; route helper does not treat as positive | ❌ handler mismatch |
| Q11 | ER+ and PR- | UI option exists as `ER+ & PR-`; route helper does not treat as positive | ❌ handler mismatch |
| Q11 | ER- and PR- | UI option exists as `ER- & PR-`; no endocrine branch | ⚠️ semantic only |
| Q12 | HER-2 Negative (0) | UI option exists | ✅ explicit |
| Q12 | HER-2 Low (1+ or 2+) | UI option exists; implementation creates Stage II/III HER2-low scenario not in spec | ⚠️ divergent branch |
| Q12 | HER-2 Positive (3+) | UI option exists as `HER-2 High (3+)`; route helper does not treat as positive | ❌ handler mismatch |
| Q13 | Luminal A | Stored as `luminal` | ✅ explicit |
| Q13 | Luminal B | Stored as `luminal` | ✅ explicit |
| Q13 | Not sure or not reported | Stored as `Not sure` | ⚠️ semantic only |
| Q14 | BRCA 1- and BRCA 2- | No exact option; likely `Not tested` or absent | ❌ missing exact branch |
| Q14 | BRCA 1+ and BRCA 2- | UI option `BRCA1+`; route helper does not treat as positive | ❌ handler mismatch |
| Q14 | BRCA1+ and BRCA 2+ | UI option `Both`; route helper does not treat as positive | ❌ handler mismatch |
| Q14 | BRCA 1- and BRCA 2+ | UI option `BRCA2+`; route helper does not treat as positive | ❌ handler mismatch |
| Q14 | Not tested | UI option exists | ✅ explicit |
| Q15 | PIK3CA+ | UI option `Positive`; stored, extracted-only package branch exists | ⚠️ divergent branch |
| Q15 | PIK3CA- | UI option `Negative`; stored | ✅ explicit |
| Q15 | Not tested | UI option exists | ✅ explicit |
| Q16 | ESR1 mutation+ | UI option `Positive`; stored, extracted-only package branch exists | ⚠️ divergent branch |
| Q16 | ESR1 wild type | UI option `Negative`; stored | ⚠️ semantic only |
| Q16 | Not tested | UI option exists | ✅ explicit |
| Q17 | PD-L1 low | UI option `Low expression`; stored | ⚠️ semantic only |
| Q17 | PD-L1 high | UI option `High expression`; stored, extracted-only package branch exists | ⚠️ divergent branch |
| Q17 | Not tested | UI option exists | ✅ explicit |
| Q18 | MSI low | UI option `MSI-Low`; stored | ⚠️ semantic only |
| Q18 | MSI high | UI option `MSI-High`; stored, extracted-only package branch exists | ⚠️ divergent branch |
| Q18 | Not tested | UI option exists | ✅ explicit |
| Q20 | PTEN+ | UI option `Positive`; stored, no package branch | ✅ explicit |
| Q20 | PTEN- | UI option `Negative`; stored | ✅ explicit |
| Q20 | Not tested | UI option exists | ✅ explicit |
| Q21 | AKT1 mutation+ | UI option `Mutation detected`; stored, extracted-only package branch exists | ⚠️ divergent branch |
| Q21 | AKT1- | Missing exact negative option | ❌ missing |
| Q21 | Not tested | UI option exists | ✅ explicit |
| Q22a | Other gene mutation free text | Missing field | ❌ missing |
| Q22b | I do not have breast cancer that has spread to another organ in my body | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Bone | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Liver | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Lung(s) | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Brain | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Lymph Nodes | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Eye | Stored in `spread` when Stage IV | ✅ explicit |
| Q22b | Other | Stored in `spread` when Stage IV | ✅ explicit |

## Verdict

Material gaps — list below:

1. The app does not expose LCIS as a stage option, even though `core_lcis_lobular` exists in the canonical rules.
2. The app is missing Q22a, the "other gene mutation" free-text field, so future-use data is not stored.
3. `treatment_packages` are computed from extracted report data rather than merged survey answers, causing manual questionnaire answers to be ignored for package labels.
4. PDF routing positive checks expect literal `"Positive"` and do not match the UI's ER/PR, HER2, or BRCA values.
5. The implementation uses composite Stage II/III scenario packages and extra targeted therapy labels instead of the canonical additive package IDs.
6. Several option sets materially drift from the spec, especially Q6 cell type, Q9 lymph node buckets, Q14 BRCA, and Q21 AKT1.
