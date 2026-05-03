import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";

export default function ProfileScreen() {
  const { wallet, updateWallet, deposit, withdraw } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = React.useState(wallet?.username ?? "");
  const [avatarUri, setAvatarUri] = React.useState(wallet?.avatarUri ?? "");
  const [depositAmount, setDepositAmount] = React.useState("1");
  const [withdrawAmount, setWithdrawAmount] = React.useState("1");
  const [receiverAddress, setReceiverAddress] = React.useState("");
  const [saving, setSaving] = React.useState(false);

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

  const onSave = async () => {
    setSaving(true);
    await updateWallet({
      username,
      avatarUri: avatarUri.trim() ? avatarUri.trim() : undefined,
    });
    setSaving(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const onDeposit = async () => {
    const amount = Number(depositAmount);
    if (!amount || amount <= 0) return;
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
      Alert.alert("Withdrawal failed", "Check the amount and balance.");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert("Withdrawal sent", `${amount.toFixed(3)} MON sent to ${receiverAddress.trim()}.`);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100 }}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Profile</Text>
        <Text style={[styles.sub, { color: colors.mutedForeground }]}>Your wallet and app settings</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.avatarRow}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: colors.primary + "22", borderColor: colors.primary + "44" }]}>
              <Text style={[styles.avatarText, { color: colors.primary }]}>{initials}</Text>
            </View>
          )}
          <View style={styles.avatarMeta}>
            <Text style={[styles.label, { color: colors.mutedForeground }]}>Avatar</Text>
            <TextInput
              value={avatarUri}
              onChangeText={setAvatarUri}
              placeholder="Image URL"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
              autoCapitalize="none"
            />
          </View>
        </View>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Username</Text>
        <TextInput
          value={username}
          onChangeText={setUsername}
          placeholder="Username"
          placeholderTextColor={colors.mutedForeground}
          style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
        />
        <TouchableOpacity onPress={onSave} style={[styles.primaryBtn, { backgroundColor: colors.primary }]}>
          <Feather name="save" size={16} color="#fff" />
          <Text style={styles.primaryBtnText}>{saving ? "Saving..." : "Save profile"}</Text>
        </TouchableOpacity>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.label, { color: colors.mutedForeground }]}>Wallet address</Text>
        <Text style={[styles.value, { color: colors.text }]}>{wallet.address}</Text>
        <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 14 }]}>Balance</Text>
        <Text style={[styles.value, { color: colors.text }]}>{wallet.balance.toFixed(3)} MON</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Deposit</Text>
        <TextInput value={depositAmount} onChangeText={setDepositAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.mutedForeground} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]} />
        <TouchableOpacity onPress={onDeposit} style={[styles.actionBtn, { borderColor: colors.primary }]}>
          <Text style={[styles.actionText, { color: colors.primary }]}>Deposit MON</Text>
        </TouchableOpacity>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Withdraw</Text>
        <TextInput value={withdrawAmount} onChangeText={setWithdrawAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.mutedForeground} style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]} />
        <TextInput value={receiverAddress} onChangeText={setReceiverAddress} placeholder="Receiver address" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]} />
        <TouchableOpacity onPress={onWithdraw} style={[styles.actionBtn, { borderColor: colors.destructive }]}>
          <Text style={[styles.actionText, { color: colors.destructive }]}>Withdraw MON</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 16 },
  title: { fontSize: 28, fontFamily: "Inter_700Bold" },
  sub: { marginTop: 6, fontSize: 13, fontFamily: "Inter_400Regular" },
  card: { marginHorizontal: 20, borderWidth: 1, borderRadius: 18, padding: 16 },
  label: { fontSize: 12, fontFamily: "Inter_500Medium" },
  value: { marginTop: 8, fontSize: 14, fontFamily: "Inter_600SemiBold" },
  avatarRow: { flexDirection: "row", gap: 12, alignItems: "center", marginBottom: 14 },
  avatarMeta: { flex: 1 },
  avatar: { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center", borderWidth: 1 },
  avatarText: { fontSize: 20, fontFamily: "Inter_800ExtraBold" },
  input: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, marginTop: 8, marginBottom: 12, fontSize: 14, fontFamily: "Inter_500Medium" },
  primaryBtn: { borderRadius: 14, paddingVertical: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  primaryBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_700Bold" },
  sectionTitle: { fontSize: 16, fontFamily: "Inter_700Bold", marginBottom: 10 },
  actionBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 4 },
  actionText: { fontSize: 14, fontFamily: "Inter_700Bold" },
});
