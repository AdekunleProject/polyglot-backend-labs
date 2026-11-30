import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { type IdTokenClaims, type Jwks, tokenKeyId, verifyIdToken } from './id-token';

export type SocialProvider = 'google' | 'apple';

/** What we need to know about a person who signed in with Google or Apple. */
export interface SocialProfile {
  provider: SocialProvider;
  subject: string;
  email: string;
  emailVerified: boolean;
  firstname?: string;
  lastname?: string;
  image?: string;
}

const SOURCES = {
  google: {
    keys: 'https://www.googleapis.com/oauth2/v3/certs',
    issuers: ['https://accounts.google.com', 'accounts.google.com'],
    clientEnv: 'GOOGLE_CLIENT_ID',
  },
  apple: {
    keys: 'https://appleid.apple.com/auth/keys',
    issuers: ['https://appleid.apple.com'],
    clientEnv: 'APPLE_CLIENT_ID',
  },
} as const;

const KEY_CACHE_MS = 60 * 60 * 1000;

@Injectable()
export class SocialTokenService {
  private readonly cache = new Map<SocialProvider, { jwks: Jwks; at: number }>();

  constructor(private readonly config: ConfigService) {}

  /**
   * Test switch. With SOCIAL_LOGIN_FAKE=true a token written as
   * `fake:google:ada@example.com:Ada Obi` is accepted without calling Google or Apple,
   * so the flow can be tried before real keys exist. It is ignored in production.
   */
  private get fakeEnabled(): boolean {
    return (
      this.config.get<string>('SOCIAL_LOGIN_FAKE') === 'true' &&
      this.config.get<string>('NODE_ENV') !== 'production'
    );
  }

  private async keys(provider: SocialProvider, force = false): Promise<Jwks> {
    const cached = this.cache.get(provider);
    if (!force && cached && Date.now() - cached.at < KEY_CACHE_MS) return cached.jwks;
    let jwks: Jwks;
    try {
      jwks = (await axios.get<Jwks>(SOURCES[provider].keys, { timeout: 5000 })).data;
    } catch {
      throw new ServiceUnavailableException('Could not reach the sign-in provider. Try again shortly.');
    }
    this.cache.set(provider, { jwks, at: Date.now() });
    return jwks;
  }

  async verify(provider: SocialProvider, idToken: string): Promise<SocialProfile> {
    if (this.fakeEnabled && idToken.startsWith('fake:')) {
      const [, p, email, name = ''] = idToken.split(':');
      if (p !== provider || !email) throw new UnauthorizedException('Invalid sign-in token');
      const [firstname, ...rest] = name.split(' ');
      return { provider, subject: `fake-${provider}-${email}`, email: email.toLowerCase(), emailVerified: true, firstname: firstname || undefined, lastname: rest.join(' ') || undefined };
    }

    const source = SOURCES[provider];
    const audiences = (this.config.get<string>(source.clientEnv) ?? '')
      .split(',').map((s) => s.trim()).filter(Boolean);
    if (!audiences.length) {
      throw new ServiceUnavailableException(`Sign in with ${provider === 'google' ? 'Google' : 'Apple'} is not set up yet.`);
    }

    let claims: IdTokenClaims;
    try {
      let jwks = await this.keys(provider);
      // Providers rotate keys. An unknown key id means our copy may be stale, so refresh once.
      if (!jwks.keys.some((k) => k.kid === tokenKeyId(idToken))) jwks = await this.keys(provider, true);
      claims = verifyIdToken(idToken, jwks, { issuers: [...source.issuers], audiences });
    } catch (e) {
      if (e instanceof ServiceUnavailableException) throw e;
      throw new UnauthorizedException('Invalid sign-in token');
    }

    return {
      provider,
      subject: claims.sub as string,
      email: (claims.email ?? '').toLowerCase(),
      emailVerified: claims.email_verified === true || claims.email_verified === 'true',
      firstname: claims.given_name,
      lastname: claims.family_name,
      image: claims.picture,
    };
  }
}
