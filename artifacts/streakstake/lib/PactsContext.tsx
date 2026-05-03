import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Wallet, Pact, ActivityEvent, LeaderboardEntry, Bond, PactInvite } from "./types";
import { generateWalletAddress, generateFakeTxHash, computePactPnL, getPartnerStake, getSuddenDeath, generateSupporter, generateUsername, isCheckedInToday } from "./pactEngine";
import { generatePhrase, storeAddressForPhrase, lookupAddressByPhrase, loadWalletMetadata, storeWalletMetadata } from "./mnemonic";
import { scheduleInviteNotification, sendInviteResponseNotification, pushInviteToInbox, pushInviteResponseToInbox, removeNotificationItem } from "@/hooks/useReminderNotification";
import { apiSendInvite, apiFetchIncomingInvites, apiRespondToInvite } from "./inviteApi";

type PactsContextType = {
  wallet: Wallet | null;
  pacts: Pact[];
  activity: ActivityEvent[];
  leaderboard: LeaderboardEntry[];
  invites: PactInvite[];
  hasSeenOnboarding: boolean;
  themeMode: "Light" | "Dark";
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
  sendInvite: (params: { toName: string; habit: string; stakePerDay: number; durationDays: number }) => Promise<void>;
  acceptInvite: (inviteId: string, notifItemId?: string) => Promise<void>;
  rejectInvite: (inviteId: string, notifItemId?: string) => Promise<void>;
  isLoading: boolean;
  pendingWin: PartnerMissEvent | null;
  dismissPendingWin: () => void;
  pendingMilestone: MilestoneEvent | null;
  dismissPendingMilestone: () => void;
  hasSeenHomeHint: boolean;
  dismissHomeHint: () => Promise<void>;
  setThemeMode: (mode: "Light" | "Dark") => Promise<void>;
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
  const [invites, setInvites] = useState<PactInvite[]>([]);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const [hasSeenHomeHint, setHasSeenHomeHint] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingWin, setPendingWin] = useState<PartnerMissEvent | null>(null);
  const [pendingMilestone, setPendingMilestone] = useState<MilestoneEvent | null>(null);
  const [lastTickAt, setLastTickAt] = useState<number>(0);
  const [themeMode, setThemeModeState] = useState<"Light" | "Dark">("Dark");

  useEffect(() => { loadData(); }, []);
  useEffect(() => {
    if (!isLoading && hasSeenOnboarding && wallet && pacts.length > 0) {
      const now = Date.now();
      if (now - lastTickAt > 8000) {
        setLastTickAt(now);
        simulateTick();
      }
    }
  }, [isLoading, hasSeenOnboarding, wallet, pacts.length]);

  // Poll the shared backend every 12 seconds for incoming invites addressed to this user's username.
  useEffect(() => {
    if (!wallet?.username || !hasSeenOnboarding) return;
    const pollInvites = async () => {
      const remoteInvites = await apiFetchIncomingInvites(wallet.username!);
      if (!remoteInvites.length) return;
      setInvites((prev) => {
        const existingIds = new Set(prev.map((i) => i.id));
        const newOnes = remoteInvites.filter((r) => !existingIds.has(r.id));
        if (!newOnes.length) return prev;
        // Push a notification for each genuinely new invite
        newOnes.forEach((inv) => {
          pushInviteToInbox({
            inviteId: inv.id,
            fromName: inv.fromName,
            habit: inv.habit,
            stakePerDay: inv.stakePerDay,
            durationDays: inv.durationDays,
          });
        });
        const merged = [...newOnes, ...prev];
        // Persist merged invites (fire-and-forget)
        AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
          if (!raw) return;
          try {
            const data = JSON.parse(raw);
            AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, invites: merged }));
          } catch {}
        });
        return merged;
      });
    };
    pollInvites();
    const id = setInterval(pollInvites, 12_000);
    return () => clearInterval(id);
  }, [wallet?.username, hasSeenOnboarding]);

  const dismissPendingWin = () => setPendingWin(null);
  const dismissPendingMilestone = () => setPendingMilestone(null);

  const loadData = async () => {
    try {
      const dataStr = await AsyncStorage.getItem(STORAGE_KEY);
      if (dataStr) {
        const data = JSON.parse(dataStr);
        let walletData: Wallet | null = data.wallet ?? null;
        if (walletData && !walletData.username) {
          const meta = await loadWalletMetadata(walletData.address);
          walletData = { ...walletData, username: meta?.username ?? generateUsername() };
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, wallet: walletData }));
        }
        setWallet(walletData);
        setPacts(data.pacts || []);
        setActivity(data.activity || []);
        setLeaderboard(data.leaderboard || []);
        setInvites(data.invites || []);
        setHasSeenOnboarding(data.hasSeenOnboarding || false);
        setHasSeenHomeHint(data.hasSeenHomeHint || false);
        setThemeModeState(data.themeMode === "Light" ? "Light" : "Dark");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const saveData = async (data: any) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  };

  const completeOnboarding = async () => {
    const newWallet: Wallet = { address: generateWalletAddress(), username: generateUsername(), balance: 5.0, createdAt: Date.now() };
    const demoPacts: Pact[] = [];
    const demoActivity: ActivityEvent[] = [];
    const demoLeaderboard: LeaderboardEntry[] = [];
    const demoInvites: PactInvite[] = [];
    const phrase = generatePhrase(newWallet.address);
    await storeAddressForPhrase(phrase, newWallet.address);
    await storeWalletMetadata(newWallet.address, { username: newWallet.username });
    setWallet(newWallet);
    setPacts(demoPacts);
    setActivity(demoActivity);
    setLeaderboard(demoLeaderboard);
    setInvites(demoInvites);
    setHasSeenOnboarding(true);
    await saveData({ wallet: newWallet, pacts: demoPacts, activity: demoActivity, leaderboard: demoLeaderboard, invites: demoInvites, hasSeenOnboarding: true, hasSeenHomeHint: false, themeMode });
  };

  const createPact = async (pact: Omit<Pact, "id" | "status" | "checkIns" | "currentDay">): Promise<string> => {
    const newPact: Pact = { ...pact, id: Math.random().toString(36).substr(2, 9), status: "active", checkIns: {}, currentDay: 1 };
    const newActivity: ActivityEvent = { id: Math.random().toString(36).substr(2, 9), pactId: newPact.id, type: "pact_created", timestamp: Date.now(), message: `Pact created with ${pact.partnerName}`, txHash: generateFakeTxHash() };
    const newPacts = [newPact, ...pacts];
    const newActivities = [newActivity, ...activity];
    setPacts(newPacts);
    setActivity(newActivities);
    await saveData({ wallet, pacts: newPacts, activity: newActivities, leaderboard, invites, hasSeenOnboarding, themeMode });
    return newPact.id;
  };

  const checkIn = async (pactId: string) => {
    const pactIndex = pacts.findIndex(p => p.id === pactId);
    if (pactIndex === -1) return;
    const pact = pacts[pactIndex];
    if (isCheckedInToday(pact)) return;
    const currentDay = pact.currentDay;
    const updatedCheckIns = { ...pact.checkIns };
    if (!updatedCheckIns[currentDay]) updatedCheckIns[currentDay] = { you: true, partner: false };
    else updatedCheckIns[currentDay] = { ...updatedCheckIns[currentDay], you: true };
    const updatedPact = { ...pact, checkIns: updatedCheckIns, lastCheckInAt: Date.now() };
    const newPacts = [...pacts];
    newPacts[pactIndex] = updatedPact;
    const newActivity: ActivityEvent = { id: Math.random().toString(36).substr(2, 9), pactId: pact.id, type: "check_in", timestamp: Date.now(), message: `Checked in: ${pact.habit}`, txHash: generateFakeTxHash(), day: currentDay };
    const newActivities: ActivityEvent[] = [newActivity];
    const isMilestone = MILESTONE_DAYS.includes(currentDay) && currentDay <= pact.durationDays;
    if (isMilestone) {
      const totalEarned = computePactPnL(updatedPact);
      newActivities.unshift({ id: Math.random().toString(36).substr(2, 9), pactId: pact.id, type: "milestone", timestamp: Date.now(), message: `${currentDay}-day streak on ${pact.habit}` });
      setPendingMilestone({ pactId: pact.id, habit: pact.habit, partnerName: pact.partnerName, day: currentDay, durationDays: pact.durationDays, totalEarned: Math.max(0, totalEarned) });
    }
    const updatedActivity = [...newActivities, ...activity];
    setPacts(newPacts);
    setActivity(updatedActivity);
    await saveData({ wallet, pacts: newPacts, activity: updatedActivity, leaderboard, invites, hasSeenOnboarding, themeMode });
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
      const updatedCheckIns = { ...pact.checkIns, [missDay]: { you: existing?.you ?? true, partner: false } };
      const sd = getSuddenDeath(pact);
      const winAmount = sd.active && missDay >= sd.startDay ? getPartnerStake(pact) * sd.multiplier : getPartnerStake(pact);
      wins.push({ pactId: pact.id, partnerName: pact.partnerName, habit: pact.habit, amount: winAmount, day: missDay, txHash: generateFakeTxHash() });
      return { ...pact, checkIns: updatedCheckIns };
    });
    if (wins.length === 0) return [];
    const totalGain = wins.reduce((sum, w) => sum + w.amount, 0);
    const updatedWallet: Wallet = { ...wallet, balance: wallet.balance + totalGain };
    const newActivities: ActivityEvent[] = wins.map((w) => ({ id: Math.random().toString(36).substr(2, 9), pactId: w.pactId, type: "partner_missed", timestamp: Date.now(), message: `${w.partnerName} missed ${w.habit}`, amount: w.amount, txHash: w.txHash, day: w.day }));
    const updatedActivity = [...newActivities, ...activity];
    setWallet(updatedWallet);
    setPacts(updatedPacts);
    setActivity(updatedActivity);
    setPendingWin(wins[0]);
    await saveData({ wallet: updatedWallet, pacts: updatedPacts, activity: updatedActivity, leaderboard, invites, hasSeenOnboarding, hasSeenHomeHint, themeMode });
    return wins;
  };

  const placeBond = async (pactId: string, amount: number): Promise<Bond | null> => {
    if (!wallet) return null;
    const pact = pacts.find((p) => p.id === pactId);
    if (!pact) return null;
    const supporter = generateSupporter();
    const newBond: Bond = { id: Math.random().toString(36).substr(2, 9), supporterName: supporter.name, supporterAddress: supporter.address, amount, placedAt: Date.now(), status: "active" };
    const updatedPacts = pacts.map((p) => p.id === pactId ? { ...p, bonds: [...(p.bonds ?? []), newBond] } : p);
    const newActivity: ActivityEvent = { id: Math.random().toString(36).substr(2, 9), pactId, type: "bond_placed", timestamp: Date.now(), message: `${supporter.name} bonded ${amount.toFixed(2)} on ${pact.habit}`, amount, txHash: generateFakeTxHash() };
    const updatedActivity = [newActivity, ...activity];
    setPacts(updatedPacts);
    setActivity(updatedActivity);
    await saveData({ wallet, pacts: updatedPacts, activity: updatedActivity, leaderboard, invites, hasSeenOnboarding, themeMode });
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
    await storeWalletMetadata(updated.address, { username: updated.username });
    await saveData({ wallet: updated, pacts, activity, leaderboard, invites, hasSeenOnboarding, themeMode });
  };

  const deposit = async (amount: number) => {
    if (!wallet || amount <= 0) return;
    const rounded = Math.round(amount * 1000) / 1000;
    const updated: Wallet = { ...wallet, balance: Math.round((wallet.balance + rounded) * 1000) / 1000 };
    const newEvent: ActivityEvent = { id: Math.random().toString(36).slice(2), pactId: "wallet", type: "deposit", timestamp: Date.now(), message: `Deposited ${rounded.toFixed(3)} MON`, amount: rounded, txHash: generateFakeTxHash() };
    const newActivity = [newEvent, ...activity];
    setWallet(updated);
    setActivity(newActivity);
    await saveData({ wallet: updated, pacts, activity: newActivity, leaderboard, invites, hasSeenOnboarding, themeMode });
  };

  const withdraw = async (amount: number, receiverAddress: string): Promise<boolean> => {
    if (!wallet || amount <= 0 || !receiverAddress.trim()) return false;
    const rounded = Math.round(amount * 1000) / 1000;
    if (rounded > wallet.balance) return false;
    const updated: Wallet = { ...wallet, balance: Math.round((wallet.balance - rounded) * 1000) / 1000 };
    const newEvent: ActivityEvent = { id: Math.random().toString(36).slice(2), pactId: "wallet", type: "withdraw", timestamp: Date.now(), message: `Withdrew ${rounded.toFixed(3)} MON to ${receiverAddress.trim()}`, amount: rounded, txHash: generateFakeTxHash() };
    const newActivity = [newEvent, ...activity];
    setWallet(updated);
    setActivity(newActivity);
    await saveData({ wallet: updated, pacts, activity: newActivity, leaderboard, invites, hasSeenOnboarding, themeMode });
    return true;
  };

  const sendInvite = async (params: { toName: string; habit: string; stakePerDay: number; durationDays: number }) => {
    if (!wallet) return;
    const recipient = params.toName.trim();
    const newInvite: PactInvite = {
      id: Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2),
      fromAddress: wallet.address,
      fromName: wallet.username ?? "You",
      toName: recipient.toLowerCase(),
      habit: params.habit.trim(),
      stakePerDay: params.stakePerDay,
      durationDays: params.durationDays,
      sentAt: Date.now(),
      status: "pending",
    };
    const updatedInvites = [newInvite, ...invites];
    setInvites(updatedInvites);
    await saveData({ wallet, pacts, activity, leaderboard, invites: updatedInvites, hasSeenOnboarding, themeMode });
    // Send to shared backend — the recipient's device will pick it up on their next poll.
    await apiSendInvite(newInvite);
  };

  const acceptInvite = async (inviteId: string, notifItemId?: string) => {
    const invite = invites.find((i) => i.id === inviteId);
    if (!invite) return;
    // Create a real pact from the accepted invite
    const newPact: Pact = {
      id: Math.random().toString(36).substr(2, 9),
      partnerAddress: invite.fromAddress,
      partnerName: invite.fromName,
      habit: invite.habit,
      stakePerDay: invite.stakePerDay,
      durationDays: invite.durationDays,
      startDate: Date.now(),
      status: "active",
      checkIns: {},
      currentDay: 1,
    };
    const newPacts = [newPact, ...pacts];
    const newActivityEvent: ActivityEvent = {
      id: Math.random().toString(36).substr(2, 9),
      pactId: newPact.id,
      type: "pact_created",
      timestamp: Date.now(),
      message: `Accepted pact invite from ${invite.fromName}: ${invite.habit}`,
      txHash: generateFakeTxHash(),
    };
    const updatedInvites = invites.map((i) => i.id === inviteId ? { ...i, status: "accepted" as const } : i);
    const updatedActivity = [newActivityEvent, ...activity];
    setPacts(newPacts);
    setActivity(updatedActivity);
    setInvites(updatedInvites);
    if (notifItemId) await removeNotificationItem(notifItemId);
    await pushInviteResponseToInbox({ fromName: "You", habit: invite.habit, accepted: true });
    await saveData({ wallet, pacts: newPacts, activity: updatedActivity, leaderboard, invites: updatedInvites, hasSeenOnboarding, hasSeenHomeHint, themeMode });
    await Promise.all([
      sendInviteResponseNotification({ from: invite.fromName, habit: invite.habit, accepted: true }),
      apiRespondToInvite(inviteId, "accepted"),
    ]);
  };

  const rejectInvite = async (inviteId: string, notifItemId?: string) => {
    const invite = invites.find((i) => i.id === inviteId);
    if (!invite) return;
    const updatedInvites = invites.map((i) => i.id === inviteId ? { ...i, status: "rejected" as const } : i);
    setInvites(updatedInvites);
    if (notifItemId) await removeNotificationItem(notifItemId);
    await pushInviteResponseToInbox({ fromName: "You", habit: invite.habit, accepted: false });
    await saveData({ wallet, pacts, activity, leaderboard, invites: updatedInvites, hasSeenOnboarding, hasSeenHomeHint, themeMode });
    await Promise.all([
      sendInviteResponseNotification({ from: invite.fromName, habit: invite.habit, accepted: false }),
      apiRespondToInvite(inviteId, "rejected"),
    ]);
  };

  const archivePact = async (pactId: string) => {
    const updatedPacts = pacts.map((p) => p.id === pactId ? { ...p, status: "archived" as const } : p);
    setPacts(updatedPacts);
    await saveData({ wallet, pacts: updatedPacts, activity, leaderboard, invites, hasSeenOnboarding, hasSeenHomeHint, themeMode });
  };

  const resetAll = async () => {
    await AsyncStorage.removeItem(STORAGE_KEY);
    setWallet(null);
    setPacts([]);
    setActivity([]);
    setLeaderboard([]);
    setInvites([]);
    setHasSeenOnboarding(false);
  };

  const restoreWallet = async (phrase: string[]): Promise<"ok" | "not_found"> => {
    const address = await lookupAddressByPhrase(phrase);
    if (!address) return "not_found";
    const meta = await loadWalletMetadata(address);
    const restoredWallet: Wallet = { address, username: meta?.username ?? generateUsername(), balance: 5.0, createdAt: Date.now() };
    setWallet(restoredWallet);
    setPacts([]);
    setActivity([]);
    setLeaderboard([]);
    setInvites([]);
    setHasSeenOnboarding(true);
    await storeWalletMetadata(address, { username: restoredWallet.username });
    await saveData({ wallet: restoredWallet, pacts: [], activity: [], leaderboard: [], invites: [], hasSeenOnboarding: true, hasSeenHomeHint: false, themeMode });
    return "ok";
  };

  const setThemeMode = async (mode: "Light" | "Dark") => {
    setThemeModeState(mode);
    await saveData({ wallet, pacts, activity, leaderboard, invites, hasSeenOnboarding, hasSeenHomeHint, themeMode: mode });
  };

  const dismissHomeHint = async () => {
    setHasSeenHomeHint(true);
    await saveData({ wallet, pacts, activity, leaderboard, invites, hasSeenOnboarding, hasSeenHomeHint: true, themeMode });
  };

  return (
    <PactsContext.Provider value={{ wallet, pacts, activity, leaderboard, invites, hasSeenOnboarding, themeMode, completeOnboarding, createPact, checkIn, simulateTick, placeBond, updateWallet, deposit, withdraw, archivePact, resetAll, restoreWallet, sendInvite, acceptInvite, rejectInvite, isLoading, pendingWin, dismissPendingWin, pendingMilestone, dismissPendingMilestone, hasSeenHomeHint, dismissHomeHint, setThemeMode }}>
      {children}
    </PactsContext.Provider>
  );
}

export function usePacts() {
  const context = useContext(PactsContext);
  if (!context) throw new Error("usePacts must be used within a PactsProvider");
  return context;
}
