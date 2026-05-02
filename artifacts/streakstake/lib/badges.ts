import { Pact, ActivityEvent, Wallet } from "./types";

export type Badge = {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  unlocked: boolean;
};

function maxConsecutive(pact: Pact): number {
  let max = 0;
  let cur = 0;
  for (let d = 1; d < pact.currentDay; d++) {
    if (pact.checkIns[d]?.you) {
      cur++;
      max = Math.max(max, cur);
    } else {
      cur = 0;
    }
  }
  return max;
}

export function computeBadges(
  pacts: Pact[],
  activity: ActivityEvent[],
  wallet: Wallet | null
): Badge[] {
  const knownPacts = pacts.filter(
    (p) => p.status === "active" || p.status === "completed"
  );

  const bestStreak = knownPacts.length
    ? Math.max(...knownPacts.map((p) => maxConsecutive(p)))
    : 0;

  const totalWon = activity
    .filter((a) => a.type === "partner_missed" && a.amount)
    .reduce((acc, a) => acc + (a.amount ?? 0), 0);

  const totalCheckIns = activity.filter((a) => a.type === "check_in").length;

  const hasBond = activity.some((a) => a.type === "bond_placed");

  const highRoller = knownPacts.some((p) => p.stakePerDay >= 0.2);

  const hasCompleted = pacts.some((p) => p.status === "completed");

  const ironStreak = pacts
    .filter((p) => p.status === "completed")
    .some((p) => {
      for (let d = 1; d < p.currentDay; d++) {
        if (!p.checkIns[d]?.you) return false;
      }
      return true;
    });

  const sharedStat = activity.some((a) => a.type === "milestone");

  return [
    {
      id: "ignition",
      name: "Ignition",
      description: "Created your first pact",
      icon: "zap",
      color: "#836EF9",
      unlocked: knownPacts.length > 0,
    },
    {
      id: "skin_in",
      name: "Skin In",
      description: "Logged your first daily check-in",
      icon: "check-circle",
      color: "#836EF9",
      unlocked: totalCheckIns >= 1,
    },
    {
      id: "week_warrior",
      name: "Week Warrior",
      description: "7 consecutive check-ins on any pact",
      icon: "sun",
      color: "#F59E0B",
      unlocked: bestStreak >= 7,
    },
    {
      id: "fortnight",
      name: "Fortnight",
      description: "14 consecutive check-ins",
      icon: "star",
      color: "#10B981",
      unlocked: bestStreak >= 14,
    },
    {
      id: "month_monk",
      name: "Month Monk",
      description: "30 consecutive check-ins",
      icon: "award",
      color: "#836EF9",
      unlocked: bestStreak >= 30,
    },
    {
      id: "vault_raider",
      name: "Vault Raider",
      description: "Won 0.5+ MON from partner forfeits",
      icon: "archive",
      color: "#FF6B35",
      unlocked: totalWon >= 0.5,
    },
    {
      id: "high_roller",
      name: "High Roller",
      description: "Staked 0.2+ MON per day on any pact",
      icon: "trending-up",
      color: "#FF6B35",
      unlocked: highRoller,
    },
    {
      id: "bond_magnet",
      name: "Bond Magnet",
      description: "Had a Bounty Bond placed on your pact",
      icon: "users",
      color: "#06B6D4",
      unlocked: hasBond,
    },
    {
      id: "iron_streak",
      name: "Iron Streak",
      description: "Completed a pact with zero misses",
      icon: "target",
      color: "#836EF9",
      unlocked: ironStreak,
    },
    {
      id: "finisher",
      name: "Finisher",
      description: "Completed your first full pact",
      icon: "flag",
      color: "#10B981",
      unlocked: hasCompleted,
    },
  ];
}
