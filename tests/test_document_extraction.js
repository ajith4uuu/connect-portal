const assert = require('assert');

const { extractDataFromText, detectReportType } = require('../backend/utils');

const cases = [
  {
    name: 'ER positive and PR negative with receptor names',
    text: `
      Biomarker report
      Estrogen Receptor (ER): POSITIVE, 95% nuclear staining
      Progesterone Receptor (PR): NEGATIVE, <1% nuclear staining
      HER2 IHC: 3+ positive
      Histologic type: Invasive ductal carcinoma
    `,
    expected: {
      ERPR: 'ER+ and PR-',
      HER2: 'HER-2 Positive (3+)',
      cancerType: 'Adenocarcinoma'
    }
  },
  {
    name: 'ER and PgR on table-like rows',
    text: `
      Test Result Percent
      ER Positive 80%
      PgR Positive 65%
      HER-2/neu score 1+
    `,
    expected: {
      ERPR: 'ER+ and PR+',
      HER2: 'HER-2 Low (1+ or 2+)'
    }
  },
  {
    name: 'Both hormone receptors negative',
    text: `
      ER: Negative 0% nuclear staining
      PR: Negative 0% nuclear staining
      HER2: Negative (0)
    `,
    expected: {
      ERPR: 'ER- and PR-',
      HER2: 'HER-2 Negative (0)'
    }
  },
  {
    name: 'M Mouse surgical pathology report',
    text: `
      SURGICAL PATHOLOGY REPORT
      Date of Birth: 10/12/1978
      Collection Date: 07/12/2026
      Report Date: 07/15/2026
      Ordering Physician: Alex Example, MD
      A 47-year-old woman underwent a left breast lumpectomy.
      Final Diagnosis: Invasive ductal carcinoma, grade 2.
      Pathologic Stage: pT2 pN0, Stage IIA.
      Sentinel lymph nodes: 0/3 positive.
      Estrogen Receptor (ER) Status Negative
      Percentage of cells with nuclear positivity: 0%
      Progesterone Receptor (PR) Status Positive
      Percentage of cells with nuclear positivity: 25%
      HER2 Protein Expression (IHC) (4B5 Clone) Equivocal (2+)
      HER2 FISH: Negative (not amplified)
      This tumor meets HER2-low status due to IHC 2+ / FISH-negative.
    `,
    expected: {
      age: '47',
      province: 'Not available',
      stage: 'Stage II',
      cancerType: 'Adenocarcinoma',
      lymphNodes: '0 (none)',
      ERPR: 'ER- and PR+',
      HER2: 'HER-2 Low (1+ or 2+)'
    }
  },
  {
    name: 'D Duck combined surgical pathology and germline report',
    text: `
      SURGICAL PATHOLOGY REPORT
      Date of Birth: 04/25/1978
      Report Date: 06/22/2026
      Age: 47
      Histologic Type: Invasive Ductal Carcinoma (Adenocarcinoma)
      Number of Positive Nodes: 5 nodes involved by metastatic adenocarcinoma
      Pathologic Stage Group: Stage III A (pT2, pN2a, cM0)
      Estrogen Receptor (ER): Negative, 0%
      Progesterone Receptor (PR): Positive, 35%
      HER2/neu IHC: Low (1+)
      Germline Molecular Genetics
      BRCA1: Positive
      BRCA2: Negative
    `,
    expected: {
      age: '47',
      stage: 'Stage III',
      cancerType: 'Adenocarcinoma',
      lymphNodes: '5 positive lymph nodes',
      ERPR: 'ER- and PR+',
      HER2: 'HER-2 Low (1+ or 2+)',
      BRCA: 'BRCA1+',
      reportType: 'combined'
    }
  }
];

const failures = [];
for (const testCase of cases) {
  const actual = {
    ...extractDataFromText(testCase.text),
    reportType: detectReportType(testCase.text)
  };
  try {
    for (const [field, expected] of Object.entries(testCase.expected)) {
      assert.strictEqual(actual[field], expected, `${field} did not match`);
    }
  } catch (error) {
    failures.push({
      name: testCase.name,
      expected: testCase.expected,
      actual: Object.fromEntries(Object.keys(testCase.expected).map((field) => [field, actual[field]])),
      error: error.message
    });
  }
}

console.log(`document extraction cases: ${cases.length}`);
console.log(`passed: ${cases.length - failures.length}`);
console.log(`failed: ${failures.length}`);

if (failures.length) {
  console.log(JSON.stringify(failures, null, 2));
  process.exitCode = 1;
}
