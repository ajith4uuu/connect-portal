import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppBar, Toolbar, Typography, ToggleButtonGroup, ToggleButton,
  Box, Tooltip
} from '@mui/material';
import { Language as LanguageIcon } from '@mui/icons-material';

function Header() {
  const { i18n } = useTranslation();

  const currentLang = (i18n.language || 'en').startsWith('fr') ? 'fr' : 'en';

  return (
    <AppBar position="sticky" sx={{ backgroundColor: '#0e3b33', overflowX: 'hidden' }}>
      <Toolbar sx={{ justifyContent: 'space-between', minHeight: { xs: 80, sm: 96, md: 120 }, gap: { xs: 0.5, sm: 1 }, px: { xs: 1, sm: 3 }, overflow: 'hidden' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, md: 2 }, minWidth: 0, flex: '1 1 auto' }}>
          <Box
            component="img"
            src="/connect-logo.png"
            alt="BCC Logo"
            sx={{ height: { xs: 48, sm: 64, md: 70 }, my: 1, maxWidth: { xs: 190, sm: 300, md: 'none' }, objectFit: 'contain' }}
          />
          <Typography variant="h6" sx={{ display: { xs: 'none', md: 'block' }, fontWeight: 700, letterSpacing: '0.5px', color: '#fff' }}>
            Progress CONNECT
          </Typography>
        </Box>

        <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: { xs: 0.5, sm: 1.25 }, flexShrink: 0 }}>
          <Box sx={{ display: { xs: 'none', sm: 'flex' }, alignItems: 'center', gap: 0.5 }}>
            <LanguageIcon fontSize="small" sx={{ color: '#fff' }} />
            <Typography id="lang-toggle-label" variant="body2" sx={{ color: '#fff', fontWeight: 600 }}>
              Language
            </Typography>
          </Box>
          <ToggleButtonGroup
            exclusive
            value={currentLang}
            onChange={(_, val) => val && i18n.changeLanguage(val)}
            size="small"
            aria-labelledby="lang-toggle-label"
            sx={{
              backgroundColor: 'white',
              borderRadius: '24px',
              border: '1px solid #e0e0e0',
              p: 0.25,
              '& .MuiToggleButton-root': {
                color: '#0e3b33',
                borderRadius: '24px',
                border: 0,
                px: { xs: 0.45, sm: 1.5 },
                py: { xs: 0.4, sm: 0.6 },
                fontSize: { xs: '0.68rem', sm: '0.875rem' },
                textTransform: 'none',
                '&:hover': {
                  backgroundColor: '#f0f0f0'
                },
                '&.Mui-selected': {
                  backgroundColor: '#f8d7e4',
                  color: '#0e3b33',
                  fontWeight: 700
                }
              },
              '& .MuiToggleButtonGroup-grouped': {
                borderRadius: '24px !important'
              },
              '& .MuiToggleButtonGroup-grouped:not(:first-of-type)': {
                marginLeft: 0,
                borderLeft: '1px solid #e0e0e0'
              }
            }}
          >
            <Tooltip title="English (Canada)">
              <ToggleButton value="en" aria-label="English (Canada)">EN (CA)</ToggleButton>
            </Tooltip>
            <Tooltip title="Français (Québec)">
              <ToggleButton value="fr" aria-label="Français (Québec)">FR (QC)</ToggleButton>
            </Tooltip>
          </ToggleButtonGroup>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

export default Header;
