'use strict';
const { normalizeText } = require('./normalize');
const bio = require('./biomarkers');
const { extractStage, extractHistology, extractMetastaticSites, BASE_LABEL } = require('./staging');
const demo = require('./demographics');
const labels = require('./labels');

/*
 * extractReport(text, { lang }) -> structured extraction.
 *
 * fields.<name> = { value, confidence: 'high'|'medium'|'low'|'', evidence, detail, source }
 * legacy        = flat object with the exact survey option labels ('' when unknown)
 */

function detectReportType(text) {
  const t = text;
  const score = {
    genetics: (/\b(?:myriad|myrisk|invitae|ambry|genetic(?:s)? (?:test|result|report)|germline (?:panel|test|result)|hereditary cancer|variant classification|VUS|pathogenic variant|gene panel|sequencing)\b/gi.exec(t) ? 2 : 0) + (t.match(/\bBRCA/gi) || []).length * 0.5 + (t.match(/\b(?:c\.\d+|p\.[A-Z][a-z]{2}\d+)/g) || []).length,
    pathology: (t.match(/\b(?:pathology|histolog|specimen|microscopic|immunohistochem|receptor|carcinoma|biopsy|synoptic|grade|margin)/gi) || []).length,
    clinical_note: (t.match(/\b(?:follow-up|consult|clinic note|progress note|plan:|assessment|impression|seen in|I saw|history of present illness|medications?|dictated)/gi) || []).length,
    imaging: (t.match(/\b(?:BI-RADS|mammogra|ultrasound|sonograph|MRI|CT\b|tomograph|PET|bone scan|scintigraph|nuclear medicine|radiolog\w*|contrast|impression\s*:?|findings\s*:?|exam(?:ination)?\s*(?:date|:)|uptake|enhanc\w+|hypodense|hyperdense|lytic|sclerotic|nodules?)/gi) || []).length,
    lab: (t.match(/\b(?:hemoglobin|platelets|creatinine|WBC|reference range|units|mmol\/L|x10\^9)/gi) || []).length,
  };
  // pathology signals usually dominate; genetics wins only when clearly a genetics report
  if (score.genetics >= 4 && score.genetics * 3 > score.pathology) return 'genetics';
  const best = Object.keys(score).sort((a, b) => score[b] - score[a])[0];
  if (score[best] === 0) return 'unknown';
  // A radiology report cites the known carcinoma and biopsy; call it imaging unless true
  // pathology markers (specimen / microscopic / immunohistochemistry / synoptic) are present.
  if (best === 'imaging') {
    const pathologyMarkers = (t.match(/\b(?:specimen|microscopic|immunohistochem\w*|synoptic|histolog\w*|margin|receptor)/gi) || []).length;
    return pathologyMarkers >= 3 && score.pathology > score.imaging ? 'pathology' : 'imaging';
  }
  return best;
}

function field(v, source = 'rules') {
  return { value: v.value || '', confidence: v.confidence || '', evidence: v.evidence || '', detail: v.detail || '', source: v.value ? source : '' };
}

function extractReport(rawText, opts = {}) {
  const lang = opts.lang || 'en';
  const text = normalizeText(rawText);
  const warnings = [];
  const fields = {};

  const dates = demo.extractDates(text);
  const reportType = detectReportType(text);

  // Imaging reports (CT / MRI / PET / bone scan / ultrasound) for a metastatic
  // work-up often never say "breast"; they are relevant when they describe
  // metastatic disease or lesions.
  const mentionsBreast = /\b(?:breast|mammary|sein|mastectomy|lumpectomy|DCIS|LCIS|ductal|lobular|HER2|estrogen receptor|BRCA)\b/i.test(text);
  const imagingRelevant = reportType === 'imaging' && /\b(?:metasta\w*|lesions?|nodules?|carcinoma|malignan\w*|mets\b)/i.test(text);
  const isBreastReport = mentionsBreast || imagingRelevant;
  if (!isBreastReport) warnings.push('This document does not look like a breast cancer report; nothing could be extracted from it.');

  // Demographics
  const age = demo.extractAge(text, dates.collectionDate || dates.reportDate);
  const loc = demo.extractLocation(text);
  fields.age = field(age); fields.province = field(loc.province); fields.country = field(loc.country);

  // Stage / histology
  const stage = extractStage(text);
  const hist = extractHistology(text);
  const metSites = stage.isMetastatic ? extractMetastaticSites(text) : { sites: [], evidence: {} };
  warnings.push(...stage.warnings, ...hist.warnings);
  fields.stage = field({ value: stage.label, confidence: stage.confidence, evidence: stage.evidence, detail: stage.detail ? `Stage ${stage.detail}${stage.tnm ? ` (${[stage.tnm.prefix ? stage.tnm.prefix : '', 'T' + stage.tnm.T, stage.tnm.N ? 'N' + stage.tnm.N : '', stage.tnm.M ? 'M' + stage.tnm.M : ''].filter(Boolean).join(' ')})` : ''}` : (stage.tnm ? `T${stage.tnm.T} N${stage.tnm.N} ${stage.tnm.M ? 'M' + stage.tnm.M : ''}`.trim() : '') });
  fields.histology = field(hist);

  // Receptors
  const er = bio.extractReceptor(text, 'ER');
  const pr = bio.extractReceptor(text, 'PR');
  const her2 = bio.extractHER2(text);
  const summary = bio.extractSummaryPhenotype(text);
  warnings.push(...er.warnings, ...pr.warnings, ...her2.warnings);

  const erVal = er.value && er.value !== 'pending' ? er : (summary.er ? { value: summary.er, confidence: 'low', evidence: summary.evidence, detail: 'from summary phrase' } : er);
  const prVal = pr.value && pr.value !== 'pending' ? pr : (summary.pr ? { value: summary.pr, confidence: 'low', evidence: summary.evidence, detail: 'from summary phrase' } : pr);
  const her2Val = her2.value && !/pending|equivocal/.test(her2.value) ? her2 : (summary.her2 && !her2.value ? { value: summary.her2, confidence: 'low', evidence: summary.evidence, detail: 'from summary phrase' } : her2);

  // Sanity: TNBC summary but explicit ER positive -> keep explicit, flag
  if (summary.er === 'negative' && summary.pr === 'negative' && summary.her2 === 'negative' && er.value === 'positive' && er.confidence === 'high') {
    warnings.push('The report calls the tumour triple-negative but also states ER positive; please confirm receptor status.');
  }

  fields.ER = field(erVal); fields.PR = field(prVal); fields.HER2 = field(her2Val);
  fields.HER2.ihcScore = her2.ihcScore; fields.HER2.ish = her2.ish;

  // Other markers
  const ki = bio.extractKi67(text); fields.Ki67 = field(ki); fields.Ki67.percent = ki.percent;
  const pdl1 = bio.extractPDL1(text); fields.PDL1 = field(pdl1);
  const brca = bio.extractBRCA(text); fields.BRCA = field(brca); warnings.push(...brca.warnings);
  for (const g of ['PIK3CA', 'ESR1', 'AKT1', 'PTEN', 'MSI']) { const r = bio.extractGenomic(text, g); fields[g] = field(r); warnings.push(...r.warnings); }
  fields.luminal = field(bio.extractLuminal(text));

  // Laterality / nodes / year
  fields.laterality = field(demo.extractLaterality(text));
  const nodes = demo.extractLymphNodes(text, stage.tnm);
  fields.lymphNodes = field(nodes); fields.lymphNodes.count = nodes.count;
  const dxDate = dates.collectionDate || dates.reportDate;
  fields.yearOfDiagnosis = field(dxDate && reportType !== 'clinical_note' ? { value: String(dxDate.getUTCFullYear()), confidence: 'medium', evidence: dxDate.toISOString().slice(0, 10), detail: 'year of specimen collection / report' } : { value: '' });

  // Pending markers are reported as warnings and left blank for the user
  for (const k of ['ER', 'PR', 'HER2', 'PDL1', 'PIK3CA', 'ESR1', 'AKT1', 'PTEN', 'MSI']) {
    if (fields[k].value === 'pending' || fields[k].value === 'equivocal') {
      fields[k].pending = true;
      fields[k].value = '';
      fields[k].source = '';
    }
  }

  const legacy = toLegacy(fields, lang);
  return {
    reportType,
    isBreastReport,
    textLength: text.length,
    dates: { collectionDate: dates.collectionDate ? dates.collectionDate.toISOString().slice(0, 10) : '', reportDate: dates.reportDate ? dates.reportDate.toISOString().slice(0, 10) : '' },
    stage: { base: stage.base, label: stage.label, detail: stage.detail, method: stage.method, confidence: stage.confidence, tnm: stage.tnm, isMetastatic: stage.isMetastatic, metastasisEvidence: stage.metastasisEvidence, negatedMetastasis: stage.negatedMetastasis, inSituOnly: stage.inSituOnly, metastaticSites: metSites.sites, metastaticSiteEvidence: metSites.evidence },
    fields,
    legacy,
    warnings: [...new Set(warnings)],
    normalizedText: opts.keepText ? text : undefined
  };
}

/** Flat object with survey option labels, in the requested language. */
function toLegacy(fields, lang = 'en') {
  const v = (k) => (fields[k] ? fields[k].value : '');
  const her2 = v('HER2');
  const brca = v('BRCA');
  return {
    age: v('age'),
    province: v('province'),
    country: v('country'),
    stage: v('stage'),
    stageDetail: fields.stage ? fields.stage.detail : '',
    histology: v('histology'),
    laterality: labels.toLabel('laterality', v('laterality'), lang),
    lymphNodes: labels.toLabel('lymphNodes', v('lymphNodes'), lang),
    year: v('yearOfDiagnosis'),
    ER: v('ER'),
    PR: v('PR'),
    ERPR: labels.erprLabel(v('ER'), v('PR'), lang),
    HER2: labels.toLabel('HER2', her2, lang),
    luminal: labels.toLabel('luminal', v('luminal'), lang),
    BRCA: brca === 'Negative' ? '' : (brca === 'Not tested' ? labels.toLabel('BRCA', 'not_tested', lang) : brca === 'BRCA+' ? labels.toLabel('BRCA', 'BRCA1+', lang) : labels.toLabel('BRCA', brca, lang)),
    BRCA_result: brca,
    PIK3CA: labels.toLabel('PIK3CA', v('PIK3CA'), lang),
    ESR1: labels.toLabel('ESR1', v('ESR1'), lang),
    PDL1: labels.toLabel('PDL1', v('PDL1'), lang),
    MSI: labels.toLabel('MSI', v('MSI'), lang),
    Ki67: labels.toLabel('Ki67', v('Ki67'), lang),
    PTEN: labels.toLabel('PTEN', v('PTEN'), lang),
    AKT1: labels.toLabel('AKT1', v('AKT1'), lang),
  };
}

module.exports = { extractReport, detectReportType, toLegacy, BASE_LABEL };
