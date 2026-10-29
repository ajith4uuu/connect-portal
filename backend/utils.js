const translations = require('./translations');

// PDF mapping data
const PDF_MAPPING = {
  'DCIS / Stage 0': 'https://drive.google.com/file/d/1SNem7t-VJf-q31D-NuJJHNY08Jdf1k_z/view?usp=drive_link',
  'Stage I': 'https://drive.google.com/file/d/1v45G7eO1PfleAo10eY5GfZ8NVqJmVor_/view?usp=drive_link',
  'Stage II': 'https://drive.google.com/file/d/1sv8_QGiwmLTVpU8u1HyXmHFPV0HBVqsV/view?usp=drive_link',
  'Stage III': 'https://drive.google.com/file/d/10JZ1MVfukIphQovbhEEZ1eGCNNBTEWb7/view?usp=drive_link',
  'Stage IV': 'https://drive.google.com/file/d/1i6I7SRjobdZScTj2-tAFLQwBOsAImSez/view?usp=drive_link',
  'Stage II ER+/PR+/HER2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage II ER+/PR+/HER2 Low': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage II ER+/PR+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage II BRCA+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage II HER-2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage II TNBC': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III ER+/PR+/HER2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III ER+/PR+/HER2 Low': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III ER+/PR+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III BRCA+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III HER-2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage III TNBC': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage IV ER/PR+/HER2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage IV ER/PR+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage IV HER-2+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view',
  'Stage IV BRCA+': 'https://drive.google.com/file/d/1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx/view'
};

// Lobular carcinoma PDF mapping - direct URLs from GCS
const LOBULAR_PDF_MAPPING = {
  'Stage 0 Lobular': 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_Stage0.pdf',
  'Stage I Lobular': 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf',
  'Stage II Lobular': 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf',
  'Stage III Lobular': 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf',
  'Stage IV Lobular': 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf'
};

// Biomarker-based PDF routing for non-Lobular cancers
const BIOMARKER_PDF_URLS = {
  "StageIV_BreastCancer_ER+_PR+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER%2B_PR%2B.pdf",
  "StageIV_BreastCancer_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_HER2%2B.pdf",
  "StageIV_BreastCancer_core_info.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_core_info.pdf",
  "StageIV_BreastCancer_ER+PR+_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIV_BreastCancer_ER%2BPR%2B_HER2%2B.pdf",
  "StageIII_ER+orPR+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_ER%2BorPR%2B.pdf",
  "StageIII_BreastCancer_coreinfo.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BreastCancer_coreinfo.pdf",
  "StageIII_BRCA+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_BRCA%2B.pdf",
  "StageIII_ER+orPR+_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_ER%2BorPR%2B_HER2%2B.pdf",
  "StageIII_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageIII_HER2%2B.pdf",
  "StageII_ER+orPR+_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_ER%2BorPR%2B_HER2%2B.pdf",
  "StageII_ER+orPR+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_ER%2BorPR%2B.pdf",
  "StageII_HER2+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_HER2%2B.pdf",
  "StageII_BreastCancer_BRCA+.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer_BRCA%2B.pdf",
  "StageII_BreastCancer _coreinfo.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/StageII_BreastCancer%20_coreinfo.pdf",
  "Stagel_BreastCancer_coreinfo.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/Stagel_BreastCancer_coreinfo.pdf",
  "Stage0orDCIS_core info.pdf": "https://storage.googleapis.com/bcc-connect-pdfs/con/Stage0orDCIS_core%20info.pdf"
};

function legacyExtractDataFromText(txt) {
  const t = translations.en; // Always extract in English
  const normalizedReportText = String(txt || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[‐‑‒–—−]/g, '-');
  const compactReportText = normalizedReportText
    .replace(/\s+/g, ' ')
    .trim();
  
  function rx(re) { 
    const m = normalizedReportText.match(re);
    return m && m[1] ? m[1].trim() : t.not_available; 
  }
  
  // AGE EXTRACTION (avoid matching risk tables like "to age 80")
  let age = t.not_available;
  const ageCandidates = [
    /\b(?:patient(?:'s)?\s+(?:is|was)\s+|a\s+)?(\d{1,3})\s*[- ]\s*year\s*[- ]\s*old\b/i,
    /Patient'?s\s+age\s*[:\-]?\s*(\d{1,3})\b/i,
    /\bAge\b\s*(?:at\s+(?:diagnosis|dx)|at\s+breast\s+cancer\s+diagnosis)?\s*[:\-]?\s*(\d{1,3})\b/i,
    /\bAge\b\s*[:\-]\s*(\d{1,3})\b(?![^\n]{0,10}\b(?:risk|score|to)\b)/i
  ];
  let ageMatch = null;
  for (const re of ageCandidates) {
    const m = normalizedReportText.match(re);
    if (m && m[1]) { ageMatch = m; break; }
  }
  if (ageMatch && ageMatch[1]) {
    const value = parseInt(ageMatch[1], 10);
    if (!isNaN(value) && value > 0 && value < 120) {
      age = String(value);
    }
  } else {
    // Derive age at diagnosis/report time from a full DOB when the report does
    // not state age directly. Pathology reports commonly contain many other
    // small numbers, so never fall back to an unlabeled numeric match.
    const dobMatch = normalizedReportText.match(
      /(?:\bDOB\b|Date\s*of\s*Birth)\s*[:\-]?\s*(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/i
    );
    if (dobMatch) {
      const birthYear = Number(dobMatch[3]) < 100 ? 2000 + Number(dobMatch[3]) : Number(dobMatch[3]);
      const birthDate = new Date(birthYear, Number(dobMatch[1]) - 1, Number(dobMatch[2]));
      const referenceDate = parseReportDate(normalizedReportText) || new Date();
      if (!Number.isNaN(birthDate.getTime()) && birthDate <= referenceDate) {
        let calculatedAge = referenceDate.getFullYear() - birthDate.getFullYear();
        const birthdayHasPassed = referenceDate.getMonth() > birthDate.getMonth()
          || (referenceDate.getMonth() === birthDate.getMonth() && referenceDate.getDate() >= birthDate.getDate());
        if (!birthdayHasPassed) calculatedAge -= 1;
        if (calculatedAge > 0 && calculatedAge < 120) {
          age = String(calculatedAge);
        }
      }
    }
  } 
  
  // PROVINCE EXTRACTION
  let province = t.not_available;
  const provincePatterns = [
    /(?:Patient|Home|Residence)\s+(?:Province\/State|Province|State|Location)\s*[:\-]\s*([A-Za-z]{2,30})/i,
    /(?:Patient\s+)?Province\/State\s*[:\-]\s*([A-Za-z]{2,30})/i,
    /(?:Patient\s+)?Province\s*[:\-]\s*([A-Za-z]{2,30})/i,
    /(?:Patient\s+)?State\s*[:\-]\s*([A-Za-z]{2,30})/i,
    /Patient\s+Address[^\n]*,\s*([A-Z]{2})\s+\d{5}(?:-\d{4})?\b/i
  ];
  
  for (const pattern of provincePatterns) {
    const match = normalizedReportText.match(pattern);
    if (match) {
      province = match[1].trim();
      break;
    }
  }
  
  // COUNTRY EXTRACTION
  let country = t.not_available;
  const countryPatterns = [
    /Country[:\s-]*(Canada|United States|USA|US)\b/i,
    /(Canada|United States|USA|US)\b.*?(resident|patient|citizen)/i
  ];
  
  for (const pattern of countryPatterns) {
    const match = txt.match(pattern);
    if (match) {
      const countryStr = match[1];
      if (countryStr.match(/canada/i)) {
        country = 'Canada';
      } else if (countryStr.match(/united states|usa|us/i)) {
        country = 'United States';
      }
      break;
    }
  }
  
  // STAGE EXTRACTION
  let stage = t.not_available;
  const stagePatterns = [
    /(?:Pathologic|Anatomic|Clinical)\s+Stage(?:\s+Group(?:ing)?)?\s*[:\-]?\s*(?:Stage\s*)?(IV|III|II|I|[0-4])(?:\s*[A-C])?\b/i,
    /\bStage\s*(IV|III|II|I|[0-4])(?:\s*[A-C])?\b/i,
    /\b(DCIS)\b/i
  ];
  
  for (const pattern of stagePatterns) {
    const match = normalizedReportText.match(pattern);
    if (match) {
      stage = match[1].replace(/\s/g, '').toUpperCase();
      break;
    }
  }
  
  // Convert to consistent stage format
  if (stage !== t.not_available) {
    const stageMap = {
      '0': 'DCIS / Stage 0',
      'I': 'Stage I',
      'II': 'Stage II',
      'III': 'Stage III',
      'IV': 'Stage IV',
      '1': 'Stage I',
      '2': 'Stage II',
      '3': 'Stage III',
      '4': 'Stage IV',
      'DCIS': 'DCIS / Stage 0'
    };
    stage = stageMap[stage] || stage;
  }

  // CANCER CELL TYPE EXTRACTION
  let cancerType = t.not_available;
  const cancerTypePatterns = [
    /(?:cancer\s+cell\s+type|histologic(?:al)?\s+type|tumou?r\s+type|diagnosis)[:\s-]*(Adenocarcinoma|Lobular|Invasive\s+lobular\s+carcinoma|ILC|Ductal|Invasive\s+ductal\s+carcinoma|IDC|Sarcoma|Inflammatory\s+breast)/i,
    /\b(Invasive\s+lobular\s+carcinoma|ILC|Lobular|Invasive\s+ductal\s+carcinoma|IDC|Ductal|Adenocarcinoma|Sarcoma|Inflammatory\s+breast)\b/i
  ];

  for (const pattern of cancerTypePatterns) {
    const match = txt.match(pattern);
    if (!match) continue;
    const value = (match[1] || '').toLowerCase();
    if (/lobular|ilc/.test(value)) cancerType = 'Lobular';
    else if (/sarcoma/.test(value)) cancerType = 'Sarcoma';
    else if (/inflammatory/.test(value)) cancerType = 'Inflammatory breast';
    else if (/ductal|idc|adenocarcinoma/.test(value)) cancerType = 'Adenocarcinoma';
    if (cancerType !== t.not_available) break;
  }

  // ER/PR EXTRACTION. Return the exact May 2026 survey option labels so upload
  // prefill can select the matching dropdown value.
  let ERPR = t.not_available;
  const normalizedReceptorText = txt
    .replace(/\r\n?/g, '\n')
    .replace(/[‐‑‒–—−]/g, '-');
  const reportLines = normalizedReceptorText
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const statusFromSegment = (segment) => {
    const s = String(segment || '').toLowerCase();
    if (/\b(?:negative|neg|non[- ]?reactive|not detected|absent)\b/.test(s)) return false;
    if (/(?:^|[^0-9])0\s*%/.test(s) || /<\s*1\s*%/.test(s) || /\bscore\s*0\b/.test(s)) return false;
    if (/\b(?:positive|pos|reactive|detected|present)\b/.test(s)) return true;
    const percent = s.match(/\b([1-9][0-9]?|100)\s*%/);
    if (percent) return true;
    if (/\+/.test(s)) return true;
    if (/(^|\s)-(\s|$)/.test(s)) return false;
    return null;
  };

  const erLabel = /\bestrogen\s+receptor(?:\s*\(ER\))?\b|\bER\b/i;
  const prLabel = /\bprogesterone\s+receptor(?:\s*\((?:PR|PgR)\))?\b|\bPgR\b|\bPR\b/i;
  const her2Label = /\bHER[-\s]?2(?:\/neu)?\b/i;

  const receptorStatus = (labelRegex, otherLabelRegex) => {
    const matcher = new RegExp(labelRegex.source, 'ig');
    let match;
    while ((match = matcher.exec(compactReportText)) !== null) {
      let segment = compactReportText.slice(match.index + match[0].length, match.index + match[0].length + 500);
      const otherMatch = segment.match(otherLabelRegex);
      if (otherMatch && otherMatch.index > 0) {
        segment = segment.slice(0, otherMatch.index);
      }

      const status = statusFromSegment(segment);
      if (status !== null) return status;
    }
    return null;
  };

  let erPos = receptorStatus(erLabel, prLabel);
  let prPos = receptorStatus(prLabel, her2Label);

  if (erPos === null || prPos === null) {
    const erPrPair = compactReportText.match(
      /\bER\s*[-:]?\s*(positive|negative|pos|neg|\+|-)\s*[,;/]\s*PR\s*[-:]?\s*(positive|negative|pos|neg|\+|-)/i
    );
    if (erPrPair) {
      if (erPos === null) erPos = statusFromSegment(erPrPair[1]);
      if (prPos === null) prPos = statusFromSegment(erPrPair[2]);
    }
  }

  if (erPos !== null && prPos !== null) {
    ERPR = `${erPos ? 'ER+' : 'ER-'} and ${prPos ? 'PR+' : 'PR-'}`;
  }

  // HER2 EXTRACTION
  let HER2 = t.not_available;
  const her2ScoreMatch = compactReportText.match(
    /\bHER[-\s]?2(?:\/neu)?[\s\S]{0,300}?\b(?:IHC|immunohistochemistry)\b[\s\S]{0,180}?(0(?!\d)|[123]\s*\+)/i
  ) || compactReportText.match(
    /\bHER[-\s]?2(?:\/neu)?[\s\S]{0,160}?\bscore\s*[:\-]?\s*(0(?!\d)|[123]\s*\+)/i
  );

  if (her2ScoreMatch) {
    const score = her2ScoreMatch[1].replace(/\s+/g, '');
    if (score === '0') HER2 = 'HER-2 Negative (0)';
    else if (score === '1+' || score === '2+') HER2 = 'HER-2 Low (1+ or 2+)';
    else if (score === '3+') HER2 = 'HER-2 Positive (3+)';
  } else {
    const her2NarrativeMatch = compactReportText.match(
      /\bHER[-\s]?2(?:\/neu)?[\s\S]{0,180}?(HER[-\s]?2[-\s]?low|equivocal|positive|negative|overexpress(?:ed|ion)?|amplified|high|low)/i
    );
    if (her2NarrativeMatch) {
      const value = her2NarrativeMatch[1];
      if (/HER[-\s]?2[-\s]?low|equivocal|\blow\b/i.test(value)) {
        HER2 = 'HER-2 Low (1+ or 2+)';
      } else if (/positive|overexpress|amplified|high/i.test(value)) {
        HER2 = 'HER-2 Positive (3+)';
      } else if (/negative/i.test(value)) {
        HER2 = 'HER-2 Negative (0)';
      }
    }
  }

  // LYMPH NODE EXTRACTION. Only prefill when the report gives an explicit
  // positive-node count or an unequivocal node-negative finding.
  let lymphNodes = t.not_available;
  let positiveNodeCount = null;
  const positiveNodePatterns = [
    /\bnumber\s+of\s+positive\s+(?:lymph\s+)?nodes?\s*[:\-]?\s*(\d+)\b/i,
    /(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?\s*[:\-]?\s*(\d+)\s*\/\s*\d+\s+(?:are\s+)?positive\b/i,
    /(\d+)\s*\/\s*\d+\s+(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?\s+(?:are\s+)?positive\b/i,
    /(?:positive|involved)\s+(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?\s*[:\-]?\s*(\d+)\b/i,
    /(\d+)\s+(?:positive|involved)\s+(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?\b/i
  ];
  for (const pattern of positiveNodePatterns) {
    const match = compactReportText.match(pattern);
    if (match) {
      positiveNodeCount = Number(match[1]);
      break;
    }
  }
  if (positiveNodeCount === null && (
    /\bpN0\b/i.test(compactReportText)
    || /\b0\s*\/\s*\d+\s+(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?\s+(?:are\s+)?positive\b/i.test(compactReportText)
    || /(?:sentinel\s+)?(?:axillary\s+)?lymph\s+nodes?[\s\S]{0,100}\bnegative\s+for\s+(?:metastatic\s+)?(?:carcinoma|malignancy|metastasis)\b/i.test(compactReportText)
  )) {
    positiveNodeCount = 0;
  }
  if (positiveNodeCount === 0) lymphNodes = '0 (none)';
  else if (positiveNodeCount >= 1 && positiveNodeCount <= 2) lymphNodes = '1-2 positive lymph nodes';
  else if (positiveNodeCount >= 3 && positiveNodeCount <= 4) lymphNodes = '3-4 positive lymph nodes';
  else if (positiveNodeCount === 5) lymphNodes = '5 positive lymph nodes';
  else if (positiveNodeCount >= 6) lymphNodes = '>5 positive lymph nodes';

  // LUMINAL SUBTYPE
  let luminal = t.not_available;
  const luminalPatterns = [
    /Luminal\s*(?:subtype|type)?[:\s]*(A|B)/i,
    /Luminal\s*[AB]/i,
    /(Luminal A|Luminal B)/i,
    /Molecular subtype[:\s]*(Luminal [AB])/i
  ];
  
  for (const pattern of luminalPatterns) {
    const match = txt.match(pattern);
    if (match) {
      if (match[1]) {
        luminal = match[1].includes('A') ? 'Luminal A' : 'Luminal B';
      }
      break;
    }
  }

  // BRCA EXTRACTION (support separate reports)
  let BRCA = t.not_available;
  const brcaPatterns = [
    /BRCA[\s-]*1[^A-Za-z0-9]*(Positive|Negative|Mutation|Wild[-\s]?type|Not\s+tested|\+|\-)/i,
    /BRCA[\s-]*2[^A-Za-z0-9]*(Positive|Negative|Mutation|Wild[-\s]?type|Not\s+tested|\+|\-)/i,
    /BRCA[:\s-]*(1|2)[:\s-]*(Positive|Negative|Mutation|Wild[-\s]?type|\+|\-)/i,
    /Genetic.*?BRCA[12]?[:\s-]*(Positive|Negative|Mutation|Present|Absent)/i
  ];

  for (const pattern of brcaPatterns) {
    const match = txt.match(pattern);
    if (match) {
      const which = match[1] && /^(1|2)$/.test(match[1]) ? match[1] : (/(BRCA\s*1)/i.test(match[0]) ? '1' : (/(BRCA\s*2)/i.test(match[0]) ? '2' : ''));
      const token = (match[2] || match[1] || '').toString();
      if (/positive|mutation|present|\+/i.test(token)) {
        BRCA = which === '1' ? 'BRCA1+' : which === '2' ? 'BRCA2+' : 'BRCA+';
      } else if (/negative|wild|absent|\-/i.test(token)) {
        BRCA = 'Negative';
      } else if (/not\s+tested/i.test(token)) {
        BRCA = 'Not tested';
      }
      break;
    }
  }
  // Fallback: variant strings or association phrases
  if (BRCA === t.not_available) {
    if (/BRCA2[^\n]{0,160}(?:c\.|mutation|deleterious|pathogenic|germline)/i || /BRCA2\-associated/i) {
      BRCA = 'BRCA2+';
    } else if (/BRCA1[^\n]{0,160}(?:c\.|mutation|deleterious|pathogenic|germline)/i || /BRCA1\-associated/i) {
      BRCA = 'BRCA1+';
    } else if (/no\s+(?:clinically\s+significant\s+)?mutation\s+identified/i || /no\s+mutation\s+detected/i) {
      BRCA = 'Negative';
    }
  }

  // PIK3CA EXTRACTION
  let PIK3CA = t.not_available;
  const pik3caPatterns = [
    /PIK3CA[:\s-]*(Positive|Negative|Mutation|Wild[-\s]?type|Not\s+tested|\+|\-)/i,
    /PIK3CA.*?(detected|not detected|present|absent)/i
  ];
  
  for (const pattern of pik3caPatterns) {
    const match = txt.match(pattern);
    if (match) {
      if (/positive|mutation|detected|present|\+/i.test(match[1])) {
        PIK3CA = 'Positive';
      } else if (/negative|wild|not detected|absent|\-/i.test(match[1])) {
        PIK3CA = 'Negative';
      } else if (/not\s+tested/i.test(match[1])) {
        PIK3CA = 'Not tested';
      }
      break;
    }
  }

  // ESR1 EXTRACTION
  let ESR1 = t.not_available;
  const esr1Patterns = [
    /ESR1[:\s-]*(Positive|Negative|Mutation|Wild[-\s]?type|Not\s+tested|\+|\-)/i,
    /ESR1.*?(detected|not detected|present|absent)/i
  ];
  
  for (const pattern of esr1Patterns) {
    const match = txt.match(pattern);
    if (match) {
      if (/positive|mutation|detected|present|\+/i.test(match[1])) {
        ESR1 = 'Positive';
      } else if (/negative|wild|not detected|absent|\-/i.test(match[1])) {
        ESR1 = 'Negative';
      } else if (/not\s+tested/i.test(match[1])) {
        ESR1 = 'Not tested';
      }
      break;
    }
  }
  
  // PD-L1 EXTRACTION (SP142 immune cell % threshold ≥1% considered positive in reports)
  let PDL1 = t.not_available;
  const pdl1Patterns = [
    /PD[-]?L1[:\s-]*(High|Low|Positive|Negative|Expression|CPS\s*[<>=]\s*\d+)/i,
    /Programmed Death Ligand 1[:\s-]*(High|Low|Positive|Negative)/i,
    /PD[-]?L1[^%\n]{0,40}?(\d+)%/i,
    /CPS\s*[:\s]?\s*(\d+)/i,
    /SP142[^\n]{0,40}?(\d+)%/i
  ];

  for (const pattern of pdl1Patterns) {
    const match = txt.match(pattern);
    if (match) {
      const token = (match[1] || '').toString();
      const pct = parseInt(token, 10);
      if (/high|positive/i.test(token) || (!isNaN(pct) && pct >= 1)) {
        PDL1 = 'High expression';
      } else if (/low|negative/i.test(token) || (!isNaN(pct) && pct < 1)) {
        PDL1 = 'Low expression';
      }
      if (PDL1 !== t.not_available) break;
    }
  }

  // MSI EXTRACTION
  let MSI = t.not_available;
  const msiPatterns = [
    /MSI[:\s-]*(High|Low|Stable|Instability|MSI-H|MSI-L|MSS)/i,
    /Microsatellite[:\s-]*(High|Low|Stable|Instability)/i,
    /MMR[:\s-]*(Deficient|Proficient|dMMR|pMMR)/i
  ];
  
  for (const pattern of msiPatterns) {
    const match = txt.match(pattern);
    if (match) {
      if (/high|MSI-H|deficient|dMMR/i.test(match[1])) {
        MSI = 'MSI-High';
      } else if (/low|MSI-L|stable|MSS|proficient|pMMR/i.test(match[1])) {
        MSI = 'MSI-Low';
      }
      if (MSI !== t.not_available) break;
    }
  }
  
  // Ki-67 EXTRACTION
  let Ki67 = t.not_available;
  const ki67Patterns = [
    /Ki[-]?67[:\s-]*(\d+)%?/i,
    /Ki[-]?67.*?(High|Low|Positive|Negative)/i,
    /Proliferation.*?Ki[-]?67[:\s-]*(\d+)%?/i
  ];
  
  for (const pattern of ki67Patterns) {
    const match = txt.match(pattern);
    if (match) {
      if (match[1]) {
        const value = parseInt(match[1]);
        if (!isNaN(value)) {
          Ki67 = value >= 20 ? 'High (≥20%)' : 'Low (<20%)';
        } else if (/high/i.test(match[1])) {
          Ki67 = 'High (≥20%)';
        } else if (/low/i.test(match[1])) {
          Ki67 = 'Low (<20%)';
        }
      }
      if (Ki67 !== t.not_available) break;
    }
  }
  
  // PTEN EXTRACTION
  let PTEN = t.not_available;
  const ptenPatterns = [
    /PTEN[:\s-]*(Positive|Negative|Loss|Retained|Not\s+tested|\+|\-)/i,
    /PTEN.*?(detected|not detected|present|absent|loss)/i
  ];
  
  for (const pattern of ptenPatterns) {
    const match = txt.match(pattern);
    if (match) {
      if (/positive|retained|present|\+/i.test(match[1])) {
        PTEN = 'Positive';
      } else if (/negative|loss|not detected|absent|\-/i.test(match[1])) {
        PTEN = 'Negative';
      } else if (/not\s+tested/i.test(match[1])) {
        PTEN = 'Not tested';
      }
      break;
    }
  }
  
  // AKT1 EXTRACTION
  let AKT1 = t.not_available;
  const akt1Patterns = [
    /AKT1[:\s-]*(Positive|Negative|Mutation|Wild[-\s]?type|Not\s+tested|\+|\-)/i,
    /AKT1.*?(detected|not detected|present|absent)/i
  ];
  
  for (const pattern of akt1Patterns) {
    const match = txt.match(pattern);
    if (match) {
      if (/positive|mutation|detected|present|\+/i.test(match[1])) {
        AKT1 = 'Mutation detected';
      } else if (/negative|wild|not detected|absent|\-/i.test(match[1])) {
        AKT1 = 'Negative';
      } else if (/not\s+tested/i.test(match[1])) {
        AKT1 = 'Not tested';
      }
      break;
    }
  }

  return {
    province,
    country,
    age,
    stage,
    cancerType,
    lymphNodes,
    ERPR,
    HER2,
    luminal,
    BRCA,
    PIK3CA,
    ESR1,
    PDL1,
    MSI,
    Ki67,
    PTEN,
    AKT1
  };
}

function legacyCalculateStageFromBiomarkers(data) {
  const erPos = !!(data.ERPR && data.ERPR.includes('ER+'));
  const prPos = !!(data.ERPR && data.ERPR.includes('PR+'));
  const anyHrPos = erPos || prPos;
  const her2High = !!(data.HER2 && data.HER2.includes('(3+)'));
  const her2Low = !!(data.HER2 && data.HER2.includes('(1+ or 2+)'));
  const brcaPos = !!(data.BRCA && (data.BRCA.includes('BRCA1+') || data.BRCA.includes('BRCA2+') || /\bBRCA\+/.test(data.BRCA)));

  // Default to plain Stage II if we can't infer a composite label
  if (anyHrPos && her2High) return 'Stage II ER+/PR+/HER2+';
  if (anyHrPos && her2Low) return 'Stage II ER+/PR+/HER2 Low';
  if (anyHrPos && !her2High && !her2Low) return 'Stage II ER+/PR+';
  if (her2High && !anyHrPos) return 'Stage II HER-2+';
  if (brcaPos) return 'Stage II BRCA+';
  if (!anyHrPos && !her2High) return 'Stage II TNBC';
  return 'Stage II';
}

function computePackages(userStage, resp) {
  const pkgs = [];
  const baseStage = (userStage.match(/Stage\s+(0|I{1,3}|IV)/i) || ['',''])[0];
  const erPos = !!(resp.ERPR && resp.ERPR.includes('ER+'));
  const prPos = !!(resp.ERPR && resp.ERPR.includes('PR+'));
  const anyHrPos = erPos || prPos;
  const her2High = !!(resp.HER2 && resp.HER2.includes('(3+)'));
  const her2Low = !!(resp.HER2 && resp.HER2.includes('(1+ or 2+)'));
  const brcaPos = !!(resp.BRCA && /\+/.test(resp.BRCA));

  if (/Stage IV/i.test(baseStage)) {
    if (anyHrPos && her2High) pkgs.push('Stage IV ER/PR+/HER2+ package');
    else if (anyHrPos) pkgs.push('Stage IV ER/PR+ package');
    else if (her2High) pkgs.push('Stage IV HER-2+ package');
    else if (brcaPos) pkgs.push('Stage IV BRCA+ package');
    else pkgs.push('Core package for Stage IV');
  } else if (/Stage III/i.test(baseStage)) {
    if (brcaPos) pkgs.push('Stage III BRCA+ package');
    else if (anyHrPos && her2High) pkgs.push('Stage III ER/PR+/HER2+ package');
    else if (her2High) pkgs.push('Stage III HER-2+ package');
    else if (anyHrPos && her2Low) pkgs.push('Stage III ER/PR+/HER2 Low package');
    else if (anyHrPos) pkgs.push('Stage III ER/PR+ package');
    else pkgs.push('Core package for Stage III (TNBC)');
  } else if (/Stage II/i.test(baseStage)) {
    if (brcaPos) pkgs.push('Stage II BRCA+ package');
    else if (anyHrPos && her2High) pkgs.push('Stage II ER/PR+/HER2+ package');
    else if (her2High) pkgs.push('Stage II HER-2+ package');
    else if (anyHrPos && her2Low) pkgs.push('Stage II ER/PR+/HER2 Low package');
    else if (anyHrPos) pkgs.push('Stage II ER/PR+ package');
    else pkgs.push('Core package for Stage II (TNBC)');
  } else if (/Stage I/i.test(baseStage)) {
    pkgs.push('Core package for Stage I');
  } else if (/Stage 0|DCIS/i.test(baseStage)) {
    pkgs.push('Core package for DCIS / Stage 0');
  }

  // Add targeted therapies based on biomarkers
  if (brcaPos) pkgs.push('PARP inhibitors');
  if (her2High) pkgs.push('HER2-targeted therapy');
  if (resp.PIK3CA && /Positive/i.test(resp.PIK3CA)) pkgs.push('PIK3CA-Targeted Therapy');
  if (resp.ESR1 && /Positive/i.test(resp.ESR1)) pkgs.push('ESR1-Targeted Therapy');
  if (resp.PDL1 && /High/i.test(resp.PDL1)) pkgs.push('PD-L1 Immunotherapy');
  if (resp.MSI && /High/i.test(resp.MSI)) pkgs.push('MSI-High Targeted Therapy');
  if (resp.AKT1 && /Mutation/i.test(resp.AKT1)) pkgs.push('AKT1 Inhibitors');

  return pkgs;
}

function getPdfKey(userStage, resp) {
  const erPos = !!(resp.ERPR && resp.ERPR.includes('ER+'));
  const prPos = !!(resp.ERPR && resp.ERPR.includes('PR+'));
  const anyHrPos = erPos || prPos;
  const her2High = resp.HER2?.includes('(3+)');
  const her2Low = resp.HER2?.includes('(1+ or 2+)');
  const brcaPos = resp.BRCA?.includes('+');

  const baseStage = (userStage && /^(DCIS\s*\/\s*Stage\s*0|Stage\s*(?:0|I{1,3}|IV))/i.test(userStage))
    ? (userStage.match(/^(DCIS\s*\/\s*Stage\s*0|Stage\s*(?:0|I{1,3}|IV))/i)[1]
        .replace(/\s+/g, ' ') // normalize spaces
        .replace(/DCIS\s*\/\s*Stage\s*0/i, 'DCIS / Stage 0'))
    : (userStage || '');

  if (baseStage === 'Stage II' || baseStage === 'Stage III' || baseStage === 'Stage IV') {
    if (anyHrPos && her2High) return `${baseStage} ER+/PR+/HER2+`;
    if (anyHrPos && her2Low) return `${baseStage} ER+/PR+/HER2 Low`;
    if (anyHrPos && !her2High && !her2Low) return `${baseStage} ER+/PR+`;
    if (her2High && !anyHrPos) return `${baseStage} HER-2+`;
    if (brcaPos) return `${baseStage} BRCA+`;
    if (!anyHrPos && !her2High) return `${baseStage} TNBC`;
  }
  return baseStage;
}

function getPdfLink(userStage, resp) {
  // Preferred mapping key
  const key = getPdfKey(userStage, resp);
  if (PDF_MAPPING[key]) return PDF_MAPPING[key];
  // Fallback to base stage if compound key missing
  const baseStage = (key && key.startsWith('Stage')) ? key.split(' ').slice(0, 2).join(' ') : key;
  return PDF_MAPPING[baseStage] || '';
}

function getLobularPdfUrl(pdfName) {
  if (!pdfName || !LOBULAR_PDF_MAPPING[pdfName]) return '';
  return LOBULAR_PDF_MAPPING[pdfName];
}

// Helper functions for biomarker routing
function isPositive(value) {
  return value === 'Positive' || value === 'positive';
}

function isUnknownish(value) {
  const unknown = ['Unknown', 'Not Tested', 'Not Sure', 'unknown', 'not tested', 'not sure'];
  return unknown.includes(value);
}

function her2IsPositive(value) {
  // Treat HER2 "Low" as Negative for routing
  if (value === 'Low' || value === 'low') return false;
  return value === 'Positive' || value === 'positive';
}

function normalizeStageForBiomarker(stage) {
  const stageStr = String(stage || '').trim();
  if (stageStr.includes('Stage IV') || stageStr.includes('Stage 4')) return 'StageIV';
  if (stageStr.includes('Stage III') || stageStr.includes('Stage 3')) return 'StageIII';
  if (stageStr.includes('Stage II') || stageStr.includes('Stage 2')) return 'StageII';
  if (stageStr.includes('Stage I') || stageStr.includes('Stage 1')) return 'StageI';
  if (stageStr.includes('DCIS') || stageStr.includes('Stage 0')) return 'Stage0orDCIS';
  return null;
}

// Biomarker-based PDF routing function
function routePdfByBiomarker(stage, ER_status, PR_status, HER2_status, BRCA_status) {
  const normalizedStage = normalizeStageForBiomarker(stage);
  if (!normalizedStage) return null;

  const ERp = isPositive(ER_status);
  const PRp = isPositive(PR_status);
  const HER2p = her2IsPositive(HER2_status);
  const BRCAp = isPositive(BRCA_status);

  const allUnknown =
    isUnknownish(ER_status) &&
    isUnknownish(PR_status) &&
    isUnknownish(HER2_status) &&
    isUnknownish(BRCA_status);

  const selectPdf = (filename) => ({
    selected_pdf: filename,
    url: BIOMARKER_PDF_URLS[filename]
  });

  // If all biomarkers unknown/not tested, use core info PDF
  if (allUnknown) {
    switch(normalizedStage) {
      case 'StageIV': return selectPdf('StageIV_BreastCancer_core_info.pdf');
      case 'StageIII': return selectPdf('StageIII_BreastCancer_coreinfo.pdf');
      case 'StageII': return selectPdf('StageII_BreastCancer _coreinfo.pdf');
      case 'StageI': return selectPdf('Stagel_BreastCancer_coreinfo.pdf');
      case 'Stage0orDCIS': return selectPdf('Stage0orDCIS_core info.pdf');
    }
  }

  // Stage-specific routing rules
  if (normalizedStage === 'StageIV') {
    if ((ERp || PRp) && HER2p) return selectPdf('StageIV_BreastCancer_ER+PR+_HER2+.pdf');
    if (ERp && PRp) return selectPdf('StageIV_BreastCancer_ER+_PR+.pdf');
    if (HER2p) return selectPdf('StageIV_BreastCancer_HER2+.pdf');
    return selectPdf('StageIV_BreastCancer_core_info.pdf');
  }

  if (normalizedStage === 'StageIII') {
    if (BRCAp) return selectPdf('StageIII_BRCA+.pdf');
    if ((ERp || PRp) && HER2p) return selectPdf('StageIII_ER+orPR+_HER2+.pdf');
    if (HER2p) return selectPdf('StageIII_HER2+.pdf');
    if (ERp || PRp) return selectPdf('StageIII_ER+orPR+.pdf');
    return selectPdf('StageIII_BreastCancer_coreinfo.pdf');
  }

  if (normalizedStage === 'StageII') {
    if (BRCAp) return selectPdf('StageII_BreastCancer_BRCA+.pdf');
    if ((ERp || PRp) && HER2p) return selectPdf('StageII_ER+orPR+_HER2+.pdf');
    if (HER2p) return selectPdf('StageII_HER2+.pdf');
    if (ERp || PRp) return selectPdf('StageII_ER+orPR+.pdf');
    return selectPdf('StageII_BreastCancer _coreinfo.pdf');
  }

  if (normalizedStage === 'StageI') {
    return selectPdf('Stagel_BreastCancer_coreinfo.pdf');
  }

  // Stage 0/DCIS
  return selectPdf('Stage0orDCIS_core info.pdf');
}

// Parse report/addendum/collection dates to help prefer most recent values when merging multiple uploads
function legacyParseReportDate(txt) {
  const datePatterns = [
    /Report\s*Date[:\s-]*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i,
    /Date\s*Received[:\s-]*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i,
    /Date\s*of\s*Collection[:\s-]*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i,
    /Addendum\s*Sign[- ]Out\s*-?\s*([0-9]{1,2}[\/\-][0-9]{1,2}[\/\-][0-9]{2,4})/i
  ];
  for (const re of datePatterns) {
    const m = txt.match(re);
    if (m && m[1]) {
      const ds = m[1].trim();
      const parts = ds.split(/[\/\-]/).map(Number);
      let dt = null;
      if (parts.length === 3) {
        const [a,b,c] = parts;
        const y = c < 100 ? 2000 + c : c;
        dt = new Date(y, a - 1, b);
        if (isNaN(dt.getTime())) dt = new Date(y, b - 1, a);
      } else {
        dt = new Date(ds);
      }
      if (!isNaN(dt.getTime())) return dt;
    }
  }
  return null;
}

function legacyDetectReportType(txt) {
  const geneticHints = /(myrisk|myriad genetics|genetic\s+result|germline|clinically\s+significant\s+mutation|BRCA\s*[12]?\s*c\.|Heterozygous)/i;
  const pathologyHints = /(surgical\s+pathology|histologic(?:al)?\s+type|pathologic\s+stag(?:e|ing)|regional\s+lymph\s+nodes?|estrogen\s+receptor|progesterone\s+receptor|HER[-\s]?2)/i;
  const hasGeneticFindings = geneticHints.test(txt);
  const hasPathologyFindings = pathologyHints.test(txt);
  if (hasGeneticFindings && hasPathologyFindings) return 'combined';
  if (hasGeneticFindings) return 'genetic';
  return 'pathology';
}


/* ------------------------------------------------------------------------
 * Resilient extraction (backend/lib). The functions below keep the original
 * names and the production vocabulary (survey option labels, "Not available"
 * for unknown values) so server.js, the frontend and tests/test_document_
 * extraction.js keep working, while the parsing itself is done by lib/extract.
 * The previous regex implementations are kept as legacy* for reference.
 * ---------------------------------------------------------------------- */
const { extractReport: libExtractReport, detectReportType: libDetectReportType } = require('./lib/extract');
const { extractDates: libExtractDates } = require('./lib/demographics');

const NOT_AVAILABLE = translations.en.not_available;

function lymphNodeLabelFromCount(count) {
  if (count === null || count === undefined || Number.isNaN(count)) return '';
  if (count === 0) return '0 (none)';
  if (count <= 2) return '1-2 positive lymph nodes';
  if (count <= 4) return '3-4 positive lymph nodes';
  if (count === 5) return '5 positive lymph nodes';
  return '>5 positive lymph nodes';
}

/**
 * Map a lib extraction (canonical tokens) to the production flat vocabulary.
 * Unknown values are "Not available" exactly as before.
 */
function toProductionData(report) {
  const f = report.fields || {};
  const v = (k) => (f[k] && f[k].value) || '';
  const na = (x) => (x ? x : NOT_AVAILABLE);
  const er = v('ER'), pr = v('PR');
  const ERPR = er && pr ? `ER${er === 'positive' ? '+' : '-'} and PR${pr === 'positive' ? '+' : '-'}` : '';
  const her2 = v('HER2');
  const HER2 = her2 === 'positive' ? 'HER-2 Positive (3+)' : her2 === 'low' ? 'HER-2 Low (1+ or 2+)' : her2 === 'negative' ? 'HER-2 Negative (0)' : '';
  const hist = v('histology');
  const cancerType = /lobular/i.test(hist) ? 'Lobular' : /sarcoma/i.test(hist) ? 'Sarcoma' : /inflammatory/i.test(hist) ? 'Inflammatory breast' : /ductal|mixed/i.test(hist) ? 'Adenocarcinoma' : '';
  const brca = v('BRCA');
  const BRCA = brca === 'BRCA+' ? 'BRCA1+' : brca; // 'BRCA1+' | 'BRCA2+' | 'Both' | 'Negative' | 'Not tested' | ''
  const simple = (k, pos = 'Positive', neg = 'Negative') => (v(k) === 'positive' ? pos : v(k) === 'negative' ? neg : '');
  const lat = v('laterality');
  return {
    province: na(v('province')),
    country: na(v('country')),
    age: na(v('age')),
    stage: na(v('stage')),
    cancerType: na(cancerType),
    lymphNodes: na(lymphNodeLabelFromCount(f.lymphNodes ? f.lymphNodes.count : null)),
    laterality: na(lat ? (lat === 'Both' ? 'Both right and left breasts' : `${lat} breast`) : ''),
    ERPR: na(ERPR),
    HER2: na(HER2),
    luminal: na(v('luminal')),
    BRCA: na(BRCA),
    PIK3CA: na(simple('PIK3CA')),
    ESR1: na(simple('ESR1')),
    PDL1: na(v('PDL1') === 'high' ? 'High expression' : v('PDL1') === 'low' ? 'Low expression' : ''),
    MSI: na(v('MSI') === 'high' ? 'MSI-High' : v('MSI') === 'low' ? 'MSI-Low' : ''),
    Ki67: na(v('Ki67') === 'high' ? 'High (≥20%)' : v('Ki67') === 'low' ? 'Low (<20%)' : ''),
    PTEN: na(simple('PTEN')),
    AKT1: na(v('AKT1') === 'positive' ? 'Mutation detected' : v('AKT1') === 'negative' ? 'Negative' : ''),
    // Metastatic sites in the survey's "spread" option vocabulary (array; empty when none stated)
    spread: (report.stage && Array.isArray(report.stage.metastaticSites)) ? report.stage.metastaticSites : (report.metastaticSites || [])
  };
}

/** Structured extraction with evidence/confidence; used by /api/upload. */
function extractReportDetails(txt, opts = {}) {
  const report = libExtractReport(String(txt || ''), opts);
  report.data = toProductionData(report);
  return report;
}

function extractDataFromText(txt) {
  const report = extractReportDetails(txt);
  const data = report.data;
  Object.defineProperty(data, '_details', { value: report, enumerable: false });
  return data;
}

/**
 * Stage is never inferred from biomarkers. Returns the stage read from the
 * report (already in `data.stage`) or '' so callers fall back to the user's answer.
 */
function calculateStageFromBiomarkers(data) {
  const s = data && data.stage;
  return s && s !== NOT_AVAILABLE ? s : '';
}

function parseReportDate(txt) {
  const d = libExtractDates(String(txt || ''));
  return d.reportDate || d.collectionDate || null;
}

/** 'genetic' | 'combined' | 'pathology' (production vocabulary). */
function detectReportType(txt) {
  const text = String(txt || '');
  const type = libDetectReportType(text);
  if (type === 'genetics') return 'genetic';
  const report = libExtractReport(text);
  const brca = report.fields.BRCA;
  const hasGermline = /\b(?:germline|hereditary|genetic(?:s)?\s+(?:test|panel|result))/i.test(text) || (brca && brca.value && /BRCA[12]?\+|Both|Negative/.test(brca.value) && brca.confidence === 'high');
  const hasPathology = report.reportType === 'pathology' || /\b(?:histolog|specimen|carcinoma|immunohistochem)/i.test(text);
  if (hasGermline && hasPathology) return 'combined';
  return 'pathology';
}

module.exports = {
  extractReportDetails,
  toProductionData,
  legacyExtractDataFromText,
  extractDataFromText,
  calculateStageFromBiomarkers,
  computePackages,
  getPdfLink,
  getPdfKey,
  parseReportDate,
  detectReportType,
  getLobularPdfUrl,
  LOBULAR_PDF_MAPPING,
  routePdfByBiomarker,
  BIOMARKER_PDF_URLS
};
