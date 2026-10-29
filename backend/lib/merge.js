'use strict';
const { toLegacy } = require('./extract');

/*
 * Merge extractions from several uploaded documents into one profile.
 *
 * Rules:
 *  - A definitive value beats a pending / missing one.
 *  - Higher confidence beats lower confidence; ties go to the most recent report.
 *  - Stage: any document with non-negated distant metastasis => Stage IV.
 *    Otherwise prefer pathology reports over clinical notes, then confidence, then date.
 *  - BRCA: genetics reports take precedence over pathology mentions.
 *  - HER2: a document with an ISH result resolves an equivocal IHC 2+ elsewhere.
 */

const CONF = { high: 3, medium: 2, low: 1, '': 0 };
const TYPE_PRIORITY = { pathology: 3, genetics: 2, clinical_note: 1, imaging: 1, lab: 0, unknown: 0 };

function dateOf(r) {
  const d = r.dates && (r.dates.reportDate || r.dates.collectionDate);
  return d ? new Date(d).getTime() : 0;
}

function pick(reports, key, opts = {}) {
  const cands = reports
    .map(r => ({ r, f: r.fields[key] }))
    .filter(x => x.f && x.f.value);
  if (!cands.length) {
    const pending = reports.find(r => r.fields[key] && r.fields[key].pending);
    return pending ? { ...pending.fields[key], value: '', source: '', file: pending.file } : { value: '', confidence: '', evidence: '', detail: '', source: '' };
  }
  cands.sort((a, b) => {
    const ta = (opts.typeWeight ? opts.typeWeight(a.r) : 0), tb = (opts.typeWeight ? opts.typeWeight(b.r) : 0);
    if (tb !== ta) return tb - ta;
    const ca = CONF[a.f.confidence] || 0, cb = CONF[b.f.confidence] || 0;
    if (cb !== ca) return cb - ca;
    return dateOf(b.r) - dateOf(a.r);
  });
  const best = cands[0];
  const out = { ...best.f, file: best.r.file };
  // conflicting definitive values across documents
  const others = cands.filter(c => c.f.value !== best.f.value && (CONF[c.f.confidence] || 0) >= 2);
  if (others.length && (CONF[best.f.confidence] || 0) >= 2) {
    out.conflict = others.map(o => ({ value: o.f.value, file: o.r.file, evidence: o.f.evidence }));
  }
  return out;
}

function mergeReports(reports, lang = 'en') {
  const usable = reports.filter(r => r && r.fields);
  const fields = {};
  const warnings = [];
  if (!usable.length) return { fields, legacy: toLegacy({}, lang), warnings: ['No readable report was provided.'], stage: null, files: [] };

  const pathoWeight = (r) => TYPE_PRIORITY[r.reportType] || 0;
  const geneticsWeight = (r) => (r.reportType === 'genetics' ? 5 : 0) + (r.fields.BRCA && r.fields.BRCA.confidence === 'high' ? 1 : 0);

  for (const k of ['age', 'province', 'country', 'histology', 'laterality', 'lymphNodes', 'yearOfDiagnosis', 'ER', 'PR', 'Ki67', 'PDL1', 'PIK3CA', 'ESR1', 'AKT1', 'PTEN', 'MSI', 'luminal']) {
    fields[k] = pick(usable, k, { typeWeight: pathoWeight });
  }
  fields.BRCA = pick(usable, 'BRCA', { typeWeight: geneticsWeight });

  // HER2: resolve with ISH across documents
  const her2Cands = usable.map(r => ({ r, f: r.fields.HER2 })).filter(x => x.f);
  const ishDoc = her2Cands.find(x => x.f.ish === 'amplified') || her2Cands.find(x => x.f.ish === 'not_amplified');
  fields.HER2 = pick(usable, 'HER2', { typeWeight: pathoWeight });
  const ihcAny = her2Cands.map(x => x.f.ihcScore).find(s => s !== null && s !== undefined);
  const chosenHasNoScore = fields.HER2.ihcScore === null || fields.HER2.ihcScore === undefined;
  if (ishDoc && (!fields.HER2.value || fields.HER2.value === 'equivocal' || fields.HER2.confidence !== 'high' || (chosenHasNoScore && ihcAny === 2))) {
    const ihc = ihcAny;
    if (ishDoc.f.ish === 'amplified') fields.HER2 = { value: 'positive', confidence: 'high', evidence: ishDoc.f.evidence, detail: `ISH amplified${ihc !== undefined ? ` (IHC ${ihc}+)` : ''}`, source: 'rules', file: ishDoc.r.file };
    else if (ihc === 2 || ihc === undefined) fields.HER2 = { value: ihc === 2 ? 'low' : 'negative', confidence: 'high', evidence: ishDoc.f.evidence, detail: `ISH not amplified${ihc !== undefined ? ` (IHC ${ihc}+)` : ''}`, source: 'rules', file: ishDoc.r.file };
  }

  // Stage
  const metDocs = usable.filter(r => r.stage && r.stage.isMetastatic);
  let stage;
  if (metDocs.length) {
    const best = metDocs.sort((a, b) => dateOf(b) - dateOf(a))[0];
    stage = { ...best.stage, file: best.file };
    const lower = usable.filter(r => r.stage && r.stage.base && r.stage.base !== 'IV' && r.stage.confidence === 'high' && !r.stage.isMetastatic);
    if (lower.length) warnings.push(`One report describes distant metastasis (Stage IV) while another states Stage ${lower[0].stage.base}; Stage IV was selected. Please confirm your current stage.`);
  } else {
    const staged = usable.filter(r => r.stage && r.stage.base).sort((a, b) => {
      const ta = pathoWeight(a), tb = pathoWeight(b);
      if (tb !== ta) return tb - ta;
      const ca = CONF[a.stage.confidence] || 0, cb = CONF[b.stage.confidence] || 0;
      if (cb !== ca) return cb - ca;
      return dateOf(b) - dateOf(a);
    });
    stage = staged.length ? { ...staged[0].stage, file: staged[0].file } : null;
    const distinct = new Set(staged.filter(r => r.stage.confidence !== 'low').map(r => r.stage.base));
    if (distinct.size > 1) warnings.push(`Your reports state different stages (${[...distinct].map(b => 'Stage ' + b).join(', ')}); please confirm your stage.`);
  }
  // Metastatic sites: union across every document that describes distant disease
  const siteOrder = ['Bone', 'Liver', 'Lung(s)', 'Brain', 'Lymph Nodes', 'Eye', 'Other'];
  const siteSet = new Set(metDocs.flatMap(r => r.stage.metastaticSites || []));
  const metastaticSites = siteOrder.filter(s => siteSet.has(s));
  const metastaticSiteEvidence = Object.assign({}, ...metDocs.map(r => r.stage.metastaticSiteEvidence || {}));
  if (stage) { stage.metastaticSites = metastaticSites; stage.metastaticSiteEvidence = metastaticSiteEvidence; stage.metastaticFiles = metDocs.map(r => r.file).filter(Boolean); }
  fields.stage = stage ? { value: stage.label, confidence: stage.confidence, evidence: stage.evidence, detail: stage.detail, source: 'rules', file: stage.file } : { value: '', confidence: '', evidence: '', detail: '', source: '' };

  for (const [k, f] of Object.entries(fields)) {
    if (f.conflict) warnings.push(`${k} differs between your reports (${[f.value, ...f.conflict.map(c => c.value)].join(' vs ')}); the value from ${f.file || 'the most recent report'} was used. Please confirm.`);
  }
  for (const r of usable) warnings.push(...(r.warnings || []).map(w => (usable.length > 1 && r.file ? `${r.file}: ${w}` : w)));

  return {
    fields,
    stage,
    metastaticSites,
    legacy: toLegacy(fields, lang),
    warnings: [...new Set(warnings)],
    files: usable.map(r => ({ file: r.file, reportType: r.reportType, isBreastReport: r.isBreastReport, textLength: r.textLength, dates: r.dates }))
  };
}

module.exports = { mergeReports };
