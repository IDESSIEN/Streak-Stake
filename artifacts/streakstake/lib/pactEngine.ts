import { Pact, ActivityEvent } from "./types";

export function generateWalletAddress() {
  const chars = "0123456789abcdef";
  let hash = "";
  for (let i = 0; i < 40; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return "0x" + hash;
}

export function generateFakeTxHash() {
  const chars = "0123456789abcdef";
  let hash = "";
  for (let i = 0; i < 64; i++) {
    hash += chars[Math.floor(Math.random() * chars.length)];
  }
  return "0x" + hash;
}

export function shortenAddress(addr: string) {
  if (!addr || addr.length < 10) return addr;
  return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
}

export function generateAvatarGradient(address: string) {
  let hash = 0;
  for (let i = 0; i < address.length; i++) {
    hash = address.charCodeAt(i) + ((hash << 5) - hash);
  }
  const h1 = Math.abs(hash) % 360;
  const h2 = (h1 + 40) % 360;
  return [`hsl(${h1}, 70%, 50%)`, `hsl(${h2}, 80%, 40%)`] as const;
}

export function getPartnerStake(pact: Pact) {
  return pact.partnerStakePerDay ?? pact.stakePerDay;
}

export function computePactPnL(pact: Pact) {
  let partnerMissed = 0;
  let youMissed = 0;
  for (let i = 1; i < pact.currentDay; i++) {
    const checkIn = pact.checkIns[i];
    if (checkIn) {
      if (!checkIn.partner) partnerMissed++;
      if (!checkIn.you) youMissed++;
    } else {
      partnerMissed++;
      youMissed++;
    }
  }
  return (partnerMissed * getPartnerStake(pact)) - (youMissed * pact.stakePerDay);
}

export function simulatePartnerActivity(pact: Pact): { partnerCheckedIn: boolean; partnerMissed: boolean } {
  const partnerCheckedIn = Math.random() < 0.7;
  const partnerMissed = Math.random() < 0.15;
  return { partnerCheckedIn, partnerMissed };
}
