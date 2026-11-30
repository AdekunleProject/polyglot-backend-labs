import { generateKeyPairSync, sign } from 'crypto';
import { tokenKeyId, verifyIdToken, type Jwk } from './id-token';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk: Jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const jwks = { keys: [jwk] };
const now = Math.floor(Date.now() / 1000);
const expected = { issuers: ['https://accounts.google.com'], audiences: ['client-id'] };
const claims = { iss: 'https://accounts.google.com', aud: 'client-id', sub: '1', exp: now + 600, email: 'a@b.com', email_verified: true };

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
function make(payload: object, header: object = { alg: 'RS256', kid: 'k1' }, key = privateKey) {
  const body = `${b64(header)}.${b64(payload)}`;
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
}

describe('verifyIdToken', () => {
  it('accepts a valid token', () => {
    expect(verifyIdToken(make(claims), jwks, expected).email).toBe('a@b.com');
  });
  it('accepts an audience list that includes our client id', () => {
    expect(() => verifyIdToken(make({ ...claims, aud: ['x', 'client-id'] }), jwks, expected)).not.toThrow();
  });
  it('rejects another audience, another issuer and an expired token', () => {
    expect(() => verifyIdToken(make({ ...claims, aud: 'other' }), jwks, expected)).toThrow('Wrong audience');
    expect(() => verifyIdToken(make({ ...claims, iss: 'https://evil.example' }), jwks, expected)).toThrow('Wrong issuer');
    expect(() => verifyIdToken(make({ ...claims, exp: now - 3600 }), jwks, expected)).toThrow('Token expired');
  });
  it('rejects unsigned, wrong-algorithm and unknown-key tokens', () => {
    expect(() => verifyIdToken(`${b64({ alg: 'none', kid: 'k1' })}.${b64(claims)}.`, jwks, expected)).toThrow('Unsupported token algorithm');
    expect(() => verifyIdToken(make(claims, { alg: 'HS256', kid: 'k1' }), jwks, expected)).toThrow('Unsupported token algorithm');
    expect(() => verifyIdToken(make(claims, { alg: 'RS256', kid: 'zz' }), jwks, expected)).toThrow('Unknown signing key');
  });
  it('rejects a forged signature and a tampered payload', () => {
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
    expect(() => verifyIdToken(make(claims, undefined, other.privateKey), jwks, expected)).toThrow('Bad signature');
    const parts = make(claims).split('.');
    parts[1] = b64({ ...claims, email: 'x@y.com' });
    expect(() => verifyIdToken(parts.join('.'), jwks, expected)).toThrow('Bad signature');
  });
  it('rejects garbage', () => {
    expect(() => verifyIdToken('abc', jwks, expected)).toThrow('Malformed token');
    expect(tokenKeyId('abc')).toBeUndefined();
  });
});
