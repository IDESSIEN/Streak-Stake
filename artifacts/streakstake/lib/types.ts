export type Wallet = {
  address: string;
  username: string;
  avatarUri?: string;
  balance: number;
  createdAt: number;
};

export type PactStatus = "pending" | "active" | "completed" | "failed" | "archived";

export type BondStatus = "active" | "won" | "lost";

export type Bond = {
  id: string;
  supporterName: string;
  supporterAddress: string;
  amount: number;
  placedAt: number;
  status: BondStatus;
  payout?: number;
  settledAt?: number;
};

export type Pact = {
  id: string;
  partnerAddress: string;
  partnerName: string;
  habit: string;
  stakePerDay: number;
  partnerStakePerDay?: number;
  durationDays: number;
  startDate: number;
  status: PactStatus;
  checkIns: Record<number, { you: boolean; partner: boolean }>;
  currentDay: number;
  bonds?: Bond[];
  lastCheckInAt?: number;
  verificationType?: "github";
};

export type ActivityEventType =
  | "check_in"
  | "partner_check_in"
  | "partner_missed"
  | "you_missed"
  | "pact_created"
  | "milestone"
  | "pact_complete"
  | "bond_placed"
  | "bond_settled"
  | "deposit"
  | "withdraw";

export type ActivityEvent = {
  id: string;
  pactId: string;
  type: ActivityEventType;
  timestamp: number;
  message: string;
  amount?: number;
  txHash?: string;
  day?: number;
};

export type LeaderboardEntry = {
  rank: number;
  address: string;
  name: string;
  value: number;
  label: string;
};

export type InviteStatus = "pending" | "accepted" | "rejected";

export type PactInvite = {
  id: string;
  fromAddress: string;
  fromName: string;
  toName: string;
  habit: string;
  stakePerDay: number;
  durationDays: number;
  sentAt: number;
  status: InviteStatus;
};
