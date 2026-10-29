import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '';

// Translation resources
const resources = {
  en: {
    translation: {
      // Basic UI
      app_title: 'PROgress CONNECT Patient Portal',
      yes: 'Yes',
      no: 'No',
      cancel: 'Cancel',
      exit: 'Exit',
      select: 'select',
      
      // Navigation
      prev_text: 'Previous',
      next_text: 'Next',
      submit_btn: 'Submit Survey',
      
      // Consent
      consent_title: "Let's Get Started!",
      consent_text: "Please make sure you have your <strong>pathology report</strong> handy, as you will need this information to answer some questions.",
      disclaimer_text: "<strong>DISCLAIMER:</strong> The tool and the information provided are not intended to replace the medical advice of your treating physician.",
      intro_text: "<strong>Introduction:</strong> The information used to generate the report will be reviewed and updated as appropriate based on the most current evidence.",
      consent_label: "Do you wish to continue?",
      please_continue: "please continue",
      
      // Email
      email_title: "Email Consent",
      email_text: "By providing your email and clicking <strong>Next</strong>, you consent to receive communications from Breast Cancer Canada.",
      privacy_link: "We value your privacy and will not share your email address.",
      email_label: "Email Address",
      email_placeholder: "you@example.com",
      send_otp: "Send Code",
      verify_otp: "Verify Code",
      otp_label: "Verification Code",
      otp_placeholder: "123456",
      otp_sent: "Verification code sent",
      otp_verified: "Email verified",
      otp_invalid: "Invalid or expired code",
      otp_required: "Please verify your email",
      
      // Privacy
      privacy_title: "Privacy Statement",
      privacy_text: "Breast Cancer Canada's Privacy Commitment to You\n\nWe treat your health journey with the utmost respect and care. To provide you with the best possible tailored information about your type of breast cancer, we collect and use your information according to these core principles:\n\nConfidentiality: Your personal and medical data is stored securely and accessed only by authorized Breast Cancer Canada team members.\nPurpose: We only collect what is necessary to coordinate your information package and improve your experience.\nControl: We will never sell your data. You have the right to request the removal of your information at any time.\nCompliance: We adhere to all healthcare privacy laws (such as HIPAA, PHIPA) that are used in health records use (such as in a hospital).\nSimple Promise: Your trust is as important to us as your well-being. We keep your story safe.\n\nThe information provided by Progress CONNECT is meant to be a guide and not substitute for medical advice.",
      privacy_consent_label: "Do you agree with the following statement:",
      privacy_consent: "I agree that this information is being provided voluntarily and consent to its use by BCC.",
      privacy_agree_label: "Do you consent?",
      i_consent: "I consent",
      
      // Report upload
      report_title: "Pathology Report",
      report_question: "Do you want to upload your report?",
      drag_drop_or_click: "Drag & drop files here, or click to select",
      drop_files_here: "Drop the files here...",
      upload_help: "You can upload multiple reports (PDF/JPG/PNG)",
      upload_successful: "Files uploaded successfully",
      upload_error: "Error uploading files",
      upload_required: "Please upload at least one file",
      extraction_summary_title: "Extracted from your report",
      extraction_summary_body: "These answers were found in the uploaded report and pre-filled in the next steps. Please review and correct anything that looks off.",
      extraction_summary_analyzing: "Analyzing your report and extracting key details...",
      extraction_summary_empty: "We could not confidently extract the key clinical fields from this upload. You can still continue and enter them manually.",
      extracted_stage_label: "Stage",
      extracted_cell_type_label: "Cancer cell type",
      extracted_lymph_nodes_label: "Positive lymph nodes",
      extracted_erpr_label: "ER / PR",
      extracted_her2_label: "HER-2",
      extracted_brca_label: "BRCA 1 / BRCA 2",
      extracted_pik3ca_label: "PIK3CA / PTEN / AKT",
      extracted_esr1_label: "ESR1",
      extracted_pdl1_label: "PD-L1",
      extracted_from_report_by_ai: "Extracted from your report by AI",
      extraction_warnings_title: "Please check",
      extracted_spread_label: "Where the cancer has spread",
      spread_extracted_help: "Found in your imaging report. Add or remove sites as needed.",
      metastatic_imaging_title: "Stage 4: upload your imaging reports (optional)",
      metastatic_imaging_body: "For metastatic (Stage 4) breast cancer, your CT, MRI, PET, bone scan or ultrasound reports show where the cancer has spread. Upload them here and the next question will be pre-filled. A pathology report of the breast alone cannot show this.",
      metastatic_imaging_button: "Upload imaging report(s)",
      metastatic_detected_notice: "One of your reports describes cancer that has spread beyond the breast (metastatic), so the stage has been set to Stage 4. Please confirm.",
      metastatic_stage_mismatch: "Your uploaded report describes cancer that has spread to other organs (metastatic). That is Stage 4 regardless of the stage written on the original pathology report. Please check your selection.",
      extraction_file_unreadable: "we could not read this file. Please upload a clearer scan or a PDF.",
      extraction_not_breast_report: "this does not look like a breast cancer report, so nothing was taken from it.",
      
      // Patient info
      patient_info_title: "Patient Information",
      age_label: "Age at breast cancer diagnosis",
      province_label: "Province/State",
      province_placeholder: "e.g. ON, NY, CA",
      country_label: "Country",
      select_country: "Select country",
      canada: "Canada",
      usa: "United States",
      other: "Other",
      
      // Analysis
      analysis_title: "Report Analysis",
      analysis_text: "Based on your report, we extracted the following data:",
      extracted_from_report: "Extracted from report",
      entered_manually: "",

      // Stage selection
      stage_select_label: "Select Your Cancer Stage",
      select_stage: "Select your cancer stage",
      stage0: "DCIS / Stage 0",
      stage_lcis: "LCIS",
      stage1: "Stage I",
      stage2: "Stage II",
      stage3: "Stage III",
      stage4: "Stage IV",
      
      // Stage confirmation
      stage_title: "Confirm Your Cancer Stage",
      stage_selected_text: "You selected:",
      stage_text: "Based on your selection, we're <strong>curating your tailored information package</strong>.",
      stage_confirm_label: "Is this correct?",
      proceed: "proceed",
      let_me_change: "let me change",

      // Cancer type
      cancer_type_step: "Cancer Type",
      cancer_type_title: "Cancer Type",
      cancer_type_question: "What cancer type was your breast cancer?",
      cancer_type_ductal: "Ductal carcinoma",
      cancer_type_lobular: "Lobular carcinoma",
      cancer_type_sarcoma: "Sarcoma",
      cancer_type_inflammatory: "Inflammatory",
      cancer_type_unknown: "Don’t know",

      // Review
      review_title: "Review & Submit",
      your_responses: "Your Responses",
      generating: "Curating your tailored information package...",
      
      // Thank you
      thank_you: "Thank You!",
      submission_received: "Your submission has been received.",
      selected_stage: "Selected Stage",
      selected_diagnosis_label: "Selected diagnosis",
      calculated_stage: "System Calculated Stage",
      bcc_package: "Curating your tailored information package",
      package: "Package",
      ai_summary: "AI-Generated Personalized Summary",
      summary_text: "This comprehensive summary was generated based on your uploaded documents and survey responses.",
      download_btn: "Download your tailored information package",
      donation_title: "Support Breast Cancer Canada",
      donation_initial_body: "Your tailored CONNECT information package has been provided. If this tool was helpful, please consider supporting Breast Cancer Canada research and education.",
      donation_followup_body: "Thank you for your generosity! If you completed your donation, please mark it here so we can keep our records up to date and focus our efforts on the CONNECT education mission.",
      maybe_later: "Maybe later",
      open_donation_page: "Open donation page",
      add_another_report: "Add another report",
      upload_disabled: "Report upload is currently disabled by the administrator.",
      email_sent: "A copy of your responses and tailored information package has been sent to your email address.",
      start_new_survey: "Start New Survey",
      your_type_label: "Your type of Breast Cancer",
      stage4_only_note: "This question applies only if Stage IV is selected.",
      do_not_wish_to_continue: "I do not wish to continue",

      // Exit
      exit_survey: "Exit Survey",
      exit_text: "Are you sure you want to exit the survey? Your progress will be lost.",
      
      // Errors
      required_field: "This field is required",
      invalid_email: "Please enter a valid email address",
      please_complete_required: "Please complete all required fields",
      submission_failed: "Submission failed. Please try again.",
      error_loading_survey: "Error loading survey. Please refresh the page.",
      
      // Status
      not_tested: "Not tested",
      not_detected: "Not detected",
      not_specified: "Not specified"
    }
  },
  fr: {
    translation: {
      // Basic UI
      app_title: 'Portail Patient PROgress CONNECT',
      yes: 'Oui',
      no: 'Non',
      cancel: 'Annuler',
      exit: 'Quitter',
      select: 'sélectionner',
      
      // Navigation
      prev_text: 'Précédent',
      next_text: 'Suivant',
      submit_btn: "Soumettre l'enquête",
      
      // Consent
      consent_title: "Commençons!",
      consent_text: "Veuillez vous assurer d'avoir votre <strong>rapport de pathologie</strong> à portée de main.",
      disclaimer_text: "<strong>AVERTISSEMENT:</strong> L'outil et les informations fournies ne visent pas à remplacer les conseils médicaux.",
      intro_text: "<strong>Introduction:</strong> Les informations seront examinées et mises à jour en fonction des preuves les plus récentes.",
      consent_label: "Souhaitez-vous continuer?",
      please_continue: "veuillez continuer",
      
      // Email
      email_title: "Consentement par courriel",
      email_text: "En fournissant votre courriel et en cliquant sur <strong>Suivant</strong>, vous consentez à recevoir des communications.",
      privacy_link: "Nous respectons votre vie privée et ne partagerons pas votre adresse courriel.",
      email_label: "Adresse courriel",
      email_placeholder: "vous@exemple.com",
      send_otp: "Envoyer le code",
      verify_otp: "Vérifier le code",
      otp_label: "Code de vérification",
      otp_placeholder: "123456",
      otp_sent: "Code envoyé",
      otp_verified: "Courriel vérifié",
      otp_invalid: "Code invalide ou expiré",
      otp_required: "Veuillez vérifier votre courriel",
      
      // Privacy
      privacy_title: "Déclaration de confidentialité",
      privacy_text: "L'engagement de Cancer du sein Canada en matiere de confidentialite envers vous\n\nNous traitons votre parcours de sante avec le plus grand respect et le plus grand soin. Pour vous fournir des renseignements adaptes a votre type de cancer du sein, nous recueillons et utilisons vos renseignements selon ces principes:\n\nConfidentialite: Vos donnees personnelles et medicales sont conservees de facon securitaire et accessibles uniquement aux membres autorises de Cancer du sein Canada.\nObjectif: Nous recueillons seulement ce qui est necessaire pour coordonner votre trousse d'information et ameliorer votre experience.\nControle: Nous ne vendrons jamais vos donnees. Vous avez le droit de demander le retrait de vos renseignements en tout temps.\nConformite: Nous respectons les lois applicables en matiere de confidentialite des renseignements de sante.\nPromesse simple: Votre confiance est aussi importante que votre bien-etre. Nous gardons votre histoire en securite.\n\nLes renseignements fournis par Progress CONNECT servent de guide et ne remplacent pas un avis medical.",
      privacy_consent_label: "Êtes-vous d'accord avec la déclaration suivante:",
      privacy_consent: "Je suis d'accord que ces informations sont fournies volontairement.",
      privacy_agree_label: "Consentez-vous?",
      i_consent: "Je consens",
      
      // Report upload
      report_title: "Rapport de pathologie",
      report_question: "Souhaitez-vous télécharger votre rapport?",
      drag_drop_or_click: "Glissez-déposez les fichiers ici, ou cliquez pour sélectionner",
      drop_files_here: "Déposez les fichiers ici...",
      upload_help: "Vous pouvez télécharger plusieurs rapports (PDF/JPG/PNG)",
      upload_successful: "Fichiers téléchargés avec succès",
      upload_error: "Erreur lors du téléchargement",
      upload_required: "Veuillez télécharger au moins un fichier",
      extraction_summary_title: "Extrait de votre rapport",
      extraction_summary_body: "Ces reponses ont ete trouvees dans le rapport telecharge et preremplies dans les prochaines etapes. Veuillez les verifier et corriger toute information inexacte.",
      extraction_summary_analyzing: "Analyse du rapport et extraction des renseignements cles...",
      extraction_summary_empty: "Nous n'avons pas pu extraire avec confiance les champs cliniques cles de ce telechargement. Vous pouvez continuer et les saisir manuellement.",
      extracted_stage_label: "Stade",
      extracted_cell_type_label: "Type cellulaire du cancer",
      extracted_lymph_nodes_label: "Ganglions lymphatiques positifs",
      extracted_erpr_label: "ER / PR",
      extracted_her2_label: "HER-2",
      extracted_brca_label: "BRCA 1 / BRCA 2",
      extracted_pik3ca_label: "PIK3CA / PTEN / AKT",
      extracted_esr1_label: "ESR1",
      extracted_pdl1_label: "PD-L1",
      extracted_from_report_by_ai: "Extrait de votre rapport par l'IA",
      extraction_warnings_title: "À vérifier",
      extracted_spread_label: "Où le cancer s'est propagé",
      spread_extracted_help: "Trouvé dans votre rapport d'imagerie. Ajoutez ou retirez des sites au besoin.",
      metastatic_imaging_title: "Stade 4 : téléversez vos rapports d'imagerie (facultatif)",
      metastatic_imaging_body: "Pour un cancer du sein métastatique (stade 4), vos rapports de tomodensitométrie (CT), d'IRM, de TEP, de scintigraphie osseuse ou d'échographie indiquent où le cancer s'est propagé. Téléversez-les ici et la question suivante sera préremplie. Un rapport de pathologie du sein seul ne peut pas le montrer.",
      metastatic_imaging_button: "Téléverser un ou des rapports d'imagerie",
      metastatic_detected_notice: "L'un de vos rapports décrit un cancer qui s'est propagé au-delà du sein (métastatique); le stade a donc été réglé à Stade 4. Veuillez confirmer.",
      metastatic_stage_mismatch: "Votre rapport téléversé décrit un cancer qui s'est propagé à d'autres organes (métastatique). Il s'agit du stade 4, quel que soit le stade inscrit sur le rapport de pathologie initial. Veuillez vérifier votre sélection.",
      extraction_file_unreadable: "nous n'avons pas pu lire ce fichier. Veuillez téléverser une numérisation plus nette ou un PDF.",
      extraction_not_breast_report: "ce document ne ressemble pas à un rapport de cancer du sein; rien n'en a été extrait.",
      
      // Patient info
      patient_info_title: "Informations sur le patient",
      age_label: "Âge au moment du diagnostic",
      province_label: "Province/État",
      province_placeholder: "p.ex. QC, NY, CA",
      country_label: "Pays",
      select_country: "Sélectionnez un pays",
      canada: "Canada",
      usa: "États-Unis",
      other: "Autre",
      
      // Analysis
      analysis_title: "Analyse du rapport",
      analysis_text: "Sur la base de votre rapport, nous avons extrait les données suivantes:",
      extracted_from_report: "Extrait du rapport",
      entered_manually: "Saisi manuellement",
      
      // Stage selection
      stage_select_label: "Sélectionnez votre stade de cancer",
      select_stage: "Sélectionnez votre stade",
      stage0: "CCIS / Stade 0",
      stage_lcis: "CLIS",
      stage1: "Stade I",
      stage2: "Stade II",
      stage3: "Stade III",
      stage4: "Stade IV",
      
      // Stage confirmation
      stage_title: "Confirmez votre stade de cancer",
      stage_selected_text: "Vous avez sélectionné:",
      stage_text: "Selon votre sélection, nous procédons à <strong>l'élaboration de votre dossier d'information personnalisé</strong>.",
      stage_confirm_label: "Est-ce correct?",
      proceed: "procéder",
      let_me_change: "laissez-moi changer",

      // Cancer type
      cancer_type_step: "Type de cancer",
      cancer_type_title: "Type de cancer",
      cancer_type_question: "Quel type de cancer était votre cancer du sein?",
      cancer_type_ductal: "Carcinome canalaire",
      cancer_type_lobular: "Carcinome lobulaire",
      cancer_type_sarcoma: "Sarcome",
      cancer_type_inflammatory: "Inflammatoire",
      cancer_type_unknown: "Je ne sais pas",

      // Review
      review_title: "Vérifier et soumettre",
      your_responses: "Vos réponses",
      generating: "Élaboration de votre dossier d'information personnalisé...",
      
      // Thank you
      thank_you: "Merci!",
      submission_received: "Votre soumission a été reçue.",
      selected_stage: "Stade sélectionné",
      selected_diagnosis_label: "Diagnostic selectionne",
      calculated_stage: "Stade calculé par le système",
      bcc_package: "Élaboration de votre dossier d'information personnalisé",
      package: "Trousse",
      ai_summary: "Résumé personnalisé généré par l'IA",
      summary_text: "Ce résumé a été généré sur la base de vos documents et réponses.",
      download_btn: "Télécharger votre dossier d'information personnalisé",
      donation_title: "Soutenir Cancer du sein Canada",
      donation_initial_body: "Votre dossier d'information CONNECT personnalisé vous a été fourni. Si cet outil vous a été utile, veuillez envisager de soutenir la recherche et l'éducation de Cancer du sein Canada.",
      donation_followup_body: "Merci de votre generosite! Si vous avez fait un don, veuillez l'indiquer ici afin que nous puissions tenir nos dossiers a jour et concentrer nos efforts sur la mission d'education CONNECT.",
      maybe_later: "Peut-etre plus tard",
      open_donation_page: "Ouvrir la page de don",
      add_another_report: "Ajouter un autre rapport",
      upload_disabled: "Le televersement de rapports est actuellement desactive par l'administrateur.",
      email_sent: "Une copie de vos réponses et de votre dossier d'information personnalisé a été envoyée à votre adresse courriel.",
      start_new_survey: "Commencer une nouvelle enquête",
      your_type_label: "Votre type de cancer du sein",
      stage4_only_note: "Cette question s'applique uniquement si le stade IV est sélectionné.",
      do_not_wish_to_continue: "Je ne souhaite pas continuer",

      // Exit
      exit_survey: "Quitter l'enquête",
      exit_text: "Êtes-vous sûr de vouloir quitter? Votre progression sera perdue.",
      
      // Errors
      required_field: "Ce champ est obligatoire",
      invalid_email: "Veuillez entrer une adresse courriel valide",
      please_complete_required: "Veuillez remplir tous les champs obligatoires",
      submission_failed: "Échec de la soumission. Veuillez réessayer.",
      error_loading_survey: "Erreur lors du chargement. Veuillez actualiser la page.",
      
      // Status
      not_tested: "Non testé",
      not_detected: "Non détecté",
      not_specified: "Non spécifié"
    }
  }
};

// Load additional translations from backend
const loadTranslations = async (lang) => {
  try {
    const response = await axios.get(`${API_URL}/api/translations/${lang}`);
    return response.data;
  } catch (error) {
    console.error('Error loading translations:', error);
    return null;
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'en',
    debug: false,
    
    detection: {
      order: ['querystring', 'cookie', 'localStorage', 'navigator', 'htmlTag'],
      caches: ['localStorage', 'cookie'],
    },
    
    interpolation: {
      escapeValue: false
    },
    
    react: {
      useSuspense: false
    }
  });

// Load backend translations on init (only if API_URL is configured)
if (API_URL) {
  ['en', 'fr'].forEach(async (lang) => {
    const translations = await loadTranslations(lang);
    if (translations) {
      i18n.addResourceBundle(lang, 'translation', translations, true, true);
    }
  });
}

export default i18n;
