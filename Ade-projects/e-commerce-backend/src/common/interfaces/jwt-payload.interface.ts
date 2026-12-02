/**
 * JWT Payload Interface
 *
 * This defines the data stored inside the JWT.
 */

import { Role } from '../enums/role.enum';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  /** Set only on a token issued by a Google or Apple sign-in. */
  social?: boolean;
}
