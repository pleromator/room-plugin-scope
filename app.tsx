// Credit Scope — overlay crediti in stile Ambra CRT + studio.
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import {
  definePluginApp,
  experimental_copyToClipboard,
  experimental_usePluginId,
  experimental_useSidebarThreads,
  useRealtime,
  useRoomNavigate,
  useRpc,
} from "@cloudroom-dev/plugin-sdk/app";
import type { ScopeConfig, rpcContract } from "./server";
import {
  SKIN_IDS,
  SKIN_LABELS,
  DOCK_IDS,
  DOCK_LABELS,
  clamp,
  computeLevel,
  formatClock,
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
  sampleAvailable,
  type ScopeLevel,
  type ScopeSample,
  type ScopeSkin,
  type ScopeSnapshot,
} from "./shared/format";
import {
  UI,
  UI_CSS,
  Banner,
  ErrorBox,
  HeroMetric,
  Led,
  LoadLine,
  MetricCard,
  PanelHeader,
  PluginHeader,
  SegmentedBar,
  ShortcutHelp,
  Sparkline,
  StatusStrip,
  TermButton,
  useBootOnce,
} from "./shared/ui";
import { isMobileDevice } from "./shared/viewport";
import { hideThreadToasts } from "./shared/toast";

const SCOPE_CSS = `
.sc-ui, .sc-ui * { box-sizing: border-box; }
.sc-ui {
  --sc-bg: ${UI.bg}; --sc-panel: ${UI.panel}; --sc-panel2: ${UI.panel2};
  --sc-line: ${UI.line}; --sc-line-soft: ${UI.lineSoft};
  --sc-ink: ${UI.ink}; --sc-dim: ${UI.dim}; --sc-faint: ${UI.faint};
  --sc-accent: ${UI.accent}; --sc-ok: ${UI.ok}; --sc-warn: ${UI.warn}; --sc-error: ${UI.error};
  font-family: "JetBrains Mono", "Cascadia Mono", "SFMono-Regular", Consolas, ui-monospace, monospace;
  color: var(--sc-ink);
}
.sc-wrap { position: fixed; z-index: 60; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; pointer-events: none; }
.sc-wrap > * { pointer-events: auto; }
.sc-wrap.sc-dock-top { top: 0; left: 50%; transform: translateX(-50%); align-items: center; }
.sc-wrap.sc-dock-bottom { bottom: 0; left: 50%; transform: translateX(-50%); align-items: center; flex-direction: column-reverse; }
.sc-wrap.sc-faded { opacity: .55; transition: opacity 220ms ease; }
.sc-wrap.sc-faded:hover, .sc-wrap.sc-faded:focus-within { opacity: 1; }
.sc-widget { position: relative; margin: 0; text-align: left; font: inherit; color: inherit; cursor: grab; touch-action: none; user-select: none; }
.sc-widget:active { cursor: grabbing; }
.sc-dock-top .sc-widget, .sc-dock-bottom .sc-widget { cursor: pointer; touch-action: auto; }
.sc-widget:focus-visible { outline: 1px solid var(--sc-ink); outline-offset: 2px; }
.sc-card {
  position: relative; border: 1px solid var(--sc-ink); background: #0b0c06; padding: 8px 10px;
  background-image: repeating-linear-gradient(0deg, rgba(255,189,69,.035) 0 1px, transparent 1px 3px);
}
.sc-card::before, .sc-panel::before {
  content: ""; position: absolute; width: 8px; height: 8px; right: -1px; top: -1px;
  border-left: 1px solid var(--sc-ink); border-bottom: 1px solid var(--sc-ink); opacity: .6; pointer-events: none;
}
.sc-state-extra.sc-card, .sc-state-extra.sc-pill, .sc-state-extra.sc-tank, .sc-state-extra.sc-rail, .sc-panel.sc-state-extra { border-color: var(--sc-accent); }
.sc-state-warn.sc-card, .sc-state-warn.sc-pill, .sc-state-warn.sc-tank, .sc-state-warn.sc-rail, .sc-panel.sc-state-warn { border-color: var(--sc-accent); }
.sc-state-critical.sc-card, .sc-state-critical.sc-pill, .sc-state-critical.sc-tank, .sc-state-critical.sc-rail, .sc-panel.sc-state-critical { border-color: var(--sc-error); animation: sc-pulse-border 1.2s steps(1, end) infinite; }
.sc-panel {
  position: relative; width: min(340px, calc(100vw - 16px)); max-height: calc(100vh - 92px);
  overflow-x: hidden; overflow-y: auto; overscroll-behavior: contain;
  border: 1px solid var(--sc-line); background: linear-gradient(180deg, rgba(255,189,69,.035), transparent 40%), var(--sc-panel);
  padding: 12px 13px; scrollbar-color: var(--sc-line) transparent;
}
.sc-panel.sc-panel-tank { width: min(300px, calc(100vw - 16px)); }
.sc-panel.sc-panel-sentinel { width: min(292px, calc(100vw - 16px)); }
.sc-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.sc-title { font-size: 9px; letter-spacing: .16em; text-transform: uppercase; color: var(--sc-dim); font-weight: 700; }
.sc-live { display: inline-flex; align-items: center; gap: 5px; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: var(--sc-dim); }
.sc-led { display: inline-block; width: 6px; height: 6px; flex-shrink: 0; background: currentColor; box-shadow: 0 0 7px currentColor; }
.sc-led.sc-ok { color: var(--sc-ok); } .sc-led.sc-warn { color: var(--sc-warn); } .sc-led.sc-critical { color: var(--sc-error); } .sc-led.sc-unknown { color: var(--sc-dim); }
.sc-pulse { animation: sc-pulse 1.4s steps(1, end) infinite; }
.sc-blink { animation: sc-blink 1.2s steps(1, end) infinite; }
.sc-meta { font-size: 9px; letter-spacing: .13em; text-transform: uppercase; color: var(--sc-dim); }
.sc-faint { color: var(--sc-faint); } .sc-dim { color: var(--sc-dim); } .sc-accent { color: var(--sc-accent); } .sc-error { color: var(--sc-error); } .sc-warn { color: var(--sc-warn); } .sc-ok { color: var(--sc-ok); }
.sc-num { font-size: 21px; font-weight: 800; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.sc-big { font-size: 27px; font-weight: 800; line-height: 1; letter-spacing: -.02em; font-variant-numeric: tabular-nums; }
.sc-big.sc-change { animation: sc-change 180ms ease-out; }
.sc-unit { font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: var(--sc-dim); }
.sc-pill { width: min(286px, calc(100vw - 16px)); border: 1px solid var(--sc-ink); background: #0b0c06; padding: 8px 10px; }
.sc-main { display: flex; align-items: center; gap: 8px; margin-top: 3px; }
.sc-main .sc-num { flex-shrink: 0; }
.sc-spark { width: 82px; height: 30px; flex: 1 1 82px; min-width: 56px; display: block; }
.sc-delta { flex-shrink: 0; text-align: right; font-size: 9px; line-height: 1.4; color: var(--sc-dim); letter-spacing: .02em; }
.sc-delta b { display: block; color: var(--sc-accent); font-size: 11px; font-variant-numeric: tabular-nums; }
.sc-foot { display: flex; justify-content: space-between; gap: 8px; margin-top: 4px; font-size: 9px; letter-spacing: .05em; color: var(--sc-faint); }
.sc-foot b { color: var(--sc-ink); font-weight: 700; }
.sc-head-row { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.sc-close { border: 1px solid transparent; background: transparent; color: var(--sc-dim); font: inherit; font-size: 11px; line-height: 1; padding: 2px 4px; cursor: pointer; }
.sc-close:hover { color: var(--sc-ink); border-color: var(--sc-line); }
.sc-panel-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 7px; }
.sc-panel-head-right { display: flex; align-items: center; gap: 8px; }
.sc-hero-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 8px; }
.sc-pct { text-align: right; font-size: 9px; line-height: 1.5; color: var(--sc-dim); }
.sc-pct b { display: block; font-size: 14px; color: var(--sc-ink); font-variant-numeric: tabular-nums; }
.sc-meter { margin-top: 8px; }
.sc-meter-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: var(--sc-dim); margin-bottom: 4px; }
.sc-meter-top b { color: var(--sc-ink); font-variant-numeric: tabular-nums; letter-spacing: .04em; }
.sc-segs { display: grid; gap: 2px; height: 9px; }
.sc-seg { background: var(--sc-line-soft); }
.sc-seg.on { background: var(--sc-ink); } .sc-seg.on.ok { background: var(--sc-ok); } .sc-seg.on.warn { background: var(--sc-warn); } .sc-seg.on.error { background: var(--sc-error); }
.sc-meter-foot { display: flex; justify-content: space-between; gap: 8px; margin-top: 4px; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: var(--sc-faint); }
.sc-eta { display: flex; justify-content: space-between; align-items: center; gap: 8px; border: 1px solid var(--sc-line); background: var(--sc-panel2); padding: 8px 9px; margin-top: 9px; }
.sc-eta .v { font-size: 19px; font-weight: 800; line-height: 1.05; letter-spacing: .02em; font-variant-numeric: tabular-nums; }
.sc-eta .s { font-size: 9px; color: var(--sc-faint); letter-spacing: .05em; margin-top: 2px; }
.sc-eta .r { text-align: right; font-size: 9px; line-height: 1.5; color: var(--sc-dim); }
.sc-eta .r b { color: var(--sc-accent); font-variant-numeric: tabular-nums; }
.sc-grid3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; margin-top: 8px; }
.sc-grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; margin-top: 8px; }
.sc-mini { border: 1px solid var(--sc-line-soft); background: var(--sc-panel2); padding: 6px 7px; min-width: 0; }
.sc-mini .k { font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: var(--sc-faint); }
.sc-mini .v { font-size: 13px; font-weight: 700; margin-top: 3px; font-variant-numeric: tabular-nums; line-height: 1.1; }
.sc-mini .v small { font-size: 9px; font-weight: 400; color: var(--sc-faint); letter-spacing: .04em; }
.sc-trace-wrap { position: relative; border: 1px solid var(--sc-line-soft); background: #080904; margin-top: 8px; overflow: hidden; }
.sc-trace-wrap::before {
  content: ""; position: absolute; inset: 0; pointer-events: none;
  background-image: linear-gradient(rgba(255,189,69,.055) 1px, transparent 1px), linear-gradient(90deg, rgba(255,189,69,.055) 1px, transparent 1px);
  background-size: 22px 22px;
}
.sc-trace { display: block; width: 100%; height: auto; position: relative; z-index: 1; }
.sc-trace text { font-family: "DejaVu Sans Mono", "Liberation Mono", Consolas, monospace; }
.sc-trace-line { stroke-dasharray: 1; stroke-dashoffset: 0; animation: sc-draw 700ms linear both; }
.sc-trace-proj { animation: sc-fade-in 250ms ease-out 650ms both; }
.sc-scan { position: absolute; left: 0; right: 0; top: 45%; height: 1px; z-index: 2; pointer-events: none;
  background: linear-gradient(90deg, transparent, var(--sc-accent), transparent); box-shadow: 0 0 8px rgba(255,149,25,.5); opacity: .65;
  animation: sc-scan 900ms linear 1 both;
}
.sc-legend { display: flex; justify-content: space-between; gap: 6px; margin-top: 4px; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: var(--sc-faint); }
.sc-sources { margin-top: 8px; border-top: 1px solid var(--sc-line-soft); padding-top: 7px; }
.sc-src-row { display: grid; grid-template-columns: 82px 1fr 30px; gap: 7px; align-items: center; font-size: 9px; color: var(--sc-dim); margin-top: 4px; }
.sc-src-row .bar { height: 5px; background: var(--sc-line-soft); position: relative; }
.sc-src-row .bar i { position: absolute; inset: 0 auto 0 0; background: var(--sc-ink); }
.sc-src-row b { text-align: right; color: var(--sc-ink); font-variant-numeric: tabular-nums; font-weight: 700; }
.sc-burning { margin-top: 7px; border-top: 1px solid var(--sc-line-soft); padding-top: 6px; }
.sc-burn-row { display: flex; justify-content: space-between; gap: 8px; font-size: 9px; color: var(--sc-dim); margin-top: 3px; }
.sc-burn-row b { color: var(--sc-ink); font-variant-numeric: tabular-nums; }
.sc-burn-row span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sc-footbar { display: flex; justify-content: space-between; gap: 8px; border-top: 1px solid var(--sc-line-soft); padding-top: 6px; margin-top: 8px; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: var(--sc-faint); }
.sc-footer-btn { border: 1px solid var(--sc-line); background: transparent; color: var(--sc-ink); font: inherit; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; padding: 2px 6px; cursor: pointer; }
.sc-footer-btn:hover { border-color: var(--sc-ink); background: rgba(255,189,69,.1); }
.sc-details-toggle {
  width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px;
  border: 1px solid var(--sc-line-soft); background: var(--sc-panel2); color: var(--sc-dim);
  font: inherit; font-size: 9px; letter-spacing: .1em; text-transform: uppercase;
  padding: 6px 7px; margin-top: 8px; cursor: pointer;
}
.sc-details-toggle:hover { border-color: var(--sc-accent); color: var(--sc-ink); }
.sc-details-toggle b { color: var(--sc-accent); font-size: 11px; line-height: 1; }

/* Tank */
.sc-tank { width: 150px; border: 1px solid var(--sc-ink); background: #0b0c06; padding: 10px 11px 9px; }
.sc-tank-val { display: flex; align-items: baseline; gap: 5px; margin-top: 5px; }
.sc-tank-val .n { font-size: 22px; font-weight: 800; line-height: 1; font-variant-numeric: tabular-nums; }
.sc-tank-val .u { font-size: 9px; color: var(--sc-faint); letter-spacing: .06em; }
.sc-tank-segs { display: grid; grid-template-columns: repeat(15, 1fr); gap: 2px; height: 6px; margin-top: 7px; }
.sc-tank-foot { display: flex; justify-content: space-between; margin-top: 6px; font-size: 9px; letter-spacing: .06em; color: var(--sc-dim); }
.sc-tank-foot b { color: var(--sc-accent); font-weight: 700; }
.sc-tank-foot .eta { color: var(--sc-ink); }

/* Sentinel */
.sc-rail {
  width: min(430px, calc(100vw - 12px)); height: 30px; border: 1px solid var(--sc-ink); background: #0b0c06;
  display: flex; align-items: center; gap: 8px; padding: 0 10px; font-size: 9px; letter-spacing: .03em; color: var(--sc-dim);
  overflow: hidden; white-space: nowrap;
}
.sc-rail .lbl { font-size: 9px; letter-spacing: .14em; text-transform: uppercase; color: var(--sc-faint); }
.sc-rail b { color: var(--sc-ink); font-variant-numeric: tabular-nums; font-weight: 700; }
.sc-rail-segs { display: grid; grid-template-columns: repeat(12, 1fr); gap: 2px; height: 6px; width: 84px; flex-shrink: 0; }
.sc-rail .sep { width: 1px; height: 14px; background: var(--sc-line); margin: 0 2px; flex-shrink: 0; }
.sc-rail .right { margin-left: auto; font-size: 9px; letter-spacing: .08em; color: var(--sc-faint); text-transform: uppercase; overflow: hidden; text-overflow: ellipsis; }
.sc-rail.sc-state-extra .right { color: var(--sc-accent); }
.sc-rail.sc-state-critical .right { color: var(--sc-error); }
.sc-rail.sc-state-warn .right { color: var(--sc-warn); }
.sc-stage { position: relative; overflow: hidden; border: 1px solid var(--sc-line); background: radial-gradient(360px 180px at 50% 30%, rgba(255,189,69,.055), transparent 70%), var(--sc-bg); padding: 18px 14px; display: flex; flex-wrap: wrap; gap: 18px; align-items: flex-start; justify-content: center; }
.sc-stage::after { content: ""; position: absolute; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255,189,69,.035) 0 1px, transparent 1px 3px); mix-blend-mode: screen; }
.sc-stage-col { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 7px; align-items: flex-start; min-width: 0; }
.sc-stage-label { font-size: 9px; letter-spacing: .16em; text-transform: uppercase; color: var(--sc-faint); }
.sc-opt { border: 1px solid var(--sc-line); background: transparent; color: var(--sc-dim); font: inherit; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; padding: 5px 8px; cursor: pointer; }
.sc-opt:hover { border-color: var(--sc-ink); color: var(--sc-ink); }
.sc-opt.on { border-color: var(--sc-ink); color: var(--sc-ink); background: rgba(255,189,69,.1); }
.sc-setting-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; border-bottom: 1px solid var(--sc-line-soft); padding: 8px 0; }
.sc-setting-row:last-child { border-bottom: 0; }
.sc-setting-label { font-size: 10px; letter-spacing: .12em; text-transform: uppercase; color: var(--sc-dim); }
.sc-setting-desc { font-size: 11px; color: var(--sc-faint); margin-top: 2px; line-height: 1.45; }
.sc-setting-actions { display: flex; flex-wrap: wrap; gap: 5px; justify-content: flex-end; }

@keyframes sc-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes sc-pulse { 0%, 49% { opacity: 1; } 50%, 100% { opacity: .35; } }
@keyframes sc-pulse-border { 0%, 69% { border-color: var(--sc-error); } 70%, 100% { border-color: rgba(255,107,74,.35); } }
@keyframes sc-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes sc-fade-in { from { opacity: 0; } to { opacity: 1; } }
@keyframes sc-change { from { opacity: .45; color: var(--sc-accent); } to { opacity: 1; } }
@keyframes sc-scan { 0% { top: 4%; } 100% { top: 96%; } }
@media (max-width: 520px) {
  .sc-rail .right { display: none; }
  .sc-rail { gap: 6px; padding: 0 8px; }
  .sc-rail-segs { width: 60px; }
  .sc-rail .sep { margin: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .sc-pulse, .sc-blink, .sc-trace-line, .sc-trace-proj, .sc-scan, .sc-change,
  .sc-state-critical.sc-card, .sc-state-critical.sc-pill, .sc-state-critical.sc-tank, .sc-state-critical.sc-rail, .sc-panel.sc-state-critical { animation: none !important; }
  .sc-trace-line { stroke-dashoffset: 0; }
  .sc-wrap.sc-faded { transition: none; }
}
`;

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function useIsMobile(): boolean {
  const read = () => {
    if (typeof window === "undefined") return false;
    return isMobileDevice({
      width: window.innerWidth,
      coarsePointer: window.matchMedia?.("(pointer: coarse)").matches,
      maxTouchPoints: navigator.maxTouchPoints,
    });
  };
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const update = () => setMobile(read());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return mobile;
}

function useScope() {
  const rpc = useRpc<typeof rpcContract>();
  const [snapshot, setSnapshot] = useState<ScopeSnapshot | null>(null);
  const [config, setConfig] = useState<ScopeConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(
    async (force = false) => {
      try {
        const res = await rpc.call("scope_get", { force });
        setSnapshot(res.snapshot);
        setConfig(res.config);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoading(false);
      }
    },
    [rpc],
  );

  useEffect(() => {
    void refresh(false);
    const timer = setInterval(() => void refresh(false), 60_000);
    return () => clearInterval(timer);
  }, [refresh]);

  useRealtime("scope:snapshot", (payload) => setSnapshot(payload as ScopeSnapshot));
  useRealtime("scope:config", (payload) => setConfig(payload as ScopeConfig));

  const save = useCallback(
    async (patch: Partial<ScopeConfig>) => {
      try {
        const next = await rpc.call("scope_set", patch);
        setConfig(next);
        setError(null);
        return next;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        throw err;
      }
    },
    [rpc],
  );

  return { snapshot, config, error, loading, refresh, save };
}

function useLiveThreads() {
  const state = experimental_useSidebarThreads();
  return useMemo(() => {
    const threads = state.threads.filter((thread) => !thread.isHidden);
    const waiting = threads.filter((thread) => thread.hasPendingInteraction).length;
    const errors = threads.filter(
      (thread) => !thread.hasPendingInteraction && (thread.status === "error" || thread.indicator === "unread-error"),
    ).length;
    const active = threads.filter(
      (thread) =>
        !thread.hasPendingInteraction &&
        (thread.status === "active" ||
          thread.status === "starting" ||
          thread.status === "stopping" ||
          thread.status === "pending"),
    ).length;
    const names = new Map(threads.map((thread) => [thread.id, thread.displayTitle]));
    return { active, waiting, errors, total: threads.length, names };
  }, [state.threads]);
}

interface Derived {
  level: ScopeLevel;
  extraMode: boolean;
  stateClass: string;
  etaHoursLive: number | null;
  etaText: string;
  etaAtText: string;
  etaHM: string;
  ledColor: string;
  threadActive: number | null;
  threadWaiting: number;
}

function derive(snapshot: ScopeSnapshot, config: ScopeConfig, now: number, live: ReturnType<typeof useLiveThreads>): Derived {
  const exhausted = snapshot.trend === "exhausted" || (snapshot.available !== null && snapshot.available <= 0);
  const etaHoursLive =
    snapshot.etaAt !== null ? (exhausted ? 0 : Math.max(0, (snapshot.etaAt - now) / 3600_000)) : snapshot.etaHours;
  const level = computeLevel(snapshot.available, exhausted ? 0 : etaHoursLive, config.alertHours, config.criticalMinutes);
  const etaText = exhausted
    ? "ESAURITO"
    : snapshot.etaAt !== null
      ? formatEtaCountdown(snapshot.etaAt, now)
      : snapshot.trend === "steady"
        ? "stabile"
        : "raccolta…";
  const hm = snapshot.etaAt !== null
    ? `${String(new Date(snapshot.etaAt).getHours()).padStart(2, "0")}:${String(new Date(snapshot.etaAt).getMinutes()).padStart(2, "0")}`
    : "—";
  const ledColor = level === "critical" ? UI.error : level === "warn" ? UI.warn : level === "ok" ? UI.ok : UI.dim;
  const extraMode =
    snapshot.planRemaining !== null &&
    snapshot.planRemaining <= 0 &&
    snapshot.extraCredits !== null &&
    snapshot.extraCredits > 0;
  const stateClass = level === "ok" && extraMode ? "sc-state-extra" : `sc-state-${level}`;
  const threadActive = live.total > 0 ? live.active : snapshot.running;
  return {
    level,
    extraMode,
    stateClass,
    etaHoursLive,
    etaText,
    etaAtText: formatEtaAt(snapshot.etaAt),
    etaHM: hm,
    ledColor,
    threadActive,
    threadWaiting: live.waiting,
  };
}

function availableValues(snapshot: ScopeSnapshot): number[] {
  return snapshot.samples
    .map((sample) => sampleAvailable(sample))
    .filter((value): value is number => value !== null);
}

function ProjectedSpark({ snapshot, level }: { snapshot: ScopeSnapshot; level: ScopeLevel }) {
  const values = availableValues(snapshot);
  const width = 86;
  const height = 30;
  const actualW = 64;
  let line = "";
  let area = "";
  let lastY = height / 2;
  if (values.length >= 2) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const span = max - min || 1;
    const points = values.map((value, index) => ({
      x: (index / (values.length - 1)) * actualW,
      y: 2 + (1 - (value - min) / span) * (height - 5),
    }));
    line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
    const last = points[points.length - 1]!;
    lastY = last.y;
    area = `${line} L${actualW},${height} L0,${height} Z`;
  } else {
    line = `M0,${height / 2} L${actualW},${height / 2}`;
  }
  const projected = snapshot.burnPerHour !== null && snapshot.burnPerHour > 0.5 && snapshot.etaAt !== null;
  const projColor = level === "critical" ? UI.error : level === "warn" ? UI.warn : UI.accent;
  return (
    <svg className="sc-spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <rect width={width} height={height} fill={UI.panel2} />
      {area ? <path d={area} fill="rgba(255,189,69,.07)" /> : null}
      <path d={line} fill="none" stroke={UI.ink} strokeWidth="1.4" />
      {projected ? (
        <path d={`M${actualW},${lastY.toFixed(1)} L${width - 1},${height - 2}`} fill="none" stroke={projColor} strokeWidth="1" strokeDasharray="2 2" opacity=".9" />
      ) : null}
      <circle cx={actualW} cy={lastY} r="2.4" fill={UI.accent} />
    </svg>
  );
}

function WideSpark({ snapshot, level }: { snapshot: ScopeSnapshot; level: ScopeLevel }) {
  const values = availableValues(snapshot);
  const width = 300;
  const height = 46;
  if (values.length === 0) {
    return <div className="sc-meta sc-faint" style={{ marginTop: 8 }}>&gt; in attesa di campioni…</div>;
  }
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const last = Math.max(1, values.length - 1);
  const points = values.map((value, index) => ({
    x: (index / last) * width,
    y: 4 + (1 - (value - min) / span) * (height - 10),
  }));
  const line = points.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
  const end = points[points.length - 1]!;
  const area = `${line} L${width},${height} L0,${height} Z`;
  const tone = level === "critical" ? UI.error : level === "warn" ? UI.warn : UI.ink;
  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ display: "block", width: "100%", height: 46, marginTop: 8 }} preserveAspectRatio="none" aria-label="Crediti disponibili">
      <rect width={width} height={height} fill={UI.panel2} />
      <path d="M0 12H300M0 23H300M0 34H300M60 0V46M120 0V46M180 0V46M240 0V46" stroke={UI.lineSoft} strokeWidth="1" />
      <path d={area} fill="rgba(255,189,69,.07)" />
      <path d={line} fill="none" stroke={tone} strokeWidth="1.6" />
      <circle cx={end.x} cy={end.y} r="3" fill={UI.accent} />
    </svg>
  );
}

function SegMeter({
  percent,
  segments = 30,
  tone = "ink",
  height = 9,
  className,
  style,
}: {
  percent: number | null;
  segments?: number;
  tone?: "ink" | "ok" | "warn" | "error";
  height?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const pct = clamp(percent ?? 0, 0, 100);
  const on = Math.round((pct / 100) * segments);
  return (
    <div
      className={`sc-segs ${className ?? ""}`}
      style={{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))`, height, ...style }}
      role="img"
      aria-label={`${Math.round(pct)} per cento`}
    >
      {Array.from({ length: segments }, (_, index) => (
        <span key={index} className={`sc-seg${index < on ? ` on ${tone}` : ""}`} />
      ))}
    </div>
  );
}

function extraTone(percent: number | null): "ok" | "warn" | "error" {
  if (percent !== null && percent <= 10) return "error";
  if (percent !== null && percent <= 25) return "warn";
  return "ok";
}

function scopeHero(snapshot: ScopeSnapshot): { label: string; value: number | null; sub: string; pct: number | null; pctLabel: string } {
  const useExtra = snapshot.planRemaining !== null && snapshot.planRemaining <= 0 && snapshot.extraCredits !== null;
  if (useExtra) {
    return {
      label: "EXTRA RIMASTI",
      value: snapshot.extraCredits,
      sub: `su ${formatInt(snapshot.extraTotal)}`,
      pct: snapshot.extraRemainingPercent,
      pctLabel: "disponibile",
    };
  }
  const pct =
    snapshot.planRemaining !== null && snapshot.planLimit !== null && snapshot.planLimit > 0
      ? (snapshot.planRemaining / snapshot.planLimit) * 100
      : null;
  return {
    label: "CREDITI DISPONIBILI",
    value: snapshot.available,
    sub: `piano ${formatInt(snapshot.planUsed)}/${formatInt(snapshot.planLimit)}`,
    pct,
    pctLabel: "del piano",
  };
}

function useEtaLabel(snapshot: ScopeSnapshot, now: number): string {
  if (snapshot.trend === "exhausted" || (snapshot.available !== null && snapshot.available <= 0)) return "ESAURITO";
  return snapshot.etaAt !== null ? formatEtaCountdown(snapshot.etaAt, now) : snapshot.trend === "steady" ? "stabile" : "raccolta…";
}

function ScopeTrace({ snapshot, level, now }: { snapshot: ScopeSnapshot; level: ScopeLevel; now: number }) {
  const points: { at: number; value: number }[] = [];
  for (const sample of snapshot.samples) {
    const value = sampleAvailable(sample);
    if (value !== null) points.push({ at: sample.at, value });
  }
  const width = 320;
  const height = 146;
  const zeroY = 132;
  const topY = 12;
  const actualStart = 4;
  const actualEnd = 206;
  const projEnd = 316;
  const maxValue = Math.max(1, snapshot.available ?? 0, ...points.map((point) => point.value));
  const yFor = (value: number) => zeroY - (Math.max(0, value) / maxValue) * (zeroY - topY);
  let line = "";
  let area = "";
  let lastY = yFor(snapshot.available ?? points[points.length - 1]?.value ?? 0);
  if (points.length >= 2) {
    const mapped = points.map((point, index) => ({
      x: actualStart + (index / (points.length - 1)) * (actualEnd - actualStart),
      y: yFor(point.value),
    }));
    line = mapped.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
    lastY = mapped[mapped.length - 1]!.y;
    area = `${line} L${actualEnd},${zeroY} L${actualStart},${zeroY} Z`;
  } else {
    const value = points[0]?.value ?? snapshot.available ?? 0;
    lastY = yFor(value);
    line = `M${actualStart},${lastY.toFixed(1)} L${actualEnd},${lastY.toFixed(1)}`;
    area = `${line} L${actualEnd},${zeroY} L${actualStart},${zeroY} Z`;
  }
  const exhausted = snapshot.trend === "exhausted" || (snapshot.available !== null && snapshot.available <= 0);
  const projected =
    !exhausted && snapshot.burnPerHour !== null && snapshot.burnPerHour > 0.5 && snapshot.etaAt !== null && snapshot.available !== null && snapshot.available > 0;
  const projColor = level === "critical" ? UI.error : level === "warn" ? UI.warn : UI.accent;
  const zeroLabel = snapshot.etaAt !== null
    ? `${String(new Date(snapshot.etaAt).getHours()).padStart(2, "0")}:${String(new Date(snapshot.etaAt).getMinutes()).padStart(2, "0")}`
    : "--:--";
  const hasPoints = points.length >= 2;
  return (
    <div className="sc-trace-wrap">
      <svg className="sc-trace" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Traccia crediti disponibili e proiezione a zero">
        <g stroke={UI.lineSoft} strokeWidth="1">
          <path d="M0 24H320M0 52H320M0 80H320M0 108H320M0 132H320" />
          <path d="M56 0V146M112 0V146M168 0V146M224 0V146M280 0V146" />
        </g>
        <path d={`M0 ${zeroY}H320`} stroke={level === "critical" ? UI.error : UI.warn} strokeWidth="1" strokeDasharray="2 4" opacity=".55" />
        {hasPoints ? <path d={area} fill="rgba(255,189,69,.06)" /> : null}
        <path d={line} fill="none" stroke={level === "critical" ? UI.error : UI.ink} strokeWidth="2" pathLength={1} className="sc-trace-line" />
        {projected ? (
          <path
            d={`M${actualEnd},${lastY.toFixed(1)} L${projEnd},${zeroY}`}
            fill="none"
            stroke={projColor}
            strokeWidth="1.6"
            strokeDasharray="4 4"
            className="sc-trace-proj"
          />
        ) : null}
        <path d={`M${actualEnd} 0V146`} stroke={UI.line} strokeWidth="1" />
        <circle cx={actualEnd} cy={lastY} r="4" fill={UI.accent} />
        <circle cx={actualEnd} cy={lastY} r="9" fill="none" stroke={UI.accent} opacity=".35" />
        {projected ? <circle cx={projEnd} cy={zeroY} r="3" fill={level === "critical" ? UI.error : UI.accent} /> : null}
        <text x="5" y="20" fill={UI.faint} fontSize="8">{formatInt(maxValue)}</text>
        <text x="5" y={zeroY - 5} fill={UI.error} fontSize="8">0</text>
        <rect x="177" y="6" width="40" height="15" fill={UI.bg} stroke={UI.line} />
        <text x="183" y="17" fill={UI.ink} fontSize="8">ORA</text>
        {projected ? (
          <>
            <rect x="246" y="112" width="68" height="17" fill={UI.bg} stroke={UI.line} />
            <text x="251" y="124" fill={projColor} fontSize="8">0 · {zeroLabel}</text>
          </>
        ) : null}
        {!hasPoints ? (
          <text x="160" y="74" textAnchor="middle" fill={UI.dim} fontSize="8" letterSpacing="1.5">RACCOLTA CAMPIONI</text>
        ) : null}
      </svg>
      <span key={snapshot.at} className="sc-scan" />
    </div>
  );
}

function SourcesBlock({ snapshot }: { snapshot: ScopeSnapshot }) {
  if (snapshot.sources.length === 0) return null;
  return (
    <div className="sc-sources">
      <div className="sc-meter-top" style={{ marginBottom: 2 }}>
        <span>SORGENTI · ULTIMI 7 GIORNI</span>
        <b>{formatInt(snapshot.last7)} cr</b>
      </div>
      {snapshot.sources.slice(0, 3).map((source) => (
        <div key={source.key} className="sc-src-row">
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{source.name}</span>
          <div className="bar"><i style={{ width: `${clamp(source.percent, 0, 100)}%` }} /></div>
          <b>{formatPercent(source.percent)}</b>
        </div>
      ))}
    </div>
  );
}

function BurningBlock({ snapshot, live }: { snapshot: ScopeSnapshot; live: ReturnType<typeof useLiveThreads> }) {
  if (snapshot.burning.length === 0) return null;
  return (
    <div className="sc-burning">
      <div className="sc-meter-top" style={{ marginBottom: 2 }}><span>THREAD CALDI · ULTIMA ORA</span><b>{snapshot.burning.length}</b></div>
      {snapshot.burning.slice(0, 2).map((thread) => (
        <div key={thread.threadId} className="sc-burn-row">
          <span>{live.names.get(thread.threadId) ?? thread.threadId.slice(0, 10)}</span>
          <b>{formatInt(thread.credits)} cr</b>
        </div>
      ))}
    </div>
  );
}

function PanelFrame({
  title,
  stateClass,
  level,
  snapshot,
  onClose,
  onOpenStudio,
  className = "",
  children,
}: {
  title: string;
  stateClass: string;
  level: ScopeLevel;
  snapshot: ScopeSnapshot;
  onClose?: () => void;
  onOpenStudio?: () => void;
  className?: string;
  children: ReactNode;
}) {
  const liveLabel = level === "critical" ? "CRITICO" : level === "warn" ? "ATTENZIONE" : "LIVE";
  return (
    <div className={`sc-panel ${stateClass} ${className}`}>
      <div className="sc-panel-head">
        <span className="sc-title">{title}</span>
        <div className="sc-panel-head-right">
          <span className="sc-live">
            <span className={`sc-led sc-${level} ${snapshot.trend === "burning" && level !== "critical" ? "sc-pulse" : ""} ${level === "critical" ? "sc-blink" : ""}`} />
            {liveLabel}
          </span>
          {onClose ? (
            <button type="button" className="sc-close" onClick={onClose} aria-label="Chiudi pannello">×</button>
          ) : null}
        </div>
      </div>
      {children}
      {onOpenStudio ? (
        <div className="sc-footbar">
          <span>{formatClock(snapshot.at)} · auto 15s</span>
          <button type="button" className="sc-footer-btn" onClick={onOpenStudio}>Apri studio</button>
        </div>
      ) : null}
    </div>
  );
}

function ScopePanel({
  snapshot,
  config,
  now,
  live,
  onClose,
  onOpenStudio,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  onClose?: () => void;
  onOpenStudio?: () => void;
}) {
  const d = derive(snapshot, config, now, live);
  const hero = scopeHero(snapshot);
  const stateClass = d.stateClass;
  const [detailsOpen, setDetailsOpen] = useState(!config.compactPanel);
  useEffect(() => {
    setDetailsOpen(!config.compactPanel);
  }, [config.compactPanel]);
  const hasDetails = snapshot.sources.length > 0 || snapshot.burning.length > 0;
  const detailParts: string[] = [];
  if (snapshot.sources.length > 0) {
    detailParts.push(`${snapshot.sources.length} ${snapshot.sources.length === 1 ? "sorgente" : "sorgenti"}`);
  }
  if (snapshot.burning.length > 0) {
    detailParts.push(`${snapshot.burning.length} ${snapshot.burning.length === 1 ? "thread caldo" : "thread caldi"}`);
  }
  const detailsLabel = `Dettagli · ${detailParts.join(" · ")}`;
  return (
    <PanelFrame title="CREDIT SCOPE // LIVE" stateClass={stateClass} level={d.level} snapshot={snapshot} onClose={onClose} onOpenStudio={onOpenStudio}>
      <div className="sc-hero-row">
        <div>
          <div key={hero.value ?? "nd"} className="sc-big sc-change" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>
            {formatInt(hero.value)}
          </div>
          <div className="sc-unit" style={{ marginTop: 3 }}>
            {hero.label.toLowerCase()} · {hero.sub}
          </div>
        </div>
        <div className="sc-pct">
          <b>{formatPercent(hero.pct)}</b>
          {hero.pctLabel}
        </div>
      </div>
      <ScopeTrace snapshot={snapshot} level={d.level} now={now} />
      <div className="sc-legend">
        <span>−{snapshot.windowMinutes > 0 ? `${snapshot.windowMinutes} min` : "6h"}</span>
        <span>crediti disponibili + proiezione</span>
      </div>
      <div className="sc-grid3">
        <div className="sc-mini">
          <div className="k">ORA / BURN</div>
          <div className="v">{snapshot.burnPerHour !== null ? formatInt(snapshot.burnPerHour) : "—"} <small>cr/h</small></div>
        </div>
        <div className="sc-mini">
          <div className="k">MEDIA 7G</div>
          <div className="v">{snapshot.avg7dPerHour !== null ? formatInt(snapshot.avg7dPerHour) : "—"} <small>cr/h</small></div>
        </div>
        <div className="sc-mini">
          <div className="k">FINESTRA</div>
          <div className="v">{snapshot.windowMinutes > 0 ? snapshot.windowMinutes : "—"} <small>min</small></div>
        </div>
      </div>
      <div className="sc-eta">
        <div>
          <div className="sc-meta">ESAURIMENTO STIMATO</div>
          <div className="v" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{d.etaText}</div>
          <div className="s">{snapshot.etaAt !== null ? `≈ ${d.etaAtText}` : snapshot.trend === "steady" ? `media 7g ${formatInt(snapshot.avg7dPerHour)}/h` : "servono più campioni"}</div>
        </div>
        <div className="sc-r">
          <b>{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</b>
          <br />
          {snapshot.ratioToAvg !== null ? `${formatRatio(snapshot.ratioToAvg)} media 7g` : "trend in raccolta"}
          <br />
          <span className="sc-faint">{snapshot.sampleCount} campioni</span>
        </div>
      </div>
      <div className="sc-meter">
        <div className="sc-meter-top">
          <span>{snapshot.plan ? `PIANO ${snapshot.plan.toUpperCase()}` : "PIANO"} · {formatPercent(snapshot.planUsedPercent)} USATO</span>
          <b>{formatInt(snapshot.planUsed)} / {formatInt(snapshot.planLimit)}</b>
        </div>
        <SegMeter percent={snapshot.planUsedPercent} tone={(snapshot.planUsedPercent ?? 0) >= 100 ? "warn" : "ink"} />
        <div className="sc-meter-foot">
          <span>{snapshot.resetAt !== null ? `reset ${formatResetDate(snapshot.resetAt)}` : "reset n/d"}</span>
          <span>{snapshot.resetAt !== null ? `tra ${formatCountdown(snapshot.resetAt, now)}` : ""}</span>
        </div>
      </div>
      {snapshot.extraCredits !== null ? (
        <div className="sc-meter">
          <div className="sc-meter-top">
            <span>EXTRA · {formatPercent(snapshot.extraRemainingPercent)} DISPONIBILE</span>
            <b>{formatInt(snapshot.extraCredits)} / {formatInt(snapshot.extraTotal)}</b>
          </div>
          <SegMeter percent={snapshot.extraRemainingPercent} tone={extraTone(snapshot.extraRemainingPercent)} />
        </div>
      ) : null}
      {hasDetails ? (
        <>
          <button
            type="button"
            className="sc-details-toggle"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((value) => !value)}
          >
            <span>{detailsLabel}</span>
            <b>{detailsOpen ? "−" : "+"}</b>
          </button>
          {detailsOpen ? (
            <>
              <SourcesBlock snapshot={snapshot} />
              <BurningBlock snapshot={snapshot} live={live} />
            </>
          ) : null}
        </>
      ) : null}
      <div className="sc-footbar">
        <span>{d.threadActive ?? "—"} thread attivi · {d.threadWaiting} in attesa</span>
        <span>{onClose ? "Esc chiude" : "anteprima"}</span>
      </div>
    </PanelFrame>
  );
}

function ScopePill({
  snapshot,
  config,
  now,
  live,
  buttonProps,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  const d = derive(snapshot, config, now, live);
  return (
    <button type="button" className={`sc-widget sc-pill ${d.stateClass}`} {...buttonProps}>
      <div className="sc-top">
        <span className="sc-title">CREDIT SCOPE</span>
        <span className="sc-live">
          <span className={`sc-led sc-${d.level} ${snapshot.trend === "burning" && d.level !== "critical" ? "sc-pulse" : ""} ${d.level === "critical" ? "sc-blink" : ""}`} />
          {d.level === "critical" ? "CRITICO" : d.level === "warn" ? "ATTENZIONE" : d.etaText === "stabile" ? "STABILE" : "LIVE"}
        </span>
      </div>
      <div className="sc-main">
        <div key={snapshot.available ?? "nd"} className="sc-num" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>
          {formatInt(snapshot.available)}
        </div>
        <ProjectedSpark snapshot={snapshot} level={d.level} />
        <div className="sc-delta">
          <b>{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</b>
          ETA {d.etaText}
        </div>
      </div>
      <div className="sc-foot">
        <span>
          {snapshot.etaAt !== null ? <>zero ≈ <b>{d.etaHM}</b> · {formatEtaAt(snapshot.etaAt).split(" · ")[1]}</> : "zero non stimato"}
        </span>
        <span>clic per aprire</span>
      </div>
    </button>
  );
}

function TankTile({
  snapshot,
  config,
  now,
  live,
  buttonProps,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  const d = derive(snapshot, config, now, live);
  const hero = scopeHero(snapshot);
  const pct = hero.pct;
  return (
    <button type="button" className={`sc-widget sc-tank ${d.stateClass}`} {...buttonProps}>
      <div className="sc-top">
        <span className="sc-title">{pct !== null && snapshot.planRemaining !== null && snapshot.planRemaining <= 0 ? "EXTRA" : "CREDITI"}</span>
        <span className={`sc-led sc-${d.level} ${snapshot.trend === "burning" && d.level !== "critical" ? "sc-pulse" : ""}`} />
      </div>
      <div className="sc-tank-val">
        <span className="n" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{formatInt(hero.value)}</span>
        <span className="u">{snapshot.planRemaining !== null && snapshot.planRemaining <= 0 ? `/ ${formatCompact(snapshot.extraTotal)}` : "disp."}</span>
      </div>
      <SegMeter percent={pct} segments={15} tone={extraTone(pct)} className="sc-tank-segs" height={6} />
      <div className="sc-tank-foot">
        <span><b>{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</b></span>
        <span className="eta">{d.etaText}</span>
      </div>
    </button>
  );
}

function TankPanel({
  snapshot,
  config,
  now,
  live,
  onClose,
  onOpenStudio,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  onClose?: () => void;
  onOpenStudio?: () => void;
}) {
  const d = derive(snapshot, config, now, live);
  const hero = scopeHero(snapshot);
  const stateClass = d.stateClass;
  return (
    <PanelFrame title="SERBATOIO // CREDITI" stateClass={stateClass} level={d.level} snapshot={snapshot} onClose={onClose} onOpenStudio={onOpenStudio} className="sc-panel-tank">
      <div className="sc-hero-row">
        <div>
          <div key={hero.value ?? "nd"} className="sc-big sc-change" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{formatInt(hero.value)}</div>
          <div className="sc-unit" style={{ marginTop: 3 }}>{hero.label.toLowerCase()} · {hero.sub}</div>
        </div>
        <div className="sc-pct"><b>{formatPercent(hero.pct)}</b>{hero.pctLabel}</div>
      </div>
      {snapshot.extraCredits !== null ? (
        <div className="sc-meter">
          <div className="sc-meter-top">
            <span>EXTRA · {formatPercent(snapshot.extraRemainingPercent)} DISPONIBILE</span>
            <b>{formatInt(snapshot.extraCredits)} / {formatInt(snapshot.extraTotal)}</b>
          </div>
          <SegMeter percent={snapshot.extraRemainingPercent} tone={extraTone(snapshot.extraRemainingPercent)} />
          <div className="sc-meter-foot"><span>consumati {formatInt((snapshot.extraTotal ?? 0) - (snapshot.extraCredits ?? 0))}</span><span>{formatInt(snapshot.extraTotal)}</span></div>
        </div>
      ) : null}
      <div className="sc-eta">
        <div>
          <div className="sc-meta">ESAURIMENTO STIMATO</div>
          <div className="v" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{d.etaText}</div>
          <div className="s">{snapshot.etaAt !== null ? `≈ ${d.etaAtText}` : "servono più campioni"}</div>
        </div>
        <div className="sc-r">
          <b>{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</b>
          <br />{snapshot.ratioToAvg !== null ? `${formatRatio(snapshot.ratioToAvg)} media 7g` : "in raccolta"}
          <br /><span className="sc-faint">{snapshot.windowMinutes} min</span>
        </div>
      </div>
      <div className="sc-meter">
        <div className="sc-meter-top">
          <span>{snapshot.plan ? `PIANO ${snapshot.plan.toUpperCase()}` : "PIANO"}</span>
          <b>{formatInt(snapshot.planUsed)} / {formatInt(snapshot.planLimit)}</b>
        </div>
        <SegMeter percent={snapshot.planUsedPercent} tone={(snapshot.planUsedPercent ?? 0) >= 100 ? "warn" : "ink"} />
        <div className="sc-meter-foot">
          <span>{formatPercent(snapshot.planUsedPercent)} usato</span>
          <span>{snapshot.resetAt !== null ? `reset tra ${formatCountdown(snapshot.resetAt, now)} · ${formatResetDate(snapshot.resetAt)}` : ""}</span>
        </div>
      </div>
      <div className="sc-grid2">
        <div className="sc-mini"><div className="k">ORA / BURN</div><div className="v">{snapshot.burnPerHour !== null ? formatInt(snapshot.burnPerHour) : "—"} <small>cr/h</small></div></div>
        <div className="sc-mini"><div className="k">MEDIA 7 GIORNI</div><div className="v">{snapshot.avg7dPerHour !== null ? formatInt(snapshot.avg7dPerHour) : "—"} <small>cr/h</small></div></div>
        <div className="sc-mini"><div className="k">THREAD ATTIVI</div><div className="v">{d.threadActive ?? "—"} <small>running</small></div></div>
        <div className="sc-mini"><div className="k">PROSSIMO RESET</div><div className="v">{formatCountdown(snapshot.resetAt, now)}</div></div>
      </div>
      <WideSpark snapshot={snapshot} level={d.level} />
      <div className="sc-legend"><span>−6h</span><span>crediti disponibili</span><span>ora</span></div>
      <div className="sc-footbar">
        <span>{d.threadActive ?? "—"} thread attivi · {d.threadWaiting} in attesa</span>
        <span>{onClose ? "clic per chiudere" : "anteprima"}</span>
      </div>
    </PanelFrame>
  );
}

function SentinelRail({
  snapshot,
  config,
  now,
  live,
  buttonProps,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  buttonProps?: ButtonHTMLAttributes<HTMLButtonElement>;
}) {
  const d = derive(snapshot, config, now, live);
  const hero = scopeHero(snapshot);
  const useExtra = snapshot.planRemaining !== null && snapshot.planRemaining <= 0 && snapshot.extraCredits !== null;
  return (
    <button type="button" className={`sc-widget sc-rail ${d.stateClass}`} {...buttonProps}>
      <span className={`sc-led sc-${d.level} ${snapshot.trend === "burning" && d.level !== "critical" ? "sc-pulse" : ""} ${d.level === "critical" ? "sc-blink" : ""}`} />
      <span className="lbl">{useExtra ? "EXTRA" : "DISP"}</span>
      <b>{formatInt(hero.value)}</b>
      <SegMeter percent={hero.pct} segments={12} tone={extraTone(hero.pct)} className="sc-rail-segs" height={6} />
      <span className="sep" />
      <span className="sc-accent">{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</span>
      <span className="sep" />
      <span style={{ color: "var(--sc-ink)", fontVariantNumeric: "tabular-nums" }}>{d.level === "critical" ? `ESAURIMENTO ${d.etaText}` : d.etaText}</span>
      <span className="right">{snapshot.etaAt !== null ? (d.level === "critical" ? `${d.etaHM}` : `zero ${d.etaHM}`) : "raccolta"}</span>
    </button>
  );
}

function SentinelPopover({
  snapshot,
  config,
  now,
  live,
  onClose,
  onOpenStudio,
}: {
  snapshot: ScopeSnapshot;
  config: ScopeConfig;
  now: number;
  live: ReturnType<typeof useLiveThreads>;
  onClose?: () => void;
  onOpenStudio?: () => void;
}) {
  const d = derive(snapshot, config, now, live);
  const hero = scopeHero(snapshot);
  const stateClass = d.stateClass;
  return (
    <PanelFrame title="SENTINELLA // CREDITI" stateClass={stateClass} level={d.level} snapshot={snapshot} onClose={onClose} onOpenStudio={onOpenStudio} className="sc-panel-sentinel">
      <div className="sc-hero-row">
        <div>
          <div key={hero.value ?? "nd"} className="sc-big sc-change" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{formatInt(hero.value)}</div>
          <div className="sc-unit" style={{ marginTop: 3 }}>{hero.label.toLowerCase()} · {hero.sub}</div>
        </div>
        <div className="sc-pct"><b>{formatPercent(hero.pct)}</b>{hero.pctLabel}</div>
      </div>
      <div className="sc-meter">
        <SegMeter percent={hero.pct} tone={extraTone(hero.pct)} />
        <div className="sc-meter-foot"><span>{snapshot.extraCredits !== null && snapshot.planRemaining !== null && snapshot.planRemaining <= 0 ? `consumati ${formatInt((snapshot.extraTotal ?? 0) - snapshot.extraCredits)}` : formatInt(snapshot.planRemaining)}</span><span>{formatInt(snapshot.extraTotal)}</span></div>
      </div>
      <div className="sc-eta">
        <div>
          <div className="sc-meta">ESAURIMENTO STIMATO</div>
          <div className="v" style={{ color: d.level === "critical" ? UI.error : UI.ink }}>{d.etaText}</div>
          <div className="s">{snapshot.etaAt !== null ? `≈ ${d.etaAtText}` : "servono più campioni"}</div>
        </div>
        <div className="sc-r">
          <b>{snapshot.burnPerHour !== null ? `-${formatInt(snapshot.burnPerHour)}/h` : "—"}</b>
          <br />{snapshot.ratioToAvg !== null ? `${formatRatio(snapshot.ratioToAvg)} media 7g` : "in raccolta"}
          <br /><span className="sc-faint">{snapshot.windowMinutes} min</span>
        </div>
      </div>
      <div className="sc-meter">
        <div className="sc-meter-top">
          <span>{snapshot.plan ? `PIANO ${snapshot.plan.toUpperCase()}` : "PIANO"}</span>
          <b>{formatInt(snapshot.planUsed)} / {formatInt(snapshot.planLimit)}</b>
        </div>
        <SegMeter percent={snapshot.planUsedPercent} tone={(snapshot.planUsedPercent ?? 0) >= 100 ? "warn" : "ink"} />
        <div className="sc-meter-foot">
          <span>{formatPercent(snapshot.planUsedPercent)} usato</span>
          <span>reset {formatCountdown(snapshot.resetAt, now)} · {formatResetDate(snapshot.resetAt)}</span>
        </div>
      </div>
      <div className="sc-grid2">
        <div className="sc-mini"><div className="k">ORA / BURN</div><div className="v">{snapshot.burnPerHour !== null ? formatInt(snapshot.burnPerHour) : "—"} <small>cr/h</small></div></div>
        <div className="sc-mini"><div className="k">MEDIA 7G</div><div className="v">{snapshot.avg7dPerHour !== null ? formatInt(snapshot.avg7dPerHour) : "—"} <small>cr/h</small></div></div>
        <div className="sc-mini"><div className="k">THREAD ATTIVI</div><div className="v">{d.threadActive ?? "—"} <small>running</small></div></div>
        <div className="sc-mini"><div className="k">PROSSIMO RESET</div><div className="v">{formatCountdown(snapshot.resetAt, now)}</div></div>
      </div>
      <div className="sc-footbar">
        <span>dock {DOCK_LABELS[config.dock].toLowerCase()}</span>
        <span>{onClose ? "Esc chiude" : "anteprima"}</span>
      </div>
    </PanelFrame>
  );
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  startRight: number;
  startBottom: number;
  moved: boolean;
}

function ScopeOverlay() {
  const { snapshot, config, error } = useScope();
  const now = useNow();
  const live = useLiveThreads();
  const mobile = useIsMobile();
  const pluginId = experimental_usePluginId();
  const navigate = useRoomNavigate();
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [faded, setFaded] = useState(false);
  const [position, setPosition] = useState<{ right: number; bottom: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const draggedRef = useRef(false);

  useEffect(() => hideThreadToasts(), []);

  const positionKey = `scope-position-${pluginId}`;
  const clampPosition = useCallback((right: number, bottom: number) => {
    if (typeof window === "undefined") return { right, bottom };
    const rect = rootRef.current?.getBoundingClientRect();
    const width = rect?.width || 286;
    const height = rect?.height || 64;
    return {
      right: clamp(right, 4, Math.max(4, window.innerWidth - width - 4)),
      bottom: clamp(bottom, 4, Math.max(4, window.innerHeight - height - 4)),
    };
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(positionKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { right?: unknown; bottom?: unknown };
      if (typeof parsed.right === "number" && typeof parsed.bottom === "number") {
        setPosition({ right: parsed.right, bottom: parsed.bottom });
      }
    } catch {
      // posizione non valida: si usa il default
    }
  }, [positionKey]);

  useEffect(() => {
    if (!position) return;
    try {
      window.localStorage.setItem(positionKey, JSON.stringify(position));
    } catch {
      // storage non disponibile
    }
  }, [position, positionKey]);

  useEffect(() => {
    const onResize = () => setPosition((previous) => (previous ? clampPosition(previous.right, previous.bottom) : previous));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [clampPosition]);

  useEffect(() => {
    const onReset = () => {
      setPosition(null);
      setOpen(false);
      try {
        window.localStorage.removeItem(positionKey);
      } catch {
        // ignora
      }
    };
    window.addEventListener("scope-position-reset", onReset);
    return () => window.removeEventListener("scope-position-reset", onReset);
  }, [positionKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const skin = config?.skin ?? "scope";
  const docked = skin === "sentinel" && config !== null && config.dock !== "free";
  const ghost = skin === "sentinel" && config !== null ? config.ghostSeconds : 0;

  useEffect(() => {
    if (!open && !hovered && ghost > 0) {
      const timer = setTimeout(() => setFaded(true), ghost * 1000);
      return () => clearTimeout(timer);
    }
    setFaded(false);
    return undefined;
  }, [ghost, open, hovered, skin]);

  useEffect(() => {
    setOpen(false);
  }, [skin]);

  if (!config || !snapshot) return null;
  if (!config.enabled) return null;
  if (mobile && !config.showOnMobile) return null;

  const d = derive(snapshot, config, now, live);
  const locked = config.lockPosition;

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    if (locked) {
      draggedRef.current = false;
      return;
    }
    if (open || docked) return;
    const current = position ?? { right: 18, bottom: 18 };
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startRight: current.right,
      startBottom: current.bottom,
      moved: false,
    };
    draggedRef.current = false;
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    draggedRef.current = true;
    setPosition(clampPosition(drag.startRight - dx, drag.startBottom - dy));
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture?.(event.pointerId);
    } catch {
      // pointer capture già rilasciato
    }
  };

  const handleActivate = () => {
    if (draggedRef.current) {
      draggedRef.current = false;
      return;
    }
    setOpen((value) => !value);
  };

  const buttonProps: ButtonHTMLAttributes<HTMLButtonElement> = {
    onPointerDown: handlePointerDown,
    onPointerMove: handlePointerMove,
    onPointerUp: handlePointerEnd,
    onPointerCancel: handlePointerEnd,
    onClick: handleActivate,
    style: locked ? { cursor: "default" } : undefined,
    title: locked ? "Credit Scope — posizione bloccata, clic per aprire" : "Credit Scope — trascina o clicca per aprire",
    "aria-label": `Credit Scope: ${formatInt(snapshot.available)} crediti disponibili, ${d.etaText}`,
  };

  const wrapperStyle: CSSProperties = docked
    ? { left: "50%", transform: "translateX(-50%)" }
    : {
        right: position?.right ?? 18,
        bottom: position?.bottom ?? 18,
      };
  const wrapperClass = `sc-ui sc-wrap ${docked ? `sc-dock-${config.dock}` : ""} ${faded ? "sc-faded" : ""}`;

  const panelProps = {
    snapshot,
    config,
    now,
    live,
    onClose: () => setOpen(false),
    onOpenStudio: () => {
      setOpen(false);
      navigate.toPluginPanel("scope");
    },
  };
  const compactProps = { snapshot, config, now, live, buttonProps };

  const panel =
    skin === "tank" ? (
      <TankPanel {...panelProps} />
    ) : skin === "sentinel" ? (
      <SentinelPopover {...panelProps} />
    ) : (
      <ScopePanel {...panelProps} />
    );
  const compact =
    skin === "tank" ? <TankTile {...compactProps} /> : skin === "sentinel" ? <SentinelRail {...compactProps} /> : <ScopePill {...compactProps} />;

  const children = docked ? [compact, open ? panel : null] : [open ? panel : null, compact];

  return (
    <div
      ref={rootRef}
      className={wrapperClass}
      style={wrapperStyle}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <style>{SCOPE_CSS}</style>
      {children}
    </div>
  );
}

function ScopePage() {
  const { snapshot, config, error, loading, refresh, save } = useScope();
  const now = useNow();
  const live = useLiveThreads();
  const [refreshing, setRefreshing] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const boot = useBootOnce();

  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(timer);
  }, [flash]);

  const load = async (force: boolean) => {
    setRefreshing(true);
    try {
      await refresh(force);
    } finally {
      setRefreshing(false);
    }
  };

  const copyReport = async () => {
    if (!snapshot) return;
    const ok = await experimental_copyToClipboard({ text: formatReport(snapshot, now) });
    setFlash(ok ? "Report copiato negli appunti." : "Copia non riuscita.");
  };

  const resetPosition = () => {
    window.dispatchEvent(new Event("scope-position-reset"));
    setFlash("Posizione overlay reimpostata.");
  };

  const apply = async (patch: Partial<ScopeConfig>) => {
    try {
      await save(patch);
    } catch {
      // errore già mostrato dal hook
    }
  };

  const d = snapshot && config ? derive(snapshot, config, now, live) : null;
  const values = snapshot ? availableValues(snapshot) : [];
  const statusColor = error ? UI.error : loading ? UI.warn : d ? (d.level === "critical" ? UI.error : d.level === "warn" ? UI.warn : UI.ok) : UI.dim;
  const statusLabel = error ? "degradato" : loading ? "boot" : d?.level === "critical" ? "critico" : d?.level === "warn" ? "attenzione" : "live";

  return (
    <div className="hx-root h-full min-h-0 flex-1 overflow-y-auto font-mono" style={{ background: UI.bg, color: UI.ink }}>
      <style>{UI_CSS}{SCOPE_CSS}</style>
      <div className={`${boot ? "hx-boot " : ""}mx-auto w-full max-w-6xl px-4 pb-12 pt-4 md:px-6`}>
        <PluginHeader
          eyebrow="// cloudroom credits · terminal 09"
          title="Credit Scope"
          subtitle="Overlay crediti sempre in vista: disponibili, burn orario, ETA di esaurimento, reset e sorgenti."
          clock={formatClock(now)}
          statusColor={statusColor}
          statusPulse={!(loading || error)}
          statusLabel={statusLabel}
          statusMeta={`snap ${snapshot ? formatClock(snapshot.at) : "—"}`}
          actions={
            <>
              <TermButton onClick={() => void load(true)} disabled={refreshing}>{refreshing ? "Aggiorno…" : "Aggiorna"}</TermButton>
              <TermButton onClick={() => void copyReport()} disabled={!snapshot}>Copia report</TermButton>
              <TermButton onClick={() => setShowHelp((value) => !value)}>?</TermButton>
            </>
          }
        />
        <StatusStrip
          items={[
            `snap ${snapshot ? formatClock(snapshot.at) : "—"}`,
            "auto 15s",
            config ? `skin ${SKIN_LABELS[config.skin].toLowerCase()}` : "skin —",
            snapshot ? `${snapshot.windowMinutes} min · ${snapshot.sampleCount} campioni` : "in attesa",
          ]}
          warnings={snapshot?.warnings.length ?? 0}
          warningDetail={snapshot?.warnings.join(" · ")}
          busy={refreshing ? "aggiorno…" : null}
        />
        <ShortcutHelp open={showHelp} items={["clic overlay apre", "esc chiude", "trascina per spostare"]} />

        {error ? (
          <ErrorBox
            className="mt-4"
            title="Credit Scope non raggiungibile"
            detail={error}
            actions={<TermButton onClick={() => void load(true)}>Riprova</TermButton>}
          />
        ) : null}
        {flash ? <Banner tone="ok" role="status" className="mt-4">{flash}</Banner> : null}
        {loading && !snapshot ? <div className="mt-4"><LoadLine label="leggo crediti, piano e campioni…" /></div> : null}

        {snapshot && config && d ? (
          <>
            <section className="hx-hero-grid" aria-label="Panoramica crediti">
              <HeroMetric
                kicker="crediti disponibili · credit scope"
                value={formatInt(snapshot.available)}
                unit="crediti"
                tone={d.level === "critical" ? UI.error : UI.ink}
                tag={d.etaText === "ESAURITO" ? "esaurito" : snapshot.trend === "burning" ? "in consumo" : snapshot.trend === "steady" ? "stabile" : "in raccolta"}
                tagColor={d.level === "critical" ? UI.error : snapshot.trend === "burning" ? UI.warn : UI.dim}
                sub={
                  <>
                    piano {formatInt(snapshot.planUsed)} / {formatInt(snapshot.planLimit)}
                    {snapshot.planUsedPercent !== null ? ` (${formatPercent(snapshot.planUsedPercent)})` : ""}
                    {" · "}extra {formatInt(snapshot.extraCredits)}
                    {" · "}burn <span style={{ color: snapshot.burnPerHour !== null ? UI.warn : UI.dim }}>{snapshot.burnPerHour !== null ? `${formatInt(snapshot.burnPerHour)}/h` : "—"}</span>
                    {" · "}esaurimento <span style={{ color: d.level === "ok" ? UI.ink : d.level === "warn" ? UI.warn : UI.error }}>{d.etaText}</span>
                  </>
                }
              >
                {values.length > 0 ? (
                  <Sparkline
                    values={values}
                    color={d.level === "critical" ? UI.error : d.level === "warn" ? UI.warn : UI.ink}
                    height={112}
                    ariaLabel="Crediti disponibili"
                    footLeft={snapshot.windowMinutes > 0 ? `ultimi ${snapshot.windowMinutes} min · ${snapshot.sampleCount} campioni` : `${snapshot.sampleCount} campioni · finestra in raccolta`}
                  />
                ) : (
                  <div className="mt-2 text-[11px]" style={{ color: UI.faint }}>&gt; in attesa di campioni… il primo arriva entro 15 secondi.</div>
                )}
              </HeroMetric>

              <aside className="hx-aside" aria-label="Stato rapido">
                <MetricCard
                  label="extra"
                  value={formatInt(snapshot.extraCredits)}
                  unit={`/ ${formatInt(snapshot.extraTotal)}`}
                  tone={d.level === "critical" ? UI.error : UI.ink}
                  sub={`${formatPercent(snapshot.extraRemainingPercent)} disponibile · ${d.etaAtText}`}
                  bar={snapshot.extraRemainingPercent !== null ? { percent: snapshot.extraRemainingPercent, color: extraTone(snapshot.extraRemainingPercent) === "ok" ? UI.ok : extraTone(snapshot.extraRemainingPercent) === "warn" ? UI.warn : UI.error } : null}
                />
                <MetricCard
                  label="piano"
                  value={formatPercent(snapshot.planUsedPercent)}
                  unit="usato"
                  sub={
                    <>
                      {snapshot.plan ? snapshot.plan.toUpperCase() : "piano"} · reset {formatResetDate(snapshot.resetAt)} ({formatCountdown(snapshot.resetAt, now)})
                    </>
                  }
                  bar={snapshot.planUsedPercent !== null ? { percent: snapshot.planUsedPercent, color: (snapshot.planUsedPercent ?? 0) >= 100 ? UI.warn : UI.ink } : null}
                />
                <MetricCard
                  label="burn orario"
                  value={snapshot.burnPerHour !== null ? formatInt(snapshot.burnPerHour) : "—"}
                  unit="cr/h"
                  tone={snapshot.burnPerHour !== null ? UI.warn : UI.dim}
                  sub={
                    <>
                      media 7g {formatInt(snapshot.avg7dPerHour)} cr/h
                      {snapshot.ratioToAvg !== null ? ` · ${formatRatio(snapshot.ratioToAvg)}` : ""}
                      {" · "}finestra {snapshot.windowMinutes} min
                    </>
                  }
                />
              </aside>
            </section>

            <section className="hx-section mt-4 py-3" aria-label="Impostazioni">
              <PanelHeader title="skin & comportamento" count={SKIN_LABELS[config.skin].toLowerCase()} />
              <div className="mt-1">
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Skin overlay</div>
                    <div className="sc-setting-desc">Scope è l'oscilloscopio predefinito. Serbatoio e Sentinella restano disponibili.</div>
                  </div>
                  <div className="sc-setting-actions">
                    {SKIN_IDS.map((skin) => (
                      <button key={skin} type="button" className={`sc-opt${config.skin === skin ? " on" : ""}`} onClick={() => void apply({ skin })}>
                        {SKIN_LABELS[skin]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Overlay</div>
                    <div className="sc-setting-desc">Sempre sopra Cloudroom, trascinabile e con posizione ricordata.</div>
                  </div>
                  <div className="sc-setting-actions">
                    <button type="button" className={`sc-opt${config.enabled ? " on" : ""}`} onClick={() => void apply({ enabled: !config.enabled })}>
                      {config.enabled ? "Attivo" : "Spento"}
                    </button>
                    <button type="button" className={`sc-opt${config.showOnMobile ? " on" : ""}`} onClick={() => void apply({ showOnMobile: !config.showOnMobile })}>
                      {config.showOnMobile ? "Su telefono" : "No telefono"}
                    </button>
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Pannello compatto</div>
                    <div className="sc-setting-desc">All'apertura nasconde sorgenti e thread caldi; si mostrano con il toggle Dettagli nel pannello.</div>
                  </div>
                  <div className="sc-setting-actions">
                    <button type="button" className={`sc-opt${config.compactPanel ? " on" : ""}`} onClick={() => void apply({ compactPanel: !config.compactPanel })}>
                      {config.compactPanel ? "Attivo" : "Spento"}
                    </button>
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Sentinella · aggancio</div>
                    <div className="sc-setting-desc">Solo per la skin Sentinella: Libero si trascina come le altre skin; Alto o Basso la agganciano al bordo di Cloudroom.</div>
                  </div>
                  <div className="sc-setting-actions">
                    {DOCK_IDS.map((dock) => (
                      <button key={dock} type="button" className={`sc-opt${config.dock === dock ? " on" : ""}`} onClick={() => void apply({ dock })}>
                        {DOCK_LABELS[dock]}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Sentinella · fantasma</div>
                    <div className="sc-setting-desc">Dopo N secondi senza hover la striscia scende al 55% di opacità. Mai = resta sempre piena.</div>
                  </div>
                  <div className="sc-setting-actions">
                    {[0, 5, 10, 20, 30].map((seconds) => (
                      <button key={seconds} type="button" className={`sc-opt${config.ghostSeconds === seconds ? " on" : ""}`} onClick={() => void apply({ ghostSeconds: seconds })}>
                        {seconds === 0 ? "Mai" : `${seconds}s`}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Soglie allerta</div>
                    <div className="sc-setting-desc">Ambra sotto le ore indicate, rosso sotto i minuti critici.</div>
                  </div>
                  <div className="sc-setting-actions">
                    {[1, 2, 4, 6, 12].map((hours) => (
                      <button key={hours} type="button" className={`sc-opt${config.alertHours === hours ? " on" : ""}`} onClick={() => void apply({ alertHours: hours })}>
                        {hours}h
                      </button>
                    ))}
                    {[5, 10, 15, 30].map((minutes) => (
                      <button key={minutes} type="button" className={`sc-opt${config.criticalMinutes === minutes ? " on" : ""}`} onClick={() => void apply({ criticalMinutes: minutes })}>
                        {minutes}m
                      </button>
                    ))}
                  </div>
                </div>
                <div className="sc-setting-row">
                  <div>
                    <div className="sc-setting-label">Posizione</div>
                    <div className="sc-setting-desc">Blocca lo spostamento dell'overlay oppure riportalo nell'angolo predefinito.</div>
                  </div>
                  <div className="sc-setting-actions">
                    <button type="button" className={`sc-opt${config.lockPosition ? " on" : ""}`} onClick={() => void apply({ lockPosition: !config.lockPosition })}>
                      {config.lockPosition ? "Bloccata" : "Blocca posizione"}
                    </button>
                    <TermButton onClick={resetPosition}>Reimposta posizione</TermButton>
                  </div>
                </div>
              </div>
            </section>

            <section className="hx-section mt-2 py-3" aria-label="Anteprima">
              <PanelHeader title="anteprima" count={`skin ${SKIN_LABELS[config.skin].toLowerCase()}`} />
              <div className="sc-stage mt-3">
                <div className="sc-stage-col">
                  <div className="sc-stage-label">compatto</div>
                  {config.skin === "scope" ? (
                    <ScopePill snapshot={snapshot} config={config} now={now} live={live} />
                  ) : config.skin === "tank" ? (
                    <TankTile snapshot={snapshot} config={config} now={now} live={live} />
                  ) : (
                    <SentinelRail snapshot={snapshot} config={config} now={now} live={live} />
                  )}
                </div>
                <div className="sc-stage-col">
                  <div className="sc-stage-label">espanso</div>
                  {config.skin === "scope" ? (
                    <ScopePanel snapshot={snapshot} config={config} now={now} live={live} />
                  ) : config.skin === "tank" ? (
                    <TankPanel snapshot={snapshot} config={config} now={now} live={live} />
                  ) : (
                    <SentinelPopover snapshot={snapshot} config={config} now={now} live={live} />
                  )}
                </div>
              </div>
            </section>

            {snapshot.sources.length > 0 || snapshot.burning.length > 0 ? (
              <section className="hx-section mt-2 py-3" aria-label="Dettaglio">
                <PanelHeader title="fonti e thread caldi" count={`ultimi 7 giorni · ${formatInt(snapshot.last7)} crediti`} />
                <div className="mt-3 grid gap-4 lg:grid-cols-2">
                  <div>
                    {snapshot.sources.slice(0, 6).map((source) => (
                      <div key={source.key} className="sc-src-row" style={{ gridTemplateColumns: "110px 1fr 42px" }}>
                        <span>{source.name}</span>
                        <div className="bar"><i style={{ width: `${clamp(source.percent, 0, 100)}%`, background: UI.ink }} /></div>
                        <b>{formatPercent(source.percent)}</b>
                      </div>
                    ))}
                    {snapshot.idleBurn !== null ? (
                      <div className="mt-2 text-[10px]" style={{ color: UI.faint }}>idle burn incluso: {formatInt(snapshot.idleBurn)} crediti</div>
                    ) : null}
                  </div>
                  <div>
                    {snapshot.burning.length > 0 ? snapshot.burning.slice(0, 5).map((thread) => (
                      <div key={thread.threadId} className="sc-burn-row" style={{ fontSize: 10 }}>
                        <span>{live.names.get(thread.threadId) ?? thread.threadId}</span>
                        <b>{formatInt(thread.credits)} cr</b>
                      </div>
                    )) : (
                      <div className="text-[11px]" style={{ color: UI.faint }}>&gt; nessun thread in consumo elevato nell'ultima ora.</div>
                    )}
                    <div className="mt-3 text-[10px]" style={{ color: UI.faint }}>
                      CLI: <span style={{ color: UI.ink }}>room-cli scope status</span>
                    </div>
                  </div>
                </div>
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

export default definePluginApp((app) => {
  app.slots.navPanel({
    id: "scope",
    title: "Credit Scope",
    icon: "Activity",
    path: "scope",
    component: ScopePage,
  });
  app.slots.experimental_appOverlay({
    id: "credit-scope",
    component: ScopeOverlay,
  });
});
