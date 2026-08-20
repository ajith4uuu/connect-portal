const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { buildPatientSummary, isCompletePatientSummary } = require('../backend/patientSummary');
const { DONATION_DEFAULTS } = require('../backend/may8Spec');

const duckAnswers = {
  age: '47',
  gender: 'Female',
  stage: 'Stage 3',
  cancerType: 'Adenocarcinoma',
  laterality: 'Left breast',
  lymphNodes: '5 positive lymph nodes',
  denseBreasts: 'No',
  ERPR: 'ER- and PR+',
  HER2: 'HER-2 Low (1+ or 2+)',
  BRCA: 'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)',
  PIK3CA: 'Not tested for this genomic mutation',
  PDL1: 'Not tested for this genomic mutation'
};

const stageOneAnswers = {
  age: '61',
  gender: 'Female',
  stage: 'Stage 1',
  cancerType: 'Adenocarcinoma',
  laterality: 'Right breast',
  lymphNodes: '0 (none)',
  denseBreasts: 'Yes',
  ERPR: 'ER+ and PR+',
  HER2: 'HER-2 Negative (0)',
  BRCA: 'Not tested for this genetic or genomic mutation',
  PIK3CA: 'Not tested for this genomic mutation',
  PDL1: 'Not tested for this genomic mutation'
};

const duckFr = buildPatientSummary(duckAnswers.stage, duckAnswers, 'fr');
assert.match(duckFr, /adénocarcinome de stade 3 au sein gauche/);
assert.match(duckFr, /5 ganglions lymphatiques étaient positifs/);
assert.match(duckFr, /HER2 faible/);
assert.match(duckFr, /mutation du gène BRCA1 ou BRCA2/);
assert.match(duckFr, /On ne vous a pas indiqué que vous aviez des seins denses/);
assert.match(duckFr, /ne remplacent pas un avis médical/);
assert(!/Based on|Your cancer|positive lymph nodes|Stage 3/.test(duckFr));
assert(isCompletePatientSummary(duckFr, duckAnswers, 'fr', 'STOP'));

const stageOneFr = buildPatientSummary(stageOneAnswers.stage, stageOneAnswers, 'fr');
assert.match(stageOneFr, /aucun ganglion lymphatique n'était positif/);
assert.match(stageOneFr, /seins denses/);
assert(isCompletePatientSummary(stageOneFr, stageOneAnswers, 'fr', 'STOP'));

const stageOneEn = buildPatientSummary(stageOneAnswers.stage, stageOneAnswers, 'en');
assert.match(stageOneEn, /there were no positive lymph nodes/);
assert.match(stageOneEn, /You have been told you have dense breasts/);
assert(isCompletePatientSummary(stageOneEn, stageOneAnswers, 'en', 'STOP'));

const truncated = "Selon les renseignements fournis : À 47 ans, vous avez été diagnostiquée avec un adénocarcinome du sein droit de stade 3. Votre cancer est négatif aux récepteurs d'œ";
assert(!isCompletePatientSummary(truncated, duckAnswers, 'fr', 'MAX_TOKENS'));

assert.strictEqual(DONATION_DEFAULTS.donationUrlFr, 'https://breastcancer.ca/fr/facons-de-donner/');

const serverSource = fs.readFileSync(path.join(__dirname, '..', 'backend', 'server.js'), 'utf8');
assert(!serverSource.includes('`${t.calculated_stage} ${calculatedStage}\\n`'));

console.log('Patient summary regression tests: 4/4 passed');
