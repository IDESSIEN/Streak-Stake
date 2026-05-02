import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useGitHubVerify } from "@/hooks/useGitHubVerify";

type Props = {
  onVerified?: (commitCount: number) => void;
  onNone?: () => void;
};

export function GitHubVerifier({ onVerified, onNone }: Props) {
  const colors = useColors();
  const { status, commitCount, username, errorMsg, loadUsername, saveUsername, verify, reset } =
    useGitHubVerify();
  const [inputVal, setInputVal] = useState("");

  useEffect(() => {
    loadUsername().then((stored) => {
      if (stored) setInputVal(stored);
    });
  }, []);

  useEffect(() => {
    if (status === "verified" && onVerified) {
      onVerified(commitCount);
    }
    if (status === "none" && onNone) {
      onNone();
    }
  }, [status, commitCount]);

  const handleVerify = async () => {
    const name = inputVal.trim();
    if (!name) return;
    await saveUsername(name);
    await verify(name);
  };

  const handleRecheck = async () => {
    reset();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.header}>
        <Feather name="github" size={15} color={colors.text} />
        <Text style={[styles.title, { color: colors.text }]}>GitHub Verification</Text>
        {status === "verified" && (
          <View style={styles.verifiedPill}>
            <Text style={styles.verifiedPillText}>VERIFIED</Text>
          </View>
        )}
        {status === "none" && (
          <View style={[styles.verifiedPill, { backgroundColor: "#FF6B3522" }]}>
            <Text style={[styles.verifiedPillText, { color: colors.accent }]}>NO COMMITS</Text>
          </View>
        )}
      </View>

      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Prove you shipped today — checks your public GitHub push events
      </Text>

      {status !== "verified" && (
        <View style={styles.inputRow}>
          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.input, color: colors.text, borderColor: colors.border },
            ]}
            placeholder="your-github-username"
            placeholderTextColor={colors.mutedForeground}
            value={inputVal}
            onChangeText={setInputVal}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={handleVerify}
          />
          <TouchableOpacity
            style={[
              styles.verifyBtn,
              { backgroundColor: colors.primary },
              (!inputVal.trim() || status === "loading") && { opacity: 0.45 },
            ]}
            onPress={handleVerify}
            disabled={!inputVal.trim() || status === "loading"}
          >
            {status === "loading" ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Feather name="arrow-right" size={18} color="#fff" />
            )}
          </TouchableOpacity>
        </View>
      )}

      {status === "verified" && (
        <View style={styles.resultRow}>
          <View style={[styles.countBadge, { backgroundColor: "#4ade8022" }]}>
            <Text style={styles.countNum}>{commitCount}</Text>
            <Text style={styles.countLabel}>
              commit{commitCount !== 1 ? "s" : ""} today
            </Text>
          </View>
          <View style={styles.resultMeta}>
            <Text style={[styles.resultUser, { color: colors.text }]}>@{username}</Text>
            <TouchableOpacity onPress={handleRecheck} style={styles.recheckBtn}>
              <Feather name="refresh-cw" size={12} color={colors.mutedForeground} />
              <Text style={[styles.recheckText, { color: colors.mutedForeground }]}>change</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {status === "none" && (
        <View style={[styles.infoRow, { borderColor: colors.accent + "33" }]}>
          <Feather name="alert-circle" size={13} color={colors.accent} />
          <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
            No pushes to public repos today as{" "}
            <Text style={{ color: colors.text, fontFamily: "Inter_600SemiBold" }}>
              @{username}
            </Text>
            . Private repos and orgs are hidden. You can still check in.
          </Text>
        </View>
      )}

      {status === "error" && (
        <View style={[styles.infoRow, { borderColor: colors.destructive + "33" }]}>
          <Feather name="x-circle" size={13} color={colors.destructive} />
          <Text style={[styles.infoText, { color: colors.mutedForeground }]}>{errorMsg}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 6,
  },
  title: {
    fontSize: 14,
    fontFamily: "Inter_700Bold",
    flex: 1,
  },
  verifiedPill: {
    backgroundColor: "#4ade8022",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 100,
  },
  verifiedPillText: {
    fontSize: 9,
    fontFamily: "Inter_700Bold",
    letterSpacing: 1,
    color: "#4ade80",
  },
  hint: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginBottom: 14,
    lineHeight: 16,
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  verifyBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  countBadge: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  countNum: {
    fontSize: 26,
    fontFamily: "Inter_700Bold",
    color: "#4ade80",
    lineHeight: 30,
  },
  countLabel: {
    fontSize: 10,
    fontFamily: "Inter_600SemiBold",
    color: "#4ade80",
    opacity: 0.8,
  },
  resultMeta: {
    flex: 1,
    gap: 6,
  },
  resultUser: {
    fontSize: 15,
    fontFamily: "Inter_700Bold",
  },
  recheckBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  recheckText: {
    fontSize: 12,
    fontFamily: "Inter_500Medium",
  },
  infoRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },
});
