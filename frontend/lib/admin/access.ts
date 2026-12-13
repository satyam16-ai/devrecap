import 'server-only';
import crypto from 'node:crypto';

// Admin access has three locks, all set in the server's .env:
//   ADMIN_PATH            the secret page address (devrecap.site/<ADMIN_PATH>); nothing else serves the panel
//   ADMIN_PASSWORD_HASH   scrypt:<salt hex>:<hash hex> of the admin password
//   ADMIN_SESSION_SECRET  signs the unlock cookie; changing it or the password signs everyone out
// plus the existing rule that the Google or GitHub account must be listed in SPOTLIGHT_ADMIN_UIDS.

export const ADMIN_COOKIE = 'dr_admin';
export const SESSION_HOURS = 12;
const env = (k: string) => process.env[k]?.trim() ?? '';

function same(a: string, b: string) {
    const x = Buffer.from(a);
    const y = Buffer.from(b);
    return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function adminConfigured() {
    return env('ADMIN_PATH').length >= 16 && env('ADMIN_PASSWORD_HASH').startsWith('scrypt:') && env('ADMIN_SESSION_SECRET').length >= 32;
}

export function isAdminPath(segment: string) {
    return adminConfigured() && same(segment, env('ADMIN_PATH'));
}

export function hashPassword(password: string, salt = crypto.randomBytes(16)) {
    const hash = crypto.scryptSync(password.normalize('NFKC'), salt, 32);
    return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`;
}

export function checkPassword(password: string) {
    const [kind, salt, hash] = env('ADMIN_PASSWORD_HASH').split(':');
    if (kind !== 'scrypt' || !salt || !hash || !password || password.length > 200) return false;
    return same(crypto.scryptSync(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32).toString('hex'), hash);
}

const key = () =>
    crypto
        .createHash('sha256')
        .update(env('ADMIN_SESSION_SECRET') + '|' + env('ADMIN_PASSWORD_HASH'))
        .digest();
const sign = (uid: string, exp: number) => crypto.createHmac('sha256', key()).update(uid + '.' + exp).digest('base64url');

// The unlock cookie is tied to the admin's account and expires after SESSION_HOURS
export function sessionToken(uid: string, now = Date.now()) {
    const exp = now + SESSION_HOURS * 3_600_000;
    return exp + '.' + sign(uid, exp);
}
export function validSession(token: string | undefined, uid: string, now = Date.now()) {
    if (!token || !adminConfigured()) return false;
    const [exp, sig] = token.split('.');
    if (!sig || !(Number(exp) > now)) return false;
    return same(sig, sign(uid, Number(exp)));
}
