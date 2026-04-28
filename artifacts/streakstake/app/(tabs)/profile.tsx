import React, { useState } from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Share, Platform, TextInput, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import { Feather } from "@expo/vector-icons";
import { shortenAddress, generateAvatarGradient, computePactPnL } from "@/lib/pactEngine";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";

export default function ProfileScreen() {
  const { wallet, pacts, activity, resetAll, updateWallet } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [editingName, setEditingName] = useState(false);
  const [tempName, setTempName] = useState("");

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
    } catch (e) {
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
        const nav = (typeof navigator !== "undefined" ? (navigator as any) : null);
        if (nav?.share) {
          await nav.share({ title: "My StreakStake stats", text: message });
        } else {
          await Clipboard.setStringAsync(message);
          Alert.alert("Stats copied", "Paste them into Twitter, Instagram, or anywhere.");
        }
      } else {
        await Share.share({ message, title: "My StreakStake stats" });
      }
    } catch (e) {
      await Clipboard.setStringAsync(message);
      Alert.alert("Stats copied", "Paste them into Twitter, Instagram, or anywhere.");
    }
  };

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
      </View>

      <View style={[styles.walletCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.walletHeader}>
          <TouchableOpacity onPress={pickAvatar} onLongPress={wallet.avatarUri ? removeAvatar : undefined} activeOpacity={0.85}>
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
                placeholder="Pick a username"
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
          <Text style={[styles.balanceLabel, { color: colors.mutedForeground }]}>Balance</Text>
          <Text style={[styles.balance, { color: colors.text }]}>{wallet.balance.toFixed(3)} MON</Text>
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

      <TouchableOpacity 
        style={styles.shareButton}
        onPress={handleShare}
        activeOpacity={0.85}
      >
        <LinearGradient 
          colors={[colors.primary, "#6B4FE8"]} 
          style={styles.shareGradient}
          start={{x:0,y:0}} end={{x:1,y:0}}
        >
          <Feather name="share-2" size={20} color="#fff" />
          <Text style={styles.shareText}>Share Stats</Text>
        </LinearGradient>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.vaultCard, { backgroundColor: colors.card, borderColor: colors.border }]}
        activeOpacity={0.85}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push("/vault");
        }}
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

      <View style={styles.settingsSection}>
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Settings</Text>
        
        <TouchableOpacity style={[styles.settingRow, { borderBottomColor: colors.border }]}>
          <Feather name="bell" size={20} color={colors.text} />
          <Text style={[styles.settingText, { color: colors.text }]}>Notifications</Text>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>
        
        <TouchableOpacity style={[styles.settingRow, { borderBottomColor: colors.border }]}>
          <Feather name="clock" size={20} color={colors.text} />
          <Text style={[styles.settingText, { color: colors.text }]}>Default Check-in Time</Text>
          <Text style={[styles.settingValue, { color: colors.mutedForeground }]}>9:00 PM</Text>
          <Feather name="chevron-right" size={20} color={colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity style={[styles.settingRow, { borderBottomColor: colors.border }]} onPress={handleReset}>
          <Feather name="trash-2" size={20} color={colors.destructive} />
          <Text style={[styles.settingText, { color: colors.destructive }]}>Reset Wallet</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 24 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  walletCard: {
    marginHorizontal: 20,
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 24,
  },
  walletHeader: { flexDirection: "row", alignItems: "center", marginBottom: 24 },
  avatarWrap: { width: 64, height: 64, marginRight: 16, position: "relative" },
  avatarLarge: { width: 64, height: 64, borderRadius: 16 },
  avatarEditBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  walletInfo: { flex: 1, justifyContent: "center" },
  usernameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  username: { fontSize: 19, fontFamily: "Inter_700Bold", flexShrink: 1 },
  usernameInput: {
    fontSize: 19,
    fontFamily: "Inter_700Bold",
    paddingVertical: 4,
    borderBottomWidth: 1.5,
    marginBottom: 6,
  },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  address: { fontSize: 13, fontFamily: "Inter_500Medium", fontVariant: ["tabular-nums"] },
  balanceRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  balanceLabel: { fontSize: 14, fontFamily: "Inter_500Medium" },
  balance: { fontSize: 28, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 24,
  },
  statBox: {
    width: "48%",
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
  },
  statValue: { fontSize: 24, fontFamily: "Inter_700Bold", marginBottom: 4 },
  statLabel: { fontSize: 13, fontFamily: "Inter_500Medium" },
  shareButton: { marginHorizontal: 20, marginBottom: 32 },
  shareGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
    borderRadius: 16,
    gap: 12,
  },
  shareText: { color: "#fff", fontFamily: "Inter_600SemiBold", fontSize: 16 },
  settingsSection: { paddingHorizontal: 20 },
  sectionTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", marginBottom: 8, marginLeft: 4 },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  settingText: { flex: 1, marginLeft: 12, fontSize: 16, fontFamily: "Inter_500Medium" },
  settingValue: { fontSize: 14, fontFamily: "Inter_400Regular", marginRight: 8 },
  vaultCard: {
    marginHorizontal: 20,
    marginBottom: 24,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  vaultIcon: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  vaultMain: { flex: 1 },
  vaultTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 2 },
  vaultSub: { fontSize: 12, fontFamily: "Inter_500Medium" },
  vaultRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  vaultNet: { fontSize: 16, fontFamily: "Inter_700Bold", fontVariant: ["tabular-nums"] },
});
