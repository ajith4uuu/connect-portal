function clean(value) {
  return String(value || '').trim();
}

function lower(value) {
  return clean(value).toLowerCase();
}

function isNotTested(value) {
  return /not tested|non test/i.test(clean(value));
}

function isUnknown(value) {
  return /don't know|not sure|unknown|je ne sais pas/i.test(clean(value));
}

function isBrcaPositive(value) {
  const text = lower(value);
  return !isNotTested(value) && (text.includes('brca 1+') || text.includes('brca1+') || text.includes('brca 2+') || text.includes('brca2+') || text.includes('brca+'));
}

function stageNumber(value) {
  const text = lower(value);
  if (text.includes('lcis') || text.includes('lobular carcinoma in situ')) return 'lcis';
  if (text.includes('dcis') || /stage\s*0/.test(text)) return 'dcis';
  if (/stage\s*(iv|4)\b/.test(text)) return '4';
  if (/stage\s*(iii|3)\b/.test(text)) return '3';
  if (/stage\s*(ii|2)\b/.test(text)) return '2';
  if (/stage\s*(i|1)\b/.test(text)) return '1';
  return clean(value);
}

function englishDiagnosis(stage, cancerType) {
  const number = stageNumber(stage);
  if (number === 'lcis') return 'Lobular Carcinoma In Situ (LCIS), also known as Stage 0 breast cancer';
  if (number === 'dcis') return 'Ductal Carcinoma In Situ (DCIS), also known as Stage 0 breast cancer';

  const type = lower(cancerType);
  let label = clean(cancerType) || 'breast cancer';
  if (type.includes('adeno') || type.includes('ductal')) label = 'adenocarcinoma';
  else if (type.includes('lobular')) label = 'lobular breast cancer';
  else if (type.includes('inflammatory')) label = 'inflammatory breast cancer';
  else if (type.includes('sarcoma')) label = 'sarcoma';
  return number ? `Stage ${number} ${label}` : label;
}

function frenchDiagnosis(stage, cancerType) {
  const number = stageNumber(stage);
  if (number === 'lcis') return 'un carcinome lobulaire in situ (CLIS), également appelé cancer du sein de stade 0';
  if (number === 'dcis') return 'un carcinome canalaire in situ (CCIS), également appelé cancer du sein de stade 0';

  const type = lower(cancerType);
  let label = 'un cancer du sein';
  if (type.includes('adeno') || type.includes('ductal')) label = 'un adénocarcinome';
  else if (type.includes('lobular')) label = 'un cancer du sein lobulaire';
  else if (type.includes('inflammatory')) label = 'un cancer du sein inflammatoire';
  else if (type.includes('sarcoma')) label = 'un sarcome';
  return number ? `${label} de stade ${number}` : label;
}

function englishLocation(value) {
  const text = lower(value);
  if (text.includes('right')) return ' in your right breast';
  if (text.includes('left')) return ' in your left breast';
  if (text.includes('both')) return ' in both breasts';
  return '';
}

function frenchLocation(value) {
  const text = lower(value);
  if (text.includes('right')) return ' au sein droit';
  if (text.includes('left')) return ' au sein gauche';
  if (text.includes('both')) return ' aux deux seins';
  return '';
}

function englishPrimary(stage, answers) {
  const age = clean(answers.age);
  const gender = lower(answers.gender);
  const diagnosis = englishDiagnosis(stage, answers.cancerType);
  const location = englishLocation(answers.laterality);
  const brca = isBrcaPositive(answers.BRCA) ? ', which is BRCA-positive' : '';
  if (age && gender) return `You are a ${age}-year-old ${gender} diagnosed with ${diagnosis}${location}${brca}.`;
  if (age) return `At age ${age}, you were diagnosed with ${diagnosis}${location}${brca}.`;
  return `You were diagnosed with ${diagnosis}${location}${brca}.`;
}

function frenchPrimary(stage, answers) {
  const age = clean(answers.age);
  const gender = lower(answers.gender);
  const diagnosis = frenchDiagnosis(stage, answers.cancerType);
  const location = frenchLocation(answers.laterality);
  const brca = isBrcaPositive(answers.BRCA) ? ', avec une mutation BRCA positive' : '';
  const prefix = age ? `À ${age} ans, ` : '';
  if (gender.includes('female') || gender.includes('femme')) return `${prefix}vous avez été diagnostiquée avec ${diagnosis}${location}${brca}.`;
  if (gender.includes('male') || gender.includes('homme')) return `${prefix}vous avez été diagnostiqué avec ${diagnosis}${location}${brca}.`;
  return `${prefix}vous avez reçu un diagnostic de cancer correspondant à ${diagnosis}${location}${brca}.`;
}

function receptorSentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isUnknown(value) || isNotTested(value)) {
    return lang === 'fr' ? 'Votre statut ER/PR est inconnu.' : 'Your ER/PR status is unknown.';
  }
  const erPositive = /er\s*\+/.test(text);
  const erNegative = /er\s*-/.test(text);
  const prPositive = /pr\s*\+/.test(text);
  const prNegative = /pr\s*-/.test(text);
  if (!(erPositive || erNegative) || !(prPositive || prNegative)) return '';
  if (lang === 'fr') {
    return `Votre cancer est ${erPositive ? 'positif' : 'négatif'} aux récepteurs d'œstrogènes (${erPositive ? 'ER+' : 'ER-'}) et ${prPositive ? 'positif' : 'négatif'} aux récepteurs de progestérone (${prPositive ? 'PR+' : 'PR-'}).`;
  }
  return `Your cancer is Estrogen Receptor-${erPositive ? 'positive' : 'negative'} (${erPositive ? 'ER+' : 'ER-'}) and Progesterone Receptor-${prPositive ? 'positive' : 'negative'} (${prPositive ? 'PR+' : 'PR-'}).`;
}

function her2Sentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isUnknown(value) || isNotTested(value)) return lang === 'fr' ? 'Votre statut HER2 est inconnu.' : 'Your HER2 status is unknown.';
  if (text.includes('low') || text.includes('faible') || text.includes('1+') || text.includes('2+')) {
    return lang === 'fr' ? 'Il est classé HER2 faible (1+ ou 2+).' : 'It is classified as HER2 Low (1+ or 2+).';
  }
  if (text.includes('positive') || text.includes('positif') || text.includes('3+')) {
    return lang === 'fr' ? 'Il est HER2 positif (3+).' : 'It is HER2-positive (3+).';
  }
  if (text.includes('negative') || text.includes('negatif') || text.includes('négatif') || /\(0\)/.test(text)) {
    return lang === 'fr' ? 'Il est HER2 négatif (0).' : 'It is HER2-negative (0).';
  }
  return '';
}

function brcaSentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isNotTested(value)) return lang === 'fr' ? "Vous n'avez pas subi de test pour les mutations génétiques BRCA1/2." : 'You have not been tested for BRCA1/2 genetic mutations.';
  if (isUnknown(value)) return lang === 'fr' ? 'Votre statut BRCA1/2 est inconnu.' : 'Your BRCA1/2 status is unknown.';
  if (isBrcaPositive(value)) return lang === 'fr' ? 'Vous avez obtenu un résultat positif à une mutation du gène BRCA1 ou BRCA2.' : 'You have tested positive for a BRCA1 or BRCA2 gene mutation.';
  if (text.includes('negative') || text.includes('not detected') || text.includes('brca 1-') || text.includes('brca1-')) {
    return lang === 'fr' ? 'Les tests BRCA1 et BRCA2 sont négatifs.' : 'Genetic testing for BRCA1 and BRCA2 was negative.';
  }
  return '';
}

function pik3caSentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isNotTested(value)) return lang === 'fr' ? "Les statuts PIK3CA, PTEN et AKT n'ont pas été testés." : 'Your PIK3CA, PTEN, and AKT statuses were not tested.';
  if (text.includes('pik3ca') && (text.includes('+') || text.includes('positive') || text.includes('positif') || text.includes('detected'))) {
    return lang === 'fr' ? 'Une mutation PIK3CA a été détectée.' : 'A PIK3CA mutation was detected.';
  }
  if (text.includes('pten') && (text.includes('+') || text.includes('positive') || text.includes('positif') || text.includes('detected'))) {
    return lang === 'fr' ? 'Un biomarqueur PTEN positif a été détecté.' : 'A positive PTEN biomarker was detected.';
  }
  if (text.includes('akt') && (text.includes('+') || text.includes('positive') || text.includes('positif') || text.includes('detected') || text.includes('mutation'))) {
    return lang === 'fr' ? 'Une mutation AKT a été détectée.' : 'An AKT mutation was detected.';
  }
  if (text.includes('negative') || text.includes('negatif') || text.includes('négatif') || text.includes('not detected')) {
    return lang === 'fr' ? 'Les tests PIK3CA, PTEN et AKT sont négatifs.' : 'PIK3CA, PTEN, and AKT testing was negative.';
  }
  return '';
}

function pdl1Sentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isNotTested(value)) return lang === 'fr' ? "Le statut PD-L1 n'a pas été testé." : 'Your PD-L1 status was not tested.';
  if (text.includes('high') || text.includes('eleve') || text.includes('élevé') || text.includes('positive') || text.includes('positif')) {
    return lang === 'fr' ? 'Le statut PD-L1 est élevé ou positif.' : 'Your PD-L1 status is high or positive.';
  }
  if (text.includes('low') || text.includes('faible') || text.includes('negative') || text.includes('negatif') || text.includes('négatif')) {
    return lang === 'fr' ? 'Le statut PD-L1 est faible ou négatif.' : 'Your PD-L1 status is low or negative.';
  }
  return '';
}

function esr1Sentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (isNotTested(value)) return lang === 'fr' ? "Le statut ESR1 n'a pas été testé." : 'Your ESR1 status was not tested.';
  if (text.includes('mutation+') || text.includes('positive') || text.includes('positif')) return lang === 'fr' ? 'Une mutation ESR1 positive a été détectée.' : 'A positive ESR1 mutation was detected.';
  if (text.includes('wild type') || text.includes('negative') || text.includes('negatif') || text.includes('négatif')) return lang === 'fr' ? 'Le statut ESR1 est de type sauvage ou négatif.' : 'Your ESR1 status is wild type or negative.';
  return '';
}

function lymphNodeSentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (/^0\b/.test(text) || text.includes('none') || text.includes('aucun')) return lang === 'fr' ? "Au moment du diagnostic, aucun ganglion lymphatique n'était positif." : 'At diagnosis, there were no positive lymph nodes.';
  if (text.includes('>5') || text.includes('more than 5') || text.includes('plus de 5')) return lang === 'fr' ? 'Au moment du diagnostic, plus de 5 ganglions lymphatiques étaient positifs.' : 'At diagnosis, more than 5 lymph nodes were found to be positive.';
  if (text.includes('5')) return lang === 'fr' ? 'Au moment du diagnostic, 5 ganglions lymphatiques étaient positifs.' : 'At diagnosis, 5 lymph nodes were found to be positive.';
  if (text.includes('3-4') || text.includes('3 a 4') || text.includes('3 à 4')) return lang === 'fr' ? 'Au moment du diagnostic, 3 à 4 ganglions lymphatiques étaient positifs.' : 'At diagnosis, 3-4 lymph nodes were found to be positive.';
  if (text.includes('1-2') || text.includes('1 a 2') || text.includes('1 à 2')) return lang === 'fr' ? 'Au moment du diagnostic, 1 à 2 ganglions lymphatiques étaient positifs.' : 'At diagnosis, 1-2 lymph nodes were found to be positive.';
  return '';
}

function denseBreastSentence(value, lang) {
  const text = lower(value);
  if (!text) return '';
  if (text === 'yes' || text === 'oui') return lang === 'fr' ? "On vous a indiqué que vous aviez des seins denses." : 'You have been told you have dense breasts.';
  if (text === 'no' || text === 'non') return lang === 'fr' ? "On ne vous a pas indiqué que vous aviez des seins denses." : 'You have not been told you have dense breasts.';
  return '';
}

function spreadSentence(value, lang) {
  const values = Array.isArray(value) ? value.map(clean).filter(Boolean) : [clean(value)].filter(Boolean);
  const meaningful = values.filter((item) => !/do not have|ne.*pas.*propage/i.test(item));
  if (!meaningful.length) return '';
  const frLabels = { Bone: 'os', Liver: 'foie', 'Lung(s)': 'poumon(s)', Brain: 'cerveau', 'Lymph Nodes': 'ganglions lymphatiques', Eye: 'œil', Other: 'autre' };
  const display = lang === 'fr' ? meaningful.map((item) => frLabels[item] || item).join(', ') : meaningful.join(', ');
  return lang === 'fr' ? `Les sites de propagation signalés sont les suivants : ${display}.` : `The reported sites of spread are: ${display}.`;
}

function buildPatientSummary(userStage, answers = {}, lang = 'en') {
  const key = String(lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const primary = key === 'fr' ? frenchPrimary(userStage, answers) : englishPrimary(userStage, answers);
  const details = [
    receptorSentence(answers.ERPR, key),
    her2Sentence(answers.HER2, key),
    brcaSentence(answers.BRCA, key),
    pik3caSentence(answers.PIK3CA, key),
    pdl1Sentence(answers.PDL1, key),
    esr1Sentence(answers.ESR1, key),
    lymphNodeSentence(answers.lymphNodes, key),
    denseBreastSentence(answers.denseBreasts, key),
    spreadSentence(answers.spread, key)
  ].filter(Boolean).join(' ');

  const disclaimer = key === 'fr'
    ? "Les informations fournies par le portail CONNECT ne remplacent pas un avis médical. Veuillez discuter de la description de votre diagnostic de cancer du sein avec votre équipe soignante pour obtenir des conseils personnalisés et pour comprendre l'ensemble du parcours de traitement et des soins de suivi."
    : 'Information provided by the CONNECT portal does not substitute medical advice. Please discuss the description of your type of breast cancer diagnosis with your care team for personalized guidance and to understand the full treatment pathway and follow-up care.';
  const intro = key === 'fr' ? 'Selon les renseignements fournis :' : 'Based on the information provided:';
  return [intro, primary, details, disclaimer].filter(Boolean).join('\n\n');
}

function isCompletePatientSummary(summary, answers = {}, lang = 'en', finishReason = '') {
  const text = clean(summary);
  const key = String(lang || 'en').toLowerCase().startsWith('fr') ? 'fr' : 'en';
  if (!text || text.length < 220 || !/[.!?]$/.test(text)) return false;
  if (finishReason && finishReason !== 'STOP') return false;

  const lowerText = text.toLowerCase();
  const required = [];
  if (clean(answers.age)) required.push(clean(answers.age).toLowerCase());
  if (clean(answers.ERPR)) required.push('er', 'pr');
  if (clean(answers.HER2)) required.push('her2');
  if (clean(answers.BRCA)) required.push('brca');
  if (clean(answers.PIK3CA)) required.push('pik3ca');
  if (clean(answers.PDL1)) required.push('pd-l1');
  if (clean(answers.ESR1)) required.push('esr1');
  if (clean(answers.lymphNodes)) required.push(key === 'fr' ? 'ganglion' : 'lymph');
  if (clean(answers.denseBreasts)) required.push('dense');
  if (!required.every((token) => lowerText.includes(token))) return false;

  if (key === 'fr') {
    if (!lowerText.includes('avis médical') || !lowerText.includes('équipe')) return false;
    if (/\b(based on|you are|your cancer|positive lymph nodes|stage [0-4])\b/i.test(text)) return false;
  } else if (!lowerText.includes('does not substitute medical advice')) {
    return false;
  }
  return true;
}

module.exports = {
  buildPatientSummary,
  isCompletePatientSummary
};
