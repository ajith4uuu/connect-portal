import React, { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Button, Paper,
  Dialog, DialogTitle, DialogContent, DialogActions
} from '@mui/material';
import { Download, CheckCircle, Home } from '@mui/icons-material';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '';
const DEFAULT_DONATION_URL = 'https://breastcancer.ca/ways-to-give/';
const DEFAULT_DONATION_URL_FR = 'https://breastcancer.ca/fr/facons-de-donner/';
const DEFAULT_DONATION_TITLE = 'Support Breast Cancer Canada';
const DEFAULT_DONATION_BODY = 'Your tailored CONNECT information package has been provided. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.';
const DEFAULT_DONATION_BODIES = new Set([
  DEFAULT_DONATION_BODY,
  'Your CONNECT information package is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Your CONNECT report is ready. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.',
  'Your CONNECT report is ready. Please consider supporting ongoing Breast Cancer Canada research and education.',
  'Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.'
]);

const PACKAGE_LABELS = {
  v2_stage0_dcis: 'DCIS / Stage 0 breast cancer information',
  v2_lcis: 'Lobular Carcinoma In Situ (LCIS) information',
  v2_stage1: 'Stage 1 breast cancer information',
  v2_stage1_lobular: 'Stage 1 lobular breast cancer information',
  v2_stage2_lobular: 'Stage 2 lobular breast cancer information',
  v2_stage2_core_tnbc: 'Stage 2 breast cancer core information',
  v2_stage2_erpr: 'Stage 2 ER-positive or PR-positive breast cancer information',
  v2_stage2_erpr_her2: 'Stage 2 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage2_her2: 'Stage 2 HER2-positive breast cancer information',
  v2_stage2_brca: 'Stage 2 BRCA-positive breast cancer information',
  v2_stage3_lobular: 'Stage 3 lobular breast cancer information',
  v2_stage3_core_tnbc: 'Stage 3 breast cancer core information',
  v2_stage3_erpr: 'Stage 3 ER-positive or PR-positive breast cancer information',
  v2_stage3_erpr_her2: 'Stage 3 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage3_her2: 'Stage 3 HER2-positive breast cancer information',
  v2_stage3_brca: 'Stage 3 BRCA-positive breast cancer information',
  v2_stage4_lobular: 'Stage 4 lobular breast cancer information',
  v2_stage4_core_tnbc: 'Stage 4 breast cancer core information',
  v2_stage4_erpr: 'Stage 4 ER-positive or PR-positive breast cancer information',
  v2_stage4_erpr_her2: 'Stage 4 ER-positive or PR-positive and HER2-positive breast cancer information',
  v2_stage4_her2: 'Stage 4 HER2-positive breast cancer information'
};

const PACKAGE_LABELS_FR = {
  v2_stage0_dcis: 'Information sur le cancer du sein CCIS / stade 0',
  v2_lcis: 'Information sur le carcinome lobulaire in situ (CLIS)',
  v2_stage1: 'Information sur le cancer du sein de stade 1',
  v2_stage1_lobular: 'Information sur le cancer du sein lobulaire de stade 1',
  v2_stage2_lobular: 'Information sur le cancer du sein lobulaire de stade 2',
  v2_stage2_core_tnbc: 'Information de base sur le cancer du sein de stade 2',
  v2_stage2_erpr: 'Information sur le cancer du sein de stade 2 ER positif ou PR positif',
  v2_stage2_erpr_her2: 'Information sur le cancer du sein de stade 2 ER positif ou PR positif et HER2 positif',
  v2_stage2_her2: 'Information sur le cancer du sein de stade 2 HER2 positif',
  v2_stage2_brca: 'Information sur le cancer du sein de stade 2 BRCA positif',
  v2_stage3_lobular: 'Information sur le cancer du sein lobulaire de stade 3',
  v2_stage3_core_tnbc: 'Information de base sur le cancer du sein de stade 3',
  v2_stage3_erpr: 'Information sur le cancer du sein de stade 3 ER positif ou PR positif',
  v2_stage3_erpr_her2: 'Information sur le cancer du sein de stade 3 ER positif ou PR positif et HER2 positif',
  v2_stage3_her2: 'Information sur le cancer du sein de stade 3 HER2 positif',
  v2_stage3_brca: 'Information sur le cancer du sein de stade 3 BRCA positif',
  v2_stage4_lobular: 'Information sur le cancer du sein lobulaire de stade 4',
  v2_stage4_core_tnbc: 'Information de base sur le cancer du sein de stade 4',
  v2_stage4_erpr: 'Information sur le cancer du sein de stade 4 ER positif ou PR positif',
  v2_stage4_erpr_her2: 'Information sur le cancer du sein de stade 4 ER positif ou PR positif et HER2 positif',
  v2_stage4_her2: 'Information sur le cancer du sein de stade 4 HER2 positif'
};

function packageIdsFromData(data) {
  if (Array.isArray(data.packageIds)) return data.packageIds;
  if (Array.isArray(data.pdfUseCases) && data.pdfUseCases.length) return data.pdfUseCases;
  if (Array.isArray(data.packages)) return data.packages;
  return String(data.packages || '')
    .split(';')
    .map((item) => item.trim())
    .filter(Boolean);
}

function patientFacingPackages(data, lang) {
  if (data.patientFacingPackagesByLanguage?.[lang]?.length) {
    return data.patientFacingPackagesByLanguage[lang];
  }
  if (lang !== 'fr' && Array.isArray(data.patientFacingPackages) && data.patientFacingPackages.length) {
    return data.patientFacingPackages;
  }
  const labels = lang === 'fr' ? PACKAGE_LABELS_FR : PACKAGE_LABELS;
  return packageIdsFromData(data).map((id) => labels[id] || PACKAGE_LABELS[id] || id);
}

function ThankYou({ data }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [donationOpen, setDonationOpen] = useState(false);
  const [donationShown, setDonationShown] = useState(false);

  useEffect(() => {
    // If no data, redirect to home
    if (!data) {
      navigate('/');
    }
  }, [data, navigate]);

  const lang = i18n.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en';
  const donationSettings = data?.donationSettings || {};
  const donationEnabled = donationSettings.enabled !== false;
  const donationUrl = donationSettings.url || (lang === 'fr' ? DEFAULT_DONATION_URL_FR : DEFAULT_DONATION_URL);
  const donationTitle = donationSettings.title && donationSettings.title !== DEFAULT_DONATION_TITLE
    ? donationSettings.title
    : t('donation_title');
  const donationBody = donationSettings.body && !DEFAULT_DONATION_BODIES.has(donationSettings.body)
    ? donationSettings.body
    : t('donation_initial_body');

  const trackDonationEvent = useCallback(async (eventType, metadata = {}) => {
    if (!donationEnabled || !data?.responseId) return;
    try {
      await axios.post(`${API_URL}/api/donation/events`, {
        eventType,
        submissionId: data.responseId,
        email: donationSettings.email || data.email || '',
        donationUrl,
        metadata
      });
    } catch (_) {
      // Donation analytics should never interrupt access to the report.
    }
  }, [data, donationEnabled, donationSettings.email, donationUrl]);

  const handlePackageDownload = () => {
    if (!donationEnabled || donationShown) return;
    setDonationShown(true);
    window.setTimeout(() => {
      setDonationOpen(true);
      trackDonationEvent('shown');
    }, 500);
  };

  const handleDonationDismiss = async () => {
    setDonationOpen(false);
    await trackDonationEvent('dismissed');
  };

  const handleDonationClick = async () => {
    await trackDonationEvent('clicked', { openedInNewTab: true });
    setDonationOpen(false);
    window.open(donationUrl, '_blank', 'noopener,noreferrer');
  };

  if (!data) {
    return null;
  }

  const languageUrls = data.downloadUrlsByLanguage?.[lang];
  const downloadUrls = Array.isArray(languageUrls) && languageUrls.length
    ? languageUrls.filter(Boolean)
    : (Array.isArray(data.downloadUrls)
      ? data.downloadUrls.filter(Boolean)
      : (data.downloadUrl ? [data.downloadUrl] : []));
  const packageLabels = patientFacingPackages(data, lang);
  const diagnosisDisplay = data.diagnosisDisplayByLanguage?.[lang] || data.diagnosisDisplay || data.userStage;
  const summary = data.summaryByLanguage?.[lang] || data.geminiSummary;

  return (
    <Box sx={{ 
      minHeight: '80vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center' 
    }}>
      <Card sx={{ maxWidth: 700, width: '100%' }}>
        <CardContent sx={{ textAlign: 'center', py: 4 }}>
          <CheckCircle sx={{ fontSize: 80, color: '#4caf50', mb: 2 }} />
          
          <Typography variant="h3" gutterBottom sx={{ color: '#0e3b33', fontWeight: 600 }}>
            {t('thank_you')}
          </Typography>
          
          <Paper elevation={1} sx={{ p: 3, mb: 3, bgcolor: '#f5f5f5', textAlign: 'left' }}>
            <Typography variant="subtitle1" gutterBottom>
              <strong>{t('your_type_label')}:</strong> {diagnosisDisplay}
            </Typography>
            {packageLabels.length > 0 && (
              <Typography variant="subtitle1" gutterBottom>
                <strong>{t('bcc_package')}:</strong> {packageLabels.join('; ')}
              </Typography>
            )}
          </Paper>

          {summary && (
            <Paper elevation={0} sx={{ p: 3, mb: 3, bgcolor: '#eef7f6', textAlign: 'left', border: '1px solid #cfe5e2' }}>
              <Typography variant="h6" gutterBottom sx={{ color: '#0e3b33' }}>
                {t('ai_summary')}
              </Typography>
              <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
                {summary}
              </Typography>
            </Paper>
          )}
          
          {downloadUrls.map((url, index) => (
            <Button
              key={url}
              variant="contained"
              size="large"
              startIcon={<Download />}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handlePackageDownload}
              sx={{
                mb: 2,
                mr: 1,
                backgroundColor: '#53868b',
                borderRadius: '30px',
                py: 1.5,
                px: 4,
                '&:hover': {
                  backgroundColor: '#3d6c6d',
                  transform: 'translateY(-3px)',
                  boxShadow: '0 4px 8px rgba(0,0,0,0.2)'
                }
              }}
            >
              {downloadUrls.length > 1 ? `${t('download_btn')} ${index + 1}` : t('download_btn')}
            </Button>
          ))}
          
          <Typography variant="body2" sx={{ mb: 3, color: '#666' }}>
            {t('email_sent')}
          </Typography>
          
          <Button
            variant="outlined"
            startIcon={<Home />}
            onClick={() => navigate('/')}
            sx={{ borderRadius: '30px' }}
          >
            {t('start_new_survey')}
          </Button>
        </CardContent>
      </Card>

      <Dialog open={donationOpen} onClose={handleDonationDismiss} maxWidth="sm" fullWidth>
        <DialogTitle>{donationTitle}</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 1 }}>
            {donationBody}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={handleDonationDismiss}>{t('maybe_later')}</Button>
          <Button variant="contained" onClick={handleDonationClick}>
            {t('open_donation_page')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default ThankYou;
