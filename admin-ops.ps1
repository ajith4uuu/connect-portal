# CONNECT admin operations (run in Windows PowerShell, gcloud signed in as cloudifyai@progresstracker.ca).
#   powershell -ExecutionPolicy Bypass -File .\admin-ops.ps1
# What it does, in order:
#   1. Uploads the reviewed v2 PDFs to their use cases (EN and FR) through the admin PDF upload API.
#   2. Promotes alext@breastcancerprogress.ca to super_admin.
#   3. Creates shaniah@breastcancerprogress.ca as super_admin with a random password that is never
#      shown, then sends her the password-reset email so she chooses her own.
#   4. Creates a QA admin for ajith4uuu@gmail.com (random password) and sends it the reset email,
#      so the reset flow can be verified end to end from your own inbox.
param(
  [string]$ShaniahEmail = 'shaniah@breastcancerprogress.ca',
  [string]$QaEmail = 'ajith4uuu@gmail.com',
  [string]$Downloads = "$env:USERPROFILE\Downloads"
)
$ErrorActionPreference = 'Stop'
$Api = 'https://connect-backend-7nemmwnhua-pd.a.run.app'
$Token = (gcloud secrets versions access latest --secret=connect-admin-api-token --project=cloudifyai-form-bq-looker | Out-String).Trim()
if (-not $Token) { throw 'Could not read the admin API token from Secret Manager.' }
$H = @{ Authorization = "Bearer $Token"; 'x-admin-user' = 'cloudifyai@progresstracker.ca' }

function Call($Method, $Path, $Body) {
  try { return Invoke-RestMethod -Method $Method -Uri "$Api$Path" -Headers $H -ContentType 'application/json' -Body ($(if ($Body) { $Body | ConvertTo-Json -Compress } else { $null })) }
  catch { $m = $_.ErrorDetails.Message; if (-not $m) { $m = $_.Exception.Message }; return @{ error = $m } }
}
function RandomPassword { -join ((48..57 + 65..90 + 97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ }) }

Write-Host "`n== 1) PDF uploads ==" -ForegroundColor Cyan
$uploads = @(
  @{ key = 'v2_stage2_her2';      lang = 'en'; file = 'Stage II Breast Cancer_her2_v2_valid.pdf' },
  @{ key = 'v2_stage2_erpr';      lang = 'en'; file = 'Stage2 Breast Cancer_erpr_v2_valid.pdf' },
  @{ key = 'v2_stage2_erpr_her2'; lang = 'en'; file = 'Stage2 Breast Cancer_erpr_her2_v2_valid.pdf' },
  @{ key = 'v2_stage2_brca';      lang = 'en'; file = 'Stage II Breast Cancer_brca_v2_valid.pdf' },
  @{ key = 'v2_stage4_core_tnbc'; lang = 'en'; file = 'StageIV_BreastCancer_core and TNBC_info_V2_valid.pdf' },
  @{ key = 'v2_stage1';           lang = 'fr'; file = 'Stage I Breast Cancer core info v2_French.pdf' },
  @{ key = 'v2_stage4_lobular';   lang = 'fr'; file = 'Stage IV ILC Breast Cancer_v2_FR.pdf' }
)
foreach ($u in $uploads) {
  $p = Join-Path $Downloads $u.file
  if (-not (Test-Path $p)) { Write-Host "MISSING  $($u.key) [$($u.lang)]  $($u.file)" -ForegroundColor Yellow; continue }
  $out = & curl.exe -s -H "Authorization: Bearer $Token" -H "x-admin-user: cloudifyai@progresstracker.ca" -F "pdf=@$p;type=application/pdf" -F "lang=$($u.lang)" "$Api/api/admin/pdf-map/$($u.key)/upload"
  $short = if ($out.Length -gt 220) { $out.Substring(0, 220) + '...' } else { $out }
  Write-Host "$($u.key) [$($u.lang)] <- $($u.file)`n   $short"
}

Write-Host "`n== 2) Promote Alex to super_admin ==" -ForegroundColor Cyan
$users = (Call 'GET' '/api/admin/users').users
$alex = $users | Where-Object { $_.email -eq 'alext@breastcancerprogress.ca' }
if ($alex) { (Call 'PUT' "/api/admin/users/$($alex.id)" @{ role = 'super_admin'; name = $alex.name; status = 'active' }).users | Where-Object { $_.email -eq $alex.email } | Select-Object email, role, status | Format-Table -AutoSize | Out-String | Write-Host }
else { Write-Host 'alext not found' -ForegroundColor Yellow }

Write-Host "== 3) Create Shaniah as super_admin + reset email ==" -ForegroundColor Cyan
$r = Call 'POST' '/api/admin/users' @{ email = $ShaniahEmail; password = (RandomPassword); name = 'Shaniah'; role = 'super_admin' }
if ($r.user) { $r.user | Select-Object email, role, status | Format-Table -AutoSize | Out-String | Write-Host } else { Write-Host ($r | ConvertTo-Json -Compress) }
Write-Host ("reset email -> " + ((Call 'POST' '/api/admin/auth/forgot-password' @{ email = $ShaniahEmail }) | ConvertTo-Json -Compress))

Write-Host "`n== 4) QA admin for the reset-flow test + reset email ==" -ForegroundColor Cyan
$q = Call 'POST' '/api/admin/users' @{ email = $QaEmail; password = (RandomPassword); name = 'QA (reset test)'; role = 'admin' }
if ($q.user) { $q.user | Select-Object email, role, status | Format-Table -AutoSize | Out-String | Write-Host } else { Write-Host ($q | ConvertTo-Json -Compress) }
Write-Host ("reset email -> " + ((Call 'POST' '/api/admin/auth/forgot-password' @{ email = $QaEmail }) | ConvertTo-Json -Compress))

Write-Host "`n== Current admins ==" -ForegroundColor Cyan
(Call 'GET' '/api/admin/users').users | Select-Object email, role, status | Format-Table -AutoSize | Out-String | Write-Host
