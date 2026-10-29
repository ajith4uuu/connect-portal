# Run in Windows PowerShell (gcloud already authenticated as cloudifyai@progresstracker.ca).
# Resets alext's password and creates janice as an admin, both with the password you supply.
# Usage:  .\admin-users.ps1 -Password 'THE_PASSWORD'
param([Parameter(Mandatory = $true)][string]$Password)

$ErrorActionPreference = 'Stop'
$Api = 'https://connect-backend-7nemmwnhua-pd.a.run.app'
$Token = (gcloud secrets versions access latest --secret=connect-admin-api-token --project=cloudifyai-form-bq-looker | Out-String).Trim()
if (-not $Token) { throw 'Could not read the admin API token from Secret Manager.' }
$Headers = @{ Authorization = "Bearer $Token"; 'x-admin-user' = 'cloudifyai@progresstracker.ca' }

function Post($Path, $Body, $UseAdminHeaders = $true) {
  $json = $Body | ConvertTo-Json -Compress
  try {
    $h = if ($UseAdminHeaders) { $Headers } else { @{} }
    return Invoke-RestMethod -Method Post -Uri "$Api$Path" -Headers $h -ContentType 'application/json' -Body $json
  } catch {
    $msg = $_.ErrorDetails.Message
    if (-not $msg) { $msg = $_.Exception.Message }
    return @{ error = $msg }
  }
}

Write-Host "1) Reset password for alext@breastcancerprogress.ca"
Post '/api/admin/users/password' @{ email = 'alext@breastcancerprogress.ca'; password = $Password } | ConvertTo-Json -Compress

Write-Host "2) Create janice@breastcancerprogress.ca (role: admin)"
$r = Post '/api/admin/users' @{ email = 'janice@breastcancerprogress.ca'; password = $Password; name = 'Janice'; role = 'admin' }
if ($r.user) { $r.user | ConvertTo-Json -Compress } else { $r | ConvertTo-Json -Compress }

Write-Host "3) Verify both can log in (prints role only)"
foreach ($e in 'alext@breastcancerprogress.ca', 'janice@breastcancerprogress.ca') {
  $login = Post '/api/admin/auth/login' @{ email = $e; password = $Password } $false
  if ($login.user) { Write-Host "$e -> role $($login.user.role)" }
  elseif ($login.role) { Write-Host "$e -> role $($login.role)" }
  else { Write-Host "$e -> LOGIN FAILED: $($login.error)" }
}
