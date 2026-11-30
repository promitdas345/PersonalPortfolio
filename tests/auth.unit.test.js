const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const { createPasswordHash, verifyPassword } = require('../lib/auth');

test('scrypt (v2) password hashes accept only the right password', () => {
  const stored = createPasswordHash('correct horse');
  assert.match(stored, /^v2:/);
  assert.equal(verifyPassword('correct horse', stored), true);
  assert.equal(verifyPassword('wrong', stored), false);
});

test('legacy PBKDF2 hashes still verify, so older accounts can sign in', () => {
  const salt = crypto.randomBytes(16).toString('hex');
  const stored = `${salt}:${crypto.pbkdf2Sync('legacy pass', salt, 120000, 64, 'sha512').toString('hex')}`;
  assert.equal(verifyPassword('legacy pass', stored), true);
  assert.equal(verifyPassword('wrong', stored), false);
});

test('malformed stored hashes never verify', () => {
  assert.equal(verifyPassword('anything', ''), false);
  assert.equal(verifyPassword('anything', 'not-a-hash'), false);
});
