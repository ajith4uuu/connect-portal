# Admin Dashboard

## Goal

Allow authorized admins to update patient survey behavior, branching, medical allocation rules, PDF delivery, admin users, and audit logs without redeploying code.

## Implemented Flow

1. Clinical answers are still evaluated by `backend/allocation.js`.
2. The allocator now returns `pdfKeys`, which represent delivery use cases.
3. The backend loads custom URL overrides from `gs://bcc-connect-pdfs/admin/pdf-url-map.json`.
4. If a use case has no override, the compiled canonical URL remains the fallback.
5. The backend loads app configuration from `gs://bcc-connect-pdfs/admin/app-config.json`.
6. Admins can open `/admin`, log in with email/password, and manage questions, branching, medical rules, PDFs, admin users, and logs.
7. Medical logic defaults to compiled/tested rules. Admin-defined medical rules only run when the config mode is switched to `custom_rules`.

## Admin API

- `POST /api/admin/auth/login`
- `POST /api/admin/auth/forgot-password`
- `POST /api/admin/auth/reset-password`
- `GET /api/admin/app-config`
- `PUT /api/admin/app-config`
- `POST /api/admin/app-config/reset`
- `POST /api/admin/app-config/preview-allocation`
- `GET /api/admin/pdf-map`
- `PUT /api/admin/pdf-map/:useCaseId`
- `POST /api/admin/pdf-map/:useCaseId/upload`
- `POST /api/admin/pdf-map/:useCaseId/reset`
- `GET /api/admin/users`
- `POST /api/admin/users`
- `PUT /api/admin/users/:id`
- `POST /api/admin/users/password`
- `GET /api/admin/logs`

Admin endpoints require `Authorization: Bearer <session token>`. The legacy `ADMIN_API_TOKEN` remains only for bootstrap/emergency access.

## Storage

- Uploaded PDFs: `gs://bcc-connect-pdfs/con/admin/<useCaseId>/...pdf`
- Active map: `gs://bcc-connect-pdfs/admin/pdf-url-map.json`
- App config: `gs://bcc-connect-pdfs/admin/app-config.json`
- Legacy token: Secret Manager secret `connect-admin-api-token`
- Primary admin password: Secret Manager secret `connect-admin-primary-password`

Primary admin:

- Email: `configured-admin@example.com` (actual admin identity is managed outside the public repository)
- Role: `super_admin`

Retrieve the initial password when needed:

```powershell
gcloud secrets versions access latest --secret connect-admin-primary-password --project cloudifyai-form-bq-looker
```

Retrieve the legacy token only for bootstrap/emergency work:

```powershell
gcloud secrets versions access latest --secret connect-admin-api-token --project cloudifyai-form-bq-looker
```

## Deployment

- Backend: `connect-backend`
- Frontend: `connect-frontend`
- Region: `northamerica-northeast2`
- Admin route: `/admin`

## Safety Notes

- Use compiled medical logic unless a reviewed custom rule set is ready.
- Custom medical rules are ordered and auditable.
- All admin user changes, config saves, password events, and login events are written to `admin_audit_logs`.
