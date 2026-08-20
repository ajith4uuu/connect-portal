const { execFileSync } = require('child_process');
const { MAY8_MEDICAL_LOGIC_RULES, MAY8_DEFAULT_PDF_URL_MAP } = require('../backend/may8Spec');

const API_URL = process.env.CONNECT_API_URL || 'https://connect-backend-7nemmwnhua-pd.a.run.app';
const PROJECT_ID = process.env.GCP_PROJECT_ID || 'cloudifyai-form-bq-looker';

function adminToken() {
  return execFileSync(process.platform === 'win32' ? 'gcloud.cmd' : 'gcloud', [
    'secrets',
    'versions',
    'access',
    'latest',
    '--secret',
    'connect-admin-api-token',
    '--project',
    PROJECT_ID
  ], { encoding: 'utf8', shell: process.platform === 'win32' }).trim();
}

function firstValue(condition) {
  if (Array.isArray(condition.value)) return condition.value[0];
  return condition.value;
}

function inputForRule(rule) {
  const stageCondition = rule.conditions.find((condition) => condition.field === 'Q5');
  const stage = stageCondition ? firstValue(stageCondition) : 'Stage 2';
  const input = {
    Q5: stage,
    Q6_cell_type: 'Adenocarcinoma',
    Q11: "I don't know",
    Q12: 'HER-2 Negative (0)',
    Q14: 'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)',
    Q16: 'ESR1 wild type (negative)',
    Q17: 'PD-L1 low',
    Q19: 'Tested and negative for these biomarkers'
  };

  for (const condition of rule.conditions) {
    input[condition.field] = firstValue(condition);
  }

  return input;
}

async function preview(token, input) {
  const response = await fetch(`${API_URL}/api/admin/app-config/preview-allocation`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(input)
  });
  if (!response.ok) {
    throw new Error(`Preview failed with HTTP ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

function sameSet(a, b) {
  return JSON.stringify([...(a || [])].sort()) === JSON.stringify([...(b || [])].sort());
}

(async () => {
  const token = adminToken();
  const failures = [];
  let passed = 0;

  for (const rule of MAY8_MEDICAL_LOGIC_RULES) {
    const input = inputForRule(rule);
    const actual = await preview(token, input);
    const expectedKeys = rule.pdfKeys || rule.packageIds || [];
    const expectedUrls = expectedKeys.map((key) => MAY8_DEFAULT_PDF_URL_MAP[key]).filter(Boolean);
    const pdfKeyMatch = sameSet(actual.pdfKeys, expectedKeys);
    const urlMatch = sameSet(actual.pdfUrls, expectedUrls);

    if (pdfKeyMatch && urlMatch) {
      passed += 1;
    } else {
      failures.push({
        rule: rule.id,
        input,
        expectedKeys,
        actualKeys: actual.pdfKeys,
        expectedUrls,
        actualUrls: actual.pdfUrls,
        matchedAdminRuleIds: actual.matchedAdminRuleIds
      });
    }
  }

  console.log(`May 8 live rule audit: ${passed}/${MAY8_MEDICAL_LOGIC_RULES.length} passed`);
  if (failures.length) {
    console.log(JSON.stringify(failures, null, 2));
    process.exitCode = 1;
  }
})();
