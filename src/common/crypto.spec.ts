import {
  digest,
  hashPassword,
  opaqueToken,
  stableJson,
  validToken,
  verifyPassword,
} from './crypto.js';

describe('credential primitives', () => {
  it('salts passwords, accepts the right password, and rejects incorrect or malformed hashes', async () => {
    const first = await hashPassword('a sufficiently long password');
    const second = await hashPassword('a sufficiently long password');
    expect(first).not.toBe(second);
    expect(await verifyPassword('a sufficiently long password', first)).toBe(
      true,
    );
    expect(await verifyPassword('incorrect password', first)).toBe(false);
    expect(await verifyPassword('anything', 'scrypt$broken$bad')).toBe(false);
  });
  it('generates distinct capability tokens and stable request fingerprints', () => {
    const token = opaqueToken();
    expect(validToken(token)).toBe(true);
    expect(token).not.toBe(opaqueToken());
    expect(digest(token)).not.toContain(token);
    expect(validToken(['not a header'])).toBe(false);
    expect(stableJson({ b: 2, a: { d: 4, c: 3 } })).toBe(
      stableJson({ a: { c: 3, d: 4 }, b: 2 }),
    );
    expect(stableJson({ a: 1 })).not.toBe(stableJson({ a: 2 }));
  });
});
