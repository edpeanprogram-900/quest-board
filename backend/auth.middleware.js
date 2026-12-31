const crypto = require('crypto');

const COOKIE_NAME = 'qb_session';
const TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 días

function getSecret() {
  return process.env.AUTH_SECRET || 'dev_secret_cambiar_en_ec2';
}

function parseCookies(req) {
  const header = req.headers.cookie;
  if (!header) return {};
  return header.split(';').reduce((acc, part) => {
    const idx = part.indexOf('=');
    if (idx === -1) return acc;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    acc[k] = decodeURIComponent(v);
    return acc;
  }, {});
}

function signSession(userId) {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + TTL_MS })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySession(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;

  const expected = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data.uid || typeof data.exp !== 'number' || Date.now() > data.exp) {
      return null;
    }
    return { userId: Number(data.uid) };
  } catch {
    return null;
  }
}

function attachUser(req, res, next) {
  const cookies = parseCookies(req);
  const session = verifySession(cookies[COOKIE_NAME]);
  req.user = session ? { id: session.userId } : null;
  next();
}

function requireAuth(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: 'No autenticado' });
  }
  next();
}

function getCookieOptions(includeMaxAge = true) {
  const opts = {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
  };
  if (includeMaxAge) opts.maxAge = TTL_MS;
  return opts;
}

function setSessionCookie(res, userId) {
  const value = signSession(userId);
  res.cookie(COOKIE_NAME, value, getCookieOptions(true));
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE_NAME, getCookieOptions(false));
}

module.exports = {
  attachUser,
  requireAuth,
  setSessionCookie,
  clearSessionCookie,
};