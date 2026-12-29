// Shared Credit Scope types, radar math, formatting and CLI report.
// Used by the server (sampling, RPC, CLI), the overlay, the studio and tests.

export const SKIN_IDS = ["scope", "tank", "sentinel"] as const;
export type ScopeSkin = (typeof SKIN_IDS)[number];

export const DOCK_IDS = ["free", "top", "bottom"] as const;
export type SentinelDock = (typeof DOCK_IDS)[number];

export const SKIN_LABELS: Record<ScopeSkin, string> = {
  scope: "Scope",
  tank: "Serbatoio",
  sentinel: "Sentinella",
};

export const DOCK_LABELS: Record<SentinelDock, string> = {
  free: "Libero",
  top: "Alto",
  bottom: "Basso",
};

export interface ScopeSample {
  at: number;
  credits: number | null;
  creditsLimit: number | null;
  extraCredits: number | null;
  running?: number | null;
  total?: number | null;
}

export type CreditTrend = "burning" | "steady" | "exhausted" | "unknown";
export type ScopeLevel = "ok" | "warn" | "critical" | "unknown";

export interface ScopeSource {
  key: string;
  name: string;
  credits: number;
  percent: number;
}

export interface BurningThread {
  threadId: string;
  credits: number;
  subagents: number;
}

export interface ScopeRadar {
  burnPerHour: number | null;
  etaHours: number | null;
  etaAt: number | null;
  trend: CreditTrend;
  windowMinutes: number;
  sampleCount: number;
  samples: ScopeSample[];
}

export interface ScopeSnapshot {
  at: number;
  plan: string | null;
  planUsed: number | null;
  planLimit: number | null;
  planRemaining: number | null;
  planUsedPercent: number | null;
  extraCredits: number | null;
  extraTotal: number | null;
  extraRemainingPercent: number | null;
  available: number | null;
  resetsAt: string | null;
  resetAt: number | null;
  burnPerHour: number | null;
  etaHours: number | null;
  etaAt: number | null;
  trend: CreditTrend;
  windowMinutes: number;
  sampleCount: number;
  avg7dPerHour: number | null;
  ratioToAvg: number | null;
  last7: number | null;
  idleBurn: number | null;
  sources: ScopeSource[];
  burning: BurningThread[];
  running: number | null;
  total: number | null;
  samples: ScopeSample[];
  warnings: string[];
}

export const RADAR_MAX_WINDOW_MS = 6 * 3600_000;
export const RADAR_MIN_SPAN_MS = 20_000;
export const RADAR_MAX_POINTS = 120;

function finiteNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Available credits in a sample: unused plan allowance plus extra credits. */
export function sampleAvailable(sample: ScopeSample): number | null {
  const used = finiteNumber(sample.credits);
  const limit = finiteNumber(sample.creditsLimit);
  const extra = finiteNumber(sample.extraCredits);
  if (used !== null && limit !== null && limit > 0) {
    return Math.max(0, limit - used) + Math.max(0, extra ?? 0);
  }
  if (extra !== null) return Math.max(0, extra);
  return null;
}

export function downsample<T>(values: T[], maxPoints: number): T[] {
  if (maxPoints <= 0 || values.length === 0) return [];
  if (values.length <= maxPoints) return [...values];
  if (maxPoints === 1) return [values[values.length - 1]!];
  const out: T[] = [];
  const step = (values.length - 1) / (maxPoints - 1);
  for (let index = 0; index < maxPoints; index += 1) {
    out.push(values[Math.round(index * step)]!);
  }
  return out;
}

function pad(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** Compact radar math: last continuous drawdown within the 6h window. */
export function buildCreditRadar(
  rawSamples: ScopeSample[],
  available: number | null,
  now = Date.now(),
): ScopeRadar {
  const sorted = rawSamples
    .filter((sample) => Number.isFinite(sample.at))
    .slice()
    .sort((a, b) => a.at - b.at);
  const cutoff = now - RADAR_MAX_WINDOW_MS;
  const recent = sorted.filter((sample) => sample.at >= cutoff && sample.at <= now + 60_000);
  let creditSamples = recent.filter((sample) => sampleAvailable(sample) !== null);

  for (let index = creditSamples.length - 1; index > 0; index -= 1) {
    const current = sampleAvailable(creditSamples[index]!) ?? 0;
    const previous = sampleAvailable(creditSamples[index - 1]!) ?? 0;
    if (current > previous) {
      creditSamples = creditSamples.slice(index);
      break;
    }
  }

  let burnPerHour: number | null = null;
  let spanMs = 0;
  if (creditSamples.length >= 2) {
    const first = creditSamples[0]!;
    const last = creditSamples[creditSamples.length - 1]!;
    spanMs = last.at - first.at;
    if (spanMs >= RADAR_MIN_SPAN_MS) {
      const firstAvailable = sampleAvailable(first) ?? 0;
      const lastAvailable = sampleAvailable(last) ?? 0;
      const delta = Math.max(0, firstAvailable - lastAvailable);
      burnPerHour = delta / (spanMs / 3600_000);
    }
  }

  const fallbackAvailable =
    available ?? (creditSamples.length > 0 ? sampleAvailable(creditSamples[creditSamples.length - 1]!) : null);
  let trend: CreditTrend = "unknown";
  let etaHours: number | null = null;
  if (fallbackAvailable !== null && fallbackAvailable <= 0) {
    trend = "exhausted";
  } else if (burnPerHour !== null) {
    if (burnPerHour > 0.5) {
      trend = "burning";
      etaHours = fallbackAvailable !== null ? fallbackAvailable / burnPerHour : null;
    } else {
      trend = "steady";
    }
  }

  return {
    burnPerHour,
    etaHours,
    etaAt: etaHours !== null ? now + etaHours * 3600_000 : null,
    trend,
    windowMinutes: Math.round(spanMs / 60_000),
    sampleCount: creditSamples.length,
    samples: downsample(creditSamples, RADAR_MAX_POINTS),
  };
}

export function computeLevel(
  available: number | null,
  etaHours: number | null,
  alertHours: number,
  criticalMinutes: number,
): ScopeLevel {
  if (available === null) return "unknown";
  if (available <= 0) return "critical";
  if (etaHours !== null && Number.isFinite(etaHours)) {
    if (etaHours * 60 <= criticalMinutes) return "critical";
    if (etaHours <= alertHours) return "warn";
  }
  return "ok";
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return sign + Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function formatFloat(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return value.toFixed(digits).replace(".", ",");
}

export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(".", ",")}M`;
  if (abs >= 1000) return `${(value / 1000).toFixed(1).replace(".", ",")}k`;
  return formatInt(value);
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const fixed = value.toFixed(digits);
  return `${digits > 0 ? fixed.replace(".", ",") : String(Math.round(value))}%`;
}

/** Compact duration: 19h 13m, 2g 4h, < 1 min. */
export function formatDuration(hours: number | null | undefined): string {
  if (hours === null || hours === undefined || !Number.isFinite(hours) || hours < 0) return "—";
  const minutes = Math.max(0, Math.round(hours * 60));
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  const totalHours = Math.floor(minutes / 60);
  const restMinutes = minutes % 60;
  if (totalHours < 48) return `${totalHours}h ${pad(restMinutes)}m`;
  const days = Math.floor(totalHours / 24);
  const restHours = totalHours % 24;
  return `${days}g ${pad(restHours)}h`;
}

export function formatClock(at: number): string {
  const date = new Date(at);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function formatDay(at: number): string {
  const date = new Date(at);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const WEEKDAYS = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"] as const;
const MONTHS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"] as const;

/** When the credits run out: 08:19 · mer 30 dic. */
export function formatEtaAt(etaAt: number | null): string {
  if (etaAt === null || !Number.isFinite(etaAt)) return "—";
  const date = new Date(etaAt);
  return `${pad(date.getHours())}:${pad(date.getMinutes())} · ${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatResetDate(resetAt: number | null): string {
  if (resetAt === null || !Number.isFinite(resetAt)) return "—";
  const date = new Date(resetAt);
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Countdown to the plan refill: 25g 12h, 4h 05m, 12m. */
export function formatCountdown(targetAt: number | null, now = Date.now()): string {
  if (targetAt === null || !Number.isFinite(targetAt)) return "—";
  const diff = targetAt - now;
  if (diff <= 0) return "in corso";
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const totalHours = Math.floor(minutes / 60);
  if (totalHours < 24) return `${totalHours}h ${pad(minutes % 60)}m`;
  return `${Math.floor(totalHours / 24)}g ${pad(totalHours % 24)}h`;
}

/** Countdown for the ETA clock, rounding up to the minute. */
export function formatEtaCountdown(etaAt: number | null, now = Date.now()): string {
  if (etaAt === null || !Number.isFinite(etaAt)) return "—";
  const diff = etaAt - now;
  if (diff <= 0) return "00:00";
  const minutes = Math.ceil(diff / 60_000);
  if (minutes < 60) return `${pad(minutes)}m`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 48) return `${hours}h ${pad(rest)}m`;
  const days = Math.floor(hours / 24);
  return `${days}g ${pad(hours % 24)}h`;
}

export function formatRatio(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return `${formatFloat(value, 1)}×`;
}

export function normalizeSkin(value: unknown): ScopeSkin {
  return typeof value === "string" && (SKIN_IDS as readonly string[]).includes(value)
    ? (value as ScopeSkin)
    : "scope";
}

export function normalizeDock(value: unknown): SentinelDock {
  return typeof value === "string" && (DOCK_IDS as readonly string[]).includes(value)
    ? (value as SentinelDock)
    : "free";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface HistorySummary {
  last7: number | null;
  idleBurn: number | null;
  sources: ScopeSource[];
}

/** Parse the `history` block of `cloudroom.usage()` defensively. */
export function parseHistory(history: unknown): HistorySummary {
  if (!history || typeof history !== "object") {
    return { last7: null, idleBurn: null, sources: [] };
  }
  const record = history as Record<string, unknown>;
  const rawCategories = Array.isArray(record.categories) ? record.categories : [];
  const categories: { key: string; name: string; credits: number }[] = [];
  for (const item of rawCategories) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const credits = finiteNumber(row.credits);
    if (credits === null) continue;
    const name = typeof row.name === "string" && row.name.trim() ? row.name.trim() : "Altro";
    const key = typeof row.key === "string" && row.key.trim() ? row.key.trim() : name.toLowerCase();
    categories.push({ key, name, credits });
  }
  const totalFromCategories = categories.reduce((sum, row) => sum + row.credits, 0);
  const last7 = finiteNumber(record.last7) ?? (categories.length > 0 ? totalFromCategories : null);
  const idleBurn = finiteNumber(record.idleBurn);
  const denominator = last7 !== null && last7 > 0 ? last7 : totalFromCategories;
  const sources = [...categories]
    .sort((a, b) => b.credits - a.credits)
    .map((row) => ({
      ...row,
      percent: denominator > 0 ? (row.credits / denominator) * 100 : 0,
    }));
  return { last7, idleBurn, sources };
}

export function formatReport(snapshot: ScopeSnapshot, now = Date.now()): string {
  const lines: string[] = [];
  lines.push(`CREDIT SCOPE // ${formatDay(snapshot.at)} ${formatClock(snapshot.at)}`);
  lines.push("");
  const planName = snapshot.plan ? `piano ${snapshot.plan.toUpperCase()}` : "piano n/d";
  lines.push(`DISPONIBILI  ${formatInt(snapshot.available)} crediti`);
  lines.push(
    `PIANO        ${planName} · ${formatInt(snapshot.planUsed)}/${formatInt(snapshot.planLimit)} usati` +
      (snapshot.planUsedPercent !== null ? ` (${formatPercent(snapshot.planUsedPercent)})` : "") +
      (snapshot.resetAt !== null ? ` · reset ${formatResetDate(snapshot.resetAt)} (${formatCountdown(snapshot.resetAt, now)})` : ""),
  );
  if (snapshot.extraCredits !== null) {
    lines.push(
      `EXTRA        ${formatInt(snapshot.extraCredits)}/${formatInt(snapshot.extraTotal)} rimasti` +
        (snapshot.extraRemainingPercent !== null ? ` (${formatPercent(snapshot.extraRemainingPercent)})` : ""),
    );
  }
  if (snapshot.burnPerHour !== null) {
    lines.push(
      `BURN         ${formatInt(snapshot.burnPerHour)} cr/h · finestra ${snapshot.windowMinutes} min · ${snapshot.sampleCount} campioni` +
        (snapshot.ratioToAvg !== null ? ` · ${formatRatio(snapshot.ratioToAvg)} media 7g` : ""),
    );
  } else {
    lines.push(`BURN         in raccolta (${snapshot.sampleCount} campioni)`);
  }
  if (snapshot.trend === "exhausted" || (snapshot.available !== null && snapshot.available <= 0)) {
    lines.push("ESAURIMENTO  crediti esauriti");
  } else if (snapshot.etaAt !== null) {
    lines.push(
      `ESAURIMENTO  ${formatEtaCountdown(snapshot.etaAt, now)} (${formatEtaAt(snapshot.etaAt)})`,
    );
  } else if (snapshot.trend === "steady") {
    lines.push(`ESAURIMENTO  stabile · media 7g ${formatInt(snapshot.avg7dPerHour)} cr/h`);
  } else {
    lines.push("ESAURIMENTO  in raccolta");
  }
  if (snapshot.running !== null || snapshot.total !== null) {
    lines.push(`THREAD       ${snapshot.running ?? "—"} attivi / ${snapshot.total ?? "—"} totali`);
  }
  if (snapshot.sources.length > 0) {
    lines.push("");
    lines.push(`SORGENTI · ULTIMI 7 GIORNI (${formatInt(snapshot.last7)} crediti)`);
    for (const source of snapshot.sources.slice(0, 5)) {
      lines.push(`  ${source.name.padEnd(16)} ${formatInt(source.credits).padStart(8)}  ${formatPercent(source.percent)}`);
    }
    if (snapshot.idleBurn !== null) lines.push(`  idle burn incluso: ${formatInt(snapshot.idleBurn)}`);
  }
  if (snapshot.burning.length > 0) {
    lines.push("");
    lines.push("THREAD CALDI · ULTIMA ORA");
    for (const thread of snapshot.burning.slice(0, 5)) {
      lines.push(`  ${thread.threadId}  ${formatInt(thread.credits)} crediti`);
    }
  }
  if (snapshot.warnings.length > 0) {
    lines.push("");
    lines.push(`WARNING (${snapshot.warnings.length})`);
    for (const warning of snapshot.warnings) lines.push(`  - ${warning}`);
  }
  return lines.join("\n");
}
