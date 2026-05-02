import { useState, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const GH_USERNAME_KEY = "@ss_github_username";

export type VerifyStatus = "idle" | "loading" | "verified" | "none" | "error";

export type GitHubVerifyState = {
  status: VerifyStatus;
  commitCount: number;
  username: string;
  errorMsg: string;
  loadUsername: () => Promise<string>;
  saveUsername: (name: string) => Promise<void>;
  verify: (name: string) => Promise<void>;
  reset: () => void;
};

export function useGitHubVerify(): GitHubVerifyState {
  const [status, setStatus] = useState<VerifyStatus>("idle");
  const [commitCount, setCommitCount] = useState(0);
  const [username, setUsername] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const loadUsername = useCallback(async (): Promise<string> => {
    try {
      const stored = await AsyncStorage.getItem(GH_USERNAME_KEY);
      if (stored) setUsername(stored);
      return stored ?? "";
    } catch {
      return "";
    }
  }, []);

  const saveUsername = useCallback(async (name: string) => {
    setUsername(name);
    try {
      await AsyncStorage.setItem(GH_USERNAME_KEY, name);
    } catch {}
  }, []);

  const verify = useCallback(async (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setStatus("loading");
    setErrorMsg("");
    setCommitCount(0);
    try {
      const res = await fetch(
        `https://api.github.com/users/${encodeURIComponent(trimmed)}/events?per_page=100`,
        { headers: { Accept: "application/vnd.github+json" } }
      );
      if (!res.ok) {
        if (res.status === 404) throw new Error(`User "${trimmed}" not found on GitHub`);
        if (res.status === 403) throw new Error("GitHub rate limit reached — try again later");
        throw new Error(`GitHub API error (${res.status})`);
      }
      const events: any[] = await res.json();
      const today = new Date().toISOString().slice(0, 10);
      let count = 0;
      for (const event of events) {
        if (event.type === "PushEvent" && typeof event.created_at === "string" && event.created_at.startsWith(today)) {
          count += Array.isArray(event.payload?.commits) ? event.payload.commits.length : 0;
        }
      }
      setCommitCount(count);
      setStatus(count > 0 ? "verified" : "none");
    } catch (e: any) {
      setErrorMsg(e?.message ?? "Could not reach GitHub");
      setStatus("error");
    }
  }, []);

  const reset = useCallback(() => {
    setStatus("idle");
    setCommitCount(0);
    setErrorMsg("");
  }, []);

  return { status, commitCount, username, errorMsg, loadUsername, saveUsername, verify, reset };
}
