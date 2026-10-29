#!/bin/bash
# Run a Strix (usestrix/strix) autonomous security assessment of the CONNECT portal from Cloud Shell.
# Cloud Shell has Docker and Python 3.12; this laptop does not (Docker Desktop is not running, Python is absent).
#
#   1. Open https://shell.cloud.google.com (project cloudifyai-form-bq-looker)
#   2. Upload this file, then:  bash strix-scan.sh
#
# Strix needs an LLM key. The project already holds one in Secret Manager ("anthropic-api-key");
# it is read into the environment here and never printed.
set -e
pipx install strix-agent >/dev/null 2>&1 || pip install --user strix-agent
export PATH="$HOME/.local/bin:$PATH"
export STRIX_LLM="anthropic/claude-sonnet-5"
export LLM_API_KEY="$(gcloud secrets versions access latest --secret=anthropic-api-key --project=cloudifyai-form-bq-looker)"

# Scope: the two public production services. Keep -n (non-interactive); add --max-iterations to cap cost.
strix -n \
  --target https://connect-frontend-7nemmwnhua-pd.a.run.app \
  --target https://connect-backend-7nemmwnhua-pd.a.run.app \
  --instruction "Black-box assessment of a patient-facing survey portal and its API. In scope: authentication and authorization of /api/admin/*, OTP flow abuse, file upload handling at /api/upload and /api/admin/pdf-map/*/upload, injection in JSON bodies, CORS, security headers, information disclosure. Do NOT send email to real people other than qa+strix@example.com, do not delete or modify admin users or PDFs, and stop before any destructive action." \
  --max-iterations 60

echo "Reports are written under ./strix_runs/<timestamp>/ in Cloud Shell. Download the folder from the Cloud Shell menu."
