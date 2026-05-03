import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Image, Share, Pressable, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { TxHashLink } from "@/components/TxHashLink";
import { generateAvatarGradient } from "@/lib/pactEngine";
import { Image as ExpoImage } from "expo-image";

const PROFILE_ASSET = "@assets/grok_image_1777783609361_1777783641853.jpg";

export default function ProfileScreen() {
  const { wallet, pacts, activity, updateWallet, deposit, withdraw } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = React.useState(wallet?.username ?? "");
  const [avatarUri, setAvatarUri] = React.useState(wallet?.avatarUri ?? "");
  const [depositAmount, setDepositAmount] = React.useState("1");
  const [withdrawAmount, setWithdrawAmount] = React.useState("1");
  const [receiverAddress, setReceiverAddress] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [shared, setShared] = React.useState(false);

  React.useEffect(() => {
    setUsername(wallet?.username ?? "");
    setAvatarUri(wallet?.avatarUri ?? "");
  }, [wallet?.username, wallet?.avatarUri]);

  if (!wallet) return null;

  const initials = (wallet.username || "SS")
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const streakDays = pacts.reduce((max, pact) => Math.max(max, pact.currentDay), 0);
  const points = Math.round(activity.filter((item) => item.type === "check_in").length * 145 + wallet.balance * 1000);
  const recentPacts = pacts.slice(0, 2);
  const avatarGradient = generateAvatarGradient(wallet.address);

  const onSave = async () => {
    setSaving(true);
    await updateWallet({ username, avatarUri: avatarUri.trim() ? avatarUri.trim() : undefined });
    setSaving(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Profile saved", "Your username and avatar were updated.");
  };

  const onDeposit = async () => {
    const amount = Number(depositAmount);
    if (!amount || amount <= 0) {
      Alert.alert("Invalid amount", "Enter a valid deposit amount.");
      return;
    }
    await deposit(amount);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Deposit complete", `${amount.toFixed(3)} MON added to your wallet.`);
  };

  const onWithdraw = async () => {
    const amount = Number(withdrawAmount);
    if (!amount || amount <= 0 || !receiverAddress.trim()) {
      Alert.alert("Missing details", "Add a receiver address and amount.");
      return;
    }
    const ok = await withdraw(amount, receiverAddress.trim());
    if (!ok) {
      Alert.alert("Withdrawal failed", "Check the amount, receiver address, and balance.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Withdrawal sent", `${amount.toFixed(3)} MON sent to ${receiverAddress.trim()}.`);
  };

  const onShareProfile = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const message = `Check out ${wallet.username} on StreakStake. ${streakDays} day streak, ${wallet.balance.toFixed(3)} MON balance.`;
    try {
      const result = await Share.share({ message });
      if (result.action === Share.sharedAction) setShared(true);
    } catch {}
  };

  const onFollow = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert("Feature ready", "Add friend works from the profile card.");
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
      <View style={styles.pageShell}>
        <View style={styles.topMeta}>
          <View>
            <Text style={[styles.handle, { color: colors.text }]}>{`@${wallet.username.toLowerCase()}`}</Text>
            <Text style={[styles.subHandle, { color: colors.mutedForeground }]}>{`@${wallet.username.toLowerCase()}stake`}</Text>
          </View>
          <TouchableOpacity onPress={onShareProfile} style={[styles.iconBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="share" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.heroWrap}>
          <View style={[styles.heroBg, { backgroundColor: colors.primary }]}> 
            {avatarUri ? (
              <ExpoImage source={{ uri: avatarUri }} style={styles.heroImage} contentFit="cover" />
            ) : (
              <ExpoImage source={PROFILE_ASSET} style={styles.heroImage} contentFit="cover" />
            )}
          </View>
          <View style={[styles.profileCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
            <View style={styles.avatarFloatWrap}>
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarFloat} />
              ) : (
                <View style={[styles.avatarFloat, { backgroundColor: avatarGradient[0], borderColor: colors.border }]}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
              )}
            </View>

            <View style={styles.nameRow}>
              <Text style={[styles.displayName, { color: colors.text }]} numberOfLines={1}>{wallet.username}</Text>
              <TouchableOpacity onPress={onFollow} style={[styles.heartBtn, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Feather name="heart" size={18} color={colors.text} />
              </TouchableOpacity>
              <TouchableOpacity onPress={onShareProfile} style={[styles.shareBtn, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Feather name="upload" size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.statRow}>
              <View style={[styles.pill, { backgroundColor: colors.background }]}>
                <Feather name="star" size={14} color={colors.accent} />
                <Text style={[styles.pillText, { color: colors.text }]}>{streakDays} day streak</Text>
              </View>
              <View style={[styles.pill, { backgroundColor: colors.background }]}>
                <Text style={[styles.pillText, { color: colors.text }]}>{points.toLocaleString()} points</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Recent Pacts</Text>
          <TouchableOpacity onPress={() => Alert.alert("Add friend", "Friend invite flow is ready from profile.")}>
            <Text style={[styles.sectionAction, { color: colors.text }]}>Add friend</Text>
          </TouchableOpacity>
        </View>

        {recentPacts.length === 0 ? (
          <View style={[styles.recentEmpty, { backgroundColor: colors.card, borderColor: colors.border }]}> 
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>No pacts yet. Create one to start building streaks.</Text>
          </View>
        ) : (
          recentPacts.map((pact, index) => {
            const completed = pact.currentDay >= pact.durationDays;
            return (
              <TouchableOpacity key={pact.id} activeOpacity={0.8} onPress={() => Alert.alert(pact.habit, `Open pact detail: Day ${pact.currentDay}/${pact.durationDays}`)} style={[styles.pactRow, { backgroundColor: colors.card, borderColor: colors.border }]}> 
                <View style={[styles.pactIcon, { backgroundColor: index === 0 ? colors.primary + "22" : colors.accent + "22" }]}> 
                  <Feather name={index === 0 ? "flame" : "check"} size={18} color={index === 0 ? colors.primary : colors.accent} />
                </View>
                <View style={styles.pactTextWrap}>
                  <Text style={[styles.pactTitle, { color: colors.text }]} numberOfLines={1}>{pact.habit}</Text>
                  <Text style={[styles.pactSub, { color: colors.mutedForeground }]}>{`${pact.currentDay}/${pact.durationDays} day pact`}</Text>
                </View>
                <View style={[styles.pactEnd, { backgroundColor: colors.background }]}>
                  <Feather name={completed ? "check" : "arrow-right"} size={16} color={colors.text} />
                </View>
              </TouchableOpacity>
            );
          })
        )}

        <View style={styles.actionRow}>
          <TouchableOpacity onPress={onDeposit} style={[styles.actionPrimary, { backgroundColor: colors.primary }]}>
            <Text style={styles.actionPrimaryText}>Deposit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onWithdraw} style={[styles.actionSecondary, { borderColor: colors.primary, backgroundColor: colors.background }]}> 
            <Text style={[styles.actionSecondaryText, { color: colors.text }]}>Withdraw</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
          <Text style={[styles.formTitle, { color: colors.text }]}>Edit profile</Text>
          <TextInput value={username} onChangeText={setUsername} placeholder="Username" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
          <TextInput value={avatarUri} onChangeText={setAvatarUri} placeholder="Avatar image URL" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
          <TouchableOpacity onPress={onSave} style={[styles.saveBtn, { backgroundColor: colors.primary }]}>
            <Text style={styles.saveBtnText}>{saving ? "Saving..." : "Save changes"}</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
          <Text style={[styles.formTitle, { color: colors.text }]}>Wallet</Text>
          <Text style={[styles.walletLine, { color: colors.mutedForeground }]}>Address</Text>
          <Text selectable style={[styles.walletValue, { color: colors.text }]}>{wallet.address}</Text>
          <Text style={[styles.walletLine, { color: colors.mutedForeground, marginTop: 12 }]}>Balance</Text>
          <Text style={[styles.walletValue, { color: colors.text }]}>{wallet.balance.toFixed(3)} MON</Text>
          {activity[0]?.txHash && (
            <View style={{ marginTop: 12 }}>
              <TxHashLink txHash={activity[0].txHash!} short={false} />
            </View>
          )}
        </View>

        <View style={[styles.formCard, { backgroundColor: colors.card, borderColor: colors.border }]}> 
          <Text style={[styles.formTitle, { color: colors.text }]}>Deposit / Withdraw</Text>
          <TextInput value={depositAmount} onChangeText={setDepositAmount} keyboardType="decimal-pad" placeholder="Deposit amount" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
          <TouchableOpacity onPress={onDeposit} style={[styles.smallBtn, { borderColor: colors.primary }]}> 
            <Text style={[styles.smallBtnText, { color: colors.primary }]}>Deposit MON</Text>
          </TouchableOpacity>
          <TextInput value={withdrawAmount} onChangeText={setWithdrawAmount} keyboardType="decimal-pad" placeholder="Withdraw amount" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
          <TextInput value={receiverAddress} onChangeText={setReceiverAddress} placeholder="Receiver address" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
          <TouchableOpacity onPress={onWithdraw} style={[styles.smallBtn, { borderColor: colors.destructive }]}> 
            <Text style={[styles.smallBtnText, { color: colors.destructive }]}>Withdraw MON</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pageShell: { paddingHorizontal: 16 },
  topMeta: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  handle: { fontSize: 26, fontFamily: "Inter_700Bold", lineHeight: 30 },
  subHandle: { fontSize: 15, fontFamily: "Inter_500Medium", marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  heroWrap: { marginBottom: 18 },
  heroBg: { height: 260, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: "hidden" },
  heroImage: { width: "100%", height: "100%" },
  profileCard: { marginTop: -52, borderRadius: 24, borderWidth: 1, padding: 16, paddingTop: 0 },
  avatarFloatWrap: { alignItems: "center", marginTop: -26, marginBottom: 12 },
  avatarFloat: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontFamily: "Inter_800ExtraBold", fontSize: 18 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  displayName: { flex: 1, fontSize: 24, fontFamily: "Inter_800ExtraBold" },
  heartBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  shareBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  statRow: { flexDirection: "row", gap: 10, marginTop: 14, flexWrap: "wrap" },
  pill: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 999 },
  pillText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 18, marginBottom: 12 },
  sectionTitle: { fontSize: 22, fontFamily: "Inter_800ExtraBold" },
  sectionAction: { fontSize: 16, fontFamily: "Inter_700Bold" },
  recentEmpty: { borderWidth: 1, borderRadius: 18, padding: 16 },
  emptyText: { fontSize: 14, fontFamily: "Inter_500Medium" },
  pactRow: { flexDirection: "row", alignItems: "center", gap: 12, borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 10 },
  pactIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pactTextWrap: { flex: 1 },
  pactTitle: { fontSize: 16, fontFamily: "Inter_700Bold" },
  pactSub: { fontSize: 12, fontFamily: "Inter_500Medium", marginTop: 2 },
  pactEnd: { width: 34, height: 34, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  actionRow: { flexDirection: "row", gap: 12, marginTop: 14, marginBottom: 18 },
  actionPrimary: { flex: 1, borderRadius: 18, paddingVertical: 16, alignItems: "center" },
  actionPrimaryText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  actionSecondary: { flex: 1, borderRadius: 18, paddingVertical: 16, alignItems: "center", borderWidth: 1 },
  actionSecondaryText: { fontSize: 16, fontFamily: "Inter_700Bold" },
  formCard: { borderWidth: 1, borderRadius: 20, padding: 16, marginBottom: 14 },
  formTitle: { fontSize: 18, fontFamily: "Inter_800ExtraBold", marginBottom: 12 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, fontSize: 14, fontFamily: "Inter_500Medium" },
  saveBtn: { borderRadius: 16, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  saveBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold" },
  walletLine: { fontSize: 12, fontFamily: "Inter_500Medium", textTransform: "uppercase", letterSpacing: 0.8 },
  walletValue: { marginTop: 6, fontSize: 14, fontFamily: "Inter_600SemiBold" },
  smallBtn: { borderWidth: 1, borderRadius: 16, paddingVertical: 13, alignItems: "center", marginBottom: 10 },
  smallBtnText: { fontSize: 14, fontFamily: "Inter_700Bold" },
});