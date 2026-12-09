export type Role = 'customer' | 'manager' | 'admin' | 'superadmin';

export interface Me {
  id: number;
  username: string;
  firstname: string;
  lastname: string;
  email: string;
  role: Role;
  phoneNumber: string | null;
  isVerified: boolean;
  twoFactorEnabled: boolean;
  hasPassword?: boolean;
}

export interface Person {
  id: number;
  username: string;
  firstname: string;
  lastname: string;
  lastSeenAt?: string | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: Me;
}

export interface LastMessage {
  id: number;
  type: string;
  senderId: number | null;
  preview: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  type: 'direct' | 'group';
  title: string | null;
  peer: Person | null;
  unread: number;
  muted: boolean;
  lastMessage: LastMessage | null;
  lastActivityAt: string;
}

export type MessageStatus = 'sent' | 'delivered' | 'read';

export interface PaymentMedia {
  kind: 'payment';
  transactionId: number;
  amount: number;
  currency: 'NGN';
  note: string | null;
}

export interface Message {
  id: number;
  conversationId: string;
  senderId: number | null;
  type: 'text' | 'image' | 'file' | 'voice' | 'video' | 'system' | 'payment' | 'call';
  body: string | null;
  replyToId: number | null;
  media: PaymentMedia | null;
  clientId: string | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  status?: MessageStatus;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface WalletInfo {
  balance: number;
  currency: 'NGN';
  frozen: boolean;
  limits: { minFund: number; minTransfer: number; maxTransfer: number; dailyLimit: number; maxBalance: number };
}

export interface WalletTx {
  id: number;
  amount: number;
  status: string;
  note: string | null;
  createdAt: string;
  direction: 'in' | 'out';
  counterparty: { username: string; firstname: string; lastname: string } | null;
}

export interface ContactCode {
  payload: string;
  enabled: boolean;
}

export interface ScanResult {
  user: Person;
  conversation: { id: string };
}

export interface AppLockStatus {
  enabled: boolean;
  locked?: boolean;
  biometric?: boolean;
  autoLockSeconds?: number;
  tryAgainInSeconds?: number;
}

export interface StaffAlert {
  id: number;
  event: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface SessionRow {
  id: string;
  deviceName: string | null;
  createdAt: string;
  lastUsedAt?: string | null;
  current?: boolean;
}

export type ScanCredential = { passcode: string } | { password: string } | { biometric: true };

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
