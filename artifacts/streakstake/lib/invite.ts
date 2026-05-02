export type InvitePayload = {
  habit: string;
  stake: number;
  duration: number;
  from: string;
  partnerStake?: number;
  verificationType?: "github";
};

export function encodeInvite(payload: InvitePayload): string {
  try {
    return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
  } catch {
    return btoa(JSON.stringify(payload));
  }
}

export function decodeInvite(encoded: string): InvitePayload | null {
  try {
    return JSON.parse(decodeURIComponent(escape(atob(encoded))));
  } catch {
    try {
      return JSON.parse(atob(encoded));
    } catch {
      return null;
    }
  }
}

export function getInviteUrl(payload: InvitePayload): string {
  const encoded = encodeInvite(payload);
  const domain = process.env.EXPO_PUBLIC_DOMAIN ?? "localhost";
  return `https://${domain}/invite?d=${encoded}`;
}
