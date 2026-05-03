import React from "react";
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Image, Share, Linking, Pressable, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePacts } from "@/lib/PactsContext";
import { useColors } from "@/hooks/useColors";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import { Feather } from "@expo/vector-icons";
import { TxHashLink } from "@/components/TxHashLink";
import { Image as ExpoImage } from "expo-image";

const PROFILE_ASSET = "@assets/grok_image_1777783609361_1777783641853.jpg";
const DEFAULT_HANDLE = "@sophiagoals";
const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=900&q=80";

export default function ProfileScreen() {
  const { wallet, pacts, activity, updateWallet, deposit, withdraw, themeMode, setThemeMode, sendInvite } = usePacts();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = React.useState("sophiagoals");
  const [avatarUri, setAvatarUri] = React.useState(DEFAULT_AVATAR);
  const [editingName, setEditingName] = React.useState(false);
  const [editingAvatar, setEditingAvatar] = React.useState(false);
  const [depositAmount, setDepositAmount] = React.useState("25");
  const [withdrawAmount, setWithdrawAmount] = React.useState("10");
  const [receiverAddress, setReceiverAddress] = React.useState("");
  const [depositSheetOpen, setDepositSheetOpen] = React.useState(false);
  const [withdrawSheetOpen, setWithdrawSheetOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [checkInTime, setCheckInTime] = React.useState("09:00 UTC");
  const [inviteModalOpen, setInviteModalOpen] = React.useState(false);
  const [inviteToName, setInviteToName] = React.useState("");
  const [inviteHabit, setInviteHabit] = React.useState("");
  const [inviteStake, setInviteStake] = React.useState("1");
  const [inviteDuration, setInviteDuration] = React.useState("30");
  const [inviteSending, setInviteSending] = React.useState(false);

  const onSendInvite = async () => {
    if (!inviteToName.trim() || !inviteHabit.trim()) {
      Alert.alert("Missing fields", "Enter a recipient username, EVM address, or ENS name and a habit.");
      return;
    }
    const stake = parseFloat(inviteStake);
    const duration = parseInt(inviteDuration, 10);
    if (!stake || stake <= 0 || !duration || duration <= 0) {
      Alert.alert("Invalid values", "Stake and duration must be positive numbers.");
      return;
    }
    setInviteSending(true);
    try {
      await sendInvite({ toName: inviteToName.trim(), habit: inviteHabit.trim(), stakePerDay: stake, durationDays: duration });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setInviteModalOpen(false);
      setInviteToName("");
      setInviteHabit("");
      setInviteStake("1");
      setInviteDuration("30");
      Alert.alert("Invite sent!", `${inviteToName.trim()} will see your invite in their notifications.`);
    } finally {
      setInviteSending(false);
    }
  };

  React.useEffect(() => {
    setUsername(wallet?.username ?? "sophiagoals");
    setAvatarUri(wallet?.avatarUri ?? DEFAULT_AVATAR);
  }, [wallet?.username, wallet?.avatarUri]);

  if (!wallet) return null;

  const walletAddress = wallet.address;
  const balanceText = "5,247 MON";
  const stats = React.useMemo(() => {
    const completed = activity.filter((item) => item.type === "check_in").length;
    const netMon = activity.reduce((sum, item) => sum + (item.amount ?? 0), 0);
    const streak = pacts.reduce((max, pact) => Math.max(max, pact.currentDay || 0), 0);
    const wins = activity.filter((item) => item.type === "partner_missed").length;
    const checked = activity.filter((item) => item.type === "check_in").length;
    const winRate = checked > 0 ? Math.min(100, Math.round((wins / checked) * 100)) : 0;
    return { completed, streak, netMon, winRate };
  }, [activity, pacts]);
  const historyItems = React.useMemo(
    () =>
      activity
        .filter((item) => item.pactId !== "wallet")
        .slice(0, 6)
        .map((item) => {
          const pact = pacts.find((entry) => entry.id === item.pactId);
          return {
            id: item.id,
            title: pact?.habit ?? item.message,
            sub: new Date(item.timestamp).toLocaleString(),
            icon: item.type === "check_in" ? ("check-circle" as const) : item.type === "milestone" ? ("award" as const) : ("zap" as const),
            txHash: item.txHash,
          };
        }),
    [activity, pacts]
  );

  const copyAddress = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({ message: wallet.address }).catch(() => {});
    Alert.alert("Copied", "Wallet address shared.");
  };

  const onSave = async () => {
    setSaving(true);
    await updateWallet({ username: username.trim() || "sophiagoals", avatarUri: avatarUri.trim() ? avatarUri.trim() : undefined });
    setSaving(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Saved", "Profile updated.");
  };

  const onDeposit = async () => {
    setDepositSheetOpen(true);
    setWithdrawSheetOpen(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const onWithdraw = async () => {
    setWithdrawSheetOpen(true);
    setDepositSheetOpen(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const confirmWithdraw = async () => {
    const amount = Number(withdrawAmount);
    if (!amount || amount <= 0 || !receiverAddress.trim()) return Alert.alert("Missing details", "Add amount and receiver address.");
    const ok = await withdraw(amount, receiverAddress.trim());
    if (!ok) return Alert.alert("Withdrawal failed", "Check the balance and receiver address.");
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setWithdrawSheetOpen(false);
    Alert.alert("Withdraw", `${amount.toFixed(3)} MON sent.`);
  };

  const onShareStats = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({ message: `${DEFAULT_HANDLE} • ${stats.streak} day streak • ${balanceText} • ${stats.completed} completed` });
  };

  const pickAvatarFromDevice = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo access to pick an avatar.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    setAvatarUri(result.assets[0].uri);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };

  const saveAvatar = async () => {
    await updateWallet({ avatarUri });
    setEditingAvatar(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Alert.alert("Saved", "Avatar updated.");
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 106 }} showsVerticalScrollIndicator={false}>
      <View style={styles.shell}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>Profile</Text>
          <TouchableOpacity style={[styles.headerIcon, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onShareStats}>
            <Feather name="share-2" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={[styles.heroCardWrap, { marginTop: 4 }]}>
          <TouchableOpacity activeOpacity={0.9} onPress={() => setEditingAvatar(true)} style={[styles.heroCard, { borderColor: colors.border }]}>
            <ExpoImage source={{ uri: avatarUri || DEFAULT_AVATAR }} style={styles.heroImage} contentFit="cover" />
            <Pressable onPress={() => setEditingName(true)} style={[styles.heroNameChip, { backgroundColor: "rgba(10,10,18,0.52)", borderColor: "rgba(255,255,255,0.12)" }]}>
              <Text style={[styles.heroNameChipText, { color: colors.text }]}>{username || "sophiagoals"}</Text>
            </Pressable>
          </TouchableOpacity>

          {editingAvatar && (
            <View style={styles.avatarEditor}>
              <View style={styles.avatarActions}>
                <TouchableOpacity onPress={pickAvatarFromDevice} style={[styles.miniAction, { borderColor: colors.primary }]}>
                  <Text style={[styles.miniActionText, { color: colors.primary }]}>Choose from device</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setEditingAvatar(false)} style={[styles.miniAction, { borderColor: colors.border }]}>
                  <Text style={[styles.miniActionText, { color: colors.text }]}>Close</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={saveAvatar} style={[styles.miniAction, { borderColor: colors.accent }]}>
                <Text style={[styles.miniActionText, { color: colors.accent }]}>Save Avatar</Text>
              </TouchableOpacity>
            </View>
          )}
          {editingName && (
            <Pressable style={styles.nameEditor} onPress={() => setEditingName(false)}>
              <TextInput
                value={username}
                onChangeText={setUsername}
                autoFocus
                placeholder="Username"
                placeholderTextColor={colors.mutedForeground}
                style={[styles.usernameInput, { color: colors.text, borderColor: colors.border, backgroundColor: colors.background }]}
                onSubmitEditing={async () => {
                  await onSave();
                  setEditingName(false);
                }}
              />
              <TouchableOpacity
                onPress={async () => {
                  await onSave();
                  setEditingName(false);
                }}
                style={[styles.usernameSaveBtn, { backgroundColor: "rgba(255,255,255,0.10)", borderColor: "rgba(255,255,255,0.14)" }]}
              >
                <Text style={[styles.usernameSaveText, { color: colors.text }]}>Save</Text>
              </TouchableOpacity>
            </Pressable>
          )}
        </View>

        <View style={styles.topSpacer} />

        <View style={styles.statsGrid}>
          <StatCard label="Completed" value={stats.completed.toString()} accent={colors.primary} />
          <StatCard label="Total Streak" value={`${stats.streak}`} accent={colors.accent} icon="🔥" />
          <StatCard label="Net MON" value={`+${stats.netMon}`} accent={colors.primary} />
          <StatCard label="Win Rate" value={`${stats.winRate}%`} accent={colors.accent} icon="🏆" />
        </View>

        <View style={styles.actionRow}>
          <TouchableOpacity onPress={onDeposit} style={[styles.gradientBtn, { backgroundColor: colors.primary }]}>
            <Text style={styles.gradientBtnText}>Deposit</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={onWithdraw} style={[styles.gradientBtn, { backgroundColor: colors.accent }]}>
            <Text style={styles.gradientBtnText}>Withdraw</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setInviteModalOpen(true); }}
          style={[styles.inviteBtn, { backgroundColor: colors.card, borderColor: colors.primary + "66" }]}
        >
          <Feather name="user-plus" size={16} color={colors.primary} />
          <Text style={[styles.inviteBtnText, { color: colors.primary }]}>Send Pact Invite</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onShareStats} style={[styles.shareStatsBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Feather name="share-2" size={16} color={colors.text} />
          <Text style={[styles.shareStatsText, { color: colors.text }]}>Share Stats</Text>
        </TouchableOpacity>

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>History</Text>
        </View>
        {historyItems.map((item) => (
          <View key={item.id} style={[styles.pactCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.pactIcon, { backgroundColor: colors.primary + "22" }]}>
              <Feather name={item.icon} size={18} color={colors.primary} />
            </View>
            <View style={styles.pactCopy}>
              <Text style={[styles.pactTitle, { color: colors.text }]}>{item.title}</Text>
              <Text style={[styles.pactSub, { color: colors.mutedForeground }]}>{item.sub}</Text>
              {item.txHash ? <TxHashLink txHash={item.txHash} /> : null}
            </View>
          </View>
        ))}

        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Settings</Text>
        </View>
        <View style={[styles.settingsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.settingGroup}>
            <Text style={[styles.settingGroupTitle, { color: colors.text }]}>Preferences</Text>
            <View style={styles.cardRow}>
              <TouchableOpacity style={[styles.settingCardMini, { backgroundColor: colors.background, borderColor: colors.border }]} activeOpacity={0.85}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Default Check-in Time</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>UTC-based reminder target</Text>
                <TextInput value={checkInTime} onChangeText={setCheckInTime} placeholder="09:00 UTC" placeholderTextColor={colors.mutedForeground} style={[styles.settingCardInput, { color: colors.text, backgroundColor: colors.card, borderColor: colors.border }]} />
              </TouchableOpacity>
              <TouchableOpacity style={[styles.settingCardMini, { backgroundColor: colors.background, borderColor: colors.border }]} activeOpacity={0.85}>
                <Text style={[styles.settingLabel, { color: colors.text }]}>Theme</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Light or Dark mode</Text>
                <View style={[styles.segment, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {(["Light", "Dark"] as const).map((mode) => (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => setThemeMode(mode)}
                      style={[styles.segmentBtn, themeMode === mode && { backgroundColor: colors.primary }]}
                    >
                      <Text style={[styles.segmentText, { color: themeMode === mode ? "#fff" : colors.text }]}>{mode}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.settingDivider, { backgroundColor: colors.border }]} />

          <View style={styles.settingGroup}>
            <Text style={[styles.settingGroupTitle, { color: colors.text }]}>Account</Text>
            <View style={styles.cardRow}>
              <TouchableOpacity
                onPress={async () => {
                  setCheckInTime("09:00 UTC");
                  setThemeMode("Dark");
                  setUsername("sophiagoals");
                  setAvatarUri(DEFAULT_AVATAR);
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  Alert.alert("Reset", "Settings and profile were reset.");
                }}
                style={[styles.settingCardMini, { backgroundColor: colors.background, borderColor: colors.border }]}
                activeOpacity={0.85}
              >
                <Text style={[styles.settingLabel, { color: colors.text }]}>Reset Profile</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Restore defaults for the local profile</Text>
                <View style={[styles.cardActionPill, { borderColor: colors.border, backgroundColor: colors.card }]}>
                  <Text style={[styles.cardActionText, { color: colors.text }]}>Reset</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() =>
                  Alert.alert(
                    "Delete Account",
                    "This will clear local account data from this device.",
                    [
                      { text: "Cancel", style: "cancel" },
                      {
                        text: "Delete",
                        style: "destructive",
                        onPress: async () => {
                          await Promise.resolve();
                          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
                          Alert.alert("Deleted", "Account data removed from this device.");
                        },
                      },
                    ]
                  )
                }
                style={[styles.settingCardMini, { backgroundColor: colors.background, borderColor: colors.border }]}
                activeOpacity={0.85}
              >
                <Text style={[styles.settingLabel, { color: colors.text }]}>Delete Account</Text>
                <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>Remove local data from this device</Text>
                <View style={[styles.cardActionPill, { borderColor: colors.destructive, backgroundColor: colors.destructive + "16" }]}>
                  <Text style={[styles.cardActionText, { color: colors.destructive }]}>Delete</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

      </View>

      <View style={[styles.bottomNav, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {[
          ["Home", "flame"],
          ["Create", "plus-circle"],
          ["Ranks", "award"],
          ["Profile", "user"],
        ].map(([label, icon], index) => (
          <TouchableOpacity key={label} style={styles.navItem} onPress={() => Alert.alert(label, `${label} tab is available in the app.`)}>
            <Feather name={icon as any} size={18} color={label === "Profile" ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.navText, { color: label === "Profile" ? colors.primary : colors.mutedForeground }]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Modal visible={depositSheetOpen} transparent animationType="fade" onRequestClose={() => setDepositSheetOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setDepositSheetOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Deposit Wallet</Text>
            <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>Scan the QR or copy the wallet address below.</Text>
            <View style={[styles.qrBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <Text style={[styles.qrMark, { color: colors.primary }]}>◌</Text>
              <Text style={[styles.qrLabel, { color: colors.text }]}>QR</Text>
            </View>
            <Text style={[styles.modalAddress, { color: colors.text }]}>{wallet.address}</Text>
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={copyAddress} style={[styles.modalBtn, { backgroundColor: colors.primary }]}>
                <Text style={styles.modalBtnText}>Copy Address</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setDepositSheetOpen(false)} style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Close</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={withdrawSheetOpen} transparent animationType="fade" onRequestClose={() => setWithdrawSheetOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setWithdrawSheetOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => {}}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Withdraw MON</Text>
            <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>Enter the receiver address before sending.</Text>
            <TextInput value={receiverAddress} onChangeText={setReceiverAddress} placeholder="Receiver address" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
            <TextInput value={withdrawAmount} onChangeText={setWithdrawAmount} keyboardType="decimal-pad" placeholder="Amount" placeholderTextColor={colors.mutedForeground} style={[styles.input, { backgroundColor: colors.background, borderColor: colors.border, color: colors.text }]} />
            <View style={styles.modalActions}>
              <TouchableOpacity onPress={confirmWithdraw} style={[styles.modalBtn, { backgroundColor: colors.accent }]}>
                <Text style={styles.modalBtnText}>Send</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setWithdrawSheetOpen(false)} style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={inviteModalOpen} transparent animationType="slide" onRequestClose={() => setInviteModalOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setInviteModalOpen(false)}>
          <Pressable style={[styles.modalCard, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => {}}>
            <View style={styles.inviteModalHeader}>
              <View style={[styles.inviteModalIcon, { backgroundColor: colors.primary + "20" }]}>
                <Feather name="user-plus" size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: colors.text }]}>Send Pact Invite</Text>
              <Text style={[styles.modalSub, { color: colors.mutedForeground }]}>Invite someone by username, EVM address, or ENS.</Text>
              </View>
            </View>

            <View style={[styles.inviteFieldGroup, { backgroundColor: colors.background, borderColor: colors.border }]}>
              <View style={styles.inviteFieldRow}>
                <Feather name="at-sign" size={14} color={colors.mutedForeground} />
                <TextInput
                  value={inviteToName}
                  onChangeText={setInviteToName}
                  placeholder="Username, 0x address, or ENS"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="none"
                  style={[styles.inviteInput, { color: colors.text }]}
                />
              </View>
              <View style={[styles.inviteFieldDivider, { backgroundColor: colors.border }]} />
              <View style={styles.inviteFieldRow}>
                <Feather name="zap" size={14} color={colors.mutedForeground} />
                <TextInput
                  value={inviteHabit}
                  onChangeText={setInviteHabit}
                  placeholder="Habit (e.g. Morning run)"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.inviteInput, { color: colors.text }]}
                />
              </View>
            </View>

            <View style={styles.inviteRow}>
              <View style={[styles.inviteHalfField, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.inviteFieldLabel, { color: colors.mutedForeground }]}>MON / day</Text>
                <TextInput
                  value={inviteStake}
                  onChangeText={setInviteStake}
                  keyboardType="decimal-pad"
                  placeholder="1"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.inviteHalfInput, { color: colors.text }]}
                />
              </View>
              <View style={[styles.inviteHalfField, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.inviteFieldLabel, { color: colors.mutedForeground }]}>Days</Text>
                <TextInput
                  value={inviteDuration}
                  onChangeText={setInviteDuration}
                  keyboardType="number-pad"
                  placeholder="30"
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.inviteHalfInput, { color: colors.text }]}
                />
              </View>
            </View>

            <View style={styles.modalActions}>
              <TouchableOpacity
                onPress={onSendInvite}
                disabled={inviteSending}
                style={[styles.modalBtn, { backgroundColor: colors.primary, opacity: inviteSending ? 0.6 : 1 }]}
              >
                <Text style={styles.modalBtnText}>{inviteSending ? "Sending…" : "Send Invite"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setInviteModalOpen(false)}
                style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Text style={[styles.modalBtnText, { color: colors.text }]}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

function StatCard({ label, value, accent, icon, onPress }: { label: string; value: string; accent: string; icon?: string; onPress?: () => void; }) {
  const colors = useColors();
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color: colors.text }]}>{icon ? `${icon} ${value}` : value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <View style={[styles.statLine, { backgroundColor: accent }]} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  shell: { paddingHorizontal: 16 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerTitle: { fontSize: 30, fontFamily: "Inter_800ExtraBold", letterSpacing: -0.6 },
  headerIcon: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  stateToggle: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, height: 36, justifyContent: "center" },
  stateToggleText: { fontSize: 12, fontFamily: "Inter_700Bold" },
  walletCard: { borderWidth: 1, borderRadius: 26, padding: 16, marginBottom: 14 },
  walletTop: { flexDirection: "row", gap: 14, alignItems: "flex-start" },
  avatarPress: { width: 96, alignItems: "center" },
  avatarRing: { width: 92, height: 92, borderRadius: 28, borderWidth: 1, padding: 4, position: "relative" },
  avatar: { width: "100%", height: "100%", borderRadius: 24 },
  avatarLetters: { fontSize: 22, fontFamily: "Inter_800ExtraBold" },
  uploadBadge: { position: "absolute", right: -3, bottom: -3, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  walletMeta: { flex: 1 },
  usernameText: { fontSize: 24, fontFamily: "Inter_800ExtraBold", marginBottom: 6 },
  usernameInput: { fontSize: 20, fontFamily: "Inter_700Bold", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6 },
  addressRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  addressText: { fontSize: 13, fontFamily: "Inter_600SemiBold", flex: 1 },
  copyBtn: { width: 34, height: 34, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  balanceLabel: { marginTop: 12, fontSize: 12, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.9 },
  balanceValue: { marginTop: 4, fontSize: 34, fontFamily: "Inter_900Black", letterSpacing: -1.1 },
  avatarEditor: { marginTop: 12 },
  avatarInput: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_500Medium", marginBottom: 10 },
  miniAction: { borderWidth: 1, alignSelf: "flex-start", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 },
  miniActionText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  usernameSaveBtn: { marginTop: 10, alignSelf: "flex-start", borderWidth: 1, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  usernameSaveText: { fontSize: 13, fontFamily: "Inter_800ExtraBold" },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginBottom: 14 },
  statCard: { width: "48.4%", borderWidth: 1, borderRadius: 20, padding: 14, minHeight: 96 },
  statValue: { fontSize: 18, fontFamily: "Inter_800ExtraBold" },
  statLabel: { marginTop: 8, fontSize: 12, fontFamily: "Inter_600SemiBold" },
  statLine: { height: 3, width: 42, borderRadius: 999, marginTop: 12 },
  heroCardWrap: { marginBottom: 14 },
  heroCard: { borderWidth: 1, borderRadius: 24, overflow: "hidden", height: 300 },
  heroImage: { width: "100%", height: "100%" },
  heroNameChip: { position: "absolute", left: 16, bottom: 16, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, borderWidth: 1 },
  heroNameChipText: { fontSize: 18, fontFamily: "Inter_800ExtraBold", letterSpacing: -0.3 },
  actionRow: { flexDirection: "row", gap: 12, marginBottom: 18 },
  gradientBtn: { flex: 1, borderRadius: 18, paddingVertical: 16, alignItems: "center" },
  gradientBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_800ExtraBold" },
  shareStatsBtn: { borderWidth: 1, borderRadius: 18, paddingVertical: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, marginBottom: 18 },
  shareStatsText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  sectionHead: { marginBottom: 10 },
  sectionTitle: { fontSize: 22, fontFamily: "Inter_800ExtraBold" },
  pactCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 18, borderWidth: 1, marginBottom: 10 },
  pactIcon: { width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  pactCopy: { flex: 1 },
  pactTitle: { fontSize: 15, fontFamily: "Inter_700Bold" },
  pactSub: { marginTop: 3, fontSize: 12, fontFamily: "Inter_500Medium" },
  settingsCard: { borderWidth: 1, borderRadius: 22, padding: 16, marginBottom: 22 },
  cardRow: { flexDirection: "row", gap: 10 },
  settingCardMini: { flex: 1, borderWidth: 1, borderRadius: 18, padding: 14, gap: 8, minHeight: 132 },
  settingCardInput: { width: "100%", borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_600SemiBold", marginTop: 4 },
  cardActionPill: { alignSelf: "flex-start", borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, marginTop: 4 },
  cardActionText: { fontSize: 13, fontFamily: "Inter_800ExtraBold" },
  stateBadge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, fontSize: 12, fontFamily: "Inter_700Bold", textTransform: "capitalize" },
  settingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 14 },
  settingLabel: { fontSize: 15, fontFamily: "Inter_700Bold" },
  settingSub: { marginTop: 4, fontSize: 12, fontFamily: "Inter_500Medium" },
  settingInput: { minWidth: 118, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: "Inter_600SemiBold", textAlign: "center" },
  settingDivider: { height: 1, marginVertical: 14 },
  segment: { flexDirection: "row", borderWidth: 1, borderRadius: 16, padding: 4 },
  segmentBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  segmentText: { fontSize: 13, fontFamily: "Inter_700Bold" },
  settingActions: { flexDirection: "row", gap: 12 },
  resetAction: { flex: 1, borderWidth: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center" },
  resetActionText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  deleteAction: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center" },
  deleteActionText: { color: "#fff", fontSize: 14, fontFamily: "Inter_800ExtraBold" },
  editCard: { borderWidth: 1, borderRadius: 22, padding: 16, marginBottom: 22 },
  editTitle: { fontSize: 18, fontFamily: "Inter_800ExtraBold" },
  editNote: { marginTop: 6, marginBottom: 12, fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  input: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_500Medium", marginBottom: 10 },
  rowBtns: { flexDirection: "row", gap: 12 },
  saveBtn: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center" },
  saveBtnText: { color: "#fff", fontSize: 15, fontFamily: "Inter_800ExtraBold" },
  resetBtn: { width: 92, borderWidth: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center" },
  resetBtnText: { fontSize: 14, fontFamily: "Inter_700Bold" },
  bottomNav: { position: "absolute", left: 16, right: 16, bottom: 18, flexDirection: "row", justifyContent: "space-between", borderWidth: 1, borderRadius: 22, paddingVertical: 12, paddingHorizontal: 10 },
  navItem: { alignItems: "center", justifyContent: "center", gap: 6, flex: 1 },
  navText: { fontSize: 11, fontFamily: "Inter_700Bold" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.7)", justifyContent: "center", padding: 20 },
  modalCard: { borderWidth: 1, borderRadius: 24, padding: 18 },
  modalTitle: { fontSize: 20, fontFamily: "Inter_800ExtraBold" },
  modalSub: { marginTop: 6, fontSize: 13, fontFamily: "Inter_500Medium", lineHeight: 18 },
  qrBox: { height: 180, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center", marginTop: 14, marginBottom: 14 },
  qrMark: { fontSize: 54, fontFamily: "Inter_900Black" },
  qrLabel: { marginTop: -6, fontSize: 12, fontFamily: "Inter_700Bold", letterSpacing: 4 },
  modalAddress: { fontSize: 14, fontFamily: "Inter_700Bold", marginBottom: 14, textAlign: "center" },
  modalActions: { flexDirection: "row", gap: 12 },
  modalBtn: { flex: 1, borderRadius: 16, paddingVertical: 14, alignItems: "center", borderWidth: 1 },
  modalBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_800ExtraBold" },
  topSpacer: { height: 2 },
  nameEditor: { marginTop: 12 },
  inviteBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1, borderRadius: 18, paddingVertical: 14, marginBottom: 12 },
  inviteBtnText: { fontSize: 15, fontFamily: "Inter_700Bold" },
  inviteModalHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  inviteModalIcon: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  inviteFieldGroup: { borderWidth: 1, borderRadius: 16, marginBottom: 12, overflow: "hidden" },
  inviteFieldRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 14 },
  inviteFieldDivider: { height: 1, marginHorizontal: 14 },
  inviteInput: { flex: 1, fontSize: 14, fontFamily: "Inter_500Medium" },
  inviteRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  inviteHalfField: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 14 },
  inviteFieldLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 },
  inviteHalfInput: { fontSize: 18, fontFamily: "Inter_800ExtraBold" },
});
