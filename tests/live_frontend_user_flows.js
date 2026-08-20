const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const FRONTEND_URL = process.env.CONNECT_FRONTEND_URL || 'https://connect-frontend-7nemmwnhua-pd.a.run.app';
const API_URL = process.env.CONNECT_API_URL || 'https://connect-backend-7nemmwnhua-pd.a.run.app';
const PROJECT_ID = process.env.GCP_PROJECT_ID || 'cloudifyai-form-bq-looker';
const SKIP_OTP = process.env.E2E_SKIP_OTP === 'true';

const scenarios = [
  {
    id: 'UI-STAGE2-BRCA',
    name: 'Stage 2 non-lobular BRCA positive',
    stage: 'Stage 2',
    cancerType: 'Adenocarcinoma',
    erpr: 'ER+ and PR+',
    her2: 'HER-2 Negative (0)',
    brca: 'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)',
    pdl1: 'Not tested for this genomic mutation',
    pik3ca: 'Tested and negative for these biomarkers',
    esr1: 'Yes tested and result is ESR1 wild type (negative)',
    expectedPdfUseCases: ['v2_stage2_brca'],
    expectedPdfUrls: ['https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer_BRCA+.pdf']
  },
  {
    id: 'UI-STAGE4-PDL1',
    name: 'Stage 4 non-lobular PD-L1 high targeted scenario',
    stage: 'Stage 4',
    cancerType: 'Adenocarcinoma',
    erpr: 'ER+ and PR+',
    her2: 'HER-2 Positive (3+)',
    brca: 'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)',
    spread: 'Bone',
    pdl1: 'Yes tested and result is PD-L1 high (or positive)',
    pik3ca: 'Tested and negative for these biomarkers',
    esr1: 'Yes tested and result is ESR1 wild type (negative)',
    expectedPdfUseCases: ['v2_stage4_core_tnbc'],
    expectedPdfUrls: ['https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_core_info.pdf']
  },
  {
    id: 'UI-STAGE1-LOBULAR',
    name: 'Stage 1 lobular standalone scenario',
    stage: 'Stage 1',
    cancerType: 'Lobular',
    erpr: 'ER+ and PR+',
    her2: 'HER-2 Positive (3+)',
    brca: 'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)',
    pdl1: 'Not tested for this genomic mutation',
    pik3ca: 'Tested and negative for these biomarkers',
    esr1: 'Yes tested and result is ESR1 wild type (negative)',
    expectedPdfUseCases: ['v2_stage1_lobular'],
    expectedPdfUrls: ['https://storage.googleapis.com/bcc-connect-pdfs/con/STAGE_1_LOBULAR_BREAST_CANCER_2.pdf']
  }
];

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

async function submissionRow(token, responseId) {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const response = await fetch(`${API_URL}/api/admin/submissions?limit=50`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(`Unable to fetch submissions: HTTP ${response.status}`);
    const payload = await response.json();
    const match = (payload.submissions || []).find((submission) => submission.id === responseId);
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new Error(`Submission ${responseId} did not appear in admin submissions`);
}

async function clickNext(page) {
  await page.getByRole('button', { name: /^next$/i }).click();
}

async function chooseRadio(page, value) {
  await page.locator(`input[type="radio"][value="${value}"]`).first().check({ force: true });
}

async function chooseSelect(page, value) {
  await page.locator('[role="combobox"]').last().click();
  await page.getByRole('option', { name: value, exact: true }).click();
}

async function fillInput(page, value) {
  await page.locator('input').last().fill(String(value));
}

async function fillScenario(page, scenario) {
  await chooseRadio(page, 'Female');
  await clickNext(page);
  await chooseSelect(page, 'Canada');
  await clickNext(page);
  await fillInput(page, 'Ontario');
  await clickNext(page);
  await fillInput(page, '54');
  await clickNext(page);
  await chooseSelect(page, 'No');
  await clickNext(page);
  await chooseSelect(page, 'Left breast');
  await clickNext(page);
  await chooseSelect(page, 'Routine screening mammogram detected my breast cancer');
  await clickNext(page);
  await chooseSelect(page, 'Mammogram');
  await clickNext(page);
  await chooseSelect(page, scenario.stage);
  await clickNext(page);
  await chooseSelect(page, scenario.cancerType);
  await clickNext(page);
  await chooseSelect(page, '0 (none)');
  await clickNext(page);
  await chooseSelect(page, scenario.erpr);
  await clickNext(page);
  await chooseSelect(page, scenario.her2);
  await clickNext(page);
  await chooseSelect(page, scenario.brca);
  await clickNext(page);

  if (scenario.stage === 'Stage 4') {
    await page.getByLabel(scenario.spread || 'Bone').check({ force: true });
    await clickNext(page);
  }

  await chooseSelect(page, scenario.pdl1);
  await clickNext(page);
  await chooseSelect(page, scenario.pik3ca);
  await clickNext(page);
  await chooseSelect(page, scenario.esr1);
  await clickNext(page);
}

async function runScenario(browser, token, scenario) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const email = `connect-e2e-${Date.now()}-${scenario.id.toLowerCase()}@example.com`;
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(FRONTEND_URL, { waitUntil: 'networkidle' });
  await chooseRadio(page, 'yes');
  await clickNext(page);

  await page.locator('input[type="email"]').fill(email);
  if (!SKIP_OTP) {
    await page.getByRole('button', { name: /send/i }).click();
    throw new Error('OTP retrieval is not enabled in this runner. Set E2E_SKIP_OTP=true after temporarily disabling OTP in app config.');
  }
  await clickNext(page);

  await chooseRadio(page, 'yes');
  await clickNext(page);
  await chooseRadio(page, 'no');
  await clickNext(page);

  await fillScenario(page, scenario);

  const [submitResponse] = await Promise.all([
    page.waitForResponse((response) => response.url().includes('/api/submit') && response.request().method() === 'POST', { timeout: 90000 }),
    page.getByRole('button', { name: /submit/i }).click()
  ]);
  const submitJson = await submitResponse.json();
  if (!submitJson.success) throw new Error(`${scenario.id} submit did not succeed`);

  await page.waitForURL(/thank-you/i, { timeout: 30000 });
  await page.getByRole('link', { name: /download/i }).first().click();
  await page.getByText(/Support Breast Cancer Canada/i).waitFor({ timeout: 30000 });
  await page.getByRole('button', { name: /maybe later/i }).click();

  const data = submitJson.data;
  const row = await submissionRow(token, data.responseId);
  const expectedUrls = [...scenario.expectedPdfUrls].sort();
  const actualUrls = [...(data.downloadUrls || [])].sort();
  const expectedKeys = [...scenario.expectedPdfUseCases].sort();
  const actualKeys = [...(data.pdfUseCases || [])].sort();

  const result = {
    id: scenario.id,
    name: scenario.name,
    responseId: data.responseId,
    pdfUseCases: data.pdfUseCases || [],
    downloadUrls: data.downloadUrls || [],
    bigQueryPdfUrl: row.pdfUrl,
    bigQueryPackages: row.packages || [],
    consoleErrors
  };

  await context.close();

  if (JSON.stringify(actualUrls) !== JSON.stringify(expectedUrls) || JSON.stringify(actualKeys) !== JSON.stringify(expectedKeys)) {
    throw new Error(`${scenario.id} PDF mismatch\n${JSON.stringify({ expectedKeys, actualKeys, expectedUrls, actualUrls }, null, 2)}`);
  }
  if (row.pdfUrl !== expectedUrls[0]) {
    throw new Error(`${scenario.id} BigQuery pdf_url mismatch: expected ${expectedUrls[0]}, got ${row.pdfUrl}`);
  }

  return result;
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const token = adminToken();
  const results = [];
  try {
    for (const scenario of scenarios) {
      results.push(await runScenario(browser, token, scenario));
    }
  } finally {
    await browser.close();
  }

  console.log(`Live frontend user flows: ${results.length}/${scenarios.length} passed`);
  console.log(JSON.stringify(results, null, 2));
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
