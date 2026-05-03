import React, { useState, useRef, useEffect } from "react";
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
  Share, Platform, TextInput, Image, Modal, KeyboardAvoidingView,
  Pressable, Switch, Animated,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { shortenAddress, generateAvatarGradient, computePactPnL } from "@/lib/pactEngine";
import { computeBadges } from "@/lib/badges";
import { BadgeShelf } from "@/components/BadgeShelf";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useNotificationSettings, formatReminderTime, ReminderSettings } from "@/hooks/useNotificationSettings";
import { scheduleReminder, requestReminderPermission } from "@/hooks/useReminderNotification";
import { getOrCreatePhrase, isPhraseBackedUp, markPhraseConfirmed } from "@/lib/mnemonic";

const PRESETS = [0.5, 1, 2, 5];

type TxModalProps = {
  visible: boolean;
  mode: "deposit" | "withdraw";
  balance: number;
  onClose: () => void;
  onConfirm: (amount: number, receiverAddress?: string) => Promise<void>;
};

function TxModal({ visible, mode, balance, onClose, onConfirm }: TxModalProps) {
  const colors = useColors();
  const [raw, setRaw] = useState("");
  const [receiver, setReceiver] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<TextInput>(null);

  const isDeposit = mode === "deposit";
  const amount = parseFloat(raw) || 0;
  const invalid = amount <= 0 || (!isDeposit && (amount > balance || receiver.trim().length === 0));

  const handleClose = () => {
    setRaw("");
    setReceiver("");
    setError("");
    onClose();
  };

  const handlePreset = (v: number) => {
    setRaw(String(v));
    setError("");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleConfirm = async () => {
    if (invalid) {
      if (!isDeposit && amount > balance) {
        setError("Insufficient balance.");
      } else if (!isDeposit && receiver.trim().length === 0) {
        setError("Enter a receiver address.");
      } else {
        setError("Enter a valid amount.");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await onConfirm(amount, receiver.trim());
    setLoading(false);
    setRaw("");
    setReceiver("");
    setError("");
    onClose();
  };

  const accentColor = isDeposit ? colors.primary : colors.accent;
  const gradientColors: [string, string] = isDeposit ? [colors.primary, "#6B4FE8"] : [colors.accent, "#cc4400"];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.overlay} onPress={handleClose}>
          <Pressable onPress={() => {}} style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}> 
            <View style={[styles.sheetIconRow, { backgroundColor: accentColor + "20" }]}> 
              <Feather name={isDeposit ? "arrow-down-circle" : "arrow-up-circle"} size={28} color={accentColor} />
            </View>
            <Text style={[styles.sheetTitle, { color: colors.text }]}>{isDeposit ? "Deposit MON" : "Withdraw MON"}</Text>
            <Text style={[styles.sheetSub, { color: colors.mutedForeground }]}> 
              {isDeposit ? "Funds will appear in your staking balance immediately." : `Send to the receiver address below.`}
            </Text>
            <View style={[styles.amountBox, { backgroundColor: colors.background, borderColor: error ? colors.destructive : accentColor }]}> 
              <Text style={[styles.amountCurrency, { color: colors.mutedForeground }]}>MON</Text>
              <TextInput
                ref={inputRef}
                value={raw}
                onChangeText={(t) => { setRaw(t.replace(/[^0-9.]/g, "")); setError(""); }}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.amountInput, { color: colors.text }]}
                autoFocus
              />
            </View>
            {!isDeposit && (
              <View style={[styles.receiverBox, { backgroundColor: colors.background, borderColor: receiver.trim().length ? colors.primary : colors.border }]}> 
                <Feather name="send" size={16} color={receiver.trim().length ? colors.primary : colors.mutedForeground} />
                <TextInput
                  value={receiver}
                  onChangeText={setReceiver}
                  placeholder="Receiver address"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.receiverInput, { color: colors.text }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                />
              </View>
            )}
            {error ? <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text> : null}
            <View style={styles.presets}>
              {PRESETS.map((v) => (
                <TouchableOpacity
                  key={v}
                  style={[styles.presetBtn, { borderColor: accentColor + "60", backgroundColor: accentColor + "12" }]}
                  onPress={() => handlePreset(v)}
                >
                  <Text style={[styles.presetText, { color: accentColor }]}>{v}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity onPress={handleConfirm} disabled={loading} activeOpacity={0.85}>
              <LinearGradient colors={gradientColors} style={styles.confirmBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
                <Text style={styles.confirmText}>{loading ? "Processing..." : isDeposit ? "DEPOSIT" : "WITHDRAW"}</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleClose} style={styles.cancelBtn}>
              <Text style={[styles.cancelText, { color: colors.mutedForeground }]}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export default function ProfileScreen() {
  const { wallet, pacts, activity, resetAll, updateWallet, deposit, withdraw } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState("");
  const [txModal, setTxModal] = useState<"withdraw" | null>(null);
  const [showDepositQR, setShowDepositQR] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [backedUp, setBackedUp] = useState(false);

  const { settings: notifSettings, saveSettings: saveNotifSettings, loaded: notifLoaded } = useNotificationSettings();
  const activePacts = pacts.filter(p => p.status === "active");

  useEffect(() => {
    if (wallet?.address) {
      isPhraseBackedUp(wallet.address).then(setBackedUp);
    }
  }, [wallet?.address]);

  const handleNotifToggle = async (val: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (val && Platform.OS !== "web") {
      const granted = await requestReminderPermission();
      if (!granted) {
        Alert.alert("Permission denied", "Enable notifications in your device settings to receive daily reminders.");
        return;
      }
    }
    const next = { ...notifSettings, enabled: val };
    await saveNotifSettings(next);
    if (val) await scheduleReminder(next, activePacts);
  };

  const handleTimeSave = async (next: ReminderSettings) => {
    await saveNotifSettings(next);
    if (next.enabled) await scheduleReminder(next, activePacts);
    setShowTimePicker(false);
  };

  const vaultNet = React.useMemo(() => {
    let n = 0;
    for (const a of activity) {
      if (typeof a.amount === "number" && (a.type === "partner_missed" || a.type === "you_missed")) {
        n += a.type === "partner_missed" ? a.amount : -Math.abs(a.amount);
      }
    }
    return n;
  }, [activity]);

  if (!wallet) return null;

  const handleCopy = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Clipboard.setStringAsync(wallet.address);
  };

  const handleReset = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Reset Wallet?", "This will delete all your simulated data.", [
      { text: "Cancel", style: "cancel" },
      { text: "Reset", style: "destructive", onPress: resetAll },
    ]);
  };

  const startEditingName = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTempName(wallet.username);
    setEditingName(true);
  };

  const commitName = async () => {
    setEditingName(false);
    if (tempName.trim() && tempName.trim() !== wallet.username) {
      await updateWallet({ username: tempName.trim() });
    }
  };

  const pickAvatar = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permission needed", "Allow photo library access to set a profile picture.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"] as any,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
        base64: true,
      });
      if (!result.canceled && result.assets[0]) {
        const a = result.assets[0];
        const uri = a.base64 ? `data:image/jpeg;base64,${a.base64}` : a.uri;
        await updateWallet({ avatarUri: uri });
      }
    } catch {
      Alert.alert("Couldn't open photos", "Please try again.");
    }
  };

  const removeAvatar = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert("Remove photo?", "Your gradient avatar will come back.", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => updateWallet({ avatarUri: undefined }) },
    ]);
  };

  const completedPacts = pacts.filter(p => p.status === "completed").length;
  const totalWon = pacts.reduce((acc, pact) => acc + computePactPnL(pact), 0);
  const currentStreak = pacts.reduce((acc, pact) => acc + pact.currentDay, 0);
  const badges = React.useMemo(() => computeBadges(pacts, activity, wallet), [pacts, activity, wallet]);

  const [c1, c2] = generateAvatarGradient(wallet.address);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const wins = activity.filter(a => a.type === "partner_missed").length;
    const losses = activity.filter(a => a.type === "you_missed").length;
    const total = wins + losses;
    const winRate = total === 0 ? 100 : Math.round((wins / total) * 100);
    const activePacts = pacts.filter(p => p.status === "active").length;
    const sign = vaultNet >= 0 ? "+" : "";
    const message = `I'm ${wallet.username} on StreakStake.\n\nLifetime: ${sign}${vaultNet.toFixed(2)} MON\nWin rate: ${winRate}%\nActive pacts: ${activePacts}\n\nMake your habits cost something. streakstake.app`;
    try {
      if (Platform.OS === "web") {
        const nav = typeof navigator !== "undefined" ? (navigator as any) : null;
        if (nav?.share) {
          await nav.share({ title: "My StreakStake stats", text: message });
        } else {
          await Clipboard.setStringAsync(message);
          Alert.alert("Stats copied", "Paste them into Twitter, Instagram, or anywhere.");
        }
      } else {
        await Share.share({ message, title: "My StreakStake stats" });
      }
    } catch {
      await Clipboard.setStringAsync(message);
      Alert.alert("Stats copied", "Paste them anywhere.");
    }
  };

  const openDeposit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowDepositQR(true);
  };
  const openWithdraw = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTxModal("withdraw");
  };

  return (
    <>
      <ScrollView
        style={[styles.container, { backgroundColor: colors.background }]}
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
        </View>
        <View style={[styles.walletCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
          <Text style={[styles.walletLabel, { color: colors.mutedForeground }]}>Wallet</Text>
          <Text style={[styles.walletValue, { color: colors.text }]}>{shortenAddress(wallet.address)}</Text>
        </View>
      </ScrollView>

      <WalletBackupModal
        visible={showBackup}
        address={wallet.address}
        onClose={() => setShowBackup(false)}
        onConfirmed={() => {
          setBackedUp(true);
          setShowBackup(false);
        }}
      />

      <TimePickerModal
        visible={showTimePicker}
        initial={notifSettings}
        onSave={handleTimeSave}
        onClose={() => setShowTimePicker(false)}
      />

      <DepositModal
        visible={showDepositQR}
        address={wallet.address}
        onClose={() => setShowDepositQR(false)}
      />
      <TxModal
        visible={txModal === "withdraw"}
        mode="withdraw"
        balance={wallet.balance}
        onClose={() => setTxModal(null)}
        onConfirm={async (amount, receiverAddress) => {
          if (!receiverAddress) return;
          await withdraw(amount, receiverAddress);
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  walletCard: { marginHorizontal: 20, borderWidth: 1, borderRadius: 18, padding: 16 },
  walletLabel: { fontSize: 12, fontFamily: "Inter_500Medium" },
  walletValue: { fontSize: 16, fontFamily: "Inter_700Bold", marginTop: 6 },
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", padding: 20 },
  sheet: { borderRadius: 24, borderWidth: 1, padding: 18 },
  sheetIconRow: { width: 52, height: 52, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 22, fontFamily: "Inter_700Bold" },
  sheetSub: { fontSize: 13, fontFamily: "Inter_400Regular", marginTop: 6, marginBottom: 16 },
  amountBox: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, height: 58 },
  amountCurrency: { fontSize: 14, fontFamily: "Inter_700Bold", marginRight: 8 },
  amountInput: { flex: 1, fontSize: 18, fontFamily: "Inter_600SemiBold" },
  receiverBox: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, height: 52, marginTop: 12, gap: 10 },
  receiverInput: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  errorText: { marginTop: 10, fontSize: 13, fontFamily: "Inter_500Medium" },
  presets: { flexDirection: "row", gap: 10, marginTop: 16, marginBottom: 16, flexWrap: "wrap" },
  presetBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  presetText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  confirmBtn: { height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  confirmText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold" },
  cancelBtn: { alignItems: "center", marginTop: 14 },
  cancelText: { fontSize: 14, fontFamily: "Inter_500Medium" },
});