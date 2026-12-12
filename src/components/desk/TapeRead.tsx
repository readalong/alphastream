"use client";

/**
 * The tape read — how the market is behaving, in plain English.
 *
 * Renders GET /api/market-mechanics/indexes. Everything shown is a
 * translation of the nightly dealer-flow snapshot; the engine does the
 * wording so the terminal (`python main.py --mechanics`) and this panel say
 * the SAME words. Nothing here is composed in the browser.
 *
 * CONTEXT, NOT A DECISION. The engine repo's docs/PRODUCT_RESET.md puts GEX
 * in the Lab with no edge measured, and a panel that reads this well is
 * exactly the one someone trades off. So: no verb, no size, no order, the
 * caveat always visible, and the whole block sits BELOW the decision cards
 * on /tonight so nothing above it can look like it follows from this.
 *
 * The AI read is the one field here a model wrote rather than the chain. It
 * renders last, labelled, with the model named, and only when the engine has
 * a cached read (no key or a failed call simply means no block).
 */

import { useState } from "react";
import { Activity, ChevronDown, ChevronRight, Sparkles } from "lucide-react";
import { useMarketMechanics } from "@/hooks/use-mechanics";
import { Chip, Panel } from "@/components/desk/primitives";
import { cn } from "@/lib/utils";
import type { MarketMechanics, MechanicsLevel, TapeReadLLM } from "@/lib/types";

/** Amplifier is the dangerous state, so it reads as caution, not as a side.
 *  Deliberately NOT long/short: this says nothing about direction. */
function modeTone(m: MarketMechanics): "caution" | "muted" {
  return m.mode.amplifies ? "caution" : "muted";
}

function levelTone(l: MechanicsLevel): "short" | "long" | "muted" {
  if (l.name === "Trapdoor") return "short";
  if (l.name === "Ignition level") return "long";
  return "muted";
}

function Levels({ levels }: { levels: MechanicsLevel[] }) {
  if (levels.length === 0) {
    return (
      <p className="text-xs text-[var(--text-muted)]">
        No strike has enough dealer positioning near spot to name a level today.
      </p>
    );
  }
  // The explanation belongs to the NAME, not the row. A ladder of six levels
  // is usually four trapdoors, and repeating "if it breaks, selling speeds
  // up" four times buries the prices, which are the part that differs.
  const explained = new Set<string>();
  return (
    <ul className="space-y-1">
      {levels.map((l) => {
        const first = !explained.has(l.name);
        explained.add(l.name);
        return (
          <li key={`${l.price}-${l.name}`} className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-mono tabular-nums text-sm text-[var(--text-primary)] w-16 shrink-0">
              {l.price.toLocaleString()}
            </span>
            <Chip tone={levelTone(l)}>{l.name}</Chip>
            <span className="font-mono text-xs text-[var(--text-muted)]">
              {l.distance_pct.toFixed(1)}% {l.side}
              {l.conviction !== "notable" ? ` · ${l.conviction}` : ""}
            </span>
            {first && (
              <span className="text-xs text-[var(--text-muted)]">— {l.means}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** What the model expects the next session to FEEL like. Deliberately not
 *  coloured long/short: PINNED and VOLATILE are not directions, and tinting
 *  TREND_UP green would turn a behaviour label into a buy. */
function expectationLabel(e: NonNullable<TapeReadLLM["expectation"]>): string {
  return {
    PINNED: "a quiet session near here",
    TREND_UP: "a sustained move up",
    TREND_DOWN: "a sustained move down",
    VOLATILE: "a wide-range session, either way",
  }[e];
}

/**
 * The LLM commentary.
 *
 * Sits BELOW everything computed from the chain, inside a labelled box, with
 * the model named. It is the one field on this panel a machine wrote, and the
 * engine's own measurement of a model opinion is negative so far
 * (-0.2197 R over 42 resolved picks, INSUFFICIENT_DATA). So it reads as
 * commentary that is being scored, never as a call.
 */
function AiRead({ r }: { r: TapeReadLLM }) {
  return (
    <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--bg-base)] p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-[var(--text-muted)]" />
        <span className="text-xs uppercase tracking-wide text-[var(--text-muted)]">
          AI read
        </span>
        <span className="font-mono text-[11px] text-[var(--text-muted)]">{r.model}</span>
      </div>

      <p className="text-sm text-[var(--text-primary)]">{r.read}</p>

      {r.expectation && (
        <p className="text-xs text-[var(--text-muted)]">
          Expects <span className="text-[var(--text-primary)]">{expectationLabel(r.expectation)}</span>
          {r.confidence != null ? ` (${r.confidence}% confident)` : ""}
          {" — recorded to be scored, not to be traded."}
        </p>
      )}

      {r.invalidator && (
        <p className="text-xs text-[var(--text-muted)]">Wrong if: {r.invalidator}</p>
      )}
    </div>
  );
}

function TickerRead({ m }: { m: MarketMechanics }) {
  const [open, setOpen] = useState(false);
  const said = [m.market_day.index, m.market_day.breadth, m.market_day.volatility].filter(Boolean);

  return (
    <article className="rounded-lg border border-[var(--border)] bg-[var(--bg-card)] p-4 space-y-3">
      <header className="flex flex-wrap items-baseline gap-2">
        <span className="text-base font-semibold font-mono text-[var(--text-primary)]">{m.ticker}</span>
        <span className="font-mono tabular-nums text-sm text-[var(--text-muted)]">
          ${m.spot.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
        <Chip tone={modeTone(m)}>{m.mode.label}</Chip>
        <span className="text-sm text-[var(--text-primary)]">{m.mode.one_liner}</span>
      </header>

      {said.length > 0 && (
        <p className="text-sm text-[var(--text-muted)]">{said.join(" ")}</p>
      )}

      {m.tipping_point && (
        <p className="text-sm text-[var(--text-primary)]">
          <span className="text-[var(--text-muted)]">Tipping point </span>
          <span className="font-mono tabular-nums">{m.tipping_point.price.toLocaleString()}</span>
          <span className="text-[var(--text-muted)]">
            {" "}({m.tipping_point.distance_pct.toFixed(1)}% {m.tipping_point.side}) — {m.tipping_point.means}
          </span>
        </p>
      )}

      <Levels levels={m.levels} />

      {m.drift_target && (
        <p className="text-xs text-[var(--text-muted)]">
          <span className="text-[var(--text-primary)] font-mono">
            Drift {m.drift_target.price.toLocaleString()} ({m.drift_target.direction})
          </span>{" "}
          — {m.drift_target.means}
        </p>
      )}

      {m.calm_market_effect && (
        <p className="text-xs text-[var(--text-muted)]">{m.calm_market_effect}</p>
      )}

      {m.what_to_watch.length > 0 && (
        <ul className="text-sm text-[var(--text-primary)] list-disc pl-5 space-y-0.5">
          {m.what_to_watch.map((w) => <li key={w}>{w}</li>)}
        </ul>
      )}

      {m.tape_read && <AiRead r={m.tape_read} />}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--accent)]"
      >
        {open ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        the numbers behind this
      </button>
      {open && (
        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-[var(--border)] pt-3">
          <Num label="Net GEX" v={m.numbers.net_gex} dollars />
          <Num label="Gamma flip" v={m.numbers.gamma_flip_strike} />
          <Num label="Net vanna near spot" v={m.numbers.net_vex_near_spot} dollars />
          <Num label="Net charm (front)" v={m.numbers.net_cex_front} dollars />
          <div>
            <dt className="text-xs text-[var(--text-muted)]">Engine codes</dt>
            <dd className="font-mono text-xs text-[var(--text-primary)]">
              {m.numbers.regime_code ?? "—"} · {m.numbers.vanna_code ?? "—"}
            </dd>
          </div>
        </dl>
      )}
    </article>
  );
}

function Num({ label, v, dollars }: { label: string; v: number | null; dollars?: boolean }) {
  const text =
    v == null
      ? "—"
      : dollars
        ? `${v < 0 ? "-" : ""}$${(Math.abs(v) / 1e9).toFixed(2)}B`
        : v.toLocaleString();
  return (
    <div>
      <dt className="text-xs text-[var(--text-muted)]">{label}</dt>
      <dd className={cn("font-mono tabular-nums text-sm",
        v != null && v < 0 ? "text-[var(--short)]" : "text-[var(--text-primary)]")}>
        {text}
      </dd>
    </div>
  );
}

export function TapeRead() {
  const { data, isLoading, error } = useMarketMechanics();

  if (isLoading) return <div className="h-48 bg-[var(--bg-card)]" />;

  if (error || !data) {
    return (
      <Panel title="How the tape is behaving" subtitle="Context only — not a signal">
        <p className="text-sm text-[var(--text-muted)]">
          {error instanceof Error ? error.message : "The engine did not return a tape read."}
        </p>
      </Panel>
    );
  }

  const entries = Object.entries(data.tickers);
  const present = entries.filter(([, m]) => m) as [string, MarketMechanics][];
  const missing = entries.filter(([, m]) => !m).map(([t]) => t);
  // Staleness is shown, never hidden: --dealer-flow may not have run tonight.
  const asOf = data.as_of.length > 0 ? data.as_of.join(", ") : "no snapshot";

  return (
    <Panel
      title="How the tape is behaving"
      subtitle={`Context only — not a signal. Dealer positioning as of ${asOf}.`}
      right={<Activity className="h-4 w-4 text-[var(--text-muted)]" />}
    >
      <div className="space-y-3">
        {present.map(([t, m]) => <TickerRead key={t} m={m} />)}

        {missing.length > 0 && (
          <p className="text-xs text-[var(--text-muted)]">
            No dealer-flow snapshot for {missing.join(", ")}. Run{" "}
            <code className="font-mono">python main.py --dealer-flow</code> on a networked machine.
          </p>
        )}

        {present.length > 0 && (
          <p className="text-xs text-[var(--text-muted)]">{present[0][1].caveat}</p>
        )}
      </div>
    </Panel>
  );
}
