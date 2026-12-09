import type {
  AppLockStatus, AuthResult, ContactCode, Conversation, Me, Message, Page, Person,
  ScanCredential, ScanResult, SessionRow, StaffAlert, WalletInfo, WalletTx,
} from './types';

export type LoginResult = AuthResult | { twoFactorRequired: true; challengeToken: string };

export interface RegisterInput {
  firstname: string;
  lastname: string;
  username: string;
  email: string;
  password: string;
}

export interface PayResult {
  transaction: { id: number; amount: number };
  message: Message;
  payee?: Person;
}

export type RealtimeEvent =
  | { type: 'message:new'; message: Message }
  | { type: 'message:read'; conversationId: string; upToId: number }
  | { type: 'conversation:new'; conversationId: string }
  | { type: 'typing'; conversationId: string; userId: number; isTyping: boolean }
  | { type: 'wallet:updated' }
  | { type: 'staff:alert'; alert: StaffAlert };

/** Everything the screens need. One implementation talks to the API, the other is the in-browser demo. */
export interface Backend {
  login(email: string, password: string): Promise<LoginResult>;
  twoFactorLogin(challengeToken: string, code: string): Promise<AuthResult>;
  register(input: RegisterInput): Promise<{ message: string }>;
  verifyEmail(email: string, code: string): Promise<void>;
  resendVerification(email: string): Promise<void>;
  me(): Promise<Me>;
  logout(): Promise<void>;

  conversations(): Promise<Conversation[]>;
  messages(conversationId: string, cursor?: string): Promise<Page<Message>>;
  send(conversationId: string, body: string, clientId: string): Promise<Message>;
  markRead(conversationId: string, upToId: number): Promise<void>;
  people(query: string): Promise<Person[]>;
  openDirect(userId: number): Promise<Conversation>;

  myCode(): Promise<ContactCode>;
  resetCode(): Promise<ContactCode>;
  setQrEnabled(enabled: boolean): Promise<void>;
  scanPermit(credential: ScanCredential): Promise<string>;
  scan(code: string, permit: string): Promise<ScanResult>;
  resolveQr(code: string, permit: string): Promise<Person>;
  payQr(code: string, amount: number, note: string, key: string, permit: string): Promise<PayResult>;
  payInChat(conversationId: string, amount: number, note: string, key: string): Promise<PayResult>;

  wallet(): Promise<WalletInfo>;
  transactions(cursor?: string): Promise<Page<WalletTx>>;
  fund(amount: number): Promise<{ authorizationUrl?: string }>;

  alerts(): Promise<{ unread: number; items: StaffAlert[] }>;
  markAlertsRead(ids?: number[]): Promise<void>;

  lockStatus(): Promise<AppLockStatus>;
  lockEnable(passcode: string): Promise<void>;
  lockDisable(passcode: string): Promise<void>;
  lockNow(): Promise<void>;
  unlock(passcode: string): Promise<void>;

  sessions(): Promise<SessionRow[]>;
  revokeSession(id: string): Promise<void>;

  /** Start live updates. Returns a function that stops them. */
  listen(onEvent: (event: RealtimeEvent) => void): () => void;
}
