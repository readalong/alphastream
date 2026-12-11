"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

/**
 * Plain-English tape context for SPY and QQQ.
 *
 * Both, not one: they disagree in ways that matter. On 2026-12-10 both read
 * Amplifier, but SPY's end-of-week drift pulled DOWN to 685 while QQQ's
 * pulled UP to 640 — rendering one presents a single tape where there are two.
 *
 * Never 404s. A ticker with no snapshot arrives as null under `.tickers`,
 * which is an abstention to render, not an error to swallow.
 */
export function useMarketMechanics() {
  return useQuery({
    queryKey: ["market-mechanics", "indexes"],
    queryFn: () => api.marketMechanicsIndexes(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
