import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Box, Card, CardContent, Stepper, Step, StepLabel,
  Button, TextField, Radio, RadioGroup, FormControlLabel,
  FormControl, FormLabel, Select, MenuItem, Checkbox,
  FormGroup, Typography, LinearProgress,
  Dialog, DialogTitle, DialogContent, DialogActions, IconButton, FormHelperText
} from '@mui/material';
import { CloudUpload, NavigateNext, NavigateBefore, ArrowBackIosNew, ArrowForwardIos } from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { toast } from 'react-toastify';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '';
const DOC_API_URL = process.env.REACT_APP_DOC_API_URL || '';
const DEFAULT_DONATION_URL = 'https://breastcancer.ca/ways-to-give/';
const DEFAULT_DONATION_URL_FR = 'https://breastcancer.ca/fr/facons-de-donner/';
const BCC_HOME_URL = 'https://breastcancer.ca/';
const BCC_HOME_URL_FR = 'https://breastcancer.ca/fr/';
const OLD_DONATION_PROMPT_TEXTS = new Set([
  'Your CONNECT report is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Your CONNECT report is ready. Please consider supporting ongoing Breast Cancer Canada research and education.',
  'Your CONNECT information package is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.'
]);
const DONATION_INITIAL_TEXT = 'Your tailored CONNECT information package has been provided. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.';
const DONATION_FOLLOW_UP_TEXT = 'Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.';

function isLobularCellType(value) {
  return String(value || '').toLowerCase().includes('lobular');
}

function diagnosisStageLabel(stage, cancerType) {
  const text = String(stage || '').trim();
  if (!text) return '';
  if (/lcis/i.test(text) || (isLobularCellType(cancerType) && (/dcis/i.test(text) || /stage\s*0/i.test(text)))) {
    return 'LCIS / Stage 0';
  }
  return text;
}

function buildDiagnosisLabel(stage, cancerType) {
  const stageLabel = diagnosisStageLabel(stage, cancerType);
  const cellType = String(cancerType || '').trim();
  return [stageLabel, cellType].filter(Boolean).join(', ');
}

function optionValue(option) {
  return option && typeof option === 'object' ? option.value : option;
}

function optionLabel(option) {
  return option && typeof option === 'object' ? option.label : option;
}

function optionTextMatches(option, value) {
  const text = String(value || '').toLowerCase();
  return [optionValue(option), optionLabel(option)]
    .filter(Boolean)
    .some((item) => String(item).toLowerCase() === text);
}

function displayAnswer(question, value) {
  if (!question || value === undefined || value === null || value === '') return value;
  if (Array.isArray(value)) {
    return value.map((item) => displayAnswer(question, item)).join(', ');
  }
  const matched = (question.options || []).find((option) => optionTextMatches(option, value));
  return matched ? optionLabel(matched) : value;
}

function questionIsVisible(question, formData) {
  const visibleIf = question.visibleIf;
  if (!visibleIf || !visibleIf.field) return true;
  const actual = formData[visibleIf.field];
  const operator = visibleIf.operator || 'equals';
  const expected = visibleIf.value;
  const actualText = String(actual || '').toLowerCase();
  const expectedText = String(expected || '').toLowerCase();

  if (operator === 'any' || expected === 'any' || expected === '*') return true;
  if (operator === 'truthy') return !!actual;
  if (operator === 'equals') return actualText === expectedText;
  if (operator === 'not_equals') return actualText !== expectedText;
  if (operator === 'contains') return actualText.includes(expectedText);
  if (operator === 'in') {
    const values = Array.isArray(expected) ? expected : String(expected || '').split(',');
    return values.map((item) => String(item).trim().toLowerCase()).includes(actualText);
  }
  if (operator === 'not_in') {
    const values = Array.isArray(expected) ? expected : String(expected || '').split(',');
    return !values.map((item) => String(item).trim().toLowerCase()).includes(actualText);
  }
  return true;
}

function answerIsMissing(value) {
  if (Array.isArray(value)) return value.length === 0;
  return value === undefined || value === null || String(value).trim() === '';
}

// Lobular carcinoma PDF mapping by stage
const LOBULAR_PDF_MAP = {
  'LCIS': {
    name: 'LCIS Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf'
  },
  'LCIS / Stage 0': {
    name: 'LCIS Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf'
  },
  'DCIS / Stage 0': {
    name: 'LCIS Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_CARCINOMA_IN-SITU_(LCIS)_2.pdf'
  },
  'Stage I': {
    name: 'Stage I Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf'
  },
  'Stage 1': {
    name: 'Stage I Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageI.pdf'
  },
  'Stage II': {
    name: 'Stage II Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf'
  },
  'Stage 2': {
    name: 'Stage II Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageII.pdf'
  },
  'Stage III': {
    name: 'Stage III Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf'
  },
  'Stage 3': {
    name: 'Stage III Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIII.pdf'
  },
  'Stage IV': {
    name: 'Stage IV Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf'
  },
  'Stage 4': {
    name: 'Stage IV Lobular',
    url: 'https://storage.googleapis.com/bcc-connect-pdfs/con/LOBULAR_StageIV.pdf'
  }
};

function normalizeExtractedSurveyValue(field, value, options = []) {
  const raw = String(value || '').trim();
  if (!raw || /^(not available|not specified|unknown)$/i.test(raw)) return '';

  const text = raw
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/&/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim();
  const lower = text.toLowerCase();

  let normalized = text;
  if (field === 'stage') {
    if (lower.includes('lcis') || lower.includes('lobular carcinoma in situ') || lower.includes('lobular carcinoma in-situ')) normalized = 'LCIS / Stage 0';
    else if (lower.includes('dcis') || lower.includes('stage 0')) normalized = 'DCIS / Stage 0';
    else if (lower.includes('stage iv') || lower.includes('stage 4')) normalized = 'Stage 4';
    else if (lower.includes('stage iii') || lower.includes('stage 3')) normalized = 'Stage 3';
    else if (lower.includes('stage ii') || lower.includes('stage 2')) normalized = 'Stage 2';
    else if (lower.includes('stage i') || lower.includes('stage 1')) normalized = 'Stage 1';
  } else if (field === 'ERPR') {
    if (/\ber\s*\+/.test(lower) && /\bpr\s*\+/.test(lower)) normalized = 'ER+ and PR+';
    else if (/\ber\s*\+/.test(lower) && /\bpr\s*-/.test(lower)) normalized = 'ER+ and PR-';
    else if (/\ber\s*-/.test(lower) && /\bpr\s*\+/.test(lower)) normalized = 'ER- and PR+';
    else if (/\ber\s*-/.test(lower) && /\bpr\s*-/.test(lower)) normalized = 'ER- and PR-';
    else if (lower.includes("don't know") || lower.includes('not sure') || lower.includes('not tested')) normalized = "I don't know";
  } else if (field === 'HER2') {
    if (lower.includes('3+') || lower.includes('positive') || lower.includes('high')) normalized = 'HER-2 Positive (3+)';
    else if (lower.includes('1+') || lower.includes('2+') || lower.includes('low') || lower.includes('equivocal')) normalized = 'HER-2 Low (1+ or 2+)';
    else if (lower.includes('0') || lower.includes('negative')) normalized = 'HER-2 Negative (0)';
    else if (lower.includes("don't know") || lower.includes('not sure') || lower.includes('not tested')) normalized = "I don't know";
  } else if (field === 'BRCA') {
    if (lower.includes('brca 1+ or brca 2+') || lower.includes('brca1+') || lower.includes('brca2+') || lower.includes('brca+')) {
      normalized = 'BRCA 1+ or BRCA 2+ (Yes tested for BRCA and this WAS detected; positive)';
    } else if (lower.includes('negative') || lower.includes('brca 1-') || lower.includes('brca1-')) {
      normalized = 'BRCA 1- and BRCA 2- (Yes tested for BRCA and this was not detected; negative)';
    } else if (lower.includes('not tested')) {
      normalized = 'Not tested for this genetic or genomic mutation';
    }
  } else if (field === 'PIK3CA') {
    if ((lower.includes('pik3ca') || lower === 'positive') && (lower.includes('positive') || lower.includes('detected') || lower.includes('+'))) normalized = 'PIK3CA+ (positive or detected)';
    else if (lower.includes('pten') && (lower.includes('positive') || lower.includes('detected') || lower.includes('+'))) normalized = 'PTEN+ (positive or detected)';
    else if (lower.includes('akt') && (lower.includes('positive') || lower.includes('detected') || lower.includes('mutation') || lower.includes('+'))) normalized = 'AKT + (positive or detected)';
    else if (lower.includes('negative') || lower.includes('not detected')) normalized = 'Tested and negative for these biomarkers';
    else if (lower.includes('not tested')) normalized = 'Not tested for this genomic mutation';
  } else if (field === 'ESR1') {
    if (lower.includes('positive') || lower.includes('mutation+')) normalized = 'Yes tested and result is ESR1 mutation+ (positive)';
    else if (lower.includes('negative') || lower.includes('wild type')) normalized = 'Yes tested and result is ESR1 wild type (negative)';
    else if (lower.includes('not tested')) normalized = 'Not tested for this genomic mutation';
  } else if (field === 'PDL1') {
    if (lower.includes('high') || lower.includes('positive')) normalized = 'Yes tested and result is PD-L1 high (or positive)';
    else if (lower.includes('low') || lower.includes('negative')) normalized = 'Yes tested and result is PD-L1 low (or negative)';
    else if (lower.includes('not tested')) normalized = 'Not tested for this genomic mutation';
  } else if (field === 'cancerType') {
    if (lower.includes('lobular')) normalized = 'Lobular';
    else if (lower.includes('sarcoma')) normalized = 'Sarcoma';
    else if (lower.includes('inflammatory')) normalized = 'Inflammatory breast';
    else if (lower.includes('adenocarcinoma') || lower.includes('ductal')) normalized = 'Adenocarcinoma';
  }

  if (!options.length) return normalized;
  const matched = options.find((option) => optionTextMatches(option, normalized))
    || options.find((option) => String(optionValue(option) || '').toLowerCase() === normalized.toLowerCase())
    || options.find((option) => String(optionLabel(option) || '').toLowerCase() === normalized.toLowerCase());
  return optionValue(matched)
    || '';
}

function hasMeaningfulExtractedValue(field, value) {
  const text = String(value || '').trim();
  if (!text) return false;
  const lower = text.toLowerCase();
  if (['not available', 'not specified', 'unknown'].includes(lower)) return false;
  if (lower.includes("don't know") || lower.includes('not sure')) return false;
  if (['BRCA', 'PIK3CA', 'ESR1', 'PDL1'].includes(field) && lower.includes('not tested')) return false;
  return true;
}

function Survey({ onComplete }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  
  const [activeStep, setActiveStep] = useState(0);
  const [surveyDefinition, setSurveyDefinition] = useState([]);
  const [appSettings, setAppSettings] = useState({
    requireOtp: true,
    allowReportUpload: true,
    donationPromptEnabled: true,
    donationUrl: DEFAULT_DONATION_URL,
    donationUrlFr: DEFAULT_DONATION_URL_FR,
    donationPromptTitle: 'Support Breast Cancer Canada',
    donationPromptBody: DONATION_INITIAL_TEXT,
    donationPromptFollowUpBody: DONATION_FOLLOW_UP_TEXT
  });
  const [formData, setFormData] = useState({
    consent: '',
    email: '',
    privacy: '',
    wantUpload: '',
    age: '',
    province: '',
    country: '',
    stage: '',
    cancerType: '',
    stageConfirm: ''
  });
  const [extractedData, setExtractedData] = useState({});
  const [uploadDetails, setUploadDetails] = useState({ warnings: [], files: [], evidence: {}, metastatic: null });
  const imagingInputRef = useRef(null);
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});
  const [exitDialog, setExitDialog] = useState(false);
  const manualFileInputRef = useRef(null);

  // Track field origins (ai or user)
  const [fieldOrigins, setFieldOrigins] = useState({});

  // Track selected PDF for Lobular carcinoma
  const [selectedPdfName, setSelectedPdfName] = useState('');

  const extractedSummaryItems = useMemo(() => {
    const values = {
      stage: formData.stage || extractedData.stage,
      cancerType: formData.cancerType || extractedData.cancerType,
      lymphNodes: formData.lymphNodes || extractedData.lymphNodes,
      ERPR: formData.ERPR || extractedData.ERPR,
      HER2: formData.HER2 || extractedData.HER2,
      BRCA: formData.BRCA || extractedData.BRCA,
      PIK3CA: formData.PIK3CA || extractedData.PIK3CA,
      ESR1: formData.ESR1 || extractedData.ESR1,
      PDL1: formData.PDL1 || extractedData.PDL1,
      age: formData.age || extractedData.age,
      province: formData.province || extractedData.province,
      country: formData.country || extractedData.country,
      spread: (Array.isArray(formData.spread) && formData.spread.length) ? formData.spread : (Array.isArray(extractedData.spread) ? extractedData.spread : [])
    };

    const labels = {
      stage: t('extracted_stage_label'),
      cancerType: t('extracted_cell_type_label'),
      lymphNodes: t('extracted_lymph_nodes_label'),
      ERPR: t('extracted_erpr_label'),
      HER2: t('extracted_her2_label'),
      BRCA: t('extracted_brca_label'),
      PIK3CA: t('extracted_pik3ca_label'),
      ESR1: t('extracted_esr1_label'),
      PDL1: t('extracted_pdl1_label'),
      age: t('age_label'),
      province: t('province_label'),
      country: t('country_label'),
      spread: t('extracted_spread_label')
    };

    return Object.entries(values)
      .filter(([field, value]) => (field === 'spread' ? Array.isArray(value) && value.length > 0 : hasMeaningfulExtractedValue(field, value)))
      .map(([field, value]) => {
        const question = surveyDefinition.find((item) => item.id === field);
        return { field, label: labels[field], value: field === 'spread' ? value : displayAnswer(question, value) };
      });
  }, [extractedData, formData, surveyDefinition, t]);

  const uploadWasAnalyzed = useMemo(
    () => Object.values(extractedData || {}).some((value) => String(value || '').trim()),
    [extractedData]
  );

  // Stepper scrolling refs
  const stepperScrollRef = useRef(null);
  const stepRefs = useRef([]);

  // OTP state
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);


  // Static steps before dynamic questions
  const staticSteps = [
    t('consent_title'),
    t('email_title'),
    t('privacy_title'),
    t('report_title')
  ];

  // Visible dynamic questions (hide 'spread' unless Stage IV)
  const filteredQuestions = useMemo(
    () => surveyDefinition.filter(q => {
      if (q.visibleIf) return questionIsVisible(q, formData);
      return !(q.id === 'spread' && !['Stage 4', 'Stage IV'].includes(formData.stage));
    }),
    [surveyDefinition, formData]
  );

  // Total steps calculation
  const totalSteps = staticSteps.length + filteredQuestions.length + 1; // +1 for review

  // Define before useEffect to satisfy eslint no-use-before-define
  const loadSurveyDefinition = useCallback(async () => {
    try {
      const response = await axios.get(`${API_URL}/api/app-config/${i18n.language}`);
      setSurveyDefinition(response.data?.survey?.questions || []);
      const settings = { requireOtp: true, allowReportUpload: true, ...(response.data?.settings || {}) };
      if (!settings.donationPromptBody || OLD_DONATION_PROMPT_TEXTS.has(settings.donationPromptBody)) {
        settings.donationPromptBody = DONATION_INITIAL_TEXT;
      }
      if (!settings.donationPromptFollowUpBody) {
        settings.donationPromptFollowUpBody = DONATION_FOLLOW_UP_TEXT;
      }
      setAppSettings(settings);
    } catch (error) {
      try {
        const response = await axios.get(`${API_URL}/api/survey/${i18n.language}`);
        setSurveyDefinition(response.data);
      } catch (_) {
        toast.error(t('error_loading_survey'));
      }
    }
  }, [i18n.language, t]);

  useEffect(() => {
    loadSurveyDefinition();
  }, [loadSurveyDefinition]);

  // Update Lobular PDF when stage changes (if Lobular is selected)
  useEffect(() => {
    if (isLobularCellType(formData.cancerType) && formData.stage) {
      const pdfMapping = LOBULAR_PDF_MAP[formData.stage];
      if (pdfMapping) {
        setSelectedPdfName(pdfMapping.name);
      } else {
        setSelectedPdfName('');
      }
    }
  }, [formData.stage, formData.cancerType, t]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: {
      'application/pdf': ['.pdf'],
      'image/*': ['.png', '.jpg', '.jpeg']
    },
    maxFiles: 10,
    onDrop: acceptedFiles => {
      setFiles(acceptedFiles);
      if (acceptedFiles.length > 0) {
        handleFileUpload(acceptedFiles);
      }
    }
  });

  const handleManualSelect = (e) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;
    setFiles(prev => [...prev, ...selected]);
    handleFileUpload(selected);
    e.target.value = '';
  };

  const sendOtp = async () => {
    const email = (formData.email || '').trim().toLowerCase();
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setErrors(prev => ({ ...prev, email: t('invalid_email') }));
      return;
    }
    try {
      setOtpSending(true);
      await axios.post(`${API_URL}/api/otp/send`, { email, lang: i18n.language });
      setOtpSent(true);
      toast.success(t('otp_sent'));
    } catch (e) {
      const msg = e?.response?.data?.error || t('submission_failed');
      toast.error(msg);
    } finally {
      setOtpSending(false);
    }
  };

  const verifyOtp = async () => {
    const code = (otpCode || '').replace(/\s+/g, '');
    const email = (formData.email || '').trim().toLowerCase();
    if (!code) {
      setErrors(prev => ({ ...prev, otp: t('required_field') }));
      return;
    }
    try {
      setOtpVerifying(true);
      const resp = await axios.post(`${API_URL}/api/otp/verify`, { email, code });
      if (resp.data?.success) {
        setOtpVerified(true);
        toast.success(t('otp_verified'));
        setErrors(prev => ({ ...prev, otp: undefined }));
      } else {
        setOtpVerified(false);
        setErrors(prev => ({ ...prev, otp: t('otp_invalid') }));
      }
    } catch (e) {
      const msg = e?.response?.data?.error || t('otp_invalid');
      setOtpVerified(false);
      setErrors(prev => ({ ...prev, otp: msg }));
      toast.error(msg);
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleFileUpload = async (uploadFiles) => {
    setUploading(true);
    const formData = new FormData();
    
    uploadFiles.forEach(file => {
      formData.append('files', file);
    });
    formData.append('lang', i18n.language);

    try {
      const configuredDocEndpoint = String(DOC_API_URL || '').replace(/\/+$/, '');
      const endpoint = configuredDocEndpoint
        ? (/\/extract$/i.test(configuredDocEndpoint) ? configuredDocEndpoint : `${configuredDocEndpoint}/extract`)
        : `${API_URL}/api/upload`;
      const response = await axios.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const payload = response.data?.data || response.data || {};
      const details = response.data?.details || {};
      setUploadDetails((prev) => ({
        warnings: details.warnings || [],
        files: details.files || [],
        evidence: details.evidence || {},
        metastatic: (details.metastatic && details.metastatic.isMetastatic) ? details.metastatic : (prev.metastatic || null)
      }));
      const serverOrigins = details.origins || {};
      const spreadFromReport = Array.isArray(payload.spread) ? payload.spread.filter(Boolean) : [];
      const metastaticFromReport = !!(details.metastatic && details.metastatic.isMetastatic);
      const optionsFor = (field) => surveyDefinition.find((question) => question.id === field)?.options || [];
      const lateralityOption = (value) => {
        const v = String(value || '').toLowerCase();
        if (!v) return '';
        const want = /both|deux|bilateral/.test(v) ? /both|deux|bilat/i : /right|droit/.test(v) ? /right|droit/i : /left|gauche/.test(v) ? /left|gauche/i : null;
        if (!want) return '';
        const opts = optionsFor('laterality');
        const found = opts.find((o) => want.test(String(o)) && !(want.source.startsWith('right') || want.source.startsWith('left') ? /both|deux|bilat/i.test(String(o)) : false));
        return found ? String(found) : '';
      };
      const normalizedPayload = {
        ...payload,
        laterality: lateralityOption(payload.laterality),
        ERPR: normalizeExtractedSurveyValue('ERPR', payload.ERPR, optionsFor('ERPR')),
        HER2: normalizeExtractedSurveyValue('HER2', payload.HER2, optionsFor('HER2')),
        BRCA: normalizeExtractedSurveyValue('BRCA', payload.BRCA, optionsFor('BRCA')),
        PIK3CA: normalizeExtractedSurveyValue('PIK3CA', payload.PIK3CA, optionsFor('PIK3CA')),
        ESR1: normalizeExtractedSurveyValue('ESR1', payload.ESR1, optionsFor('ESR1')),
        PDL1: normalizeExtractedSurveyValue('PDL1', payload.PDL1, optionsFor('PDL1')),
        cancerType: normalizeExtractedSurveyValue('cancerType', payload.cancerType, optionsFor('cancerType')),
        lymphNodes: normalizeExtractedSurveyValue('lymphNodes', payload.lymphNodes, optionsFor('lymphNodes'))
      };
      const nonEmptyPayload = Object.fromEntries(
        Object.entries(normalizedPayload).filter(([, value]) => String(value || '').trim())
      );
      setExtractedData(prev => ({ ...prev, ...nonEmptyPayload }));

      // Normalize stage to the May 8 option labels (e.g., "Stage II TNBC" -> "Stage 2")
      const normalizedStage = (() => {
        const s = String(normalizedPayload.stage || '').trim();
        if (/LCIS|lobular carcinoma in[- ]situ/i.test(s)) return 'LCIS / Stage 0';
        if (/DCIS/i.test(s)) return 'DCIS / Stage 0';
        if (/\bStage\s*(IV|4)\b/i.test(s)) return 'Stage 4';
        if (/\bStage\s*(III|3)\b/i.test(s)) return 'Stage 3';
        if (/\bStage\s*(II|2)\b/i.test(s)) return 'Stage 2';
        if (/\bStage\s*(I|1)\b/i.test(s)) return 'Stage 1';
        return s;
      })();

      // Prefill form with extracted data. A value read from a report replaces what is there;
      // a server default ("I don't know", "Not tested ...") only fills an empty answer, so a
      // later upload (e.g. an imaging or genetics report) never erases earlier results.
      const fromReport = (k) => !!normalizedPayload[k] && serverOrigins[k] !== 'default' && serverOrigins[k] !== 'pending';
      setFormData(prev => {
        const pick = (k) => (fromReport(k) ? normalizedPayload[k] : (prev[k] || normalizedPayload[k] || ''));
        const prevSpread = Array.isArray(prev.spread) ? prev.spread : [];
        return {
          ...prev,
          age: pick('age'),
          province: pick('province'),
          country: pick('country'),
          stage: metastaticFromReport ? 'Stage 4' : (normalizedStage || prev.stage),
          cancerType: pick('cancerType'),
          lymphNodes: pick('lymphNodes'),
          laterality: pick('laterality'),
          ERPR: pick('ERPR'),
          HER2: pick('HER2'),
          BRCA: pick('BRCA'),
          PIK3CA: pick('PIK3CA'),
          ESR1: pick('ESR1'),
          PDL1: pick('PDL1'),
          spread: spreadFromReport.length ? Array.from(new Set([...prevSpread, ...spreadFromReport])) : prev.spread
        };
      });

      // Only values actually read from the report get the "extracted by AI" helper;
      // server-side defaults ("I don't know", "Not tested ...") and pending tests do not.
      const aiKeys = ['age','province','country','stage','cancerType','lymphNodes','laterality','ERPR','HER2','BRCA','PIK3CA','ESR1','PDL1'];
      const newOrigins = {};
      aiKeys.forEach(k => {
        if (!normalizedPayload[k]) return;
        const origin = serverOrigins[k];
        if (origin === 'default' || origin === 'pending') return;
        newOrigins[k] = 'ai';
      });
      if (spreadFromReport.length) newOrigins.spread = 'ai';
      if (metastaticFromReport) newOrigins.stage = 'ai';
      setFieldOrigins(prev => ({ ...prev, ...newOrigins }));
      if (metastaticFromReport) toast.info(t('metastatic_detected_notice'));

      const problemFiles = (details.files || []).filter((f) => f.status && f.status !== 'ok');
      problemFiles.forEach((f) => {
        const reason = f.status === 'not-breast-report' ? t('extraction_not_breast_report') : ((f.warnings && f.warnings[0]) || t('extraction_file_unreadable'));
        toast.warn(`${f.name}: ${reason}`);
      });
      if (problemFiles.length < (details.files || []).length || !details.files) {
        toast.success(t('upload_successful'));
      }
    } catch (error) {
      toast.error(t('upload_error'));
    } finally {
      setUploading(false);
    }
  };

  const validateStep = (step) => {
    const newErrors = {};

    if (step >= staticSteps.length && step < staticSteps.length + filteredQuestions.length) {
      const question = filteredQuestions[step - staticSteps.length];
      if (question.required && answerIsMissing(formData[question.id])) {
        newErrors[question.id] = t('required_field');
      }
      setErrors(newErrors);
      return Object.keys(newErrors).length === 0;
    }
    
    switch(step) {
      case 0: // Consent
        if (!formData.consent) newErrors.consent = t('required_field');
        break;
      case 1: // Email
        if (!formData.email) newErrors.email = t('required_field');
        else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(formData.email)) {
          newErrors.email = t('invalid_email');
        }
        if (appSettings.requireOtp !== false && process.env.REACT_APP_SKIP_OTP !== 'true' && !otpVerified) newErrors.otp = t('otp_required');
        break;
      case 2: // Privacy
        if (!formData.privacy) newErrors.privacy = t('required_field');
        break;
      case 3: // Upload
        if (appSettings.allowReportUpload !== false && !formData.wantUpload) newErrors.wantUpload = t('required_field');
        if (appSettings.allowReportUpload !== false && formData.wantUpload === 'yes' && files.length === 0) {
          newErrors.files = t('upload_required');
        }
        break;
      default:
        break;
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (!validateStep(activeStep)) {
      toast.error(t('please_complete_required'));
      return;
    }
    
    // Redirect to BCC home when user does not consent/privacy declines
    if (activeStep === 0 && formData.consent === 'no') {
      window.location.assign(exitUrl);
      return;
    }
    if (activeStep === 2 && formData.privacy === 'no') {
      window.location.assign(exitUrl);
      return;
    }
    
    if (activeStep < totalSteps - 1) {
      setActiveStep(activeStep + 1);
    } else {
      handleSubmit();
    }
  };

  const handleBack = () => {
    setActiveStep(activeStep - 1);
  };

  const isFrench = i18n.language?.toLowerCase().startsWith('fr');
  const exitUrl = isFrench ? BCC_HOME_URL_FR : BCC_HOME_URL;
  const donationEnabled = appSettings.donationPromptEnabled !== false;
  const donationUrl = isFrench
    ? (appSettings.donationUrlFr || DEFAULT_DONATION_URL_FR)
    : (appSettings.donationUrl || DEFAULT_DONATION_URL);
  const questionById = (id) => surveyDefinition.find((question) => question.id === id);
  const displayQuestionAnswer = (id, value) => displayAnswer(questionById(id), value);
  const displayDiagnosisLabel = () => {
    const stage = displayQuestionAnswer('stage', diagnosisStageLabel(formData.stage, formData.cancerType));
    const cancerType = displayQuestionAnswer('cancerType', formData.cancerType);
    return [stage, cancerType].filter(Boolean).join(', ');
  };

  const handleSubmit = async () => {
    setSubmitting(true);

    // Collect all dynamic question answers
    const dynamicAnswers = {};
    surveyDefinition.forEach(q => {
      dynamicAnswers[q.id] = formData[q.id] || '';
    });

    // Map biomarker fields from form data or dynamic answers for biomarker routing
    const biomarkerData = {
      ER_status: dynamicAnswers.ER || formData.ERPR || extractedData.ERPR || 'Unknown',
      PR_status: dynamicAnswers.PR || formData.ERPR || extractedData.ERPR || 'Unknown',
      HER2_status: dynamicAnswers.HER2 || formData.HER2 || extractedData.HER2 || 'Unknown',
      BRCA_status: dynamicAnswers.BRCA || formData.BRCA || extractedData.BRCA || 'Unknown'
    };

    const submitData = {
      extracted: extractedData,
      answers: { ...formData, ...dynamicAnswers },
      lang: i18n.language,
      lobularPdfName: selectedPdfName,
      biomarkers: biomarkerData
    };

    try {
      const response = await axios.post(`${API_URL}/api/submit`, submitData);

      if (response.data.success) {
        const result = response.data.data;
        onComplete({
          ...result,
          donationSettings: {
            enabled: donationEnabled,
            url: donationUrl,
            title: appSettings.donationPromptTitle || 'Support Breast Cancer Canada',
            body: appSettings.donationPromptBody || DONATION_INITIAL_TEXT,
            email: formData.email || ''
          }
        });
        navigate('/thank-you');
      }
    } catch (error) {
      toast.error(t('submission_failed'));
    } finally {
      setSubmitting(false);
    }
  };

  // Scroll active step into view
  useEffect(() => {
    const container = stepperScrollRef.current;
    const el = stepRefs.current[activeStep];
    if (container && el) {
      const left = el.offsetLeft - container.clientWidth / 2 + el.clientWidth / 2;
      container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  }, [activeStep, surveyDefinition, filteredQuestions]);

  // Clamp activeStep if filtered steps shrink (e.g., hiding 'spread' when not Stage IV)
  useEffect(() => {
    const maxIndex = totalSteps - 1;
    if (activeStep > maxIndex) {
      setActiveStep(maxIndex);
    }
  }, [totalSteps, activeStep]);

  const scrollSteps = (dir) => {
    const container = stepperScrollRef.current;
    if (!container) return;
    const amount = Math.round(container.clientWidth * 0.6) * (dir === 'left' ? -1 : 1);
    container.scrollBy({ left: amount, behavior: 'smooth' });
  };

  // Auto-scroll stepper to keep active step visible
  useEffect(() => {
    const container = stepperScrollRef.current;
    const activeStepElement = stepRefs.current[activeStep];

    if (!container || !activeStepElement) return;

    const containerRect = container.getBoundingClientRect();
    const stepRect = activeStepElement.getBoundingClientRect();

    // Check if step is outside visible area and scroll if needed
    const isLeftOutside = stepRect.left < containerRect.left;
    const isRightOutside = stepRect.right > containerRect.right;

    if (isLeftOutside) {
      container.scrollBy({
        left: stepRect.left - containerRect.left - 50,
        behavior: 'smooth'
      });
    } else if (isRightOutside) {
      container.scrollBy({
        left: stepRect.right - containerRect.right + 50,
        behavior: 'smooth'
      });
    }
  }, [activeStep]);


  const renderStepContent = () => {
    if (activeStep >= staticSteps.length && activeStep < staticSteps.length + filteredQuestions.length) {
      return renderDynamicQuestion(filteredQuestions[activeStep - staticSteps.length]);
    }

    if (activeStep === totalSteps - 1) {
      return renderReview();
    }

    switch(activeStep) {
      case 0: // Consent
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('consent_title')}</Typography>
            <Typography paragraph dangerouslySetInnerHTML={{ __html: t('consent_text') }} />
            <Typography paragraph dangerouslySetInnerHTML={{ __html: t('disclaimer_text') }} />
            <Typography paragraph dangerouslySetInnerHTML={{ __html: t('intro_text') }} />
            
            <FormControl component="fieldset" error={!!errors.consent}>
              <FormLabel component="legend">{t('consent_label')} *</FormLabel>
              <RadioGroup
                value={formData.consent}
                onChange={(e) => setFormData({...formData, consent: e.target.value})}
              >
                <FormControlLabel value="yes" control={<Radio />} label={`${t('yes')}, ${t('please_continue')}`} />
                <FormControlLabel value="no" control={<Radio />} label={`${t('no')}, ${t('do_not_wish_to_continue')}`} />
              </RadioGroup>
            </FormControl>
          </Box>
        );
        
      case 1: // Email
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('email_title')}</Typography>
            <Typography paragraph dangerouslySetInnerHTML={{ __html: t('email_text') }} />
            <Typography paragraph>{t('privacy_link')}</Typography>

            <TextField
              fullWidth
              label={`${t('email_label')} *`}
              type="email"
              value={formData.email}
              onChange={(e) => {
                setFormData({ ...formData, email: e.target.value });
                // reset OTP state on email change
                setOtpSent(false);
                setOtpVerified(false);
                setOtpCode('');
              }}
              error={!!errors.email}
              helperText={errors.email}
              placeholder={t('email_placeholder')}
              margin="normal"
            />

            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
              <Button
                variant="contained"
                onClick={sendOtp}
                disabled={otpSending || !formData.email || !!errors.email}
                sx={{ borderRadius: '30px' }}
              >
                {t('send_otp')}
              </Button>
              {otpSent && (
                <Typography variant="body2" sx={{ color: '#666' }}>{t('otp_sent')}</Typography>
              )}
            </Box>

            {otpSent && (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <TextField
                  label={t('otp_label')}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder={t('otp_placeholder')}
                  error={!!errors.otp}
                  helperText={errors.otp}
                  size="small"
                />
                <Button
                  variant="outlined"
                  onClick={verifyOtp}
                  disabled={otpVerifying || otpVerified}
                  sx={{ borderRadius: '30px' }}
                >
                  {t('verify_otp')}
                </Button>
                {otpVerified && (
                  <Typography variant="body2" sx={{ color: 'success.main' }}>{t('otp_verified')}</Typography>
                )}
              </Box>
            )}
          </Box>
        );
        
      case 2: // Privacy
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('privacy_title')}</Typography>
            <Box sx={{ bgcolor: '#f8f9fa', p: 2, borderLeft: '4px solid #53868b', mb: 2 }}>
              <Typography paragraph sx={{ whiteSpace: 'pre-line' }}>{t('privacy_text')}</Typography>
            </Box>
            <Typography paragraph>{t('privacy_consent_label')}</Typography>
            <Typography variant="body2" sx={{ fontStyle: 'italic', mb: 2 }}>
              "{t('privacy_consent')}"
            </Typography>
            
            <FormControl component="fieldset" error={!!errors.privacy}>
              <FormLabel component="legend">{t('privacy_agree_label')} *</FormLabel>
              <RadioGroup
                value={formData.privacy}
                onChange={(e) => setFormData({...formData, privacy: e.target.value})}
              >
                <FormControlLabel value="yes" control={<Radio />} label={`${t('yes')}, ${t('i_consent')}`} />
                <FormControlLabel value="no" control={<Radio />} label={`${t('no')}, ${t('do_not_wish_to_continue')}`} />
              </RadioGroup>
            </FormControl>
          </Box>
        );
        
      case 3: // Upload
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('report_title')}</Typography>
            
            {appSettings.allowReportUpload === false ? (
              <Typography sx={{ mb: 3 }}>{t('upload_disabled')}</Typography>
            ) : (
              <FormControl component="fieldset" error={!!errors.wantUpload} sx={{ mb: 3 }}>
                <FormLabel component="legend">{t('report_question')} *</FormLabel>
                <RadioGroup
                  value={formData.wantUpload}
                  onChange={(e) => setFormData({...formData, wantUpload: e.target.value})}
                >
                  <FormControlLabel value="yes" control={<Radio />} label={t('yes')} />
                  <FormControlLabel value="no" control={<Radio />} label={t('no')} />
                </RadioGroup>
              </FormControl>
            )}
            
            {appSettings.allowReportUpload !== false && formData.wantUpload === 'yes' && (
              <Box {...getRootProps()} sx={{
                border: '2px dashed #ccc',
                borderRadius: 2,
                p: 3,
                mb: 3,
                textAlign: 'center',
                cursor: 'pointer',
                bgcolor: isDragActive ? '#f0f0f0' : 'transparent'
              }}>
                <input {...getInputProps()} />
                <CloudUpload sx={{ fontSize: 48, color: '#ccc', mb: 1 }} />
                <Typography>
                  {isDragActive ? t('drop_files_here') : t('drag_drop_or_click')}
                </Typography>
                <Typography variant="caption">{t('upload_help')}</Typography>
                {files.length > 0 && (
                  <Box sx={{ mt: 2 }}>
                    {files.map((file, index) => (
                      <Typography key={index} variant="body2">
                        {file.name} ({Math.round(file.size / 1024)} KB)
                      </Typography>
                    ))}
                  </Box>
                )}
              </Box>
            )}

            {appSettings.allowReportUpload !== false && (
            <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
              <input
                ref={manualFileInputRef}
                type="file"
                accept="application/pdf,image/*"
                multiple
                style={{ display: 'none' }}
                onChange={handleManualSelect}
              />
              <Button variant="contained" startIcon={<CloudUpload />} onClick={() => manualFileInputRef.current?.click()}>
                {t('add_another_report')}
              </Button>
            </Box>
            )}

            {uploading && <LinearProgress sx={{ mb: 2 }} />}

            {uploading && (
              <Typography variant="body2" sx={{ color: '#555', mb: 2 }}>
                {t('extraction_summary_analyzing')}
              </Typography>
            )}

            {!uploading && uploadWasAnalyzed && (
              <Box sx={{
                mt: 2,
                mb: 2,
                p: { xs: 2, md: 2.5 },
                border: '1px solid #cfe5e2',
                borderLeft: '5px solid #53868b',
                borderRadius: 1,
                bgcolor: '#f2fbfa'
              }}>
                <Typography variant="h6" sx={{ color: '#0e3b33', mb: 0.5 }}>
                  {t('extraction_summary_title')}
                </Typography>
                <Typography variant="body2" sx={{ color: '#4d5c59', mb: 2 }}>
                  {t('extraction_summary_body')}
                </Typography>

                {extractedSummaryItems.length > 0 ? (
                  <Box sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
                    gap: 1.25
                  }}>
                    {extractedSummaryItems.map((item) => (
                      <Box key={item.field} sx={{
                        p: 1.25,
                        borderRadius: 1,
                        bgcolor: '#fff',
                        border: '1px solid #d9e8e6'
                      }}>
                        <Typography variant="caption" sx={{ display: 'block', color: '#63726f', fontWeight: 700, textTransform: 'uppercase' }}>
                          {item.label}
                        </Typography>
                        <Typography variant="body1" sx={{ color: '#0e3b33', fontWeight: 600, overflowWrap: 'anywhere' }}>
                          {Array.isArray(item.value) ? item.value.join(', ') : item.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Typography variant="body2" sx={{ color: '#4d5c59' }}>
                    {t('extraction_summary_empty')}
                  </Typography>
                )}
                {uploadDetails.warnings && uploadDetails.warnings.length > 0 && (
                  <Box sx={{ mt: 2, p: 1.25, borderRadius: 1, bgcolor: '#fff8e6', border: '1px solid #f0d9a6' }}>
                    <Typography variant="caption" sx={{ display: 'block', color: '#8a6d3b', fontWeight: 700, textTransform: 'uppercase', mb: 0.5 }}>
                      {t('extraction_warnings_title')}
                    </Typography>
                    {uploadDetails.warnings.map((warning, index) => (
                      <Typography key={index} variant="body2" sx={{ color: '#5c4a1e' }}>
                        • {warning}
                      </Typography>
                    ))}
                  </Box>
                )}
                {uploadDetails.files && uploadDetails.files.some((f) => f.status && f.status !== 'ok') && (
                  <Box sx={{ mt: 1.5 }}>
                    {uploadDetails.files.filter((f) => f.status && f.status !== 'ok').map((f, index) => (
                      <Typography key={index} variant="body2" sx={{ color: '#b00020' }}>
                        {f.name}: {f.status === 'not-breast-report' ? t('extraction_not_breast_report') : ((f.warnings && f.warnings[0]) || t('extraction_file_unreadable'))}
                      </Typography>
                    ))}
                  </Box>
                )}
              </Box>
            )}

          </Box>
        );
        
      case 4: // Stage selection
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('analysis_title')}</Typography>

            <FormControl fullWidth error={!!errors.stage}>
              <FormLabel>{t('stage_select_label')} *</FormLabel>
              <Select
                value={formData.stage}
                onChange={(e) => { setFormData({...formData, stage: e.target.value}); setFieldOrigins(prev => ({ ...prev, stage: 'user' })); }}
                displayEmpty
              >
                <MenuItem value="">— {t('select_stage')} —</MenuItem>
                <MenuItem value="DCIS / Stage 0">{t('stage0')}</MenuItem>
                <MenuItem value="LCIS">{t('stage_lcis')}</MenuItem>
                <MenuItem value="Stage I">{t('stage1')}</MenuItem>
                <MenuItem value="Stage II">{t('stage2')}</MenuItem>
                <MenuItem value="Stage III">{t('stage3')}</MenuItem>
                <MenuItem value="Stage IV">{t('stage4')}</MenuItem>
              </Select>
              {fieldOrigins.stage === 'ai' && <FormHelperText>{t('extracted_from_report_by_ai')}</FormHelperText>}
            </FormControl>
          </Box>
        );
        
      case 5: // Cancer type
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('cancer_type_title')}</Typography>
            <FormControl component="fieldset" error={!!errors.cancerType}>
              <FormLabel component="legend">{`${t('cancer_type_question')} *`}</FormLabel>
              <RadioGroup
                value={formData.cancerType}
                onChange={(e) => {
                  const selectedType = e.target.value;
                  setFormData({ ...formData, cancerType: selectedType });
                  setFieldOrigins(prev => ({ ...prev, cancerType: 'user' }));

                  // If Lobular is selected, compute the PDF name and URL based on stage
                  if (isLobularCellType(selectedType) && formData.stage) {
                    const pdfMapping = LOBULAR_PDF_MAP[formData.stage];
                    if (pdfMapping) {
                      setSelectedPdfName(pdfMapping.name);
                    }
                  } else {
                    setSelectedPdfName('');
                  }
                }}
              >
                <FormControlLabel value={t('cancer_type_ductal')} control={<Radio />} label={t('cancer_type_ductal')} />
                <FormControlLabel value={t('cancer_type_lobular')} control={<Radio />} label={t('cancer_type_lobular')} />
                <FormControlLabel value={t('cancer_type_sarcoma')} control={<Radio />} label={t('cancer_type_sarcoma')} />
                <FormControlLabel value={t('cancer_type_inflammatory')} control={<Radio />} label={t('cancer_type_inflammatory')} />
                <FormControlLabel value={t('cancer_type_unknown')} control={<Radio />} label={t('cancer_type_unknown')} />
              </RadioGroup>
            </FormControl>
          </Box>
        );
      case 6: // Stage confirmation
        return (
          <Box>
            <Typography variant="h5" gutterBottom>{t('stage_title')}</Typography>

            <Box sx={{ bgcolor: '#f8d7e4', p: 2, borderLeft: '4px solid #e5317a', mb: 3, textAlign: 'center' }}>
              <Typography variant="h6">
                {t('stage_selected_text')} <strong>{formData.stage}</strong>
              </Typography>
            </Box>

            <Typography paragraph dangerouslySetInnerHTML={{ __html: t('stage_text') }} />

            <FormControl component="fieldset" error={!!errors.stageConfirm}>
              <FormLabel component="legend">{t('stage_confirm_label')} *</FormLabel>
              <RadioGroup
                value={formData.stageConfirm}
                onChange={(e) => setFormData({...formData, stageConfirm: e.target.value})}
              >
                <FormControlLabel value="yes" control={<Radio />} label={`${t('yes')}, ${t('proceed')}`} />
                <FormControlLabel value="no" control={<Radio />} label={`${t('no')}, ${t('let_me_change')}`} />
              </RadioGroup>
            </FormControl>
          </Box>
        );
        
      default:
        // Dynamic questions
        if (activeStep >= staticSteps.length && activeStep < staticSteps.length + filteredQuestions.length) {
          const question = filteredQuestions[activeStep - staticSteps.length];
          return renderDynamicQuestion(question);
        }
        
        // Review step
        if (activeStep === totalSteps - 1) {
          return renderReview();
        }
        
        return null;
    }
  };

  // Stage 4 (metastatic): offer an imaging-report upload so the sites of spread are read by
  // the same extraction pipeline, and warn when a report shows metastasis but the chosen stage differs.
  function renderMetastaticImagingPanel(stageValue) {
    if (appSettings.allowReportUpload === false) return null;
    const isStage4 = ['Stage 4', 'Stage IV'].includes(stageValue);
    const met = uploadDetails.metastatic;
    const sites = met && Array.isArray(met.sites) ? met.sites : [];
    return (
      <Box sx={{ mt: 2 }}>
        {met && met.isMetastatic && !isStage4 && (
          <Box sx={{ p: 1.5, mb: 2, borderRadius: 1, bgcolor: '#fff8e6', border: '1px solid #f0d9a6' }}>
            <Typography variant="body2" sx={{ color: '#5c4a1e' }}>{t('metastatic_stage_mismatch')}</Typography>
          </Box>
        )}
        {isStage4 && (
          <Box sx={{ p: { xs: 2, md: 2.5 }, border: '1px solid #cfe5e2', borderLeft: '5px solid #53868b', borderRadius: 1, bgcolor: '#f2fbfa' }}>
            <Typography variant="subtitle1" sx={{ color: '#0e3b33', fontWeight: 600, mb: 0.5 }}>{t('metastatic_imaging_title')}</Typography>
            <Typography variant="body2" sx={{ color: '#4d5c59', mb: 1.5 }}>{t('metastatic_imaging_body')}</Typography>
            <input
              ref={imagingInputRef}
              type="file"
              accept="application/pdf,image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleManualSelect}
            />
            <Button variant="contained" startIcon={<CloudUpload />} onClick={() => imagingInputRef.current?.click()} disabled={uploading}>
              {t('metastatic_imaging_button')}
            </Button>
            {uploading && <LinearProgress sx={{ mt: 2 }} />}
            {sites.length > 0 && (
              <Typography variant="body2" sx={{ mt: 1.5, color: '#0e3b33' }}>
                <strong>{t('extracted_spread_label')}:</strong> {sites.join(', ')}
              </Typography>
            )}
          </Box>
        )}
      </Box>
    );
  }

  function renderDynamicQuestion(question) {
    const value = formData[question.id] || '';
    const error = errors[question.id];
    
    switch(question.type) {
      case 'select':
        return (
          <Box>
            <FormControl fullWidth error={!!error}>
              <FormLabel>{question.title}</FormLabel>
              <Select
                value={value}
                onChange={(e) => { setFormData({...formData, [question.id]: e.target.value}); setFieldOrigins(prev => ({ ...prev, [question.id]: 'user' })); }}
                displayEmpty
              >
                <MenuItem value="">— {t('select')} —</MenuItem>
                {question.options?.map((option, idx) => (
                  <MenuItem key={idx} value={optionValue(option)}>{optionLabel(option)}</MenuItem>
                ))}
              </Select>
              {error && <Typography color="error" variant="caption">{error}</Typography>}
              {fieldOrigins[question.id] === 'ai' && <FormHelperText>{t('extracted_from_report_by_ai')}</FormHelperText>}
            </FormControl>
            {question.id === 'stage' && renderMetastaticImagingPanel(value)}
          </Box>
        );
        
      case 'radio':
        return (
          <Box>
            <FormControl component="fieldset" error={!!error}>
              <FormLabel>{question.title}</FormLabel>
              <RadioGroup
                value={value}
                onChange={(e) => { setFormData({...formData, [question.id]: e.target.value}); setFieldOrigins(prev => ({ ...prev, [question.id]: 'user' })); }}
              >
                {question.options?.map((option, idx) => (
                  <FormControlLabel key={idx} value={optionValue(option)} control={<Radio />} label={optionLabel(option)} />
                ))}
              </RadioGroup>
              {error && <Typography color="error" variant="caption">{error}</Typography>}
            </FormControl>
          </Box>
        );
        
      case 'checkbox':
        const checkedValues = Array.isArray(value) ? value : [];
        return (
          <Box>
            <FormControl component="fieldset" error={!!error}>
              <FormLabel>{question.title}</FormLabel>
              <FormGroup>
                {question.options?.map((option, idx) => (
                  <FormControlLabel
                    key={idx}
                    control={
                      <Checkbox
                        checked={checkedValues.includes(optionValue(option))}
                        onChange={(e) => {
                          let newValues = [...checkedValues];
                          if (e.target.checked) {
                            newValues.push(optionValue(option));
                          } else {
                            newValues = newValues.filter(v => v !== optionValue(option));
                          }
                          setFormData({...formData, [question.id]: newValues});
                          setFieldOrigins(prev => ({ ...prev, [question.id]: 'user' }));
                        }}
                      />
                    }
                    label={optionLabel(option)}
                  />
                ))}
              </FormGroup>
              {error && <Typography color="error" variant="caption">{error}</Typography>}
              {question.id === 'spread' && fieldOrigins.spread === 'ai' && <FormHelperText>{t('spread_extracted_help')}</FormHelperText>}
            </FormControl>
          </Box>
        );
        
      default:
        return (
          <Box>
            <TextField
              fullWidth
              label={question.title}
              type={question.type === 'free_text' ? 'text' : question.type || 'text'}
              value={value}
              onChange={(e) => { setFormData({...formData, [question.id]: e.target.value}); setFieldOrigins(prev => ({ ...prev, [question.id]: 'user' })); }}
              error={!!error}
              helperText={error || (fieldOrigins[question.id] === 'ai' ? t('extracted_from_report_by_ai') : '')}
              placeholder={question.placeholder}
              margin="normal"
              InputProps={question.type === 'number' ? { inputProps: { min: question.min, max: question.max } } : undefined}
            />
          </Box>
        );
    }
  };

  function renderReview() {
    const diagnosisLabel = displayDiagnosisLabel() || buildDiagnosisLabel(formData.stage, formData.cancerType);
    return (
      <Box>
        <Typography variant="h5" gutterBottom>{t('review_title')}</Typography>

        <Box sx={{ bgcolor: '#f8d7e4', p: 2, borderLeft: '4px solid #e5317a', mb: 3 }}>
          <Typography variant="subtitle1">
            {t('selected_diagnosis_label')}: <strong>{diagnosisLabel || t('not_specified')}</strong>
          </Typography>
        </Box>

        <Typography variant="h6" gutterBottom>{t('your_responses')}</Typography>

        <Box sx={{ mb: 3 }}>
          <Typography><strong>{t('email_label')}:</strong> {formData.email}</Typography>
          <Typography><strong>{t('age_label')}:</strong> {formData.age}</Typography>
          <Typography><strong>{t('province_label')}:</strong> {formData.province}</Typography>
          <Typography><strong>{t('country_label')}:</strong> {displayQuestionAnswer('country', formData.country)}</Typography>
          <Typography><strong>{t('selected_diagnosis_label')}:</strong> {diagnosisLabel || t('not_specified')}</Typography>

          {surveyDefinition.map(q => {
            if (q.id === 'stage' || q.id === 'cancerType') return null;
            const value = formData[q.id];
            if (!value) return null;

            return (
              <Typography key={q.id}>
                <strong>{q.title}:</strong> {displayAnswer(q, value)}
              </Typography>
            );
          })}
        </Box>

        {submitting && (
          <Box sx={{ mb: 2 }}>
            <LinearProgress />
            <Typography variant="body2" align="center" sx={{ mt: 1 }}>
              {t('generating')}
            </Typography>
          </Box>
        )}
      </Box>
    );
  };

  return (
    <Card sx={{ position: 'relative' }}>
      <CardContent>
        <Box className="stepper-nav" sx={{ mb: 4 }}>
          <IconButton aria-label="scroll steps left" className="stepper-arrow stepper-arrow-left" onClick={() => scrollSteps('left')} size="small" sx={{ position: 'absolute', top: 8, left: 8, zIndex: 2 }}>
            <ArrowBackIosNew fontSize="inherit" />
          </IconButton>
          <Box ref={stepperScrollRef} className="stepper-scroll-container" sx={{ mt: '30px' }}>
            <Stepper activeStep={activeStep} sx={{ mb: 0, minWidth: 'max-content' }} alternativeLabel>
              {[...staticSteps, ...filteredQuestions.map(q => q.title.substring(0, 20)), t('review_title')].map((label, index) => (
                <Step
                  key={index}
                  ref={(el) => {
                    if (el) {
                      stepRefs.current[index] = el;
                    }
                  }}
                >
                  <StepLabel></StepLabel>
                </Step>
              ))}
            </Stepper>
          </Box>
          <IconButton aria-label="scroll steps right" className="stepper-arrow stepper-arrow-right" onClick={() => scrollSteps('right')} size="small" sx={{ position: 'absolute', top: 8, right: 8, zIndex: 2 }}>
            <ArrowForwardIos fontSize="inherit" />
          </IconButton>
        </Box>
        
        {renderStepContent()}
        
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 4 }}>
          <Button
            disabled={activeStep === 0}
            onClick={handleBack}
            startIcon={<NavigateBefore />}
          >
            {t('prev_text')}
          </Button>
          
          <Button
            variant="contained"
            onClick={handleNext}
            endIcon={activeStep < totalSteps - 1 ? <NavigateNext /> : null}
            disabled={submitting}
          >
            {activeStep === totalSteps - 1 ? t('submit_btn') : t('next_text')}
          </Button>
        </Box>
      </CardContent>

      <Dialog open={exitDialog} onClose={() => setExitDialog(false)}>
        <DialogTitle>{t('exit_survey')}</DialogTitle>
        <DialogContent>
          <Typography>{t('exit_text')}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setExitDialog(false)}>{t('cancel')}</Button>
          <Button onClick={() => window.location.assign(exitUrl)} color="error">{t('exit')}</Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
}

export default Survey;
