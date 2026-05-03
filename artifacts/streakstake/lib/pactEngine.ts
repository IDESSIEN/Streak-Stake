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

const USERNAME_ADJECTIVES = [
  "Velvet", "Neon", "Quantum", "Silver", "Crimson", "Phantom", "Lunar", "Solar",
  "Cosmic", "Iron", "Shadow", "Cyber", "Gilded", "Frost", "Ember", "Astral",
  "Vivid", "Royal", "Mystic", "Hyper", "Obsidian", "Radiant", "Stellar", "Wild",
  "Onyx", "Aurora", "Nimble", "Prism", "Echo", "Saffron",
];

const USERNAME_NOUNS = [
  "Dragon", "Phoenix", "Wolf", "Falcon", "Tiger", "Raven", "Hawk", "Cipher",
  "Comet", "Nova", "Atlas", "Nexus", "Forge", "Spire", "Rider", "Pulse",
  "Fox", "Stag", "Vex", "Drift", "Vertex", "Sigil", "Glyph", "Beacon",
  "Quasar", "Horizon", "Zephyr", "Onyx", "Halo", "Rift",
];

export function generateUsername() {
  const a = USERNAME_ADJECTIVES[Math.floor(Math.random() * USERNAME_ADJECTIVES.length)];
  const n = USERNAME_NOUNS[Math.floor(Math.random() * USERNAME_NOUNS.length)];
  const num = Math.floor(Math.random() * 90) + 10;
  return `${a}${n}${num}`;
}

export function isCheckedInToday(pact: Pact): boolean {
  if (!pact.lastCheckInAt) return false;
  const last = new Date(pact.lastCheckInAt);
  const now = new Date();
  return (
    last.getFullYear() === now.getFullYear() &&
    last.getMonth() === now.getMonth() &&
    last.getDate() === now.getDate()
  );
}

export function getMillisUntilMidnight(): number {
  const now = new Date();
  const midnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1, 0, 0, 0));
  return midnight.getTime() - now.getTime();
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

export function generateCoachingMessage(
  pacts: Pact[],
  activity: ActivityEvent[],
  balance: number
): string {
  const activePacts = pacts.filter((p) => p.status === "active");
  const pendingToday = activePacts.filter((p) => !isCheckedInToday(p));

  const recentWin = activity
    .filter(
      (a) =>
        a.type === "partner_missed" &&
        a.amount &&
        Date.now() - a.timestamp < 48 * 3600 * 1000
    )
    .sort((a, b) => b.timestamp - a.timestamp)[0];

  const totalCheckIns = activity.filter((a) => a.type === "check_in").length;
  const totalMisses = activity.filter((a) => a.type === "you_missed").length;
  const winRate =
    totalCheckIns + totalMisses === 0
      ? 100
      : Math.round((totalCheckIns / (totalCheckIns + totalMisses)) * 100);

  if (activePacts.length === 0) {
    return "Create a pact and put real skin in the game. Discipline without stakes fades fast.";
  }

  if (pendingToday.length === 0) {
    const best = activePacts.sort((a, b) => b.currentDay - a.currentDay)[0];
    return `All ${activePacts.length} pact${activePacts.length === 1 ? "" : "s"} secured today. Day ${best.currentDay} locked in.`;
  }

  if (recentWin) {
    return `Your consistency earned +${(recentWin.amount ?? 0).toFixed(2)} MON when your partner slipped. Discipline compounds.`;
  }

  const best = activePacts.sort((a, b) => b.currentDay - a.currentDay)[0];

  if (best.currentDay <= 3) {
    return "The first week separates intent from commitment. Check in and make it real.";
  }

  if (totalMisses === 0 && totalCheckIns >= 5) {
    return `${totalCheckIns} check-ins, zero misses. Perfect record — protect it.`;
  }

  if (winRate >= 80) {
    return `${winRate}% check-in rate. Most people fold when habits have a price. You haven't.`;
  }

  return `Day ${best.currentDay} of ${best.durationDays}. ${pendingToday.length} check-in${pendingToday.length === 1 ? "" : "s"} remaining today.`;
}

export function getStreakIntensity(streakDays: number) {
  if (streakDays >= 52) return { scale: 1.7, label: "Inferno" as const };
  if (streakDays >= 26) return { scale: 1.45, label: "Blaze" as const };
  if (streakDays >= 12) return { scale: 1.2, label: "Flame" as const };
  if (streakDays >= 7) return { scale: 1.05, label: "Spark" as const };
  return { scale: 0.9, label: "Ember" as const };
}

export function getCountdownRisk(hoursLeft: number) {
  if (hoursLeft <= 6) return { tone: "danger" as const, label: "Critical" as const };
  if (hoursLeft <= 24) return { tone: "warn" as const, label: "Watch" as const };
  return { tone: "safe" as const, label: "Steady" as const };
}
