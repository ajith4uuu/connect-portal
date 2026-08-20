const fs = require('fs');
const path = require('path');

const { allocateFromCanonicalAnswers, applyPdfUrlMap } = require('../backend/allocation');

const casesPath = path.join(__dirname, 'allocation_cases.json');
const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));

function actualPdfUrls(input) {
  return allocateFromCanonicalAnswers(input).pdfUrls;
}

function normalizeSet(values) {
  return [...new Set(values.filter(Boolean))].sort();
}

function diffSets(expected, actual) {
  const expectedSet = new Set(expected);
  const actualSet = new Set(actual);
  return {
    missing: expected.filter((url) => !actualSet.has(url)),
    extra: actual.filter((url) => !expectedSet.has(url))
  };
}

let passed = 0;
const failures = [];

for (const testCase of cases) {
  const expected = normalizeSet(testCase.expected_pdf_urls);
  const actual = normalizeSet(actualPdfUrls(testCase.input));
  const { missing, extra } = diffSets(expected, actual);

  if (missing.length === 0 && extra.length === 0) {
    passed += 1;
  } else {
    failures.push({
      id: testCase.id,
      name: testCase.name,
      missing,
      extra,
      expected,
      actual,
      input: testCase.input
    });
  }
}

const overrideUrl = 'https://example.com/custom-stage-ii.pdf';
const overrideAllocation = applyPdfUrlMap(
  allocateFromCanonicalAnswers({
    Q5: 'Stage 2',
    Q6_cell_type: 'Adenocarcinoma',
    Q11: 'ER- and PR-',
    Q12: 'HER-2 Negative (0)',
    Q14: 'BRCA 1- and BRCA 2-'
  }),
  { core_stage2: overrideUrl }
);
if (overrideAllocation.pdfUrls.length === 1 && overrideAllocation.pdfUrls[0] === overrideUrl) {
  passed += 1;
} else {
  failures.push({
    id: 'ADMIN-OVERRIDE',
    name: 'Admin PDF URL override is applied by pdf key',
    missing: [overrideUrl],
    extra: overrideAllocation.pdfUrls,
    expected: [overrideUrl],
    actual: overrideAllocation.pdfUrls,
    input: { pdfUrlMap: { core_stage2: overrideUrl } }
  });
}

console.log(`allocation cases: ${cases.length}`);
console.log(`total checks: ${cases.length + 1}`);
console.log(`passed: ${passed}`);
console.log(`failed: ${failures.length}`);

if (failures.length) {
  console.log('\nfailures:');
  for (const failure of failures) {
    console.log(`\n${failure.id} ${failure.name}`);
    console.log(`missing URLs: ${failure.missing.length ? failure.missing.join(', ') : '(none)'}`);
    console.log(`extra URLs: ${failure.extra.length ? failure.extra.join(', ') : '(none)'}`);
    console.log(`expected: ${JSON.stringify(failure.expected)}`);
    console.log(`actual:   ${JSON.stringify(failure.actual)}`);
    console.log(`input:    ${JSON.stringify(failure.input)}`);
  }
  process.exitCode = 1;
}
