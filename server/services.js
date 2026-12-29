// Внешние сервисы: вход через Google, Apple, Яндекс и оплата через ЮKassa.
// Сервис включается, когда в окружении есть его ключи (см. KEYS.md). Без ключей кнопка в приложении неактивна.
import { createHash, createPrivateKey, randomBytes, sign } from 'node:crypto';

const E = process.env;
export const SITE = (E.PUBLIC_URL || '').replace(/\/$/, '');
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const claims = (jwt) => JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
async function req(url, o = {}) {
  const r = await fetch(url, { ...o, signal: AbortSignal.timeout(12000) }), d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${new URL(url).host} ответил ${r.status}: ${d.error || d.code || ''}`);
  return d;
}
const form = (o) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(o) });

// Apple принимает вместо пароля подписанный ключом токен
function appleSecret() {
  const t = Math.floor(Date.now() / 1000), body = `${b64({ alg: 'ES256', kid: E.APPLE_KEY_ID })}.${b64({ iss: E.APPLE_TEAM_ID, iat: t, exp: t + 600, aud: 'https://appleid.apple.com', sub: E.APPLE_CLIENT_ID })}`;
  return `${body}.${sign('sha256', Buffer.from(body), { key: createPrivateKey(E.APPLE_PRIVATE_KEY.replace(/\\n/g, '\n')), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}
// Токен приходит напрямую от сервиса по HTTPS, поэтому достаточно сверить получателя, издателя, срок и nonce
function subject(d, client, issuers, nonce) {
  const c = claims(d.id_token);
  if (c.aud !== client || !issuers.includes(c.iss) || c.exp * 1000 < Date.now() || c.nonce !== nonce || !c.sub) throw new Error('Чужой токен');
  return c.sub;
}
const P = {
  google: {
    on: E.GOOGLE_CLIENT_ID && E.GOOGLE_CLIENT_SECRET, id: E.GOOGLE_CLIENT_ID, auth: E.GOOGLE_AUTH || 'https://accounts.google.com/o/oauth2/v2/auth', extra: { scope: 'openid', prompt: 'select_account' }, pkce: true,
    who: async (code, back, s) => subject(await req(E.GOOGLE_TOKEN || 'https://oauth2.googleapis.com/token', form({ code, client_id: E.GOOGLE_CLIENT_ID, client_secret: E.GOOGLE_CLIENT_SECRET, redirect_uri: back, grant_type: 'authorization_code', code_verifier: s.verifier })), E.GOOGLE_CLIENT_ID, ['https://accounts.google.com', 'accounts.google.com'], s.nonce),
  },
  yandex: {
    on: E.YANDEX_CLIENT_ID && E.YANDEX_CLIENT_SECRET, id: E.YANDEX_CLIENT_ID, auth: E.YANDEX_AUTH || 'https://oauth.yandex.ru/authorize', extra: { force_confirm: 'yes' }, pkce: true,
    who: async (code, back, s) => {
      const t = await req(E.YANDEX_TOKEN || 'https://oauth.yandex.ru/token', form({ code, client_id: E.YANDEX_CLIENT_ID, client_secret: E.YANDEX_CLIENT_SECRET, grant_type: 'authorization_code', code_verifier: s.verifier }));
      const u = await req(E.YANDEX_INFO || 'https://login.yandex.ru/info?format=json', { headers: { authorization: `OAuth ${t.access_token}` } });
      if (!u.id) throw new Error('Нет номера аккаунта'); return String(u.id);
    },
  },
  apple: {
    on: E.APPLE_CLIENT_ID && E.APPLE_TEAM_ID && E.APPLE_KEY_ID && E.APPLE_PRIVATE_KEY, id: E.APPLE_CLIENT_ID, auth: E.APPLE_AUTH || 'https://appleid.apple.com/auth/authorize', extra: { response_mode: 'query' },
    who: async (code, back, s) => subject(await req(E.APPLE_TOKEN || 'https://appleid.apple.com/auth/token', form({ code, client_id: E.APPLE_CLIENT_ID, client_secret: appleSecret(), redirect_uri: back, grant_type: 'authorization_code' })), E.APPLE_CLIENT_ID, ['https://appleid.apple.com'], s.nonce),
  },
};
export const authList = Object.fromEntries(Object.entries(P).map(([k, p]) => [k, !!(SITE && p.on)]));

// Вход завершает только та вкладка, что его начала. Страница возврата передаёт ей одноразовый код
// каналом браузера, который виден лишь страницам этого же сайта: чужая ссылка на вход ничего не даст.
const starts = new Map(), done = new Map();
const old = (m, ms) => { for (const [k, x] of m) if (Date.now() - x.ts > ms) m.delete(k); };
const backUrl = (p) => `${SITE}/auth/${p}/callback`;
export function authStart(p, session) {
  if (!Object.hasOwn(P, p) || !authList[p]) return null;
  old(starts, 600e3); const state = randomBytes(24).toString('base64url'), verifier = randomBytes(40).toString('base64url'), nonce = randomBytes(16).toString('base64url');
  starts.set(state, { p, session, verifier, nonce, ts: Date.now() });
  return `${P[p].auth}?${new URLSearchParams({ client_id: P[p].id, redirect_uri: backUrl(p), response_type: 'code', state, nonce, ...P[p].extra, ...(P[p].pkce ? { code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256' } : {}) })}`;
}
export async function authBack(p, q) {
  const s = starts.get(q.get('state')); starts.delete(q.get('state'));
  if (!s || s.p !== p || Date.now() - s.ts > 600e3 || !q.get('code')) return null;
  const sub = await P[p].who(q.get('code'), backUrl(p), s), code = randomBytes(24).toString('base64url');
  old(done, 120e3); done.set(code, { p, sub, session: s.session, ts: Date.now() }); return code;
}
export function authTake(code, session) { const d = done.get(String(code)); done.delete(String(code)); return d && d.session === session && Date.now() - d.ts < 120e3 ? d : null; }

// ---------- оплата ----------
export const PACKS = { xs: { chips: 5000, rub: 29 }, sm: { chips: 9000, rub: 49 }, s: { chips: 20000, rub: 99 }, sl: { chips: 40000, rub: 179 }, m: { chips: 75000, rub: 299 }, l: { chips: 200000, rub: 699 }, xl: { chips: 600000, rub: 1790 }, xxl: { chips: 1500000, rub: 3990 } };
export const payOn = !!(SITE && E.YOOKASSA_SHOP_ID && E.YOOKASSA_SECRET_KEY);
const YK = E.YOOKASSA_API || 'https://api.yookassa.ru/v3';
const auth = () => 'Basic ' + Buffer.from(`${E.YOOKASSA_SHOP_ID}:${E.YOOKASSA_SECRET_KEY}`).toString('base64');
export const payNew = (order, pack) => req(`${YK}/payments`, { method: 'POST', headers: { authorization: auth(), 'content-type': 'application/json', 'idempotence-key': `blef-${order}-${randomBytes(6).toString('hex')}` }, body: JSON.stringify({ amount: { value: pack.rub.toFixed(2), currency: 'RUB' }, capture: true, confirmation: { type: 'redirect', return_url: `${SITE}/?paid=1` }, description: pack.title || `BLEFF: ${pack.chips} игровых фишек`, metadata: { order: String(order) } }) });
export const payGet = (id) => req(`${YK}/payments/${encodeURIComponent(id)}`, { headers: { authorization: auth() } });
