# PDF Inventory Audit

Source files:

- `spec/canonical_rules.json`
- `pdf_urls.txt`

Normalization used: URL-decoded filename, lowercase, removed `.pdf`, removed trailing version suffixes such as `_1` and `_2`, normalized `+` and `plus`, collapsed `-`, `_`, spaces, and punctuation into comparable tokens, and treated roman stage labels (`I`, `II`, `III`, `IV`) as stage numbers where needed.

## 1. Confirmed mappings

These mappings are safe one-package choices for the current `core_packages.id` / `addon_packages.id` model. The Stage II/III biomarker files are documented below as combined scenario PDFs, not standalone add-on package PDFs.

| package_id | chosen_url | alternates_ignored |
| --- | --- | --- |
| `core_dcis_stage0` | `https://storage.googleapis.com/bcc-connect-pdfs/con/dcis-stage-0.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%200%20or%20DCIS%20core%20info_1.pdf`<br>`https://storage.googleapis.com/bcc-connect-pdfs/con/Stage0orDCIS_core%20info.pdf` |
| `core_lcis_lobular` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_Stage0.pdf` |
| `core_stage1` | `https://storage.googleapis.com/bcc-connect-pdfs/con/stage-i.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20I%20Breast%20Cancer%20core%20info_1.pdf`<br>`https://storage.googleapis.com/bcc-connect-pdfs/con/StageI_BreastCancer_coreinfo.pdf` |
| `core_stage1_lobular` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/STAGE_1_LOBULAR_BREAST_CANCER_2.pdf` |
| `core_stage2` | `https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer%20_coreinfo.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%202%20Breast%20Cancer%20core%20info_1.pdf` |
| `core_stage2_lobular` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf` | none |
| `core_stage3` | `https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BreastCancer_coreinfo.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20III%20Breast%20Cancer%20core%20info_1.pdf` |
| `core_stage3_lobular` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf` | none |
| `core_stage4` | `https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iv.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20IV%20Breast%20Cancer%20core%20info_1.pdf`<br>`https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_core_info.pdf` |
| `core_stage4_lobular` | `https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage_IV_ILC_Breast_Cancer_2.pdf` |
| `addon_stage4_erpr` | `https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+_PR+.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20IV%20Breast%20Cancer_ER%20PR_1.pdf` |
| `addon_stage4_her2` | `https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_HER2+.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20IV%20Breast%20Cancer_HER_1.pdf` |
| `addon_stage4_erpr_her2` | `https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+PR+_HER2+.pdf` | `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage%20IV%20Breast%20Cancer_ER%20PR_HER_1.pdf` |

## 2. Duplicate sets

| normalized group | keep | retire |
| --- | --- | --- |
| DCIS/Stage 0 core | `dcis-stage-0.pdf` | `Stage 0 or DCIS core info_1.pdf`, `Stage0orDCIS_core info.pdf` |
| LCIS / Lobular Stage 0 core | `LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf` | `LOBULAR_Stage0.pdf` |
| Stage I core | `stage-i.pdf` | `Stage I Breast Cancer core info_1.pdf`, `StageI_BreastCancer_coreinfo.pdf` |
| Stage I Lobular core | `LOBULAR_StageI.pdf` | `STAGE_1_LOBULAR_BREAST_CANCER_2.pdf` |
| Stage II core | `StageII_BreastCancer _coreinfo.pdf` | `Stage 2 Breast Cancer core info_1.pdf` |
| Stage III core | `StageIII_BreastCancer_coreinfo.pdf` | `Stage III Breast Cancer core info_1.pdf` |
| Stage IV core | `stage-iv.pdf` | `Stage IV Breast Cancer core info_1.pdf`, `StageIV_BreastCancer_core_info.pdf` |
| Stage IV Lobular core | `LOBULAR_StageIV.pdf` | `Stage_IV_ILC_Breast_Cancer_2.pdf` |
| Stage IV ER/PR+ scenario | `StageIV_BreastCancer_ER+_PR+.pdf` | `Stage IV Breast Cancer_ER PR_1.pdf` |
| Stage IV HER2+ scenario | `StageIV_BreastCancer_HER2+.pdf` | `Stage IV Breast Cancer_HER_1.pdf` |
| Stage IV ER/PR+/HER2+ scenario | `StageIV_BreastCancer_ER+PR+_HER2+.pdf` | `Stage IV Breast Cancer_ER PR_HER_1.pdf` |
| Stage II ER/PR+ combined scenario | `stage-ii-erprplus.pdf` | `Stage II  ER+ or PR+_1.pdf`, `StageII_ER+orPR+.pdf` |
| Stage II HER2+ combined scenario | `stage-ii-her2plus.pdf` | `Stage II  HER2+_1.pdf`, `StageII_HER2+.pdf` |
| Stage II BRCA+ combined scenario | `stage-ii-brca-plus.pdf` | `Stage II Breast Cancer_BRCA+_1.pdf`, `StageII_BreastCancer_BRCA+.pdf` |
| Stage II ER/PR+/HER2+ combined scenario | `stage-ii-erprplus-her2plus.pdf` | `Stage II ERPR+_HER2+_1.pdf`, `StageII_ER+orPR+_HER2+.pdf` |
| Stage III ER/PR+ combined scenario | `stage-iii-erprplus.pdf` | `Stage III  ER+ or PR+_1.pdf`, `StageIII_ER+orPR+.pdf` |
| Stage III HER2+ combined scenario | `stage-iii-her2plus.pdf` | `Stage III  HER2+_1.pdf`, `StageIII_HER2+.pdf` |
| Stage III BRCA+ combined scenario | `stage-iii-brca-plus.pdf` | `Stage III  BRCA+_1.pdf`, `StageIII_BRCA+.pdf` |
| Stage III ER/PR+/HER2+ combined scenario | `stage-iii-erprplus-her2plus.pdf` | `Stage III ER PR+_HER2+_1.pdf`, `StageIII_ER+orPR+HER2+.pdf` |
| Suspected Stage II Lobular typo duplicate | `LOBULAR_StageII.pdf` | `LCIC_stage_II_2.pdf` pending content verification |
| Suspected Stage III Lobular typo duplicate | `LOBULAR_StageIII.pdf` | `LCIC_stage_III_2.pdf` pending content verification |

## 3. Missing PDFs

The bucket follows a mixed model:

- Core packages are mostly one PDF per package.
- Stage IV add-on packages are one PDF per package/scenario and can be mapped directly.
- Stage II and Stage III add-ons are baked into combined scenario PDFs, such as `stage-ii-her2plus.pdf` and `stage-iii-her2plus.pdf`, rather than provided as standalone reusable add-on PDFs.

Packages in `canonical_rules.json` with no safe one-package URL:

| package_id | reason |
| --- | --- |
| `addon_et_early_stage` | No standalone "Endocrine Therapy for Early Stage I, II or III Breast Cancer" PDF found. Stage II and Stage III ER/PR+ combined scenario PDFs exist, but there is no Stage I ER/PR+ scenario and no reusable add-on PDF. |
| `addon_her2_stage2_3` | No standalone "HER-2 Targeted Therapy for Stage II and III Breast Cancer" PDF found. Stage II and Stage III HER2+ combined scenario PDFs exist. |
| `addon_brca_early_stage` | No standalone "BRCA Targeted Therapy for Early Stage Breast Cancer" PDF found. Stage II and Stage III BRCA+ combined scenario PDFs exist. |

Lobular coverage is present for every expected stage label: `LOBULAR_Stage0.pdf`, `LOBULAR_StageI.pdf`, `LOBULAR_StageII.pdf`, `LOBULAR_StageIII.pdf`, and `LOBULAR_StageIV.pdf`. For the canonical map, `LOBULAR_Stage0.pdf` is treated as an alternate for `core_lcis_lobular` because LCIS is the Stage 0 lobular/in-situ package in the spec.

The requested "Metastatic Biomarker" standalone PDF is not present. It is also not a package ID in `canonical_rules.json`; the prior spec folded several metastatic biomarkers into Stage IV core or left them as `info_only`.

## 4. Orphan PDFs

| url | finding | recommendation |
| --- | --- | --- |
| `https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iii-tnbc.pdf` | TNBC is not a named package or add-on in `canonical_rules.json`. It may be a Stage III core variant because the spec says Stage III core includes "I/O for TNBC", but there is already a clean Stage III core PDF. | Do not map automatically. Verify content against `core_stage3`; if identical or superseded, retire it. If distinct, add an explicit `core_stage3_tnbc` or scenario-level routing rule before use. |
| `https://storage.googleapis.com/bcc-connect-pdfs/con/LCIC_stage_II_2.pdf` | "LCIC" is not a spec term. LCIS is in-situ and only represented as Stage 0/LCIS; for Stage II this is likely a typo for ILC/invasive lobular carcinoma, but `LOBULAR_StageII.pdf` already exists. | Treat as orphan until content is verified. Prefer `LOBULAR_StageII.pdf`; retire this if duplicate. |
| `https://storage.googleapis.com/bcc-connect-pdfs/con/LCIC_stage_III_2.pdf` | Same issue as Stage II: "LCIC" does not match the spec and likely intends ILC/invasive lobular carcinoma. `LOBULAR_StageIII.pdf` already exists. | Treat as orphan until content is verified. Prefer `LOBULAR_StageIII.pdf`; retire this if duplicate. |
| `https://storage.googleapis.com/bcc-connect-pdfs/con/STAGE_1_LOBULAR_BREAST_CANCER_2.pdf` | This normalizes to the same package as `LOBULAR_StageI.pdf`. | Duplicate, not a true orphan. Keep `LOBULAR_StageI.pdf`; retire this filename. |
| `https://storage.googleapis.com/bcc-connect-pdfs/con/Stage_IV_ILC_Breast_Cancer_2.pdf` | ILC means invasive lobular carcinoma and normalizes to the same package as `LOBULAR_StageIV.pdf`. | Duplicate, not a true orphan. Keep `LOBULAR_StageIV.pdf`; retire this filename. |

The Stage II/III ER/PR+, HER2+, BRCA+, and ER/PR+/HER2+ files are not counted as strict orphans because their filenames map to known add-on concepts. They are off-model for `canonical_url_map.json`, however, because the current spec has generic add-on package IDs while the bucket stores stage-specific combined scenario PDFs.

## 5. Recommended canonical URL map

The application should use `audit/canonical_url_map.json` as the one-package URL source of truth for the package IDs that have safe one-to-one PDFs:

```json
{
  "core_dcis_stage0": "https://storage.googleapis.com/bcc-connect-pdfs/con/dcis-stage-0.pdf",
  "core_lcis_lobular": "https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf",
  "core_stage1": "https://storage.googleapis.com/bcc-connect-pdfs/con/stage-i.pdf",
  "core_stage1_lobular": "https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf",
  "core_stage2": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer%20_coreinfo.pdf",
  "core_stage2_lobular": "https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf",
  "core_stage3": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BreastCancer_coreinfo.pdf",
  "core_stage3_lobular": "https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf",
  "core_stage4": "https://storage.googleapis.com/bcc-connect-pdfs/con/stage-iv.pdf",
  "core_stage4_lobular": "https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf",
  "addon_stage4_erpr": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+_PR+.pdf",
  "addon_stage4_her2": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_HER2+.pdf",
  "addon_stage4_erpr_her2": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER+PR+_HER2+.pdf"
}
```

Executive summary: I found 21 duplicate or suspected-duplicate filename groups, 3 spec package IDs missing safe standalone PDFs, and 3 true orphan/ambiguous PDFs (`stage-iii-tnbc.pdf`, `LCIC_stage_II_2.pdf`, `LCIC_stage_III_2.pdf`). The bucket is not production-ready as-is for the current canonical package model: core and Stage IV scenario routing can be made reliable with the canonical map above, but Stage II/III add-ons need either standalone add-on PDFs or a formal scenario-level URL map before the app can route every spec package cleanly.
