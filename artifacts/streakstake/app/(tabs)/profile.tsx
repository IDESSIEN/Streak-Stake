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
  onConfirm: (amount: number) => Promise<void>;
};

function TxModal({ visible, mode, balance, onClose, onConfirm }: TxModalProps) {
  const colors = useColors();
  const [raw, setRaw] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef<TextInput>(null);

  const isDeposit = mode === "deposit";
  const amount = parseFloat(raw) || 0;
  const invalid = amount <= 0 || (!isDeposit && amount > balance);

  const handleClose = () => {
    setRaw("");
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
      } else {
        setError("Enter a valid amount.");
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setLoading(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await onConfirm(amount);
    setLoading(false);
    setRaw("");
    setError("");
    onClose();
  };

  const accentColor = isDeposit ? colors.primary : colors.accent;
  const gradientColors: [string, string] = isDeposit
    ? [colors.primary, "#6B4FE8"]
    : [colors.accent, "#cc4400"];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <Pressable style={styles.overlay} onPress={handleClose}>
          <Pressable onPress={() => {}} style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.sheetIconRow, { backgroundColor: accentColor + "20" }]}>
              <Feather name={isDeposit ? "arrow-down-circle" : "arrow-up-circle"} size={28} color={accentColor} />
            </View>

            <Text style={[styles.sheetTitle, { color: colors.text }]}>
              {isDeposit ? "Deposit MON" : "Withdraw MON"}
            </Text>
            <Text style={[styles.sheetSub, { color: colors.mutedForeground }]}>
              {isDeposit
                ? "Funds will appear in your staking balance immediately."
                : `Available: ${balance.toFixed(3)} MON`}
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

            {error ? (
              <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
            ) : null}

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
          <View style={styles.walletHeader}>
            <TouchableOpacity
              onPress={pickAvatar}
              onLongPress={wallet.avatarUri ? removeAvatar : undefined}
              activeOpacity={0.85}
            >
              <View style={styles.avatarWrap}>
                {wallet.avatarUri ? (
                  <Image source={{ uri: wallet.avatarUri }} style={styles.avatarLarge} />
                ) : (
                  <LinearGradient colors={[c1, c2]} style={styles.avatarLarge} />
                )}
                <View style={[styles.avatarEditBadge, { backgroundColor: colors.primary, borderColor: colors.card }]}>
                  <Feather name="camera" size={12} color="#fff" />
                </View>
              </View>
            </TouchableOpacity>
            <View style={styles.walletInfo}>
              {editingName ? (
                <TextInput
                  value={tempName}
                  onChangeText={setTempName}
                  onBlur={commitName}
                  onSubmitEditing={commitName}
                  autoFocus
                  maxLength={24}
                  returnKeyType="done"
                  style={[styles.usernameInput, { color: colors.text, borderBottomColor: colors.primary }]}
                  placeholderTextColor={colors.mutedForeground}
                />
              ) : (
                <TouchableOpacity onPress={startEditingName} style={styles.usernameRow} activeOpacity={0.7}>
                  <Text style={[styles.username, { color: colors.text }]} numberOfLines={1}>{wallet.username}</Text>
                  <Feather name="edit-2" size={14} color={colors.mutedForeground} />
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.addressRow} onPress={handleCopy}>
                <Text style={[styles.address, { color: colors.mutedForeground }]}>{shortenAddress(wallet.address)}</Text>
                <Feather name="copy" size={12} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.balanceRow}>
            <View>
              <Text style={[styles.balanceLabel, { color: colors.mutedForeground }]}>Balance</Text>
              <Text style={[styles.balance, { color: colors.text }]}>{wallet.balance.toFixed(3)} MON</Text>
            </View>
          </View>

          <View style={styles.txButtons}>
            <TouchableOpacity style={[styles.txBtn, { borderColor: colors.primary }]} onPress={openDeposit} activeOpacity={0.8}>
              <LinearGradient colors={[colors.primary + "22", colors.primary + "08"]} style={styles.txBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Feather name="arrow-down-circle" size={18} color={colors.primary} />
                <Text style={[styles.txBtnText, { color: colors.primary }]}>Deposit</Text>
              </LinearGradient>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.txBtn, { borderColor: colors.accent }]} onPress={openWithdraw} activeOpacity={0.8}>
              <LinearGradient colors={[colors.accent + "22", colors.accent + "08"]} style={styles.txBtnGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <Feather name="arrow-up-circle" size={18} color={colors.accent} />
                <Text style={[styles.txBtnText, { color: colors.accent }]}>Withdraw</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.statsGrid}>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{completedPacts}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Completed</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>{currentStreak}</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Total Streak</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: totalWon >= 0 ? colors.primary : colors.destructive }]}>
              {totalWon > 0 ? "+" : ""}{totalWon.toFixed(2)}
            </Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Net MON</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.statValue, { color: colors.text }]}>74%</Text>
            <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>Win Rate</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.shareButton} onPress={handleShare} activeOpacity={0.85}>
          <LinearGradient
            colors={[colors.primary, "#6B4FE8"]}
            style={styles.shareGradient}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          >
            <Feather name="share-2" size={20} color="#fff" />
            <Text style={styles.shareText}>Share Stats</Text>
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.vaultCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          activeOpacity={0.85}
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); router.push("/vault"); }}
        >
          <View style={[styles.vaultIcon, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="archive" size={20} color={colors.primary} />
          </View>
          <View style={styles.vaultMain}>
            <Text style={[styles.vaultTitle, { color: colors.text }]}>Forfeit Vault</Text>
            <Text style={[styles.vaultSub, { color: colors.mutedForeground }]}>Lifetime ledger of every transfer</Text>
          </View>
          <View style={styles.vaultRight}>
            <Text style={[styles.vaultNet, { color: vaultNet >= 0 ? colors.primary : colors.destructive }]}>
              {vaultNet >= 0 ? "+" : ""}{vaultNet.toFixed(2)}
            </Text>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </View>
        </TouchableOpacity>

        <View style={styles.badgesSection}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Achievements</Text>
          <BadgeShelf badges={badges} />
        </View>

        <View style={styles.settingsSection}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Settings</Text>

          <View style={[styles.settingRow, { borderBottomColor: colors.border }]}>
            <Feather name="bell" size={20} color={notifSettings.enabled ? colors.primary : colors.text} />
            <Text style={[styles.settingText, { color: colors.text }]}>Daily Reminder</Text>
            {Platform.OS !== "web" && notifLoaded && (
              <Switch
                value={notifSettings.enabled}
                onValueChange={handleNotifToggle}
                trackColor={{ false: "#333", true: colors.primary + "88" }}
                thumbColor={notifSettings.enabled ? colors.primary : "#888"}
              />
            )}
            {Platform.OS === "web" && (
              <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>Native only</Text>
            )}
          </View>

          <TouchableOpacity
            style={[styles.settingRow, { borderBottomColor: colors.border, opacity: notifSettings.enabled ? 1 : 0.45 }]}
            onPress={() => {
              if (!notifSettings.enabled) return;
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowTimePicker(true);
            }}
          >
            <Feather name="clock" size={20} color={colors.text} />
            <Text style={[styles.settingText, { color: colors.text }]}>Reminder Time</Text>
            <Text style={[styles.settingValue, { color: notifSettings.enabled ? colors.primary : colors.mutedForeground }]}>
              {formatReminderTime(notifSettings)}
            </Text>
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingRow, { borderBottomColor: colors.border }]}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowBackup(true); }}
          >
            <Feather name="shield" size={20} color={backedUp ? colors.primary : "#FF6B35"} />
            <Text style={[styles.settingText, { color: colors.text }]}>Backup Wallet</Text>
            {backedUp ? (
              <View style={[styles.backupPill, { backgroundColor: colors.primary + "22" }]}>
                <Feather name="check" size={11} color={colors.primary} />
                <Text style={[styles.backupPillText, { color: colors.primary }]}>Saved</Text>
              </View>
            ) : (
              <View style={[styles.backupPill, { backgroundColor: "#FF6B35" + "22" }]}>
                <Feather name="alert-triangle" size={11} color="#FF6B35" />
                <Text style={[styles.backupPillText, { color: "#FF6B35" }]}>Not backed up</Text>
              </View>
            )}
            <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
          </TouchableOpacity>

          <TouchableOpacity style={[styles.settingRow, { borderBottomColor: colors.border }]} onPress={handleReset}>
            <Feather name="trash-2" size={20} color={colors.destructive} />
            <Text style={[styles.settingText, { color: colors.destructive }]}>Reset Wallet</Text>
          </TouchableOpacity>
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
        onConfirm={async (amount) => { await withdraw(amount); }}
      />
    </>
  );
}

type WalletBackupModalProps = {
  visible: boolean;
  address: string;
  onClose: () => void;
  onConfirmed: () => void;
};

function WalletBackupModal({ visible, address, onClose, onConfirmed }: WalletBackupModalProps) {
  const colors = useColors();
  const [phrase, setPhrase] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (visible) {
      setRevealed(false);
      setConfirmed(false);
      setCopied(false);
      setLoading(true);
      getOrCreatePhrase(address).then((p) => {
        setPhrase(p);
        setLoading(false);
      });
    }
  }, [visible, address]);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(phrase.join(" "));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDone = async () => {
    await markPhraseConfirmed(address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onConfirmed();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={bkStyles.overlay}>
        <View style={[bkStyles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={bkStyles.scrollWrap}>
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={bkStyles.scrollContent}
              keyboardShouldPersistTaps="handled"
            >
              {/* Warning banner */}
              <LinearGradient
                colors={["#FF6B3522", "#FF3B3011"]}
                style={[bkStyles.warningBanner, { borderColor: "#FF6B3544" }]}
              >
                <Feather name="alert-triangle" size={18} color="#FF6B35" />
                <Text style={bkStyles.warningText}>
                  Without this phrase you cannot recover your wallet if you uninstall the app or lose your device.
                </Text>
              </LinearGradient>

              {/* Header */}
              <View style={bkStyles.iconRow}>
                <View style={[bkStyles.iconWrap, { backgroundColor: colors.primary + "22" }]}>
                  <Feather name="shield" size={28} color={colors.primary} />
                </View>
              </View>
              <Text style={[bkStyles.title, { color: colors.text }]}>Recovery Phrase</Text>
              <Text style={[bkStyles.sub, { color: colors.mutedForeground }]}>
                Write these 12 words in order and store them somewhere safe. Never share them with anyone.
              </Text>

              {/* Phrase grid */}
              {loading ? (
                <View style={bkStyles.loadingRow}>
                  <Text style={[bkStyles.sub, { color: colors.mutedForeground }]}>Generating phrase...</Text>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={revealed ? 1 : 0.85}
                  onPress={() => !revealed && setRevealed(true)}
                  style={[bkStyles.phraseGrid, { backgroundColor: colors.background, borderColor: colors.border }]}
                >
                  {!revealed && (
                    <View style={bkStyles.blurOverlay}>
                      <Feather name="eye-off" size={22} color={colors.mutedForeground} />
                      <Text style={[bkStyles.blurText, { color: colors.mutedForeground }]}>
                        Tap to reveal your phrase
                      </Text>
                    </View>
                  )}
                  <View style={[bkStyles.wordGrid, { opacity: revealed ? 1 : 0.07 }]}>
                    {phrase.map((word, i) => (
                      <View key={i} style={[bkStyles.wordCell, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Text style={[bkStyles.wordIndex, { color: colors.mutedForeground }]}>{i + 1}</Text>
                        <Text style={[bkStyles.wordText, { color: colors.text }]}>{word}</Text>
                      </View>
                    ))}
                  </View>
                </TouchableOpacity>
              )}

              {/* Copy button */}
              {revealed && (
                <TouchableOpacity
                  onPress={handleCopy}
                  activeOpacity={0.8}
                  style={[bkStyles.copyBtn, { backgroundColor: colors.background, borderColor: copied ? colors.primary : colors.border }]}
                >
                  <Feather name={copied ? "check" : "copy"} size={15} color={copied ? colors.primary : colors.mutedForeground} />
                  <Text style={[bkStyles.copyBtnText, { color: copied ? colors.primary : colors.mutedForeground }]}>
                    {copied ? "Copied to clipboard" : "Copy all 12 words"}
                  </Text>
                </TouchableOpacity>
              )}

              {/* Confirmation checkbox */}
              {revealed && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setConfirmed((v) => !v);
                  }}
                  activeOpacity={0.8}
                  style={[bkStyles.checkRow, { backgroundColor: colors.background, borderColor: confirmed ? colors.primary : colors.border }]}
                >
                  <View style={[bkStyles.checkbox, {
                    backgroundColor: confirmed ? colors.primary : "transparent",
                    borderColor: confirmed ? colors.primary : colors.mutedForeground,
                  }]}>
                    {confirmed && <Feather name="check" size={12} color="#fff" />}
                  </View>
                  <Text style={[bkStyles.checkText, { color: colors.text }]}>
                    I've safely written down my recovery phrase
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>

          {/* Footer actions */}
          <View style={[bkStyles.footer, { borderTopColor: colors.border, backgroundColor: colors.card }]}>
            {revealed && confirmed && (
              <TouchableOpacity onPress={handleDone} activeOpacity={0.85} style={bkStyles.doneBtn}>
                <LinearGradient
                  colors={[colors.primary, "#6B4FE8"]}
                  style={bkStyles.doneBtnGrad}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
                >
                  <Feather name="shield" size={16} color="#fff" />
                  <Text style={bkStyles.doneBtnText}>WALLET BACKED UP</Text>
                </LinearGradient>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={onClose} style={bkStyles.cancelBtn}>
              <Text style={[bkStyles.cancelText, { color: colors.mutedForeground }]}>
                {revealed && confirmed ? "Cancel" : "Close"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const bkStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#000000cc", justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1,
    maxHeight: "92%",
  },
  scrollWrap: { flexShrink: 1 },
  scrollContent: { padding: 24, paddingBottom: 8 },
  warningBanner: {
    flexDirection: "row", alignItems: "flex-start", gap: 10,
    padding: 14, borderRadius: 14, borderWidth: 1, marginBottom: 24,
  },
  warningText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", color: "#FF6B35", lineHeight: 19 },
  iconRow: { alignItems: "center", marginBottom: 14 },
  iconWrap: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", textAlign: "center", marginBottom: 8 },
  sub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, marginBottom: 20 },
  loadingRow: { alignItems: "center", paddingVertical: 32 },
  phraseGrid: {
    borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 14, overflow: "hidden",
  },
  blurOverlay: {
    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    alignItems: "center", justifyContent: "center", gap: 10, zIndex: 2, borderRadius: 16,
  },
  blurText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  wordGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  wordCell: {
    width: "30%", flexDirection: "row", alignItems: "center", gap: 6,
    paddingHorizontal: 10, paddingVertical: 10, borderRadius: 10, borderWidth: 1,
  },
  wordIndex: { fontSize: 11, fontFamily: "Inter_600SemiBold", width: 16 },
  wordText: { fontSize: 14, fontFamily: "Inter_600SemiBold", flexShrink: 1 },
  copyBtn: {
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8,
    borderWidth: 1.5, borderRadius: 12, paddingVertical: 13, marginBottom: 14,
  },
  copyBtnText: { fontSize: 14, fontFamily: "Inter_600SemiBold" },
  checkRow: {
    flexDirection: "row", alignItems: "center", gap: 12,
    borderWidth: 1.5, borderRadius: 14, padding: 14, marginBottom: 8,
  },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2,
    alignItems: "center", justifyContent: "center",
  },
  checkText: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium", lineHeight: 20 },
  footer: { borderTopWidth: 1, padding: 20, paddingBottom: 36, gap: 10 },
  doneBtn: { width: "100%" },
  doneBtnGrad: {
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    gap: 10, paddingVertical: 16, borderRadius: 16,
  },
  doneBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  cancelBtn: { alignItems: "center", paddingVertical: 8 },
  cancelText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

type DepositModalProps = {
  visible: boolean;
  address: string;
  onClose: () => void;
};

function DepositModal({ visible, address, onClose }: DepositModalProps) {
  const colors = useColors();
  const [copied, setCopied] = useState(false);
  const checkScale = useRef(new Animated.Value(0)).current;

  const handleCopy = async () => {
    await Clipboard.setStringAsync(address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    Animated.spring(checkScale, { toValue: 1, useNativeDriver: true, tension: 200, friction: 8 }).start();
    setTimeout(() => {
      setCopied(false);
      Animated.spring(checkScale, { toValue: 0, useNativeDriver: true, tension: 200, friction: 8 }).start();
    }, 2000);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={dmStyles.overlay} onPress={onClose}>
        <Pressable onPress={() => {}} style={[dmStyles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={dmStyles.handle} />

          <View style={[dmStyles.iconRow, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="arrow-down-circle" size={26} color={colors.primary} />
          </View>
          <Text style={[dmStyles.title, { color: colors.text }]}>Deposit MON</Text>
          <Text style={[dmStyles.sub, { color: colors.mutedForeground }]}>
            Send MON to this address on Monad Testnet
          </Text>

          <View style={[dmStyles.qrWrap, { backgroundColor: "#fff", borderColor: colors.border }]}>
            <QRCode
              value={address}
              size={200}
              color="#000"
              backgroundColor="#fff"
              quietZone={12}
            />
          </View>

          <TouchableOpacity
            onPress={handleCopy}
            activeOpacity={0.75}
            style={[dmStyles.addrRow, { backgroundColor: colors.background, borderColor: copied ? colors.primary : colors.border }]}
          >
            <Text style={[dmStyles.addrText, { color: colors.text }]} numberOfLines={1} ellipsizeMode="middle">
              {address}
            </Text>
            <View style={dmStyles.copyBtn}>
              {copied ? (
                <Animated.View style={{ transform: [{ scale: checkScale }] }}>
                  <Feather name="check" size={16} color={colors.primary} />
                </Animated.View>
              ) : (
                <Feather name="copy" size={16} color={colors.mutedForeground} />
              )}
            </View>
          </TouchableOpacity>

          {copied && (
            <Text style={[dmStyles.copiedHint, { color: colors.primary }]}>Address copied</Text>
          )}

          <View style={[dmStyles.networkRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={dmStyles.networkDot} />
            <Text style={[dmStyles.networkText, { color: colors.mutedForeground }]}>Monad Testnet only</Text>
          </View>

          <TouchableOpacity onPress={onClose} style={dmStyles.closeBtn}>
            <Text style={[dmStyles.closeBtnText, { color: colors.mutedForeground }]}>Close</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const dmStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#000000cc", justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1,
    padding: 28, paddingBottom: 44, alignItems: "center",
  },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#333", marginBottom: 20 },
  iconRow: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 6 },
  sub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, marginBottom: 24 },
  qrWrap: {
    borderRadius: 20, padding: 4, borderWidth: 1, marginBottom: 20,
    shadowColor: "#836EF9", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 16, elevation: 8,
  },
  addrRow: {
    flexDirection: "row", alignItems: "center", width: "100%",
    borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14, marginBottom: 8,
  },
  addrText: { flex: 1, fontSize: 13, fontFamily: "Inter_500Medium", fontVariant: ["tabular-nums"], marginRight: 10 },
  copyBtn: { padding: 2 },
  copiedHint: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 8 },
  networkRow: {
    flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1,
    borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, marginTop: 4, marginBottom: 20,
  },
  networkDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#22c55e" },
  networkText: { fontSize: 13, fontFamily: "Inter_500Medium" },
  closeBtn: { paddingVertical: 10 },
  closeBtnText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

type TimePickerModalProps = {
  visible: boolean;
  initial: ReminderSettings;
  onSave: (next: ReminderSettings) => void;
  onClose: () => void;
};

const MINUTE_OPTS = [0, 15, 30, 45];

function TimePickerModal({ visible, initial, onSave, onClose }: TimePickerModalProps) {
  const colors = useColors();
  const rawHour = initial.hour % 12 === 0 ? 12 : initial.hour % 12;
  const [hour, setHour] = useState(rawHour);
  const [minute, setMinute] = useState(initial.minute);
  const [isPM, setIsPM] = useState(initial.hour >= 12);

  useEffect(() => {
    if (visible) {
      const h = initial.hour % 12 === 0 ? 12 : initial.hour % 12;
      setHour(h);
      setMinute(initial.minute);
      setIsPM(initial.hour >= 12);
    }
  }, [visible]);

  const adjustHour = (delta: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setHour(h => {
      let next = h + delta;
      if (next > 12) next = 1;
      if (next < 1) next = 12;
      return next;
    });
  };

  const handleSave = () => {
    let h24 = hour % 12;
    if (isPM) h24 += 12;
    onSave({ ...initial, hour: h24, minute });
  };

  const preview = `${hour}:${minute.toString().padStart(2, "0")} ${isPM ? "PM" : "AM"}`;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={tpStyles.overlay} onPress={onClose}>
        <Pressable onPress={() => {}} style={[tpStyles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[tpStyles.iconRow, { backgroundColor: colors.primary + "22" }]}>
            <Feather name="bell" size={26} color={colors.primary} />
          </View>
          <Text style={[tpStyles.title, { color: colors.text }]}>Reminder Time</Text>
          <Text style={[tpStyles.sub, { color: colors.mutedForeground }]}>
            Alert if you haven't checked in by this time.
          </Text>

          <View style={tpStyles.timeRow}>
            <View style={tpStyles.hourCol}>
              <TouchableOpacity onPress={() => adjustHour(1)} style={tpStyles.adjBtn}>
                <Feather name="chevron-up" size={22} color={colors.primary} />
              </TouchableOpacity>
              <Text style={[tpStyles.timeNum, { color: colors.text }]}>{hour}</Text>
              <TouchableOpacity onPress={() => adjustHour(-1)} style={tpStyles.adjBtn}>
                <Feather name="chevron-down" size={22} color={colors.primary} />
              </TouchableOpacity>
            </View>

            <Text style={[tpStyles.colon, { color: colors.mutedForeground }]}>:</Text>

            <View style={tpStyles.minuteCol}>
              {MINUTE_OPTS.map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => { setMinute(m); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                  style={[tpStyles.minBtn, minute === m && { backgroundColor: colors.primary + "33", borderColor: colors.primary }]}
                >
                  <Text style={[tpStyles.minText, { color: minute === m ? colors.primary : colors.mutedForeground }]}>
                    :{m.toString().padStart(2, "0")}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={tpStyles.ampmCol}>
              {(["AM", "PM"] as const).map((p) => (
                <TouchableOpacity
                  key={p}
                  onPress={() => { setIsPM(p === "PM"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                  style={[tpStyles.ampmBtn, (isPM ? "PM" : "AM") === p && { backgroundColor: colors.primary + "33", borderColor: colors.primary }]}
                >
                  <Text style={[tpStyles.ampmText, { color: (isPM ? "PM" : "AM") === p ? colors.primary : colors.mutedForeground }]}>{p}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Text style={[tpStyles.preview, { color: colors.primary }]}>{preview}</Text>

          <TouchableOpacity onPress={handleSave} activeOpacity={0.85}>
            <LinearGradient colors={[colors.primary, "#6B4FE8"]} style={tpStyles.saveBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={tpStyles.saveBtnText}>SET REMINDER</Text>
            </LinearGradient>
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={tpStyles.cancelTap}>
            <Text style={[tpStyles.cancelTapText, { color: colors.mutedForeground }]}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const tpStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "#000000cc", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, padding: 28, paddingBottom: 44, alignItems: "center" },
  iconRow: { width: 56, height: 56, borderRadius: 16, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 6 },
  sub: { fontSize: 14, fontFamily: "Inter_400Regular", textAlign: "center", lineHeight: 20, marginBottom: 28 },
  timeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24, width: "100%" },
  hourCol: { alignItems: "center", gap: 6 },
  adjBtn: { padding: 6 },
  timeNum: { fontSize: 48, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], minWidth: 64, textAlign: "center" },
  colon: { fontSize: 40, fontFamily: "Inter_700Bold", marginTop: -8 },
  minuteCol: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  minBtn: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2f" },
  minText: { fontSize: 15, fontFamily: "Inter_600SemiBold", fontVariant: ["tabular-nums"] },
  ampmCol: { gap: 10 },
  ampmBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2f" },
  ampmText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  preview: { fontSize: 28, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"], marginBottom: 24 },
  saveBtn: { width: "100%", borderRadius: 16, paddingVertical: 16, alignItems: "center", marginBottom: 6 } as any,
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  cancelTap: { paddingVertical: 12 },
  cancelTapText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 24 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },

  walletCard: { marginHorizontal: 20, padding: 24, borderRadius: 20, borderWidth: 1, marginBottom: 24 },
  walletHeader: { flexDirection: "row", alignItems: "center", marginBottom: 20 },
  avatarWrap: { width: 64, height: 64, marginRight: 16, position: "relative" },
  avatarLarge: { width: 64, height: 64, borderRadius: 16 },
  avatarEditBadge: {
    position: "absolute", bottom: -2, right: -2, width: 22, height: 22,
    borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 2,
  },
  walletInfo: { flex: 1, justifyContent: "center" },
  usernameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  username: { fontSize: 19, fontFamily: "Inter_700Bold", flexShrink: 1 },
  usernameInput: { fontSize: 19, fontFamily: "Inter_700Bold", paddingVertical: 4, borderBottomWidth: 1.5, marginBottom: 6 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  address: { fontSize: 13, fontFamily: "Inter_500Medium", fontVariant: ["tabular-nums"] },

  balanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 20 },
  balanceLabel: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 2 },
  balance: { fontSize: 28, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },

  txButtons: { flexDirection: "row", gap: 12 },
  txBtn: { flex: 1, borderRadius: 14, borderWidth: 1, overflow: "hidden" },
  txBtnGrad: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 14 },
  txBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },

  statsGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 20, gap: 12, marginBottom: 24 },
  statBox: { width: "48%", padding: 20, borderRadius: 16, borderWidth: 1, alignItems: "center" },
  statValue: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 4 },
  statLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },

  shareButton: { marginHorizontal: 20, marginBottom: 20 },
  shareGradient: { flexDirection: "row", alignItems: "center", justifyContent: "center", padding: 16, borderRadius: 16, gap: 12 },
  shareText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 16 },

  vaultCard: { marginHorizontal: 20, marginBottom: 24, padding: 16, borderRadius: 16, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 14 },
  vaultIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  vaultMain: { flex: 1 },
  vaultTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 2 },
  vaultSub: { fontSize: 12, fontFamily: "Inter_500Medium" },
  vaultRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  vaultNet: { fontSize: 16, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },

  badgesSection: { paddingHorizontal: 20, marginBottom: 32 },
  settingsSection: { paddingHorizontal: 20 },
  sectionTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", marginBottom: 8, marginLeft: 4 },
  settingRow: { flexDirection: "row", alignItems: "center", paddingVertical: 16, borderBottomWidth: 1 },
  settingText: { flex: 1, marginLeft: 12, fontSize: 16, fontFamily: "Inter_500Medium" },
  backupPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20, marginRight: 8 },
  backupPillText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
  settingValue: { fontSize: 14, fontFamily: "Inter_400Regular", marginRight: 8 },

  overlay: { flex: 1, backgroundColor: "#000000cc", justifyContent: "flex-end" },
  sheet: {
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1,
    padding: 28, paddingBottom: 40, alignItems: "center",
  },
  sheetIconRow: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 22, fontFamily: "Inter_700Bold", marginBottom: 6 },
  sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", marginBottom: 24, textAlign: "center" },

  amountBox: {
    flexDirection: "row", alignItems: "center", borderWidth: 1.5,
    borderRadius: 16, paddingHorizontal: 18, width: "100%", marginBottom: 10,
  },
  amountCurrency: { fontSize: 16, fontFamily: "Inter_600SemiBold", marginRight: 8 },
  amountInput: { flex: 1, fontSize: 32, fontFamily: "Inter_700Bold", paddingVertical: 14, fontVariant: ["tabular-nums"] },

  errorText: { fontSize: 13, fontFamily: "Inter_500Medium", marginBottom: 8, alignSelf: "flex-start" },

  presets: { flexDirection: "row", gap: 10, marginBottom: 24, width: "100%" },
  presetBtn: { flex: 1, borderWidth: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
  presetText: { fontSize: 14, fontFamily: "Inter_700Bold" },

  confirmBtn: { width: "100%", borderRadius: 16, paddingVertical: 16, alignItems: "center", marginBottom: 6 } as any,
  confirmText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold", letterSpacing: 1 },
  cancelBtn: { paddingVertical: 12 },
  cancelText: { fontSize: 15, fontFamily: "Inter_500Medium" },
});
