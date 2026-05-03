import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Wallet, Pact, ActivityEvent, LeaderboardEntry, Bond } from "./types";
import { generateWalletAddress, generateFakeTxHash, simulatePartnerActivity, computePactPnL, getPartnerStake, getSuddenDeath, generateSupporter, generateUsername, isCheckedInToday } from "./pactEngine";
import { generatePhrase, storeAddressForPhrase, lookupAddressByPhrase } from "./mnemonic";

type PactsContextType = {
  wallet: Wallet | null;
  pacts: Pact[];
  activity: ActivityEvent[];
  leaderboard: LeaderboardEntry[];
  hasSeenOnboarding: boolean;
  completeOnboarding: () => Promise<void>;
  createPact: (pact: Omit<Pact, "id" | "status" | "checkIns" | "currentDay">) => Promise<string>;
  checkIn: (pactId: string) => Promise<void>;
  simulateTick: () => Promise<PartnerMissEvent[]>;
  placeBond: (pactId: string, amount: number) => Promise<Bond | null>;
  updateWallet: (patch: Partial<Pick<Wallet, "username" | "avatarUri">>) => Promise<void>;
  deposit: (amount: number) => Promise<void>;
  withdraw: (amount: number, receiverAddress: string) => Promise<boolean>;
  archivePact: (pactId: string) => Promise<void>;
  resetAll: () => Promise<void>;
  restoreWallet: (phrase: string[]) => Promise<"ok" | "not_found">;
  isLoading: boolean;
  pendingWin: PartnerMissEvent | null;
  dismissPendingWin: () => void;
  pendingMilestone: MilestoneEvent | null;
  dismissPendingMilestone: () => void;
};

export type PartnerMissEvent = {
  pactId: string;
  partnerName: string;
  habit: string;
  amount: number;
  day: number;
  txHash: string;
};

export type MilestoneEvent = {
  pactId: string;
  habit: string;
  partnerName: string;
  day: number;
  durationDays: number;
  totalEarned: number;
};

const MILESTONE_DAYS = [7, 14, 21, 30];

const PactsContext = createContext<PactsContextType | null>(null);

const STORAGE_KEY = "@streakstake_data";

export function PactsProvider({ children }: { children: ReactNode }) {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [pacts, setPacts] = useState<Pact[]>([]);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingWin, setPendingWin] = useState<PartnerMissEvent | null>(null);
  const [pendingMilestone, setPendingMilestone] = useState<MilestoneEvent | null>(null);
  const [lastTickAt, setLastTickAt] = useState<number>(0);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!isLoading && hasSeenOnboarding && wallet && pacts.length > 0) {
      const now = Date.now();
      if (now - lastTickAt > 8000) {
        setLastTickAt(now);
        simulateTick();
      }
    }
  }, [isLoading, hasSeenOnboarding, wallet, pacts.length]);

  const dismissPendingWin = () => setPendingWin(null);
  const dismissPendingMilestone = () => setPendingMilestone(null);

  const loadData = async () => {
    try {
      const dataStr = await AsyncStorage.getItem(STORAGE_KEY);
      if (dataStr) {
        const data = JSON.parse(dataStr);
        let walletData: Wallet | null = data.wallet ?? null;
        if (walletData && !walletData.username) {
          walletData = { ...walletData, username: generateUsername() };
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, wallet: walletData }));
        }
        setWallet(walletData);
        setPacts(data.pacts || []);
        setActivity(data.activity || []);
        setLeaderboard(data.leaderboard || []);
        setHasSeenOnboarding(data.hasSeenOnboarding || false);
      }
    } catch (e) {
      console.error("Failed to load data", e);
    } finally {
      setIsLoading(false);
    }
  };

  const saveData = async (data: any) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error("Failed to save data", e);
    }
  };

  const completeOnboarding = async () => {
    const newWallet: Wallet = {
      address: generateWalletAddress(),
      username: generateUsername(),
      balance: 5.0,
      createdAt: Date.now(),
    };

    const demoPacts: Pact[] = [
      {
        id: "demo-1",
        partnerAddress: "0xabcdef1234567890abcdef1234567890abcdef12",
        partnerName: "kemi.eth",
        habit: "Gym 3x this week",
        stakePerDay: 0.1,
        durationDays: 14,
        startDate: Date.now() - 12 * 86400000,
        status: "active",
        checkIns: {
          1: { you: true, partner: true },
          2: { you: true, partner: true },
          3: { you: true, partner: true },
          4: { you: true, partner: true },
          5: { you: true, partner: true },
          6: { you: true, partner: true },
          7: { you: true, partner: true },
          8: { you: true, partner: true },
          9: { you: true, partner: true },
          10: { you: false, partner: true },
          11: { you: true, partner: false },
          12: { you: true, partner: true }
        },
        currentDay: 13,
        bonds: [
          {
            id: "bond-1",
            supporterName: "alex.eth",
            supporterAddress: "0x4f12c98a7e23b1c6d8e9f0a1b2c3d4e5f6789abc",
            amount: 0.20,
            placedAt: Date.now() - 9 * 86400000,
            status: "active",
          },
          {
            id: "bond-2",
            supporterName: "zoe.mon",
            supporterAddress: "0x9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b",
            amount: 0.10,
            placedAt: Date.now() - 6 * 86400000,
            status: "active",
          },
        ],
      },
      {
        id: "demo-2",
        partnerAddress: "0x9876543210fedcba9876543210fedcba98765432",
        partnerName: "marcus.mon",
        habit: "Meditate 10 minutes daily",
        stakePerDay: 0.05,
        durationDays: 30,
        startDate: Date.now() - 11 * 86400000,
        status: "active",
        checkIns: { 1: { you: true, partner: true }, 2: { you: true, partner: true }, 3: { you: true, partner: false }, 4: { you: true, partner: true }, 11: { you: true, partner: true } },
        currentDay: 12
      }
    ];

    const day = 86400000;
    const demoActivity: ActivityEvent[] = [
      { id: "a1",  pactId: "demo-1", type: "pact_created",   timestamp: Date.now() - 12  * day, message: "Pact created with kemi.eth",           txHash: generateFakeTxHash() },
      { id: "a2",  pactId: "demo-2", type: "pact_created",   timestamp: Date.now() - 11  * day, message: "Pact created with marcus.mon",          txHash: generateFakeTxHash() },
      { id: "a3",  pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 8   * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a4",  pactId: "demo-1", type: "partner_missed", timestamp: Date.now() - 3   * day, message: "kemi.eth missed Gym",        amount: 0.10,  txHash: generateFakeTxHash() },
      { id: "a5",  pactId: "demo-1", type: "you_missed",     timestamp: Date.now() - 4   * day, message: "You missed Gym",             amount: -0.10, txHash: generateFakeTxHash() },
      { id: "a6",  pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 22  * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a7",  pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 28  * day, message: "marcus.mon missed Meditate", amount: 0.10,  txHash: generateFakeTxHash() },
      { id: "a8",  pactId: "demo-1", type: "you_missed",     timestamp: Date.now() - 35  * day, message: "You missed Gym",             amount: -0.05, txHash: generateFakeTxHash() },
      { id: "a9",  pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 42  * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a10", pactId: "demo-1", type: "partner_missed", timestamp: Date.now() - 48  * day, message: "kemi.eth missed Gym",        amount: 0.25,  txHash: generateFakeTxHash() },
      { id: "a11", pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 55  * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a12", pactId: "demo-1", type: "partner_missed", timestamp: Date.now() - 70  * day, message: "kemi.eth missed Gym",        amount: 0.10,  txHash: generateFakeTxHash() },
      { id: "a13", pactId: "demo-1", type: "you_missed",     timestamp: Date.now() - 78  * day, message: "You missed Gym",             amount: -0.10, txHash: generateFakeTxHash() },
      { id: "a14", pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 95  * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a15", pactId: "demo-1", type: "partner_missed", timestamp: Date.now() - 110 * day, message: "kemi.eth missed Gym",        amount: 0.10,  txHash: generateFakeTxHash() },
      { id: "a16", pactId: "demo-1", type: "you_missed",     timestamp: Date.now() - 125 * day, message: "You missed Gym",             amount: -0.10, txHash: generateFakeTxHash() },
      { id: "a17", pactId: "demo-2", type: "partner_missed", timestamp: Date.now() - 140 * day, message: "marcus.mon missed Meditate", amount: 0.05,  txHash: generateFakeTxHash() },
      { id: "a18", pactId: "demo-1", type: "partner_missed", timestamp: Date.now() - 155 * day, message: "kemi.eth missed Gym",        amount: 0.50,  txHash: generateFakeTxHash() },
    ];

    const demoLeaderboard: LeaderboardEntry[] = Array.from({ length: 15 }).map((_, i) => ({
      rank: i + 1,
      address: generateWalletAddress(),
      name: `User ${i + 1}`,
      value: Math.floor(Math.random() * 100),
      label: "days"
    }));

    const phrase = generatePhrase(newWallet.address);
    await storeAddressForPhrase(phrase, newWallet.address);

    setWallet(newWallet);
    setPacts(demoPacts);
    setActivity(demoActivity);
    setLeaderboard(demoLeaderboard);
    setHasSeenOnboarding(true);

    await saveData({ wallet: newWallet, pacts: demoPacts, activity: demoActivity, leaderboard: demoLeaderboard, hasSeenOnboarding: true });
  };

  const createPact = async (pact: Omit<Pact, "id" | "status" | "checkIns" | "currentDay">): Promise<string> => {
    const newPact: Pact = {
      ...pact,
      id: Math.random().toString(36).substr(2, 9),
      status: "active",
      checkIns: {},
      currentDay: 1
    };

    const newActivity: ActivityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      pactId: newPact.id,
      type: "pact_created",
      timestamp: Date.now(),
      message: `Pact created with ${pact.partnerName}`,
      txHash: generateFakeTxHash()
    };

    const newPacts = [newPact, ...pacts];
    const newActivities = [newActivity, ...activity];

    setPacts(newPacts);
    setActivity(newActivities);

    await saveData({ wallet, pacts: newPacts, activity: newActivities, leaderboard, hasSeenOnboarding });
    return newPact.id;
  };

  const checkIn = async (pactId: string) => {
    const pactIndex = pacts.findIndex(p => p.id === pactId);
    if (pactIndex === -1) return;

    const pact = pacts[pactIndex];
    if (isCheckedInToday(pact)) return;
    const currentDay = pact.currentDay;

    const updatedCheckIns = { ...pact.checkIns };
    if (!updatedCheckIns[currentDay]) {
      updatedCheckIns[currentDay] = { you: true, partner: false };
    } else {
      updatedCheckIns[currentDay] = { ...updatedCheckIns[currentDay], you: true };
    }

    const updatedPact = { ...pact, checkIns: updatedCheckIns, lastCheckInAt: Date.now() };
    const newPacts = [...pacts];
    newPacts[pactIndex] = updatedPact;

    const newActivity: ActivityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      pactId: pact.id,
      type: "check_in",
      timestamp: Date.now(),
      message: `Checked in: ${pact.habit}`,
      txHash: generateFakeTxHash(),
      day: currentDay,
    };

    const newActivities: ActivityEvent[] = [newActivity];

    const isMilestone = MILESTONE_DAYS.includes(currentDay) && currentDay <= pact.durationDays;
    if (isMilestone) {
      const totalEarned = computePactPnL(updatedPact);
      const milestoneActivity: ActivityEvent = {
        id: Math.random().toString(36).substr(2, 9),
        pactId: pact.id,
        type: "milestone",
        timestamp: Date.now(),
        message: `${currentDay}-day streak on ${pact.habit}`,
      };
      newActivities.unshift(milestoneActivity);
      setPendingMilestone({
        pactId: pact.id,
        habit: pact.habit,
        partnerName: pact.partnerName,
        day: currentDay,
        durationDays: pact.durationDays,
        totalEarned: Math.max(0, totalEarned),
      });
    }

    const updatedActivity = [...newActivities, ...activity];

    setPacts(newPacts);
    setActivity(updatedActivity);

    await saveData({ wallet, pacts: newPacts, activity: updatedActivity, leaderboard, hasSeenOnboarding });
  };

  const simulateTick = async (): Promise<PartnerMissEvent[]> => {
    if (!wallet || pacts.length === 0) return [];

    const wins: PartnerMissEvent[] = [];
    const updatedPacts = pacts.map((pact) => {
      if (pact.status !== "active") return pact;
      if (Math.random() > 0.45) return pact;

      const missDay = Math.max(1, pact.currentDay - 1);
      const existing = pact.checkIns[missDay];
      if (existing && existing.partner === false) return pact;

      const updatedCheckIns = {
        ...pact.checkIns,
        [missDay]: { you: existing?.you ?? true, partner: false },
      };

      const sd = getSuddenDeath(pact);
      const winAmount = sd.active && missDay >= sd.startDay
        ? getPartnerStake(pact) * sd.multiplier
        : getPartnerStake(pact);

      wins.push({
        pactId: pact.id,
        partnerName: pact.partnerName,
        habit: pact.habit,
        amount: winAmount,
        day: missDay,
        txHash: generateFakeTxHash(),
      });

      return { ...pact, checkIns: updatedCheckIns };
    });

    if (wins.length === 0) return [];

    const totalGain = wins.reduce((sum, w) => sum + w.amount, 0);
    const updatedWallet: Wallet = { ...wallet, balance: wallet.balance + totalGain };

    const newActivities: ActivityEvent[] = wins.map((w) => ({
      id: Math.random().toString(36).substr(2, 9),
      pactId: w.pactId,
      type: "partner_missed",
      timestamp: Date.now(),
      message: `${w.partnerName} missed ${w.habit}`,
      amount: w.amount,
      txHash: w.txHash,
      day: w.day,
    }));

    const updatedActivity = [...newActivities, ...activity];

    setWallet(updatedWallet);
    setPacts(updatedPacts);
    setActivity(updatedActivity);
    setPendingWin(wins[0]);

    await saveData({
      wallet: updatedWallet,
      pacts: updatedPacts,
      activity: updatedActivity,
      leaderboard,
      hasSeenOnboarding,
    });

    return wins;
  };

  const placeBond = async (pactId: string, amount: number): Promise<Bond | null> => {
    if (!wallet) return null;
    const pact = pacts.find((p) => p.id === pactId);
    if (!pact) return null;

    const supporter = generateSupporter();
    const newBond: Bond = {
      id: Math.random().toString(36).substr(2, 9),
      supporterName: supporter.name,
      supporterAddress: supporter.address,
      amount,
      placedAt: Date.now(),
      status: "active",
    };

    const updatedPacts = pacts.map((p) =>
      p.id === pactId ? { ...p, bonds: [...(p.bonds ?? []), newBond] } : p
    );

    const newActivity: ActivityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      pactId,
      type: "bond_placed",
      timestamp: Date.now(),
      message: `${supporter.name} bonded ${amount.toFixed(2)} on ${pact.habit}`,
      amount,
      txHash: generateFakeTxHash(),
    };
    const updatedActivity = [newActivity, ...activity];

    setPacts(updatedPacts);
    setActivity(updatedActivity);
    await saveData({ wallet, pacts: updatedPacts, activity: updatedActivity, leaderboard, hasSeenOnboarding });
    return newBond;
  };

  const updateWallet = async (patch: Partial<Pick<Wallet, "username" | "avatarUri">>) => {
    if (!wallet) return;
    const cleaned: Partial<Wallet> = { ...patch };
    if (typeof cleaned.username === "string") {
      const trimmed = cleaned.username.trim();
      cleaned.username = trimmed.length === 0 ? wallet.username : trimmed.slice(0, 24);
    }
    const updated: Wallet = { ...wallet, ...cleaned };
    setWallet(updated);
    await saveData({ wallet: updated, pacts, activity, leaderboard, hasSeenOnboarding });
  };

  const deposit = async (amount: number) => {
    if (!wallet || amount <= 0) return;
    const rounded = Math.round(amount * 1000) / 1000;
    const updated: Wallet = { ...wallet, balance: Math.round((wallet.balance + rounded) * 1000) / 1000 };
    const newEvent: ActivityEvent = {
      id: Math.random().toString(36).slice(2),
      pactId: "wallet",
      type: "deposit",
      timestamp: Date.now(),
      message: `Deposited ${rounded.toFixed(3)} MON`,
      amount: rounded,
      txHash: generateFakeTxHash(),
    };
    const newActivity = [newEvent, ...activity];
    setWallet(updated);
    setActivity(newActivity);
    await saveData({ wallet: updated, pacts, activity: newActivity, leaderboard, hasSeenOnboarding });
  };

  const withdraw = async (amount: number, receiverAddress: string): Promise<boolean> => {
    if (!wallet || amount <= 0 || !receiverAddress.trim()) return false;
    const rounded = Math.round(amount * 1000) / 1000;
    if (rounded > wallet.balance) return false;
    const updated: Wallet = { ...wallet, balance: Math.round((wallet.balance - rounded) * 1000) / 1000 };
    const newEvent: ActivityEvent = {
      id: Math.random().toString(36).slice(2),
      pactId: "wallet",
      type: "withdraw",
      timestamp: Date.now(),
      message: `Withdrew ${rounded.toFixed(3)} MON to ${receiverAddress.trim()}`,
      amount: rounded,
      txHash: generateFakeTxHash(),
    };
    const newActivity = [newEvent, ...activity];
    setWallet(updated);
    setActivity(newActivity);
    await saveData({ wallet: updated, pacts, activity: newActivity, leaderboard, hasSeenOnboarding });
    return true;
  };

  const archivePact = async (pactId: string) => {
    const updatedPacts = pacts.map((p) =>
      p.id === pactId ? { ...p, status: "archived" as const } : p
    );
    setPacts(updatedPacts);
    await saveData({ wallet, pacts: updatedPacts, activity, leaderboard, hasSeenOnboarding });
  };

  const resetAll = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setWallet(null);
    setPacts([]);
    setActivity([]);
    setLeaderboard([]);
    setHasSeenOnboarding(false);
  };

  const restoreWallet = async (phrase: string[]): Promise<"ok" | "not_found"> => {
    const address = await lookupAddressByPhrase(phrase);
    if (!address) return "not_found";
    const restoredWallet: Wallet = {
      address,
      username: generateUsername(),
      balance: 5.0,
      createdAt: Date.now(),
    };
    setWallet(restoredWallet);
    setPacts([]);
    setActivity([]);
    setLeaderboard([]);
    setHasSeenOnboarding(true);
    await saveData({ wallet: restoredWallet, pacts: [], activity: [], leaderboard: [], hasSeenOnboarding: true });
    return "ok";
  };

  return (
    <PactsContext.Provider value={{ wallet, pacts, activity, leaderboard, hasSeenOnboarding, completeOnboarding, createPact, checkIn, simulateTick, placeBond, updateWallet, deposit, withdraw, archivePact, resetAll, restoreWallet, isLoading, pendingWin, dismissPendingWin, pendingMilestone, dismissPendingMilestone }}>
      {children}
    </PactsContext.Provider>
  );
}

export function usePacts() {
  const context = useContext(PactsContext);
  if (!context) {
    throw new Error("usePacts must be used within a PactsProvider");
  }
  return context;
}
