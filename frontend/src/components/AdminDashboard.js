import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControl,
  FormControlLabel,
  IconButton,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import {
  Add,
  AdminPanelSettings,
  Article,
  AssignmentTurnedIn,
  CloudUpload,
  Delete,
  DragIndicator,
  Email,
  FactCheck,
  Favorite,
  Group,
  History,
  Key,
  Lock,
  ManageAccounts,
  OpenInNew,
  Password,
  Refresh,
  RestartAlt,
  Rule,
  Save,
  Search,
  Security,
  Settings,
  Tune,
  UploadFile
} from '@mui/icons-material';
import { toast } from 'react-toastify';

const API_URL = process.env.REACT_APP_API_URL || '';
const TOKEN_KEY = 'bcc_connect_admin_session';
const USER_KEY = 'bcc_connect_admin_user';

const questionTypes = ['select', 'radio', 'checkbox', 'text', 'number', 'email', 'free_text'];
const operators = ['equals', 'not_equals', 'contains', 'in', 'not_in', 'truthy', 'any'];
const questionTypeLabels = {
  select: 'Dropdown',
  radio: 'Single choice',
  checkbox: 'Multiple choice',
  text: 'Short text',
  number: 'Number',
  email: 'Email',
  free_text: 'Free text'
};
const operatorLabels = {
  equals: 'equals',
  not_equals: 'does not equal',
  contains: 'contains',
  in: 'is one of',
  not_in: 'is not one of',
  truthy: 'has any value',
  any: 'always'
};
const adminColors = {
  ink: '#10231f',
  forest: '#0e3b33',
  teal: '#4f9899',
  mint: '#e5f4f1',
  blush: '#fde8f1',
  rose: '#d92f73',
  line: 'rgba(16, 35, 31, 0.12)',
  soft: '#f7f8f7'
};

const adminPanelSx = {
  borderRadius: 1,
  border: `1px solid ${adminColors.line}`,
  boxShadow: '0 14px 34px rgba(16, 35, 31, 0.08)'
};

const compactInputSx = {
  '& .MuiOutlinedInput-root': {
    borderRadius: 1,
    backgroundColor: '#fff'
  }
};

function SectionHeader({ icon, title, subtitle, action }) {
  return (
    <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', md: 'center' }} spacing={1.5}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar sx={{ width: 36, height: 36, bgcolor: adminColors.mint, color: adminColors.forest }}>
          {icon}
        </Avatar>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, color: adminColors.ink }}>{title}</Typography>
          {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
        </Box>
      </Stack>
      {action}
    </Stack>
  );
}

function AdminMetric({ icon, value, label, caption }) {
  return (
    <Paper sx={{ ...adminPanelSx, p: 2, flex: 1, minWidth: 210, bgcolor: '#fff' }}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Avatar sx={{ bgcolor: adminColors.blush, color: adminColors.rose, width: 40, height: 40 }}>{icon}</Avatar>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 900, color: adminColors.ink, lineHeight: 1 }}>{value}</Typography>
          <Typography variant="body2" sx={{ fontWeight: 700, color: adminColors.ink }}>{label}</Typography>
          {caption && <Typography variant="caption" color="text.secondary">{caption}</Typography>}
        </Box>
      </Stack>
    </Paper>
  );
}

function BarList({ items, labelKey, valueKey = 'count', emptyText = 'No data yet' }) {
  const max = Math.max(...(items || []).map((item) => Number(item[valueKey] || 0)), 0);
  if (!items?.length) return <Alert severity="info">{emptyText}</Alert>;
  return (
    <Stack spacing={1}>
      {items.map((item) => {
        const value = Number(item[valueKey] || 0);
        const width = max ? `${Math.max(6, Math.round((value / max) * 100))}%` : '0%';
        return (
          <Box key={item[labelKey]} sx={{ display: 'grid', gridTemplateColumns: 'minmax(150px, 0.9fr) minmax(180px, 1.4fr) 56px', gap: 1, alignItems: 'center' }}>
            <Typography variant="body2" sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{item[labelKey] || 'Unknown'}</Typography>
            <Box sx={{ height: 10, bgcolor: adminColors.mint, borderRadius: 1, overflow: 'hidden' }}>
              <Box sx={{ height: '100%', width, bgcolor: adminColors.teal }} />
            </Box>
            <Typography variant="body2" sx={{ fontWeight: 800, textAlign: 'right' }}>{value}</Typography>
          </Box>
        );
      })}
    </Stack>
  );
}

function AuthFeature({ icon, title, text }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ minWidth: 0 }}>
      <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(255,255,255,0.12)', color: '#fff' }}>{icon}</Avatar>
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 800, color: '#fff' }}>{title}</Typography>
        <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.76)', overflowWrap: 'anywhere' }}>{text}</Typography>
      </Box>
    </Stack>
  );
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <Box sx={{ width: { xs: 'calc(100vw - 48px)', md: 'min(1180px, calc(100vw - 48px))' }, mx: 'auto' }}>
      <Paper
        sx={{
          borderRadius: 1,
          overflow: 'hidden',
          maxWidth: '100%',
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '0.92fr 1.08fr' },
          minHeight: { md: 620 },
          border: `1px solid ${adminColors.line}`,
          boxShadow: '0 24px 80px rgba(16, 35, 31, 0.22)'
        }}
      >
        <Box
          sx={{
            p: { xs: 3, md: 5 },
            bgcolor: adminColors.forest,
            color: '#fff',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 4,
            minWidth: 0,
            order: { xs: 2, md: 1 },
            overflow: 'hidden'
          }}
        >
          <Stack spacing={3}>
            <Chip
              icon={<Security sx={{ color: '#fff !important' }} />}
              label="Secure admin workspace"
              sx={{ alignSelf: 'flex-start', bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', fontWeight: 700 }}
            />
            <Box>
              <Typography variant="h3" sx={{ color: '#fff', fontWeight: 900, mb: 1, maxWidth: 420, fontSize: { xs: '1.65rem', md: '2.35rem' }, lineHeight: 1.14 }}>
                CONNECT clinical operations
              </Typography>
              <Typography sx={{ color: 'rgba(255,255,255,0.78)', fontSize: '1.02rem', maxWidth: 460, overflowWrap: 'anywhere' }}>
                Manage survey content, PDF routing, medical allocation logic, admins, and audit history from one controlled console.
              </Typography>
            </Box>
          </Stack>
          <Stack spacing={2.5}>
            <AuthFeature icon={<Article fontSize="small" />} title="Survey governance" text="Change question order, required fields, options, and branching." />
            <AuthFeature icon={<Rule fontSize="small" />} title="Medical logic control" text="Preview compiled rules or switch to reviewed custom allocation logic." />
            <AuthFeature icon={<CloudUpload fontSize="small" />} title="PDF assignment" text="Upload new PDFs and assign them to clinical use cases." />
            <AuthFeature icon={<History fontSize="small" />} title="Accountable changes" text="Every admin action is captured in the audit log." />
          </Stack>
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.58)' }}>
            BCC CONNECT Patient Portal administration
          </Typography>
        </Box>

        <Box sx={{ p: { xs: 3, md: 5 }, bgcolor: '#fbfcfb', display: 'flex', alignItems: 'center', minWidth: 0, order: { xs: 1, md: 2 } }}>
          <Box sx={{ width: '100%', maxWidth: { xs: 292, sm: 560 }, mx: 'auto', minWidth: 0 }}>
            <Stack spacing={1} sx={{ mb: 3 }}>
              <Typography variant="overline" sx={{ color: adminColors.rose, fontWeight: 900, letterSpacing: 0 }}>
                Administration
              </Typography>
              <Typography variant="h4" sx={{ color: adminColors.ink, fontWeight: 900 }}>{title}</Typography>
              <Typography color="text.secondary" sx={{ maxWidth: '100%', overflowWrap: 'anywhere' }}>{subtitle}</Typography>
            </Stack>
            {children}
            {footer && (
              <>
                <Divider sx={{ my: 3 }} />
                {footer}
              </>
            )}
          </Box>
        </Box>
      </Paper>
    </Box>
  );
}

function authHeaders(token) {
  return { Authorization: `Bearer ${token}` };
}

function parseList(value) {
  return String(value || '')
    .split(/\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function asTextList(values) {
  return Array.isArray(values) ? values.join('\n') : '';
}

function shortUrl(url) {
  if (!url) return '';
  try {
    const parsed = new URL(url);
    const name = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).pop() || parsed.hostname);
    return name.length > 58 ? `${name.slice(0, 55)}...` : name;
  } catch (_) {
    return url.length > 58 ? `${url.slice(0, 55)}...` : url;
  }
}

function typeLabel(type) {
  return questionTypeLabels[type] || type || 'Question';
}

function operatorLabel(operator) {
  return operatorLabels[operator] || operator || 'equals';
}

function optionItems(question) {
  return parseList(question?.optionsText || '');
}

function supportsOptions(type) {
  return ['select', 'radio', 'checkbox'].includes(type);
}

function conditionSummary(question) {
  const condition = question?.visibleIf || {};
  if (!condition.field) return 'Always visible';
  const value = Array.isArray(condition.value) ? condition.value.join(', ') : condition.value;
  if (condition.operator === 'truthy') return `Visible when ${condition.field} has any value`;
  if (condition.operator === 'any') return 'Always visible';
  return `Visible when ${condition.field} ${operatorLabel(condition.operator)} ${value || '[value]'}`;
}

function PreviewAnswer({ question }) {
  const options = optionItems(question);
  const previewOptions = options.slice(0, 5);

  if (question.type === 'radio' || question.type === 'checkbox') {
    const isCheckbox = question.type === 'checkbox';
    return (
      <Stack spacing={0.75}>
        {previewOptions.map((option) => (
          <Stack key={option} direction="row" spacing={1} alignItems="center">
            <Box sx={{
              width: 16,
              height: 16,
              borderRadius: isCheckbox ? 0.5 : '50%',
              border: `1.5px solid ${adminColors.teal}`,
              bgcolor: '#fff',
              flexShrink: 0
            }} />
            <Typography variant="body2">{option}</Typography>
          </Stack>
        ))}
        {options.length > previewOptions.length && (
          <Typography variant="caption" color="text.secondary">+{options.length - previewOptions.length} more choices</Typography>
        )}
      </Stack>
    );
  }

  if (question.type === 'select') {
    return (
      <Box sx={{
        border: `1px solid ${adminColors.line}`,
        borderRadius: 1,
        px: 1.5,
        py: 1.1,
        bgcolor: '#fff',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <Typography variant="body2" color={options[0] ? 'text.primary' : 'text.secondary'}>
          {options[0] || 'Select an answer'}
        </Typography>
        <Typography variant="caption" color="text.secondary">v</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{
      border: `1px solid ${adminColors.line}`,
      borderRadius: 1,
      px: 1.5,
      py: 1.1,
      bgcolor: '#fff'
    }}>
      <Typography variant="body2" color="text.secondary">
        {question.type === 'email' ? 'email@example.com' : question.type === 'number' ? 'Number response' : 'Typed response'}
      </Typography>
    </Box>
  );
}

function SurveyPreviewCard({ question, index, selected, onSelect, onDragStart, onDrop }) {
  const hasCondition = !!question.visibleIf?.field;

  return (
    <Box
      role="button"
      tabIndex={0}
      draggable
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect();
      }}
      onDragStart={onDragStart}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      sx={{
        border: `2px solid ${selected ? adminColors.teal : adminColors.line}`,
        borderRadius: 1,
        bgcolor: selected ? '#f6fbfa' : '#fff',
        boxShadow: selected ? '0 12px 28px rgba(79, 152, 153, 0.18)' : '0 8px 18px rgba(16, 35, 31, 0.05)',
        cursor: 'pointer',
        outline: 'none'
      }}
    >
      <Stack spacing={1.5} sx={{ p: 2 }}>
        <Stack direction="row" justifyContent="space-between" spacing={1.5} alignItems="flex-start">
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
            <Tooltip title="Drag to reorder">
              <DragIndicator sx={{ color: adminColors.teal, cursor: 'grab', flexShrink: 0 }} />
            </Tooltip>
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mb: 0.6 }}>
                <Chip label={`Q${index + 1}`} size="small" color="primary" sx={{ fontWeight: 800 }} />
                <Chip label={typeLabel(question.type)} size="small" variant="outlined" />
                {question.required && <Chip label="Required" size="small" color="secondary" />}
              </Stack>
              <Typography variant="h6" sx={{ fontSize: '1rem', fontWeight: 900, color: adminColors.ink, overflowWrap: 'anywhere' }}>
                {question.title || 'Untitled question'}{question.required ? ' *' : ''}
              </Typography>
              <Typography variant="caption" color="text.secondary">Internal key: {question.id || 'missing'}</Typography>
            </Box>
          </Stack>
          <Chip label={hasCondition ? 'Conditional branch' : 'Always visible'} size="small" color={hasCondition ? 'warning' : 'success'} variant="outlined" />
        </Stack>

        {hasCondition && (
          <Box sx={{ border: `1px solid ${adminColors.line}`, borderRadius: 1, bgcolor: adminColors.blush, p: 1 }}>
            <Typography variant="caption" sx={{ color: adminColors.rose, fontWeight: 900 }}>Branching rule</Typography>
            <Typography variant="body2" sx={{ color: adminColors.ink }}>{conditionSummary(question)}</Typography>
          </Box>
        )}

        <PreviewAnswer question={question} />
      </Stack>
    </Box>
  );
}

function enrichConfig(config) {
  const next = JSON.parse(JSON.stringify(config || {}));
  next.settings = next.settings || {};
  next.survey = next.survey || { questions: [] };
  next.survey.questions = (next.survey.questions || []).map((question) => ({
    ...question,
    optionsText: asTextList(question.options)
  }));
  next.medicalLogic = next.medicalLogic || { mode: 'compiled', strategy: 'first_match', fallbackToCompiled: true, rules: [] };
  next.medicalLogic.rules = (next.medicalLogic.rules || []).map((rule) => ({
    ...rule,
    conditionsText: JSON.stringify(rule.conditions || [], null, 2),
    packageIdsText: (rule.packageIds || []).join(', '),
    pdfKeysText: (rule.pdfKeys || []).join(', ')
  }));
  return next;
}

function configForSave(config) {
  const next = JSON.parse(JSON.stringify(config || {}));
  next.survey.questions = (next.survey?.questions || []).map((question) => {
    const clean = { ...question };
    clean.options = parseList(clean.optionsText);
    delete clean.optionsText;
    if (clean.visibleIf?.operator === 'in' || clean.visibleIf?.operator === 'not_in') {
      clean.visibleIf.value = parseList(clean.visibleIf.value);
    }
    if (!clean.visibleIf?.field) delete clean.visibleIf;
    return clean;
  });
  next.medicalLogic.rules = (next.medicalLogic?.rules || []).map((rule) => {
    const clean = { ...rule };
    try {
      clean.conditions = JSON.parse(clean.conditionsText || '[]');
    } catch (_) {
      throw new Error(`Rule "${clean.id || clean.title}" has invalid conditions JSON.`);
    }
    clean.packageIds = parseList(clean.packageIdsText);
    clean.pdfKeys = parseList(clean.pdfKeysText);
    delete clean.conditionsText;
    delete clean.packageIdsText;
    delete clean.pdfKeysText;
    return clean;
  });
  return next;
}

function newQuestion() {
  return {
    id: `question_${Date.now()}`,
    type: 'select',
    title: 'New question',
    required: false,
    options: ['Option 1'],
    optionsText: 'Option 1'
  };
}

function newRule(order) {
  return {
    id: `rule_${Date.now()}`,
    title: 'New allocation rule',
    active: true,
    order,
    conditions: [],
    conditionsText: '[]',
    packageIds: [],
    packageIdsText: '',
    pdfKeys: [],
    pdfKeysText: ''
  };
}

function AdminDashboard() {
  const params = new URLSearchParams(window.location.search);
  const resetToken = params.get('resetToken') || '';

  const [token, setToken] = useState(() => sessionStorage.getItem(TOKEN_KEY) || '');
  const [user, setUser] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null'); } catch (_) { return null; }
  });
  const [tab, setTab] = useState('overview');
  const [login, setLogin] = useState({ email: '', password: '' });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [showForgot, setShowForgot] = useState(false);
  const [showSetup, setShowSetup] = useState(false);
  const [bootstrap, setBootstrap] = useState({ legacyToken: '', email: '', name: 'Primary Admin', password: '' });
  const [data, setData] = useState({ pdf: null, config: null, users: [], logs: [], donationSummary: null, donationEvents: [], submissionSummary: null, submissions: [] });
  const [draftUrls, setDraftUrls] = useState({});
  const [draftUrlsFr, setDraftUrlsFr] = useState({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState('');
  const [uploadingId, setUploadingId] = useState('');
  const [error, setError] = useState('');
  const [dragIndex, setDragIndex] = useState(null);
  const [selectedQuestionIndex, setSelectedQuestionIndex] = useState(0);
  const [createUser, setCreateUser] = useState({ email: '', name: '', role: 'admin', password: '' });
  const [passwordDialog, setPasswordDialog] = useState({ open: false, email: '', password: '' });
  const [previewInput, setPreviewInput] = useState('{\n  "Q5": "Stage 2",\n  "Q6_cell_type": "Adenocarcinoma"\n}');
  const [previewResult, setPreviewResult] = useState(null);

  const useCases = useMemo(() => data.pdf?.useCases || [], [data.pdf]);
  const config = data.config;
  const users = data.users || [];
  const logs = data.logs || [];
  const donationSummary = data.donationSummary || {};
  const donationEvents = data.donationEvents || [];
  const submissionSummary = data.submissionSummary || {};
  const submissions = data.submissions || [];
  const isSuper = user?.role === 'super_admin' || user?.legacy;
  const questions = config?.survey?.questions || [];
  const safeSelectedQuestionIndex = questions.length ? Math.min(selectedQuestionIndex, questions.length - 1) : 0;
  const selectedQuestion = questions[safeSelectedQuestionIndex] || null;
  const selectedBranchSource = selectedQuestion?.visibleIf?.field
    ? questions.find((question) => question.id === selectedQuestion.visibleIf.field)
    : null;
  const selectedBranchOptions = selectedBranchSource ? optionItems(selectedBranchSource) : [];

  const filteredUseCases = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return useCases;
    return useCases.filter((item) => [item.id, item.title, item.type, item.stage, item.activeUrl, item.activeUrlFr, item.defaultUrlFr]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(needle)));
  }, [query, useCases]);

  const setSession = (sessionToken, sessionUser) => {
    setToken(sessionToken);
    setUser(sessionUser);
    sessionStorage.setItem(TOKEN_KEY, sessionToken);
    sessionStorage.setItem(USER_KEY, JSON.stringify(sessionUser || {}));
  };

  const clearSession = () => {
    setToken('');
    setUser(null);
    setData({ pdf: null, config: null, users: [], logs: [], donationSummary: null, donationEvents: [], submissionSummary: null, submissions: [] });
    setDraftUrls({});
    setDraftUrlsFr({});
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  };

  const loadAll = async (activeToken = token) => {
    if (!activeToken) return;
    setLoading(true);
    setError('');
    try {
      const headers = authHeaders(activeToken);
      const [pdfResp, configResp, logsResp, donationSummaryResp, donationEventsResp, submissionSummaryResp, submissionsResp] = await Promise.all([
        axios.get(`${API_URL}/api/admin/pdf-map`, { headers }),
        axios.get(`${API_URL}/api/admin/app-config`, { headers }),
        axios.get(`${API_URL}/api/admin/logs`, { headers }),
        axios.get(`${API_URL}/api/admin/donation-summary`, { headers }),
        axios.get(`${API_URL}/api/admin/donation-events?limit=200`, { headers }),
        axios.get(`${API_URL}/api/admin/submission-summary`, { headers }),
        axios.get(`${API_URL}/api/admin/submissions?limit=200`, { headers })
      ]);
      let usersResp = { data: { users: [] } };
      try {
        usersResp = await axios.get(`${API_URL}/api/admin/users`, { headers });
      } catch (_) {
        usersResp = { data: { users: [] } };
      }
      setData({
        pdf: pdfResp.data,
        config: enrichConfig(configResp.data),
        users: usersResp.data.users || [],
        logs: logsResp.data.logs || [],
        donationSummary: donationSummaryResp.data || {},
        donationEvents: donationEventsResp.data.events || [],
        submissionSummary: submissionSummaryResp.data || {},
        submissions: submissionsResp.data.submissions || []
      });
      setDraftUrls(Object.fromEntries((pdfResp.data.useCases || []).map((item) => [item.id, item.activeUrl || ''])));
      setDraftUrlsFr(Object.fromEntries((pdfResp.data.useCases || []).map((item) => [item.id, item.activeUrlFr || ''])));
    } catch (err) {
      if (err.response?.status === 401) clearSession();
      setError(err.response?.data?.error || 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadAll(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    try {
      const response = await axios.post(`${API_URL}/api/admin/auth/login`, login);
      setSession(response.data.token, response.data.user);
      await loadAll(response.data.token);
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (event) => {
    event?.preventDefault();
    setError('');
    try {
      await axios.post(`${API_URL}/api/admin/auth/forgot-password`, { email: forgotEmail });
      toast.success('If the email is an active admin, a reset link has been sent.');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to send reset link.');
    }
  };

  const handleResetPassword = async (event) => {
    event?.preventDefault();
    setError('');
    try {
      await axios.post(`${API_URL}/api/admin/auth/reset-password`, { token: resetToken, password: resetPassword });
      toast.success('Password reset. You can log in now.');
      window.history.replaceState({}, '', '/admin');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to reset password.');
    }
  };

  const handleBootstrap = async (event) => {
    event?.preventDefault();
    setError('');
    try {
      await axios.post(
        `${API_URL}/api/admin/auth/bootstrap`,
        { email: bootstrap.email, password: bootstrap.password, name: bootstrap.name },
        { headers: authHeaders(bootstrap.legacyToken) }
      );
      toast.success('Primary admin created. Log in with email and password.');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to create primary admin.');
    }
  };

  const updateConfig = (updater) => {
    setData((current) => ({ ...current, config: updater(current.config) }));
  };

  const saveConfig = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.put(`${API_URL}/api/admin/app-config`, configForSave(config), { headers: authHeaders(token) });
      setData((current) => ({ ...current, config: enrichConfig(response.data) }));
      toast.success('Application configuration saved');
      await loadAll(token);
    } catch (err) {
      setError(err.message || err.response?.data?.error || 'Unable to save configuration.');
    } finally {
      setLoading(false);
    }
  };

  const resetConfig = async () => {
    if (!window.confirm('Reset app configuration to compiled defaults?')) return;
    setLoading(true);
    setError('');
    try {
      const response = await axios.post(`${API_URL}/api/admin/app-config/reset`, {}, { headers: authHeaders(token) });
      setData((current) => ({ ...current, config: enrichConfig(response.data) }));
      toast.success('Configuration reset');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to reset configuration.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePdf = async (useCaseId, lang = 'en') => {
    const key = `${useCaseId}:${lang}`;
    setSavingId(key);
    setError('');
    try {
      const url = lang === 'fr' ? draftUrlsFr[useCaseId] : draftUrls[useCaseId];
      const response = await axios.put(
        `${API_URL}/api/admin/pdf-map/${encodeURIComponent(useCaseId)}`,
        { url: url || '', lang },
        { headers: authHeaders(token) }
      );
      setData((current) => ({ ...current, pdf: response.data }));
      setDraftUrls(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrl || ''])));
      setDraftUrlsFr(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrlFr || ''])));
      toast.success('PDF mapping saved');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to save PDF mapping.');
    } finally {
      setSavingId('');
    }
  };

  const handleResetPdf = async (useCaseId, lang = 'en') => {
    const key = `${useCaseId}:${lang}`;
    setSavingId(key);
    setError('');
    try {
      const response = await axios.post(
        `${API_URL}/api/admin/pdf-map/${encodeURIComponent(useCaseId)}/reset`,
        { lang },
        { headers: authHeaders(token) }
      );
      setData((current) => ({ ...current, pdf: response.data }));
      setDraftUrls(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrl || ''])));
      setDraftUrlsFr(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrlFr || ''])));
      toast.success('PDF mapping reset');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to reset PDF mapping.');
    } finally {
      setSavingId('');
    }
  };

  const handleUploadPdf = async (useCaseId, file, lang = 'en') => {
    if (!file) return;
    const key = `${useCaseId}:${lang}`;
    setUploadingId(key);
    setError('');
    const body = new FormData();
    body.append('pdf', file);
    body.append('lang', lang);
    try {
      const response = await axios.post(
        `${API_URL}/api/admin/pdf-map/${encodeURIComponent(useCaseId)}/upload`,
        body,
        { headers: { ...authHeaders(token), 'Content-Type': 'multipart/form-data' } }
      );
      setData((current) => ({ ...current, pdf: response.data }));
      setDraftUrls(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrl || ''])));
      setDraftUrlsFr(Object.fromEntries((response.data.useCases || []).map((item) => [item.id, item.activeUrlFr || ''])));
      toast.success('PDF uploaded and assigned');
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to upload PDF.');
    } finally {
      setUploadingId('');
    }
  };

  const createAdmin = async (event) => {
    event?.preventDefault();
    setError('');
    try {
      const response = await axios.post(`${API_URL}/api/admin/users`, createUser, { headers: authHeaders(token) });
      setData((current) => ({ ...current, users: response.data.users || [] }));
      setCreateUser({ email: '', name: '', role: 'admin', password: '' });
      toast.success('Admin created');
      await loadAll(token);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to create admin.');
    }
  };

  const saveUser = async (targetUser) => {
    setError('');
    try {
      const response = await axios.put(`${API_URL}/api/admin/users/${targetUser.id}`, targetUser, { headers: authHeaders(token) });
      setData((current) => ({ ...current, users: response.data.users || [] }));
      toast.success('Admin updated');
      await loadAll(token);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to update admin.');
    }
  };

  const setUserPassword = async (event) => {
    event?.preventDefault();
    setError('');
    try {
      await axios.post(`${API_URL}/api/admin/users/password`, passwordDialog, { headers: authHeaders(token) });
      setPasswordDialog({ open: false, email: '', password: '' });
      toast.success('Password updated');
      await loadAll(token);
    } catch (err) {
      setError(err.response?.data?.error || 'Unable to update password.');
    }
  };

  const previewAllocation = async () => {
    setError('');
    try {
      const body = JSON.parse(previewInput);
      const response = await axios.post(`${API_URL}/api/admin/app-config/preview-allocation`, body, { headers: authHeaders(token) });
      setPreviewResult(response.data);
    } catch (err) {
      setError(err.message || err.response?.data?.error || 'Unable to preview allocation.');
    }
  };

  const moveQuestion = (from, to) => {
    if (from === null || to < 0) return;
    updateConfig((current) => {
      const next = enrichConfig(current);
      const list = [...next.survey.questions];
      const [item] = list.splice(from, 1);
      list.splice(to, 0, item);
      next.survey.questions = list;
      return next;
    });
    setSelectedQuestionIndex(to);
  };

  const updateQuestion = (index, updater) => {
    updateConfig((current) => {
      const next = enrichConfig(current);
      const currentQuestion = next.survey.questions[index] || {};
      next.survey.questions[index] = typeof updater === 'function'
        ? updater({ ...currentQuestion })
        : { ...currentQuestion, ...updater };
      return next;
    });
  };

  const addQuestion = () => {
    updateConfig((current) => {
      const next = enrichConfig(current);
      next.survey.questions = [...next.survey.questions, newQuestion()];
      setSelectedQuestionIndex(next.survey.questions.length - 1);
      return next;
    });
  };

  const deleteQuestion = (index) => {
    updateConfig((current) => {
      const next = enrichConfig(current);
      next.survey.questions = next.survey.questions.filter((_, i) => i !== index);
      return next;
    });
    setSelectedQuestionIndex((current) => Math.max(0, current > index ? current - 1 : Math.min(current, questions.length - 2)));
  };

  if (resetToken) {
    return (
      <AuthLayout
        title="Reset admin password"
        subtitle="Choose a new password with at least 10 characters. The reset link expires after a short window."
        footer={<Button variant="text" onClick={() => window.history.replaceState({}, '', '/admin')}>Back to admin login</Button>}
      >
        <Stack spacing={2.5} component="form" onSubmit={handleResetPassword}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="New password"
            name="new-password"
            type="password"
            autoComplete="new-password"
            value={resetPassword}
            onChange={(e) => setResetPassword(e.target.value)}
            sx={compactInputSx}
            fullWidth
          />
          <Button type="submit" variant="contained" size="large" startIcon={<Password />} disabled={resetPassword.length < 10}>
            Reset password
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  if (!token || !data.config) {
    return (
      <AuthLayout
        title="Admin login"
        subtitle="Sign in to manage the live patient survey, PDF delivery, clinical allocation rules, and admin audit trail."
        footer={
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} justifyContent="space-between">
              <Button startIcon={<Email />} variant="text" onClick={() => setShowForgot((value) => !value)}>
                {showForgot ? 'Hide reset form' : 'Forgot password?'}
              </Button>
              <Button startIcon={<Key />} variant="text" onClick={() => setShowSetup((value) => !value)}>
                {showSetup ? 'Hide first admin setup' : 'First admin setup'}
              </Button>
            </Stack>

            {showForgot && (
              <Paper sx={{ ...adminPanelSx, p: 2.5, bgcolor: '#fff' }}>
                <Stack spacing={1.5} component="form" onSubmit={handleForgot}>
                  <SectionHeader icon={<Email fontSize="small" />} title="Password reset" subtitle="A reset link will be sent only if the email belongs to an active admin." />
                  <TextField label="Admin email" name="reset-email" type="email" autoComplete="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} sx={compactInputSx} fullWidth />
                  <Box><Button type="submit" variant="outlined" disabled={!forgotEmail}>Send reset link</Button></Box>
                </Stack>
              </Paper>
            )}

            {showSetup && (
              <Paper sx={{ ...adminPanelSx, p: 2.5, bgcolor: '#fff' }}>
                <Stack spacing={1.5} component="form" onSubmit={handleBootstrap}>
                  <SectionHeader icon={<AdminPanelSettings fontSize="small" />} title="First admin setup" subtitle="Use the legacy token once to create the primary super admin." />
                  <TextField label="Legacy admin token" name="legacy-admin-token" type="password" autoComplete="one-time-code" value={bootstrap.legacyToken} onChange={(e) => setBootstrap({ ...bootstrap, legacyToken: e.target.value })} sx={compactInputSx} fullWidth />
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                    <TextField label="Email" name="bootstrap-email" type="email" autoComplete="username" value={bootstrap.email} onChange={(e) => setBootstrap({ ...bootstrap, email: e.target.value })} sx={compactInputSx} fullWidth />
                    <TextField label="Name" name="bootstrap-name" autoComplete="name" value={bootstrap.name} onChange={(e) => setBootstrap({ ...bootstrap, name: e.target.value })} sx={compactInputSx} fullWidth />
                  </Stack>
                  <TextField label="Password" name="bootstrap-new-password" type="password" autoComplete="new-password" value={bootstrap.password} onChange={(e) => setBootstrap({ ...bootstrap, password: e.target.value })} sx={compactInputSx} fullWidth />
                  <Box><Button type="submit" variant="outlined" disabled={!bootstrap.legacyToken || !bootstrap.email || bootstrap.password.length < 10}>Create primary admin</Button></Box>
                </Stack>
              </Paper>
            )}
          </Stack>
        }
      >
        <Stack spacing={2.5} component="form" onSubmit={handleLogin}>
          <Paper sx={{ ...adminPanelSx, p: 2.5, bgcolor: '#fff' }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Avatar sx={{ bgcolor: adminColors.mint, color: adminColors.forest }}><Lock /></Avatar>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 900, color: adminColors.ink }}>Secure sign in</Typography>
                <Typography variant="body2" color="text.secondary">Use your admin email and password.</Typography>
              </Box>
            </Stack>
          </Paper>
          {error && <Alert severity="error">{error}</Alert>}
          {loading && token && !data.config && <LinearProgress />}
          <TextField label="Email" name="username" type="email" autoComplete="username" value={login.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} sx={compactInputSx} fullWidth />
          <TextField label="Password" name="current-password" type="password" autoComplete="current-password" value={login.password} onChange={(e) => setLogin({ ...login, password: e.target.value })} sx={compactInputSx} fullWidth />
          <Button type="submit" variant="contained" size="large" disabled={loading || !login.email || !login.password}>
            {loading ? <CircularProgress size={22} color="inherit" /> : 'Log in to admin console'}
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  return (
    <Box sx={{ width: { xs: 'calc(100vw - 48px)', md: 'min(1480px, calc(100vw - 48px))' }, mx: 'auto', pb: 4 }}>
      <Stack spacing={2.5}>
        <Paper
          sx={{
            borderRadius: 1,
            overflow: 'hidden',
            bgcolor: adminColors.forest,
            color: '#fff',
            boxShadow: '0 22px 60px rgba(16, 35, 31, 0.24)'
          }}
        >
          <Stack spacing={2.5} sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction={{ xs: 'column', lg: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', lg: 'center' }} spacing={2}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Avatar sx={{ bgcolor: 'rgba(255,255,255,0.14)', color: '#fff', width: 48, height: 48 }}>
                  <ManageAccounts />
                </Avatar>
                <Box>
                  <Typography variant="h4" sx={{ color: '#fff', fontWeight: 900 }}>CONNECT Admin Console</Typography>
                  <Typography variant="body2" sx={{ color: 'rgba(255,255,255,0.74)' }}>
                    {user?.email} - {user?.role} - live clinical content control
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Chip icon={<Security sx={{ color: '#fff !important' }} />} label={config.medicalLogic.mode === 'custom_rules' ? 'Custom medical logic' : 'Compiled medical logic'} sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,0.14)', fontWeight: 700 }} />
                <Button startIcon={<Refresh />} variant="contained" onClick={() => loadAll(token)} disabled={loading} sx={{ bgcolor: '#fff', color: adminColors.forest, '&:hover': { bgcolor: adminColors.mint } }}>Refresh</Button>
                <Button variant="outlined" onClick={clearSession} sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.48)' }}>Log out</Button>
              </Stack>
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <AdminMetric icon={<FactCheck />} value={config.survey?.questions?.length || 0} label="Questions" caption="Editable survey fields" />
              <AdminMetric icon={<AssignmentTurnedIn />} value={submissionSummary.total || 0} label="Submissions" caption={`${submissionSummary.today || 0} today`} />
              <AdminMetric icon={<Rule />} value={config.medicalLogic.rules.length} label="Medical rules" caption={config.medicalLogic.mode === 'custom_rules' ? 'Custom mode active' : 'Compiled mode active'} />
              <AdminMetric icon={<CloudUpload />} value={useCases.filter((item) => item.custom).length} label="Custom PDFs" caption={`${useCases.length} mapped use cases`} />
              <AdminMetric icon={<Favorite />} value={donationSummary.clicked?.events || 0} label="Donation clicks" caption="Tracked after package delivery" />
              <AdminMetric icon={<Group />} value={users.length} label="Admins" caption="Managed accounts" />
            </Stack>
          </Stack>
        </Paper>

        {error && <Alert severity="error">{error}</Alert>}
        {loading && <LinearProgress sx={{ borderRadius: 1 }} />}

        <Paper sx={{ ...adminPanelSx, p: 1, bgcolor: '#fff' }}>
          <Tabs
            value={tab}
            onChange={(_, value) => setTab(value)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              '& .MuiTab-root': { minHeight: 48, fontWeight: 800, textTransform: 'none' },
              '& .Mui-selected': { color: `${adminColors.forest} !important` },
              '& .MuiTabs-indicator': { height: 3, borderRadius: 1, bgcolor: adminColors.teal }
            }}
          >
            <Tab value="overview" icon={<AssignmentTurnedIn fontSize="small" />} iconPosition="start" label="Overview" />
            <Tab value="results" icon={<AssignmentTurnedIn fontSize="small" />} iconPosition="start" label="Results" />
            <Tab value="questions" icon={<FactCheck fontSize="small" />} iconPosition="start" label="Questions" />
            <Tab value="logic" icon={<Rule fontSize="small" />} iconPosition="start" label="Medical Logic" />
            <Tab value="pdfs" icon={<CloudUpload fontSize="small" />} iconPosition="start" label="PDFs" />
            <Tab value="donations" icon={<Favorite fontSize="small" />} iconPosition="start" label="Donations" />
            <Tab value="admins" icon={<Group fontSize="small" />} iconPosition="start" label="Admins" />
            <Tab value="logs" icon={<History fontSize="small" />} iconPosition="start" label="Logs" />
            <Tab value="settings" icon={<Settings fontSize="small" />} iconPosition="start" label="Settings" />
          </Tabs>
        </Paper>

      {tab === 'overview' && (
        <Stack spacing={2}>
          <Alert severity="warning" sx={{ borderRadius: 1 }}>Clinical rule changes affect patient-facing information packages. Use preview, audit logs, and a second reviewer process before switching medical logic to custom rules.</Alert>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <Paper sx={{ ...adminPanelSx, p: 2.5, flex: 1 }}>
              <SectionHeader icon={<Tune fontSize="small" />} title="Current operating mode" subtitle={config.medicalLogic.mode === 'custom_rules' ? 'Custom admin rules are eligible to route PDFs.' : 'Compiled, tested allocation logic is active.'} />
            </Paper>
            <Paper sx={{ ...adminPanelSx, p: 2.5, flex: 1 }}>
              <SectionHeader icon={<History fontSize="small" />} title="Recent activity" subtitle={`${logs.length} audit events loaded for quick review.`} />
            </Paper>
          </Stack>
        </Stack>
      )}

      {tab === 'results' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader
              icon={<AssignmentTurnedIn fontSize="small" />}
              title="Survey Results"
              subtitle="BigQuery-backed submission trends, stage mix, package delivery, and recent response audit."
            />
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <AdminMetric icon={<AssignmentTurnedIn />} value={submissionSummary.total || 0} label="Total submissions" caption={`${submissionSummary.today || 0} submitted today`} />
              <AdminMetric icon={<Email />} value={submissionSummary.people || 0} label="Unique emails" caption="Distinct email addresses" />
              <AdminMetric icon={<Rule />} value={submissionSummary.byPackage?.length || 0} label="Packages delivered" caption="Distinct package IDs" />
            </Stack>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2 }}>
              <Paper sx={{ p: 2, borderRadius: 1, border: `1px solid ${adminColors.line}` }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>Stage distribution</Typography>
                <BarList items={submissionSummary.byStage || []} labelKey="stage" />
              </Paper>
              <Paper sx={{ p: 2, borderRadius: 1, border: `1px solid ${adminColors.line}` }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>PDF package delivery</Typography>
                <BarList items={submissionSummary.byPackage || []} labelKey="packageId" />
              </Paper>
            </Box>
            <Paper sx={{ p: 2, borderRadius: 1, border: `1px solid ${adminColors.line}` }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 900, mb: 1 }}>Language mix</Typography>
              <BarList items={submissionSummary.byLanguage || []} labelKey="language" />
            </Paper>
            <TableContainer>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow><TableCell>Time</TableCell><TableCell>Email</TableCell><TableCell>Stage</TableCell><TableCell>Packages</TableCell><TableCell>PDF</TableCell><TableCell>Location</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {submissions.map((submission) => (
                    <TableRow key={submission.id} hover>
                      <TableCell>{submission.timestamp ? new Date(submission.timestamp).toLocaleString() : ''}</TableCell>
                      <TableCell>{submission.email || '-'}</TableCell>
                      <TableCell>{submission.selectedStage || submission.calculatedStage || '-'}</TableCell>
                      <TableCell>{(submission.packages || []).map((pkg) => <Chip key={pkg} size="small" label={pkg} sx={{ mr: 0.5, mb: 0.5 }} />)}</TableCell>
                      <TableCell>{submission.pdfUrl ? <Button size="small" href={submission.pdfUrl} target="_blank" rel="noreferrer" endIcon={<OpenInNew fontSize="small" />}>PDF</Button> : '-'}</TableCell>
                      <TableCell>{[submission.province, submission.country].filter(Boolean).join(', ') || '-'}</TableCell>
                    </TableRow>
                  ))}
                  {!submissions.length && (
                    <TableRow><TableCell colSpan={6}><Alert severity="info">No submissions found in BigQuery yet.</Alert></TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        </Paper>
      )}

      {tab === 'questions' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader
              icon={<FactCheck fontSize="small" />}
              title="Question Builder"
              subtitle="Build the patient survey visually. Click a question in the preview, edit it on the right, and see branching rules directly on the canvas."
              action={(
                <Stack direction="row" spacing={1}>
                <Button startIcon={<Add />} onClick={addQuestion}>Add question</Button>
                <Button startIcon={<Save />} variant="contained" onClick={saveConfig}>Save configuration</Button>
              </Stack>
              )}
            />
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: 'minmax(0, 1.45fr) 480px' }, gap: 2.5, alignItems: 'start' }}>
              <Box sx={{ border: `1px solid ${adminColors.line}`, borderRadius: 1, bgcolor: adminColors.soft, p: 2 }}>
                <Stack spacing={1.5}>
                  <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={1}>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 900, color: adminColors.ink }}>Survey preview</Typography>
                      <Typography variant="body2" color="text.secondary">This canvas mirrors the patient-facing question flow. Conditional questions are visibly marked.</Typography>
                    </Box>
                    <Chip label={`${questions.length} questions`} color="primary" variant="outlined" sx={{ alignSelf: { xs: 'flex-start', md: 'center' } }} />
                  </Stack>
                  {!questions.length && (
                    <Alert severity="info" sx={{ borderRadius: 1 }}>No questions yet. Add a question to start building the survey.</Alert>
                  )}
                  {questions.map((question, index) => (
                    <SurveyPreviewCard
                      key={`${question.id}-${index}`}
                      question={question}
                      index={index}
                      selected={index === safeSelectedQuestionIndex}
                      onSelect={() => setSelectedQuestionIndex(index)}
                      onDragStart={() => setDragIndex(index)}
                      onDrop={() => moveQuestion(dragIndex, index)}
                    />
                  ))}
                </Stack>
              </Box>

              <Box sx={{ border: `1px solid ${adminColors.line}`, borderRadius: 1, bgcolor: '#fff', p: 2, position: { xl: 'sticky' }, top: { xl: 16 } }}>
                {selectedQuestion ? (
                  <Stack spacing={2}>
                    <SectionHeader
                      icon={<Tune fontSize="small" />}
                      title="Selected question settings"
                      subtitle={`Editing Question ${safeSelectedQuestionIndex + 1}: ${selectedQuestion.id || 'missing key'}`}
                      action={<Button color="error" startIcon={<Delete />} onClick={() => deleteQuestion(safeSelectedQuestionIndex)}>Delete</Button>}
                    />

                    <Box sx={{ border: `1px solid ${adminColors.line}`, borderRadius: 1, p: 1.5, bgcolor: adminColors.soft }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900, color: adminColors.ink, mb: 1 }}>Live patient preview</Typography>
                      <Typography sx={{ fontWeight: 800, color: adminColors.ink, mb: 1 }}>{selectedQuestion.title || 'Untitled question'}{selectedQuestion.required ? ' *' : ''}</Typography>
                      <PreviewAnswer question={selectedQuestion} />
                    </Box>

                    <Stack spacing={1.25}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900, color: adminColors.ink }}>Question wording</Typography>
                      <TextField
                        size="small"
                        label="Internal key"
                        helperText="Used by allocation logic, reporting, and branch rules"
                        value={selectedQuestion.id}
                        onChange={(e) => updateQuestion(safeSelectedQuestionIndex, { id: e.target.value })}
                        sx={compactInputSx}
                        fullWidth
                      />
                      <TextField
                        size="small"
                        label="Patient-facing question"
                        helperText="Type the exact wording the patient should see"
                        value={selectedQuestion.title}
                        onChange={(e) => updateQuestion(safeSelectedQuestionIndex, { title: e.target.value })}
                        multiline
                        minRows={2}
                        sx={compactInputSx}
                        fullWidth
                      />
                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <FormControl size="small" sx={{ flex: 1 }}>
                          <InputLabel>Answer type</InputLabel>
                          <Select
                            label="Answer type"
                            value={selectedQuestion.type}
                            onChange={(e) => updateQuestion(safeSelectedQuestionIndex, { type: e.target.value })}
                          >
                            {questionTypes.map((type) => <MenuItem key={type} value={type}>{typeLabel(type)}</MenuItem>)}
                          </Select>
                        </FormControl>
                        <FormControlLabel
                          control={<Checkbox checked={!!selectedQuestion.required} onChange={(e) => updateQuestion(safeSelectedQuestionIndex, { required: e.target.checked })} />}
                          label="Required"
                        />
                      </Stack>
                    </Stack>

                    <Divider />

                    <Stack spacing={1.25}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 900, color: adminColors.ink }}>Answer choices</Typography>
                      {supportsOptions(selectedQuestion.type) ? (
                        <>
                          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                            {optionItems(selectedQuestion).map((option) => <Chip key={option} label={option} size="small" />)}
                            {!optionItems(selectedQuestion).length && <Chip label="No choices yet" size="small" color="warning" variant="outlined" />}
                          </Stack>
                          <TextField
                            size="small"
                            label="Choices, one per line"
                            value={selectedQuestion.optionsText || ''}
                            onChange={(e) => updateQuestion(safeSelectedQuestionIndex, { optionsText: e.target.value })}
                            multiline
                            minRows={4}
                            sx={compactInputSx}
                            fullWidth
                          />
                        </>
                      ) : (
                        <Alert severity="info" sx={{ borderRadius: 1 }}>{typeLabel(selectedQuestion.type)} questions collect typed input and do not need choices.</Alert>
                      )}
                    </Stack>

                    <Divider />

                    <Stack spacing={1.25}>
                      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" spacing={1}>
                        <Box>
                          <Typography variant="subtitle2" sx={{ fontWeight: 900, color: adminColors.ink }}>Condition based branching</Typography>
                          <Typography variant="body2" color="text.secondary">{conditionSummary(selectedQuestion)}</Typography>
                        </Box>
                        <Chip label={selectedQuestion.visibleIf?.field ? 'Conditional' : 'Always visible'} color={selectedQuestion.visibleIf?.field ? 'warning' : 'success'} variant="outlined" size="small" sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }} />
                      </Stack>

                      {selectedQuestion.visibleIf?.field && (
                        <Alert severity="warning" sx={{ borderRadius: 1 }}>
                          This question appears only when: {conditionSummary(selectedQuestion).replace('Visible when ', '')}
                        </Alert>
                      )}

                      <FormControl size="small" fullWidth>
                        <InputLabel>Show this question after answer to</InputLabel>
                        <Select
                          label="Show this question after answer to"
                          value={selectedQuestion.visibleIf?.field || ''}
                          onChange={(e) => updateQuestion(safeSelectedQuestionIndex, (item) => {
                            if (!e.target.value) {
                              delete item.visibleIf;
                              return item;
                            }
                            item.visibleIf = { ...(item.visibleIf || {}), field: e.target.value, operator: item.visibleIf?.operator || 'equals' };
                            return item;
                          })}
                        >
                          <MenuItem value="">No condition - always visible</MenuItem>
                          {questions
                            .filter((candidate, candidateIndex) => candidateIndex !== safeSelectedQuestionIndex)
                            .map((candidate, candidateIndex) => (
                              <MenuItem key={`${candidate.id}-${candidateIndex}`} value={candidate.id}>
                                {candidate.id} - {candidate.title}
                              </MenuItem>
                            ))}
                        </Select>
                      </FormControl>

                      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <FormControl size="small" sx={{ minWidth: 180, flex: 0.45 }}>
                          <InputLabel>Condition</InputLabel>
                          <Select
                            label="Condition"
                            value={selectedQuestion.visibleIf?.operator || 'equals'}
                            disabled={!selectedQuestion.visibleIf?.field}
                            onChange={(e) => updateQuestion(safeSelectedQuestionIndex, (item) => {
                              item.visibleIf = { ...(item.visibleIf || {}), operator: e.target.value };
                              return item;
                            })}
                          >
                            {operators.map((operator) => <MenuItem key={operator} value={operator}>{operatorLabel(operator)}</MenuItem>)}
                          </Select>
                        </FormControl>
                        <TextField
                          size="small"
                          label="Answer value that reveals this question"
                          value={Array.isArray(selectedQuestion.visibleIf?.value) ? selectedQuestion.visibleIf.value.join(', ') : selectedQuestion.visibleIf?.value || ''}
                          disabled={!selectedQuestion.visibleIf?.field || ['truthy', 'any'].includes(selectedQuestion.visibleIf?.operator)}
                          onChange={(e) => updateQuestion(safeSelectedQuestionIndex, (item) => {
                            item.visibleIf = { ...(item.visibleIf || {}), value: e.target.value };
                            return item;
                          })}
                          sx={{ ...compactInputSx, flex: 1 }}
                        />
                      </Stack>

                      {!!selectedBranchOptions.length && selectedQuestion.visibleIf?.field && (
                        <Box>
                          <Typography variant="caption" sx={{ fontWeight: 800, color: adminColors.ink }}>Available answers from {selectedBranchSource?.id}</Typography>
                          <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap" sx={{ mt: 0.75 }}>
                            {selectedBranchOptions.map((option) => (
                              <Chip
                                key={option}
                                label={option}
                                size="small"
                                onClick={() => updateQuestion(safeSelectedQuestionIndex, (item) => {
                                  item.visibleIf = { ...(item.visibleIf || {}), value: option };
                                  return item;
                                })}
                              />
                            ))}
                          </Stack>
                        </Box>
                      )}
                    </Stack>
                  </Stack>
                ) : (
                  <Alert severity="info" sx={{ borderRadius: 1 }}>Select or add a question to edit it.</Alert>
                )}
              </Box>
            </Box>
            <Stack spacing={1.5} sx={{ display: 'none' }}>
              {config.survey.questions.map((question, index) => {
                const options = optionItems(question);
                const hasCondition = !!question.visibleIf?.field;
                return (
                  <Box
                    key={`${question.id}-${index}`}
                    draggable
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => moveQuestion(dragIndex, index)}
                    sx={{
                      border: `1px solid ${adminColors.line}`,
                      borderRadius: 1,
                      bgcolor: '#fff',
                      overflow: 'hidden'
                    }}
                  >
                    <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2} sx={{ p: 2 }} alignItems={{ xs: 'stretch', lg: 'flex-start' }}>
                      <Stack direction={{ xs: 'row', lg: 'column' }} spacing={1} alignItems="center" sx={{ minWidth: { lg: 88 } }}>
                        <Tooltip title="Drag to reorder">
                          <IconButton size="small" sx={{ cursor: 'grab', color: adminColors.teal }}>
                            <DragIndicator />
                          </IconButton>
                        </Tooltip>
                        <Chip label={`Question ${index + 1}`} color="primary" size="small" sx={{ fontWeight: 800 }} />
                        <Chip label={question.required ? 'Required' : 'Optional'} size="small" variant={question.required ? 'filled' : 'outlined'} color={question.required ? 'secondary' : 'default'} />
                      </Stack>

                      <Stack spacing={1.5} sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                          <TextField
                            size="small"
                            label="Internal key"
                            helperText="Stored answer field used by logic and branching"
                            value={question.id}
                            onChange={(e) => updateQuestion(index, { id: e.target.value })}
                            sx={{ ...compactInputSx, flex: { md: 0.36 } }}
                          />
                          <TextField
                            size="small"
                            label="Patient-facing question"
                            helperText="This is the wording the patient sees"
                            value={question.title}
                            onChange={(e) => updateQuestion(index, { title: e.target.value })}
                            sx={{ ...compactInputSx, flex: 1 }}
                          />
                        </Stack>

                        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
                          <FormControl size="small" sx={{ flex: { md: 0.28 }, minWidth: 190 }}>
                            <InputLabel>Answer type</InputLabel>
                            <Select
                              label="Answer type"
                              value={question.type}
                              onChange={(e) => updateQuestion(index, { type: e.target.value })}
                            >
                              {questionTypes.map((type) => <MenuItem key={type} value={type}>{typeLabel(type)}</MenuItem>)}
                            </Select>
                          </FormControl>
                          <FormControlLabel
                            sx={{ minWidth: 180 }}
                            control={<Checkbox checked={!!question.required} onChange={(e) => updateQuestion(index, { required: e.target.checked })} />}
                            label="Required field"
                          />
                          <Chip
                            label={`${typeLabel(question.type)}${supportsOptions(question.type) ? ` - ${options.length} choices` : ''}`}
                            variant="outlined"
                            sx={{ alignSelf: { xs: 'flex-start', md: 'center' } }}
                          />
                        </Stack>

                        {supportsOptions(question.type) ? (
                          <Stack spacing={1}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 800, color: adminColors.ink }}>Answer choices</Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap flexWrap="wrap">
                              {options.slice(0, 12).map((option) => <Chip key={option} label={option} size="small" />)}
                              {options.length > 12 && <Chip label={`+${options.length - 12} more`} size="small" variant="outlined" />}
                              {!options.length && <Chip label="No choices yet" size="small" color="warning" variant="outlined" />}
                            </Stack>
                            <TextField
                              size="small"
                              multiline
                              minRows={Math.min(6, Math.max(3, options.length))}
                              label="Edit answer choices, one per line"
                              value={question.optionsText || ''}
                              onChange={(e) => updateQuestion(index, { optionsText: e.target.value })}
                              sx={compactInputSx}
                              fullWidth
                            />
                          </Stack>
                        ) : (
                          <Alert severity="info" sx={{ borderRadius: 1 }}>
                            {typeLabel(question.type)} questions collect typed input, so no answer choices are needed.
                          </Alert>
                        )}

                        <Box sx={{ border: `1px solid ${adminColors.line}`, borderRadius: 1, p: 1.5, bgcolor: adminColors.soft }}>
                          <Stack spacing={1.25}>
                            <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" spacing={1}>
                              <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: adminColors.ink }}>Branching / visibility</Typography>
                                <Typography variant="body2" color="text.secondary">{conditionSummary(question)}</Typography>
                              </Box>
                              <Chip label={hasCondition ? 'Conditional' : 'Always visible'} size="small" color={hasCondition ? 'warning' : 'success'} variant="outlined" sx={{ alignSelf: { xs: 'flex-start', md: 'center' } }} />
                            </Stack>
                            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.25}>
                              <FormControl size="small" sx={{ minWidth: 220, flex: 1 }}>
                                <InputLabel>Show after answer to</InputLabel>
                                <Select
                                  label="Show after answer to"
                                  value={question.visibleIf?.field || ''}
                                  onChange={(e) => updateQuestion(index, (item) => {
                                    if (!e.target.value) {
                                      delete item.visibleIf;
                                      return item;
                                    }
                                    item.visibleIf = { ...(item.visibleIf || {}), field: e.target.value, operator: item.visibleIf?.operator || 'equals' };
                                    return item;
                                  })}
                                >
                                  <MenuItem value="">No condition - always visible</MenuItem>
                                  {config.survey.questions
                                    .filter((candidate, candidateIndex) => candidateIndex !== index)
                                    .map((candidate, candidateIndex) => (
                                      <MenuItem key={`${candidate.id}-${candidateIndex}`} value={candidate.id}>
                                        {candidate.id} - {candidate.title}
                                      </MenuItem>
                                    ))}
                                </Select>
                              </FormControl>
                              <FormControl size="small" sx={{ minWidth: 190 }}>
                                <InputLabel>Condition</InputLabel>
                                <Select
                                  label="Condition"
                                  value={question.visibleIf?.operator || 'equals'}
                                  disabled={!hasCondition}
                                  onChange={(e) => updateQuestion(index, (item) => {
                                    item.visibleIf = { ...(item.visibleIf || {}), operator: e.target.value };
                                    return item;
                                  })}
                                >
                                  {operators.map((operator) => <MenuItem key={operator} value={operator}>{operatorLabel(operator)}</MenuItem>)}
                                </Select>
                              </FormControl>
                              <TextField
                                size="small"
                                label="Answer value"
                                helperText="Use comma-separated values for one-of conditions"
                                value={Array.isArray(question.visibleIf?.value) ? question.visibleIf.value.join(', ') : question.visibleIf?.value || ''}
                                disabled={!hasCondition || ['truthy', 'any'].includes(question.visibleIf?.operator)}
                                onChange={(e) => updateQuestion(index, (item) => {
                                  item.visibleIf = { ...(item.visibleIf || {}), value: e.target.value };
                                  return item;
                                })}
                                sx={{ ...compactInputSx, flex: 1 }}
                              />
                            </Stack>
                          </Stack>
                        </Box>
                      </Stack>

                      <Tooltip title="Delete question">
                        <IconButton color="error" onClick={() => updateConfig((current) => {
                          const next = enrichConfig(current);
                          next.survey.questions = next.survey.questions.filter((_, i) => i !== index);
                          return next;
                        })}>
                          <Delete />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Box>
                );
              })}
            </Stack>
          </Stack>
        </Paper>
      )}

      {tab === 'logic' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader
              icon={<Rule fontSize="small" />}
              title="Medical Logic"
              subtitle="Control how answers resolve to package IDs and PDF delivery keys. Keep compiled mode unless reviewed custom logic is ready."
            />
            <Alert severity="info">Default mode uses the compiled, tested clinical allocator. Custom rules run top-to-bottom and may replace compiled allocation.</Alert>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <FormControl sx={{ minWidth: 220 }}>
                <InputLabel>Mode</InputLabel>
                <Select label="Mode" value={config.medicalLogic.mode} onChange={(e) => updateConfig((current) => {
                  const next = enrichConfig(current); next.medicalLogic.mode = e.target.value; return next;
                })}>
                  <MenuItem value="compiled">Compiled rules</MenuItem>
                  <MenuItem value="custom_rules">Custom admin rules</MenuItem>
                </Select>
              </FormControl>
              <FormControl sx={{ minWidth: 180 }}>
                <InputLabel>Strategy</InputLabel>
                <Select label="Strategy" value={config.medicalLogic.strategy || 'first_match'} onChange={(e) => updateConfig((current) => {
                  const next = enrichConfig(current); next.medicalLogic.strategy = e.target.value; return next;
                })}>
                  <MenuItem value="first_match">First match</MenuItem>
                  <MenuItem value="collect_all">Collect all</MenuItem>
                </Select>
              </FormControl>
              <FormControlLabel control={<Checkbox checked={config.medicalLogic.fallbackToCompiled !== false} onChange={(e) => updateConfig((current) => {
                const next = enrichConfig(current); next.medicalLogic.fallbackToCompiled = e.target.checked; return next;
              })} />} label="Fallback to compiled rules if no custom rule matches" />
              <Button variant="contained" startIcon={<Save />} onClick={saveConfig}>Save logic</Button>
            </Stack>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">Rules</Typography>
              <Button startIcon={<Add />} onClick={() => updateConfig((current) => {
                const next = enrichConfig(current);
                next.medicalLogic.rules = [...next.medicalLogic.rules, newRule(next.medicalLogic.rules.length + 1)];
                return next;
              })}>Add rule</Button>
            </Stack>
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow><TableCell>Rule</TableCell><TableCell>Conditions JSON</TableCell><TableCell>Outputs</TableCell><TableCell>Active</TableCell><TableCell /></TableRow>
                </TableHead>
                <TableBody>
                  {config.medicalLogic.rules.map((rule, index) => (
                    <TableRow key={`${rule.id}-${index}`}>
                      <TableCell sx={{ minWidth: 240 }}>
                        <Stack spacing={1}>
                          <TextField size="small" label="ID" value={rule.id || ''} onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].id = e.target.value; return next;
                          })} />
                          <TextField size="small" label="Title" value={rule.title || ''} onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].title = e.target.value; return next;
                          })} />
                          <TextField size="small" label="Order" type="number" value={rule.order || index + 1} onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].order = Number(e.target.value); return next;
                          })} />
                        </Stack>
                      </TableCell>
                      <TableCell sx={{ minWidth: 360 }}>
                        <TextField
                          fullWidth
                          multiline
                          minRows={6}
                          value={rule.conditionsText || '[]'}
                          onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].conditionsText = e.target.value; return next;
                          })}
                          helperText='Example: [{"field":"Q5","operator":"equals","value":"Stage 2"}]'
                        />
                      </TableCell>
                      <TableCell sx={{ minWidth: 260 }}>
                        <Stack spacing={1}>
                          <TextField size="small" label="Package IDs" value={rule.packageIdsText || ''} onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].packageIdsText = e.target.value; return next;
                          })} />
                          <TextField size="small" label="PDF keys" value={rule.pdfKeysText || ''} onChange={(e) => updateConfig((current) => {
                            const next = enrichConfig(current); next.medicalLogic.rules[index].pdfKeysText = e.target.value; return next;
                          })} />
                        </Stack>
                      </TableCell>
                      <TableCell><Checkbox checked={rule.active !== false} onChange={(e) => updateConfig((current) => {
                        const next = enrichConfig(current); next.medicalLogic.rules[index].active = e.target.checked; return next;
                      })} /></TableCell>
                      <TableCell><IconButton color="error" onClick={() => updateConfig((current) => {
                        const next = enrichConfig(current);
                        next.medicalLogic.rules = next.medicalLogic.rules.filter((_, i) => i !== index);
                        return next;
                      })}><Delete /></IconButton></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            <Stack spacing={1}>
              <Typography variant="h6">Preview allocation</Typography>
              <TextField multiline minRows={5} value={previewInput} onChange={(e) => setPreviewInput(e.target.value)} />
              <Box><Button variant="outlined" onClick={previewAllocation}>Preview</Button></Box>
              {previewResult && <Alert severity="success"><pre style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{JSON.stringify(previewResult, null, 2)}</pre></Alert>}
            </Stack>
          </Stack>
        </Paper>
      )}

      {tab === 'pdfs' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader
              icon={<CloudUpload fontSize="small" />}
              title="PDF Use Case Library"
              subtitle={`Upload or override the active PDF for each clinical route in ${data.pdf?.bucket || 'the configured bucket'}.`}
            />
            <TextField
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search use cases, stages, URLs"
              fullWidth
              InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }}
            />
            <TableContainer>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow><TableCell>Use case</TableCell><TableCell>Stage</TableCell><TableCell>Active PDF URLs</TableCell><TableCell>Source</TableCell><TableCell align="right">Actions</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {filteredUseCases.map((item) => (
                    <TableRow key={item.id} hover>
                      <TableCell sx={{ minWidth: 260 }}><Typography variant="body2" sx={{ fontWeight: 700 }}>{item.title}</Typography><Typography variant="caption" color="text.secondary">{item.id}</Typography></TableCell>
                      <TableCell><Chip size="small" label={item.stage} /></TableCell>
                      <TableCell sx={{ minWidth: 460 }}>
                        <Stack spacing={1}>
                          <TextField
                            size="small"
                            label="English PDF URL"
                            value={draftUrls[item.id] || ''}
                            onChange={(event) => setDraftUrls((current) => ({ ...current, [item.id]: event.target.value }))}
                            fullWidth
                            InputProps={{ endAdornment: item.activeUrl ? <InputAdornment position="end"><Tooltip title={item.activeUrl}><IconButton href={item.activeUrl} target="_blank" rel="noreferrer" size="small"><OpenInNew fontSize="small" /></IconButton></Tooltip></InputAdornment> : null }}
                            helperText={shortUrl(item.activeUrl)}
                          />
                          <TextField
                            size="small"
                            label="French PDF URL"
                            value={draftUrlsFr[item.id] || ''}
                            onChange={(event) => setDraftUrlsFr((current) => ({ ...current, [item.id]: event.target.value }))}
                            fullWidth
                            InputProps={{ endAdornment: item.activeUrlFr ? <InputAdornment position="end"><Tooltip title={item.activeUrlFr}><IconButton href={item.activeUrlFr} target="_blank" rel="noreferrer" size="small"><OpenInNew fontSize="small" /></IconButton></Tooltip></InputAdornment> : null }}
                            helperText={shortUrl(item.activeUrlFr)}
                          />
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Stack spacing={0.75} alignItems="flex-start">
                          <Chip size="small" color={item.custom ? 'primary' : 'default'} label={`EN: ${item.custom ? item.source : 'default'}`} variant={item.custom ? 'filled' : 'outlined'} />
                          <Chip size="small" color={item.customFr ? 'secondary' : 'default'} label={`FR: ${item.customFr ? item.sourceFr : 'default'}`} variant={item.customFr ? 'filled' : 'outlined'} />
                        </Stack>
                      </TableCell>
                      <TableCell align="right" sx={{ minWidth: 390 }}>
                        <Stack spacing={1} alignItems="flex-end">
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" startIcon={savingId === `${item.id}:en` ? <CircularProgress size={16} /> : <Save />} variant="contained" onClick={() => handleSavePdf(item.id, 'en')} disabled={!!savingId || !!uploadingId || !draftUrls[item.id]}>Save EN</Button>
                            <Button size="small" startIcon={uploadingId === `${item.id}:en` ? <CircularProgress size={16} /> : <UploadFile />} variant="outlined" component="label" disabled={!!savingId || !!uploadingId}>
                              Upload EN
                              <input hidden type="file" accept="application/pdf" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; handleUploadPdf(item.id, file, 'en'); }} />
                            </Button>
                            <Tooltip title="Reset English to default"><span><IconButton onClick={() => handleResetPdf(item.id, 'en')} disabled={!!savingId || !!uploadingId || !item.custom} size="small"><RestartAlt fontSize="small" /></IconButton></span></Tooltip>
                          </Stack>
                          <Stack direction="row" spacing={1} justifyContent="flex-end">
                            <Button size="small" startIcon={savingId === `${item.id}:fr` ? <CircularProgress size={16} /> : <Save />} variant="contained" color="secondary" onClick={() => handleSavePdf(item.id, 'fr')} disabled={!!savingId || !!uploadingId || !draftUrlsFr[item.id]}>Save FR</Button>
                            <Button size="small" startIcon={uploadingId === `${item.id}:fr` ? <CircularProgress size={16} /> : <UploadFile />} variant="outlined" color="secondary" component="label" disabled={!!savingId || !!uploadingId}>
                              Upload FR
                              <input hidden type="file" accept="application/pdf" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; handleUploadPdf(item.id, file, 'fr'); }} />
                            </Button>
                            <Tooltip title="Reset French to default"><span><IconButton onClick={() => handleResetPdf(item.id, 'fr')} disabled={!!savingId || !!uploadingId || !item.customFr} size="small"><RestartAlt fontSize="small" /></IconButton></span></Tooltip>
                          </Stack>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        </Paper>
      )}

      {tab === 'donations' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader
              icon={<Favorite fontSize="small" />}
              title="Donation Analytics"
              subtitle="Track end-of-survey donation prompt views, outbound clicks, and dismissals after package delivery."
            />
            <Alert severity="info" sx={{ borderRadius: 1 }}>
              CONNECT can verify prompt views and donation-link clicks after the information package is available. Completed contributions require an external donation-provider callback or conversion integration.
            </Alert>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <AdminMetric icon={<Favorite />} value={donationSummary.shown?.events || 0} label="Prompt views" caption={`${donationSummary.shown?.people || 0} people`} />
              <AdminMetric icon={<OpenInNew />} value={donationSummary.clicked?.events || 0} label="Donation clicks" caption={`${donationSummary.clickThroughRate || 0}% click-through`} />
              <AdminMetric icon={<History />} value={donationSummary.dismissed?.events || 0} label="Dismissals" caption="Maybe later actions" />
            </Stack>
            <TableContainer>
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow><TableCell>Time</TableCell><TableCell>Email</TableCell><TableCell>Event</TableCell><TableCell>Submission</TableCell><TableCell>Donation URL</TableCell></TableRow>
                </TableHead>
                <TableBody>
                  {donationEvents.map((event) => (
                    <TableRow key={event.id} hover>
                      <TableCell>{event.createdAt ? new Date(event.createdAt).toLocaleString() : ''}</TableCell>
                      <TableCell>{event.email || '-'}</TableCell>
                      <TableCell><Chip size="small" label={event.eventType} color={event.eventType === 'contribution_reported' ? 'success' : event.eventType === 'clicked' ? 'primary' : 'default'} /></TableCell>
                      <TableCell>{event.submissionId || '-'}</TableCell>
                      <TableCell>{event.donationUrl ? <Button size="small" href={event.donationUrl} target="_blank" rel="noreferrer" endIcon={<OpenInNew fontSize="small" />}>Open</Button> : '-'}</TableCell>
                    </TableRow>
                  ))}
                  {!donationEvents.length && (
                    <TableRow><TableCell colSpan={5}><Alert severity="info">No donation events have been recorded yet.</Alert></TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Stack>
        </Paper>
      )}

      {tab === 'admins' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          {!isSuper && <Alert severity="warning">Only super admins can manage admin users.</Alert>}
          {isSuper && (
            <Stack spacing={2}>
              <SectionHeader
                icon={<AdminPanelSettings fontSize="small" />}
                title="Admin Accounts"
                subtitle="Create admins, manage role/status, and rotate passwords when needed."
              />
              <Box component="form" onSubmit={createAdmin} sx={{ p: 2, borderRadius: 1, bgcolor: adminColors.soft, border: `1px solid ${adminColors.line}` }}>
                <Stack spacing={1.5}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Create admin</Typography>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1}>
                <TextField label="Email" name="new-admin-email" type="email" autoComplete="off" value={createUser.email} onChange={(e) => setCreateUser({ ...createUser, email: e.target.value })} />
                <TextField label="Name" name="new-admin-name" autoComplete="off" value={createUser.name} onChange={(e) => setCreateUser({ ...createUser, name: e.target.value })} />
                <Select value={createUser.role} onChange={(e) => setCreateUser({ ...createUser, role: e.target.value })}>
                  <MenuItem value="admin">Admin</MenuItem>
                  <MenuItem value="super_admin">Super admin</MenuItem>
                </Select>
                <TextField label="Temporary password" name="new-admin-password" type="password" autoComplete="new-password" value={createUser.password} onChange={(e) => setCreateUser({ ...createUser, password: e.target.value })} />
                <Button type="submit" variant="contained">Create</Button>
              </Stack>
                </Stack>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead><TableRow><TableCell>Email</TableCell><TableCell>Name</TableCell><TableCell>Role</TableCell><TableCell>Status</TableCell><TableCell>Last login</TableCell><TableCell /></TableRow></TableHead>
                  <TableBody>
                    {users.map((adminUser, index) => (
                      <TableRow key={adminUser.id}>
                        <TableCell>{adminUser.email}</TableCell>
                        <TableCell><TextField size="small" value={adminUser.name || ''} onChange={(e) => setData((current) => {
                          const next = { ...current, users: [...current.users] }; next.users[index] = { ...next.users[index], name: e.target.value }; return next;
                        })} /></TableCell>
                        <TableCell><Select size="small" value={adminUser.role} onChange={(e) => setData((current) => {
                          const next = { ...current, users: [...current.users] }; next.users[index] = { ...next.users[index], role: e.target.value }; return next;
                        })}><MenuItem value="admin">Admin</MenuItem><MenuItem value="super_admin">Super admin</MenuItem></Select></TableCell>
                        <TableCell><Select size="small" value={adminUser.status} onChange={(e) => setData((current) => {
                          const next = { ...current, users: [...current.users] }; next.users[index] = { ...next.users[index], status: e.target.value }; return next;
                        })}><MenuItem value="active">Active</MenuItem><MenuItem value="disabled">Disabled</MenuItem></Select></TableCell>
                        <TableCell>{adminUser.lastLoginAt ? new Date(adminUser.lastLoginAt).toLocaleString() : '-'}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1}>
                            <Button size="small" onClick={() => saveUser(adminUser)}>Save</Button>
                            <Button size="small" onClick={() => setPasswordDialog({ open: true, email: adminUser.email, password: '' })}>Set password</Button>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Stack>
          )}
        </Paper>
      )}

      {tab === 'logs' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader icon={<History fontSize="small" />} title="Audit Logs" subtitle="Recent admin actions across login, configuration, PDF, and user management." />
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow><TableCell>Time</TableCell><TableCell>Actor</TableCell><TableCell>Action</TableCell><TableCell>Target</TableCell><TableCell>Detail</TableCell><TableCell>IP</TableCell></TableRow></TableHead>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}><TableCell>{log.createdAt ? new Date(log.createdAt).toLocaleString() : ''}</TableCell><TableCell>{log.actorEmail}</TableCell><TableCell>{log.action}</TableCell><TableCell>{log.target}</TableCell><TableCell>{log.detail}</TableCell><TableCell>{log.ip}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          </Stack>
        </Paper>
      )}

      {tab === 'settings' && (
        <Paper sx={{ ...adminPanelSx, p: 2.5 }}>
          <Stack spacing={2}>
            <SectionHeader icon={<Settings fontSize="small" />} title="App Settings" subtitle="Control patient-facing guardrails that wrap the survey experience." />
            <FormControlLabel control={<Checkbox checked={config.settings?.requireOtp !== false} onChange={(e) => updateConfig((current) => {
              const next = enrichConfig(current); next.settings.requireOtp = e.target.checked; return next;
            })} />} label="Require OTP on patient survey" />
            <FormControlLabel control={<Checkbox checked={config.settings?.allowReportUpload !== false} onChange={(e) => updateConfig((current) => {
              const next = enrichConfig(current); next.settings.allowReportUpload = e.target.checked; return next;
            })} />} label="Allow report upload" />
            <Divider />
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Donation prompt</Typography>
            <FormControlLabel control={<Checkbox checked={config.settings?.donationPromptEnabled !== false} onChange={(e) => updateConfig((current) => {
              const next = enrichConfig(current); next.settings.donationPromptEnabled = e.target.checked; return next;
            })} />} label="Show donation prompt after each completed submission" />
            <TextField
              label="English donation URL"
              value={config.settings?.donationUrl || 'https://breastcancer.ca/ways-to-give/'}
              onChange={(e) => updateConfig((current) => {
                const next = enrichConfig(current); next.settings.donationUrl = e.target.value; return next;
              })}
              fullWidth
            />
            <TextField
              label="French donation URL"
              value={config.settings?.donationUrlFr || 'https://breastcancer.ca/fr/facons-de-donner/'}
              onChange={(e) => updateConfig((current) => {
                const next = enrichConfig(current); next.settings.donationUrlFr = e.target.value; return next;
              })}
              fullWidth
            />
            <TextField
              label="Prompt title"
              value={config.settings?.donationPromptTitle || ''}
              onChange={(e) => updateConfig((current) => {
                const next = enrichConfig(current); next.settings.donationPromptTitle = e.target.value; return next;
              })}
              fullWidth
            />
            <TextField
              label="Prompt body"
              value={config.settings?.donationPromptBody || ''}
              onChange={(e) => updateConfig((current) => {
                const next = enrichConfig(current); next.settings.donationPromptBody = e.target.value; return next;
              })}
              multiline
              minRows={3}
              fullWidth
            />
            <Stack direction="row" spacing={1}>
              <Button variant="contained" startIcon={<Save />} onClick={saveConfig}>Save settings</Button>
              <Button variant="outlined" color="warning" onClick={resetConfig} disabled={!isSuper}>Reset all app config</Button>
            </Stack>
          </Stack>
        </Paper>
      )}

      <Dialog
        open={passwordDialog.open}
        onClose={() => setPasswordDialog({ open: false, email: '', password: '' })}
        PaperProps={{ component: 'form', onSubmit: setUserPassword }}
      >
        <DialogTitle>Set admin password</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1, minWidth: 360 }}>
            <TextField label="Email" name="set-password-email" type="email" autoComplete="off" value={passwordDialog.email} disabled />
            <TextField label="New password" name="set-admin-new-password" type="password" autoComplete="new-password" value={passwordDialog.password} onChange={(e) => setPasswordDialog({ ...passwordDialog, password: e.target.value })} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPasswordDialog({ open: false, email: '', password: '' })}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={passwordDialog.password.length < 10}>Save</Button>
        </DialogActions>
      </Dialog>
      </Stack>
    </Box>
  );
}

export default AdminDashboard;
