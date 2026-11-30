import { createPublicKey, verify, type JsonWebKey } from 'crypto';

export interface Jwk extends JsonWebKey {
  kid?: string;
}
export interface Jwks {
  keys: Jwk[];
}
export interface IdTokenClaims {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  exp?: number;
  email?: string;
  email_verified?: boolean | string;
  given_name?: string;
  family_name?: string;
  name?: string;
  picture?: string;
}

const CLOCK_SKEW_SECONDS = 60;

function decode<T>(part: string): T {
  return JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as T;
}

/** The key id a token says it was signed with, or undefined when it is malformed. */
export function tokenKeyId(token: string): string | undefined {
  try {
    return decode<{ kid?: string }>(token.split('.')[0]).kid;
  } catch {
    return undefined;
  }
}

/**
 * Checks an OpenID Connect ID token from Google or Apple: RS256 signature against
 * the provider's published keys, the issuer, the audience (our own client id) and
 * the expiry. Returns the claims, or throws an Error with a plain reason.
 */
export function verifyIdToken(
  token: string,
  jwks: Jwks,
  expected: { issuers: string[]; audiences: string[] },
  nowSeconds = Math.floor(Date.now() / 1000),
): IdTokenClaims {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed token');

  let header: { alg?: string; kid?: string };
  let claims: IdTokenClaims;
  try {
    header = decode<{ alg?: string; kid?: string }>(parts[0]);
    claims = decode<IdTokenClaims>(parts[1]);
  } catch {
    throw new Error('Malformed token');
  }
  // Only RS256 is accepted. This blocks "alg: none" and key-confusion tricks.
  if (header.alg !== 'RS256') throw new Error('Unsupported token algorithm');

  const jwk = jwks.keys.find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('Unknown signing key');

  const valid = verify(
    'RSA-SHA256',
    Buffer.from(`${parts[0]}.${parts[1]}`),
    createPublicKey({ key: jwk, format: 'jwk' }),
    Buffer.from(parts[2], 'base64url'),
  );
  if (!valid) throw new Error('Bad signature');

  if (!claims.iss || !expected.issuers.includes(claims.iss)) {
    throw new Error('Wrong issuer');
  }
  const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  if (!audiences.some((a) => a && expected.audiences.includes(a))) {
    throw new Error('Wrong audience');
  }
  if (typeof claims.exp !== 'number' || claims.exp + CLOCK_SKEW_SECONDS < nowSeconds) {
    throw new Error('Token expired');
  }
  if (!claims.sub) throw new Error('Token has no subject');
  return claims;
}
