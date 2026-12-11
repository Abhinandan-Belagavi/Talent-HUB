const crypto = require('crypto');
const bcrypt = require('bcrypt');

const hashPassword = (pw) => bcrypt.hash(pw, 12);

const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(a, b);

// Verifies bcrypt hashes AND Flask/Werkzeug hashes
//   scrypt:N:r:p$salt$hex     pbkdf2:sha256:iterations$salt$hex
async function verifyPassword(password, stored) {
  if (!stored) return false;
  if (stored.startsWith('$2')) return bcrypt.compare(password, stored);

  const [method, salt, hex] = stored.split('$');
  if (!method || !salt || !hex) return false;
  const expected = Buffer.from(hex, 'hex');
  const parts = method.split(':');

  if (parts[0] === 'scrypt') {
    const [N, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
    const derived = await new Promise((res, rej) =>
      crypto.scrypt(password, salt, expected.length, { N, r, p, maxmem: 256 * N * r }, (e, k) => (e ? rej(e) : res(k))));
    return safeEq(derived, expected);
  }
  if (parts[0] === 'pbkdf2') {
    const derived = await new Promise((res, rej) =>
      crypto.pbkdf2(password, salt, Number(parts[2]), expected.length, parts[1], (e, k) => (e ? rej(e) : res(k))));
    return safeEq(derived, expected);
  }
  return false;
}

module.exports = { hashPassword, verifyPassword };
