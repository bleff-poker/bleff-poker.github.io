// Заменители модулей Node: сервер игры целиком работает в фоновом потоке страницы
const cr = globalThis.crypto;
export const randomInt = (a, b) => { if (b === undefined) { b = a; a = 0; } const n = b - a, top = Math.floor(2 ** 32 / n) * n, x = new Uint32Array(1); do cr.getRandomValues(x); while (x[0] >= top); return a + (x[0] % n); };
export const randomBytes = (n) => { const b = cr.getRandomValues(new Uint8Array(n)); return { toString: () => [...b].map((x) => x.toString(16).padStart(2, '0')).join('') }; };
// Паролей, входа через сервисы и оплаты в этой версии нет, до этих функций дело не доходит
const no = () => { throw new Error('недоступно без сервера'); };
export { no as scryptSync, no as timingSafeEqual, no as createHash, no as createPrivateKey, no as sign };
export const fileURLToPath = () => '/x/server.js';
const fs = { existsSync: () => false }, path = { join: (...a) => a.join('/'), dirname: () => '/', normalize: (p) => p, extname: () => '' };
export default { ...fs, ...path, createServer: (on) => (link.server = { http: on, on(t, f) { if (t === 'upgrade') this.up = f; }, listen(_, __, done) { done(); } }) };
export const link = { server: null };
export class WebSocketServer { clients = new Set(); handleUpgrade(req, sock, head, ready) { this.clients.add(sock); ready(sock); } }
