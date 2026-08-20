const crypto = require('crypto');
const { BigQuery } = require('@google-cloud/bigquery');
const { v4: uuidv4 } = require('uuid');

const bigquery = new BigQuery();
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const RESET_TTL_MINUTES = 30;

function datasetId() {
  return process.env.BQ_DATASET_ID || 'bcc_portal';
}

async function projectId() {
  try {
    return await bigquery.getProjectId();
  } catch (_) {
    return process.env.GCP_PROJECT_ID || '';
  }
}

async function tableFqn(tableId) {
  const project = await projectId();
  if (!project) throw new Error('GCP project ID is not available for admin auth.');
  return `\`${project}.${datasetId()}.${tableId}\``;
}

function table(tableId) {
  return bigquery.dataset(datasetId()).table(tableId);
}

function base64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64urlJson(value) {
  return base64url(JSON.stringify(value));
}

function fromBase64url(value) {
  const padded = String(value).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded + '='.repeat((4 - padded.length % 4) % 4), 'base64').toString('utf8');
}

function secret() {
  return process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_API_TOKEN || process.env.ADMIN_TOKEN || 'local-dev-admin-secret';
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const iterations = 120000;
  const hash = crypto.pbkdf2Sync(String(password), salt, iterations, 32, 'sha256').toString('hex');
  return `pbkdf2_sha256$${iterations}$${salt}$${hash}`;
}

function verifyPassword(password, passwordHash) {
  const [algo, iterRaw, salt, expected] = String(passwordHash || '').split('$');
  if (algo !== 'pbkdf2_sha256' || !iterRaw || !salt || !expected) return false;
  const actual = crypto.pbkdf2Sync(String(password), salt, Number(iterRaw), 32, 'sha256').toString('hex');
  const actualBuffer = Buffer.from(actual, 'hex');
  const expectedBuffer = Buffer.from(expected, 'hex');
  return actualBuffer.length === expectedBuffer.length && crypto.timingSafeEqual(actualBuffer, expectedBuffer);
}

function signSession(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name || '',
    role: user.role || 'admin',
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS
  };
  const encoded = base64urlJson(payload);
  const signature = base64url(crypto.createHmac('sha256', secret()).update(encoded).digest());
  return `${encoded}.${signature}`;
}

function verifySessionToken(token) {
  const [encoded, signature] = String(token || '').split('.');
  if (!encoded || !signature) return null;
  const expected = base64url(crypto.createHmac('sha256', secret()).update(encoded).digest());
  const expectedBuffer = Buffer.from(expected);
  const signatureBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== signatureBuffer.length || !crypto.timingSafeEqual(expectedBuffer, signatureBuffer)) {
    return null;
  }
  const payload = JSON.parse(fromBase64url(encoded));
  if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload;
}

function publicUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name || '',
    role: row.role || 'admin',
    status: row.status || 'active',
    createdAt: row.created_at?.value || row.created_at || null,
    updatedAt: row.updated_at?.value || row.updated_at || null,
    lastLoginAt: row.last_login_at?.value || row.last_login_at || null
  };
}

async function ensureTable(tableId, schema) {
  const dataset = bigquery.dataset(datasetId());
  const [exists] = await dataset.table(tableId).exists();
  if (!exists) {
    await dataset.createTable(tableId, { schema });
  }
}

async function ensureAdminTables() {
  await ensureTable('admin_users', [
    { name: 'id', type: 'STRING', mode: 'REQUIRED' },
    { name: 'email', type: 'STRING', mode: 'REQUIRED' },
    { name: 'name', type: 'STRING', mode: 'NULLABLE' },
    { name: 'password_hash', type: 'STRING', mode: 'REQUIRED' },
    { name: 'role', type: 'STRING', mode: 'REQUIRED' },
    { name: 'status', type: 'STRING', mode: 'REQUIRED' },
    { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
    { name: 'updated_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
    { name: 'last_login_at', type: 'TIMESTAMP', mode: 'NULLABLE' }
  ]);
  await ensureTable('admin_audit_logs', [
    { name: 'id', type: 'STRING', mode: 'REQUIRED' },
    { name: 'actor_email', type: 'STRING', mode: 'NULLABLE' },
    { name: 'action', type: 'STRING', mode: 'REQUIRED' },
    { name: 'target', type: 'STRING', mode: 'NULLABLE' },
    { name: 'detail_json', type: 'STRING', mode: 'NULLABLE' },
    { name: 'ip', type: 'STRING', mode: 'NULLABLE' },
    { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' }
  ]);
  await ensureTable('admin_password_resets', [
    { name: 'id', type: 'STRING', mode: 'REQUIRED' },
    { name: 'email', type: 'STRING', mode: 'REQUIRED' },
    { name: 'token_hash', type: 'STRING', mode: 'REQUIRED' },
    { name: 'expires_at', type: 'TIMESTAMP', mode: 'REQUIRED' },
    { name: 'used', type: 'BOOL', mode: 'REQUIRED' },
    { name: 'created_at', type: 'TIMESTAMP', mode: 'REQUIRED' }
  ]);
}

async function findUserByEmail(email) {
  const fqn = await tableFqn('admin_users');
  const [rows] = await bigquery.query({
    query: `SELECT * FROM ${fqn} WHERE LOWER(email)=LOWER(@email) ORDER BY created_at DESC LIMIT 1`,
    params: { email: String(email || '').trim().toLowerCase() }
  });
  return rows[0] || null;
}

async function countAdmins() {
  const fqn = await tableFqn('admin_users');
  const [rows] = await bigquery.query({ query: `SELECT COUNT(1) AS count FROM ${fqn}` });
  return Number(rows[0]?.count || 0);
}

async function createAdminUser({ email, password, name = '', role = 'admin', actorEmail = 'system', ip = '' }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalizedEmail)) {
    const err = new Error('A valid email is required.');
    err.statusCode = 400;
    throw err;
  }
  if (!password || String(password).length < 10) {
    const err = new Error('Password must be at least 10 characters.');
    err.statusCode = 400;
    throw err;
  }
  const existing = await findUserByEmail(normalizedEmail);
  if (existing && existing.status !== 'deleted') {
    const err = new Error('An admin with this email already exists.');
    err.statusCode = 409;
    throw err;
  }
  const now = new Date().toISOString();
  const row = {
    id: uuidv4(),
    email: normalizedEmail,
    name: String(name || ''),
    password_hash: hashPassword(password),
    role: role === 'super_admin' ? 'super_admin' : 'admin',
    status: 'active',
    created_at: now,
    updated_at: now,
    last_login_at: null
  };
  await table('admin_users').insert([row]);
  await logAdminAction({ actorEmail, action: 'admin.user.create', target: normalizedEmail, detail: { role: row.role }, ip });
  return publicUser(row);
}

async function authenticateAdmin(email, password, ip = '') {
  const user = await findUserByEmail(email);
  if (!user || user.status !== 'active' || !verifyPassword(password, user.password_hash)) {
    await logAdminAction({ actorEmail: email, action: 'admin.login.failed', target: email, ip });
    const err = new Error('Invalid email or password.');
    err.statusCode = 401;
    throw err;
  }
  await logAdminAction({ actorEmail: user.email, action: 'admin.login.success', target: user.email, ip });
  return { token: signSession(user), user: publicUser({ ...user, last_login_at: new Date().toISOString() }) };
}

async function listAdminUsers() {
  const fqn = await tableFqn('admin_users');
  const [rows] = await bigquery.query({
    query: `SELECT * FROM ${fqn} WHERE status != 'deleted' ORDER BY created_at DESC`
  });
  return rows.map(publicUser);
}

async function updateAdminUser(id, updates = {}, actorEmail = 'admin', ip = '') {
  const allowedRole = updates.role === 'super_admin' ? 'super_admin' : 'admin';
  const status = updates.status === 'disabled' ? 'disabled' : 'active';
  const fqn = await tableFqn('admin_users');
  await bigquery.query({
    query: `UPDATE ${fqn} SET name=@name, role=@role, status=@status, updated_at=@now WHERE id=@id`,
    params: {
      id,
      name: String(updates.name || ''),
      role: allowedRole,
      status,
      now: new Date().toISOString()
    }
  });
  await logAdminAction({ actorEmail, action: 'admin.user.update', target: id, detail: { role: allowedRole, status }, ip });
  return listAdminUsers();
}

async function setPasswordByEmail(email, password, actorEmail = 'admin', ip = '') {
  if (!password || String(password).length < 10) {
    const err = new Error('Password must be at least 10 characters.');
    err.statusCode = 400;
    throw err;
  }
  const user = await findUserByEmail(email);
  if (!user) {
    const err = new Error('Admin user not found.');
    err.statusCode = 404;
    throw err;
  }
  const fqn = await tableFqn('admin_users');
  await bigquery.query({
    query: `UPDATE ${fqn} SET password_hash=@passwordHash, updated_at=@now WHERE id=@id`,
    params: { id: user.id, passwordHash: hashPassword(password), now: new Date().toISOString() }
  });
  await logAdminAction({ actorEmail, action: 'admin.password.set', target: user.email, ip });
}

async function changeOwnPassword(userEmail, currentPassword, newPassword, ip = '') {
  const user = await findUserByEmail(userEmail);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    const err = new Error('Current password is incorrect.');
    err.statusCode = 401;
    throw err;
  }
  await setPasswordByEmail(user.email, newPassword, user.email, ip);
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

async function createPasswordReset(email, ip = '') {
  const user = await findUserByEmail(email);
  const token = base64url(crypto.randomBytes(32));
  if (!user || user.status !== 'active') {
    await logAdminAction({ actorEmail: email, action: 'admin.password_reset.request_unknown', target: email, ip });
    return { email, token: null, expiresAt: null };
  }
  const now = new Date();
  const expiresAt = new Date(now.getTime() + RESET_TTL_MINUTES * 60 * 1000).toISOString();
  await table('admin_password_resets').insert([{
    id: uuidv4(),
    email: user.email,
    token_hash: hashResetToken(token),
    expires_at: expiresAt,
    used: false,
    created_at: now.toISOString()
  }]);
  await logAdminAction({ actorEmail: user.email, action: 'admin.password_reset.request', target: user.email, ip });
  return { email: user.email, token, expiresAt };
}

async function completePasswordReset(token, newPassword, ip = '') {
  if (!newPassword || String(newPassword).length < 10) {
    const err = new Error('Password must be at least 10 characters.');
    err.statusCode = 400;
    throw err;
  }
  const tokenHash = hashResetToken(token);
  const fqn = await tableFqn('admin_password_resets');
  const [rows] = await bigquery.query({
    query: `SELECT * FROM ${fqn} WHERE token_hash=@tokenHash ORDER BY created_at DESC LIMIT 1`,
    params: { tokenHash }
  });
  const reset = rows[0];
  if (!reset || reset.used || new Date(reset.expires_at?.value || reset.expires_at) < new Date()) {
    const err = new Error('Password reset link is invalid or expired.');
    err.statusCode = 400;
    throw err;
  }
  await setPasswordByEmail(reset.email, newPassword, reset.email, ip);
  try {
    await bigquery.query({
      query: `UPDATE ${fqn} SET used=true WHERE id=@id`,
      params: { id: reset.id }
    });
  } catch (error) {
    console.warn('Admin password reset used flag update skipped:', error.message || error);
  }
  await logAdminAction({ actorEmail: reset.email, action: 'admin.password_reset.complete', target: reset.email, ip });
}

async function logAdminAction({ actorEmail = '', action, target = '', detail = {}, ip = '' }) {
  try {
    await table('admin_audit_logs').insert([{
      id: uuidv4(),
      actor_email: String(actorEmail || ''),
      action,
      target: String(target || ''),
      detail_json: JSON.stringify(detail || {}),
      ip: String(ip || ''),
      created_at: new Date().toISOString()
    }]);
  } catch (error) {
    console.warn('Admin audit log skipped:', error.message || error);
  }
}

async function listAuditLogs(limit = 200) {
  const fqn = await tableFqn('admin_audit_logs');
  const safeLimit = Math.max(1, Math.min(Number(limit) || 200, 500));
  const [rows] = await bigquery.query({
    query: `SELECT * FROM ${fqn} ORDER BY created_at DESC LIMIT ${safeLimit}`
  });
  return rows.map((row) => ({
    id: row.id,
    actorEmail: row.actor_email || '',
    action: row.action,
    target: row.target || '',
    detail: row.detail_json || '',
    ip: row.ip || '',
    createdAt: row.created_at?.value || row.created_at || null
  }));
}

module.exports = {
  authenticateAdmin,
  changeOwnPassword,
  completePasswordReset,
  countAdmins,
  createAdminUser,
  createPasswordReset,
  ensureAdminTables,
  listAdminUsers,
  listAuditLogs,
  logAdminAction,
  setPasswordByEmail,
  signSession,
  updateAdminUser,
  verifySessionToken
};
