import assert from "node:assert/strict";
import test from "node:test";
import {
  buildCreditRadar,
  clamp,
  computeLevel,
  downsample,
  formatCompact,
  formatCountdown,
  formatDuration,
  formatEtaAt,
  formatEtaCountdown,
  formatFloat,
  formatInt,
  formatPercent,
  formatRatio,
  formatReport,
  formatResetDate,
  normalizeDock,
  normalizeSkin,
  parseHistory,
  sampleAvailable,
  type ScopeSample,
  type ScopeSnapshot,
} from "../shared/format.ts";
import { hideThreadToasts, isThreadToastTitle } from "../shared/toast.ts";

function sample(at: number, credits: number | null, extra: number | null = 0, limit: number | null = 1000): ScopeSample {
  return { at, credits, creditsLimit: limit, extraCredits: extra };
}

function snapshot(overrides: Partial<ScopeSnapshot> = {}): ScopeSnapshot {
  return {
    at: Date.parse("2026-12-29T12:05:00.000Z"),
    plan: "pro",
    planUsed: 55000,
    planLimit: 55000,
    planRemaining: 0,
    planUsedPercent: 100,
    extraCredits: 27411,
    extraTotal: 30000,
    extraRemainingPercent: 91.37,
    available: 27411,
    resetsAt: "2027-01-24T00:00:00.000Z",
    resetAt: Date.parse("2027-01-24T00:00:00.000Z"),
    burnPerHour: 1426,
    etaHours: 19.22,
    etaAt: Date.parse("2026-12-30T07:19:00.000Z"),
    trend: "burning",
    windowMinutes: 115,
    sampleCount: 122,
    avg7dPerHour: 581,
    ratioToAvg: 2.45,
    last7: 97600,
    idleBurn: 101,
    sources: [
      { key: "uncensored", name: "Uncensored", credits: 54656, percent: 56 },
      { key: "deepapi", name: "DeepAPI", credits: 33184, percent: 34 },
    ],
    burning: [{ threadId: "thr_abc123", credits: 812, subagents: 2 }],
    running: 2,
    total: 14,
    samples: [],
    warnings: [],
    ...overrides,
  };
}

test("sampleAvailable combines plan remainder and extra credits", () => {
  assert.equal(sampleAvailable(sample(0, 55000, 27411, 55000)), 27411);
  assert.equal(sampleAvailable(sample(0, 100, 500, 1000)), 1400);
  assert.equal(sampleAvailable(sample(0, 1200, 500, 1000)), 500);
  assert.equal(sampleAvailable(sample(0, null, 300, null)), 300);
  assert.equal(sampleAvailable(sample(0, null, null, null)), null);
});

test("radar computes burn rate and ETA over the drawdown window", () => {
  const now = 1_000_000;
  const t0 = now - 30 * 60_000;
  const samples: ScopeSample[] = [
    sample(t0, 300, 1000, 1000), // available 1700
    sample(t0 + 15 * 60_000, 500, 850, 1000), // available 1350
    sample(now, 700, 700, 1000), // available 1000
  ];
  const radar = buildCreditRadar(samples, 1000, now);
  assert.equal(radar.burnPerHour, 1400);
  assert.equal(radar.trend, "burning");
  assert.equal(radar.windowMinutes, 30);
  assert.equal(radar.sampleCount, 3);
  assert.equal(radar.samples.length, 3);
  assert.ok(radar.etaHours !== null);
  assert.ok(Math.abs(radar.etaHours - 1000 / 1400) < 1e-9);
  assert.equal(radar.etaAt, now + (1000 / 1400) * 3600_000);
});

test("radar cuts history at the last refill or plan reset", () => {
  const now = 2_000_000;
  const t0 = now - 30 * 60_000;
  const samples: ScopeSample[] = [
    sample(t0, 100, 0, 1000), // available 900
    sample(t0 + 10 * 60_000, 100, 0, 1000), // available 900
    sample(t0 + 20 * 60_000, 0, 0, 1000), // plan reset: available 1000 (increase)
    sample(now, 50, 0, 1000), // available 950
  ];
  const radar = buildCreditRadar(samples, 950, now);
  assert.equal(radar.sampleCount, 2);
  assert.equal(radar.samples[0]!.at, t0 + 20 * 60_000);
  assert.equal(radar.windowMinutes, 10);
  assert.equal(radar.burnPerHour, 300);
});

test("radar handles steady, exhausted and unknown states", () => {
  const now = 3_000_000;
  const steady = buildCreditRadar(
    [sample(now - 30 * 60_000, 500, 500, 1000), sample(now, 500, 500, 1000)],
    1000,
    now,
  );
  assert.equal(steady.trend, "steady");
  assert.equal(steady.burnPerHour, 0);
  assert.equal(steady.etaHours, null);
  assert.equal(steady.etaAt, null);

  const exhausted = buildCreditRadar([sample(now - 30 * 60_000, 1000, 0, 1000), sample(now, 1050, 0, 1000)], 0, now);
  assert.equal(exhausted.trend, "exhausted");
  assert.equal(exhausted.etaHours, null);

  const empty = buildCreditRadar([], null, now);
  assert.equal(empty.trend, "unknown");
  assert.equal(empty.burnPerHour, null);
  assert.equal(empty.sampleCount, 0);
  assert.deepEqual(empty.samples, []);

  const single = buildCreditRadar([sample(now - 10_000, 200, 0, 1000)], 800, now);
  assert.equal(single.burnPerHour, null);
  assert.equal(single.sampleCount, 1);
});

test("radar ignores samples older than 6h", () => {
  const now = 4_000_000_000;
  const radar = buildCreditRadar(
    [sample(now - 8 * 3600_000, 100, 500, 1000), sample(now - 30 * 60_000, 400, 300, 1000), sample(now, 500, 200, 1000)],
    700,
    now,
  );
  assert.equal(radar.sampleCount, 2);
  assert.equal(radar.windowMinutes, 30);
});

test("computeLevel maps ETA to ok, warn, critical, unknown", () => {
  assert.equal(computeLevel(null, 0.1, 2, 15), "unknown");
  assert.equal(computeLevel(0, 0, 2, 15), "critical");
  assert.equal(computeLevel(100, 0.2, 2, 15), "critical"); // 12 min
  assert.equal(computeLevel(100, 0.5, 2, 15), "warn"); // 30 min
  assert.equal(computeLevel(100, 1.9, 2, 15), "warn");
  assert.equal(computeLevel(100, 2.1, 2, 15), "ok");
  assert.equal(computeLevel(100, null, 2, 15), "ok");
});

test("parseHistory is defensive and ranks sources by credits", () => {
  const parsed = parseHistory({
    last7: 1000,
    idleBurn: 42,
    categories: [
      { key: "a", name: "Alpha", credits: 100 },
      { key: "b", name: "Beta", credits: 300 },
      { key: "broken", name: "Broken", credits: "nope" },
      null,
    ],
  });
  assert.equal(parsed.last7, 1000);
  assert.equal(parsed.idleBurn, 42);
  assert.equal(parsed.sources.length, 2);
  assert.equal(parsed.sources[0]!.name, "Beta");
  assert.equal(parsed.sources[0]!.percent, 30);
  assert.equal(parsed.sources[1]!.percent, 10);

  const fallback = parseHistory({ categories: [{ name: "Solo", credits: 50 }] });
  assert.equal(fallback.last7, 50);
  assert.equal(fallback.sources[0]!.percent, 100);
  assert.equal(fallback.sources[0]!.key, "solo");

  assert.deepEqual(parseHistory(null), { last7: null, idleBurn: null, sources: [] });
  assert.deepEqual(parseHistory({ categories: "bad" }), { last7: null, idleBurn: null, sources: [] });
});

test("formatters are stable and Italian", () => {
  assert.equal(formatInt(27411), "27.411");
  assert.equal(formatInt(null), "—");
  assert.equal(formatPercent(91.37), "91%");
  assert.equal(formatPercent(91.37, 1), "91,4%");
  assert.equal(formatCompact(27411), "27,4k");
  assert.equal(formatCompact(950), "950");
  assert.equal(formatFloat(2.41), "2,4");
  assert.equal(formatRatio(2.4), "2,4×");
  assert.equal(formatDuration(19.2167), "19h 13m");
  assert.equal(formatDuration(49), "2g 01h");
  assert.equal(formatDuration(0.001), "< 1 min");
  assert.equal(formatDuration(null), "—");
  const at = new Date(2026, 11, 30, 8, 19);
  assert.equal(formatEtaAt(at.getTime()), "08:19 · mer 30 dic");
  assert.equal(formatResetDate(new Date(2027, 0, 24, 1, 0).getTime()), "24 gen 01:00");
  assert.equal(formatEtaCountdown(at.getTime(), at.getTime() - 90 * 60_000), "1h 30m");
  assert.equal(formatEtaCountdown(at.getTime(), at.getTime() - 30 * 60_000), "30m");
  assert.equal(formatEtaCountdown(at.getTime(), at.getTime()), "00:00");
  assert.equal(formatCountdown(at.getTime(), at.getTime() - (25 * 24 + 12) * 3600_000), "25g 12h");
  assert.equal(formatCountdown(at.getTime(), at.getTime() + 60_000), "in corso");
});

test("normalizers and clamp keep invalid input safe", () => {
  assert.equal(normalizeSkin("tank"), "tank");
  assert.equal(normalizeSkin("sentinel"), "sentinel");
  assert.equal(normalizeSkin("bogus"), "scope");
  assert.equal(normalizeSkin(undefined), "scope");
  assert.equal(normalizeDock("bottom"), "bottom");
  assert.equal(normalizeDock("top"), "top");
  assert.equal(normalizeDock(null), "free");
  assert.equal(clamp(120, 0, 100), 100);
  assert.equal(clamp(-4, 0, 100), 0);
  assert.equal(clamp(42, 0, 100), 42);
  assert.deepEqual(downsample([1, 2, 3, 4, 5], 3), [1, 3, 5]);
  assert.deepEqual(downsample([1, 2], 5), [1, 2]);
  assert.deepEqual(downsample([1, 2, 3], 1), [3]);
});

test("formatReport includes the key credit fields", () => {
  const report = formatReport(snapshot(), Date.parse("2026-12-29T12:05:00.000Z"));
  assert.match(report, /CREDIT SCOPE/);
  assert.match(report, /27\.411 crediti/);
  assert.match(report, /PIANO\s+piano PRO/);
  assert.match(report, /EXTRA\s+27\.411\/30\.000/);
  assert.match(report, /BURN\s+1\.426 cr\/h/);
  assert.match(report, /2,5× media 7g/);
  assert.match(report, /ESAURIMENTO/);
  assert.match(report, /THREAD\s+2 attivi \/ 14 totali/);
  assert.match(report, /Uncensored/);
  assert.match(report, /idle burn incluso/);
  assert.match(report, /thr_abc123/);

  const exhausted = formatReport(
    snapshot({ available: 0, trend: "exhausted", etaAt: null, etaHours: null, extraCredits: 0, extraRemainingPercent: 0, sources: [], burning: [], warnings: ["Stato Cloud: timeout"] }),
  );
  assert.match(exhausted, /crediti esauriti/);
  assert.match(exhausted, /WARNING \(1\)/);
  assert.match(exhausted, /Stato Cloud: timeout/);
});

test("thread restore and archive toasts are the only hidden ones", () => {
  assert.equal(isThreadToastTitle("Restored"), true);
  assert.equal(isThreadToastTitle("Archiving…"), true);
  assert.equal(isThreadToastTitle("Archived"), true);
  assert.equal(isThreadToastTitle("Credit Scope updated"), false);
});
test("hideThreadToasts hides Cloudroom's compact custom-JSX toast by test id", () => {
  const makeToast = (title: string | null) => {
    const attrs = new Map<string, string>();
    return {
      attrs,
      querySelector(selector: string) {
        return title !== null && selector.includes('data-testid="app-toast-title"') ? { textContent: title } : null;
      },
      setAttribute(name: string, value: string) { attrs.set(name, value); },
      removeAttribute(name: string) { attrs.delete(name); },
      getAttribute(name: string) { return attrs.get(name) ?? null; },
    };
  };
  const archived = makeToast("Restored");
  const updated = makeToast("Cloudroom is up to date");
  const style = { id: "", textContent: "" };
  const doc = {
    head: { appendChild() {} },
    getElementById(id: string) { return style.id === id ? style : null; },
    createElement() { return style; },
    querySelectorAll() { return [archived, updated]; },
    body: {},
    documentElement: {},
  };
  const previousDocument = globalThis.document;
  const previousObserver = globalThis.MutationObserver;
  globalThis.document = doc as unknown as Document;
  globalThis.MutationObserver = class { observe() {} disconnect() {} } as unknown as typeof MutationObserver;
  try {
    const cleanup = hideThreadToasts();
    assert.equal(archived.getAttribute("data-thread-toast-hidden"), "true");
    assert.equal(updated.getAttribute("data-thread-toast-hidden"), null);
    assert.match(style.textContent, /display: none !important/);
    cleanup();
  } finally {
    globalThis.document = previousDocument;
    globalThis.MutationObserver = previousObserver;
  }
});

