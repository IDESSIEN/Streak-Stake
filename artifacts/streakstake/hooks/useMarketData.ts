import { useState, useEffect } from "react";

export type FearGreedData = {
  value: number;
  label: string;
};

export type EthData = {
  price: number;
  change24h: number;
};

export type MarketData = {
  fng: FearGreedData | null;
  eth: EthData | null;
  loading: boolean;
};

type CacheEntry = {
  fng: FearGreedData | null;
  eth: EthData | null;
  at: number;
};

let cache: CacheEntry | null = null;
const CACHE_MS = 5 * 60 * 1000;

export function useMarketData(): MarketData {
  const [state, setState] = useState<MarketData>({
    fng: cache?.fng ?? null,
    eth: cache?.eth ?? null,
    loading: cache === null,
  });

  useEffect(() => {
    if (cache && Date.now() - cache.at < CACHE_MS) {
      setState({ fng: cache.fng, eth: cache.eth, loading: false });
      return;
    }

    let cancelled = false;

    async function fetchAll() {
      const [fngResult, ethResult] = await Promise.allSettled([
        fetch("https://api.alternative.me/fng/?limit=1").then((r) => r.json()),
        fetch(
          "https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd&include_24hr_change=true"
        ).then((r) => r.json()),
      ]);

      if (cancelled) return;

      const fng =
        fngResult.status === "fulfilled" &&
        fngResult.value?.data?.[0]
          ? {
              value: parseInt(fngResult.value.data[0].value, 10),
              label: fngResult.value.data[0].value_classification as string,
            }
          : null;

      const eth =
        ethResult.status === "fulfilled" && ethResult.value?.ethereum
          ? {
              price: ethResult.value.ethereum.usd as number,
              change24h: ethResult.value.ethereum.usd_24h_change as number,
            }
          : null;

      cache = { fng, eth, at: Date.now() };
      setState({ fng, eth, loading: false });
    }

    fetchAll().catch(() => {
      if (!cancelled) setState((s) => ({ ...s, loading: false }));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}

export function getFngColor(value: number): string {
  if (value <= 24) return "#EF4444";
  if (value <= 44) return "#F97316";
  if (value <= 54) return "#EAB308";
  if (value <= 74) return "#22C55E";
  return "#16A34A";
}
