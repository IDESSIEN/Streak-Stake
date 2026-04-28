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

export function getSuddenDeath(pact: Pact) {
  const daysLeft = pact.durationDays - pact.currentDay + 1;
  const settledDays = Math.max(0, pact.currentDay - 1);
  let yourHits = 0;
  let partnerHits = 0;
  for (let d = 1; d <= settledDays; d++) {
    const c = pact.checkIns[d];
    if (c?.you) yourHits++;
    if (c?.partner) partnerHits++;
  }
  const tied = yourHits === partnerHits && settledDays > 0;
  const active = pact.status === "active" && daysLeft > 0 && daysLeft <= 3 && tied;
  const startDay = Math.max(1, pact.durationDays - 2);
  return {
    active,
    daysLeft,
    startDay,
    yourHits,
    partnerHits,
    multiplier: 2,
    yourStake: active ? pact.stakePerDay * 2 : pact.stakePerDay,
    partnerStake: active ? getPartnerStake(pact) * 2 : getPartnerStake(pact),
  };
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

const SUPPORTER_NAMES = [
  "alex.eth", "zoe.mon", "luna.mon", "ravi.eth", "mika.mon",
  "jules.eth", "kai.mon", "iris.eth", "theo.mon", "nova.eth",
];

export function generateSupporter() {
  const name = SUPPORTER_NAMES[Math.floor(Math.random() * SUPPORTER_NAMES.length)];
  return { name, address: generateWalletAddress() };
}

export function getBondHealth(pact: Pact) {
  const settledDays = Math.max(0, pact.currentDay - 1);
  let yourMisses = 0;
  for (let d = 1; d <= settledDays; d++) {
    const c = pact.checkIns[d];
    if (c && c.you === false) yourMisses++;
    else if (!c) yourMisses++;
  }
  const isPerfect = yourMisses === 0;
  return {
    yourMisses,
    isPerfect,
    label: isPerfect ? "WINNING" : "AT RISK",
    payoutMultiplier: 1.5,
  };
}

export function simulatePartnerActivity(pact: Pact): { partnerCheckedIn: boolean; partnerMissed: boolean } {
  const partnerCheckedIn = Math.random() < 0.7;
  const partnerMissed = Math.random() < 0.15;
  return { partnerCheckedIn, partnerMissed };
}
