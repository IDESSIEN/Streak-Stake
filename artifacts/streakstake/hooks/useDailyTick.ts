import { useEffect, useState } from "react";
import { getMillisUntilMidnight } from "@/lib/pactEngine";

export function useDailyTick() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const ms = getMillisUntilMidnight();
    const t = setTimeout(() => setTick((x) => x + 1), ms);
    return () => clearTimeout(t);
  }, [tick]);

  return tick;
}
