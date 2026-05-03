import { PactInvite } from "./types";

function getApiBase(): string {
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) return `https://${domain}/api`;
  return "/api";
}

export type ApiInvite = {
  id: string;
  fromAddress: string;
  fromName: string;
  toName: string;
  habit: string;
  stakePerDay: number;
  durationDays: number;
  status: string;
  sentAt: string;
};

function toLocalInvite(row: ApiInvite): PactInvite {
  return {
    id: row.id,
    fromAddress: row.fromAddress,
    fromName: row.fromName,
    toName: row.toName,
    habit: row.habit,
    stakePerDay: row.stakePerDay,
    durationDays: row.durationDays,
    sentAt: new Date(row.sentAt).getTime(),
    status: row.status as PactInvite["status"],
  };
}

export async function apiSendInvite(invite: PactInvite): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBase()}/invites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: invite.id,
        fromAddress: invite.fromAddress,
        fromName: invite.fromName,
        toName: invite.toName.trim().toLowerCase(),
        habit: invite.habit,
        stakePerDay: invite.stakePerDay,
        durationDays: invite.durationDays,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function apiFetchIncomingInvites(username: string): Promise<PactInvite[]> {
  try {
    const res = await fetch(`${getApiBase()}/invites?toName=${encodeURIComponent(username.trim().toLowerCase())}`);
    if (!res.ok) return [];
    const rows: ApiInvite[] = await res.json();
    return rows.map(toLocalInvite);
  } catch {
    return [];
  }
}

export async function apiRespondToInvite(inviteId: string, status: "accepted" | "rejected"): Promise<boolean> {
  try {
    const res = await fetch(`${getApiBase()}/invites/${inviteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
