// Hacker UI kit condiviso — palette Ambra CRT, shell terminale e componenti comuni.
// Copia canonica: /code/ui-kit/hacker-ui.tsx → shared/ui.tsx in ogni plugin.
import { useEffect, useRef, useState, type ReactNode } from "react";

export const UI = {
  bg: "#070803",
  panel: "#0d0e07",
  panel2: "#11120a",
  line: "#3b2f12",
  lineSoft: "#241d0b",
  ink: "#ffbd45",
  dim: "#a09545",
  faint: "#8a8145",
  accent: "#ff9519",
  ok: "#a6d96a",
  warn: "#ffb020",
  error: "#ff6b4a",
  info: "#8fd3c8",
} as const;

export const UI_CSS = `
.hx-root { background-image: repeating-linear-gradient(0deg, rgba(255,189,69,.035) 0px, rgba(255,189,69,.035) 1px, transparent 1px, transparent 3px); scrollbar-color: ${UI.line} transparent; }
.hx-root :is(button, a, input, select, textarea):focus-visible { outline: 1px solid ${UI.ink}; outline-offset: 2px; }
.hx-btn { border: 1px solid ${UI.line}; background: transparent; color: ${UI.ink}; transition: background-color 120ms linear, border-color 120ms linear, color 120ms linear; }
.hx-btn:hover:not(:disabled) { background: rgba(255,189,69,.12); border-color: ${UI.ink}; }
.hx-btn:focus-visible { outline: 1px solid ${UI.ink}; outline-offset: 2px; }
.hx-input { background: ${UI.panel2}; border: 1px solid ${UI.line}; color: ${UI.ink}; }
.hx-input::placeholder { color: ${UI.faint}; }
.hx-input:focus { outline: none; border-color: ${UI.ink}; box-shadow: 0 0 0 1px rgba(255,189,69,.25); }
.hx-select { background: ${UI.panel2}; border: 1px solid ${UI.line}; color: ${UI.ink}; }
.hx-dot { display: inline-block; width: 7px; height: 7px; flex-shrink: 0; }
.hx-row { transition: background-color 120ms linear; }
.hx-row:hover { background: rgba(255,189,69,.06); }
.hx-row-selected { background: rgba(255,189,69,.1); box-shadow: inset 2px 0 0 ${UI.ink}; }
.hx-blink { animation: hx-blink 1.2s steps(1, end) infinite; }
.hx-pulse { animation: hx-pulse 1.4s steps(1, end) infinite; }
.hx-boot { animation: hx-boot 250ms ease-out 1; }
.hx-change { animation: hx-change 180ms ease-out; }
.hx-section { border-top: 1px solid ${UI.line}; }
.hx-hero-grid { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); margin-top: 16px; }
.hx-aside { display: grid; gap: 8px; grid-template-columns: repeat(2, minmax(0, 1fr)); align-content: start; }
.hx-aside > * { min-width: 0; }
.hx-strip { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 16px; border-top: 1px solid ${UI.lineSoft}; border-bottom: 1px solid ${UI.lineSoft}; padding: 7px 0; margin-top: 12px; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; color: ${UI.faint}; }
.hx-strip-items { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-width: 0; }
.hx-strip-item { display: inline-flex; align-items: center; gap: 10px; }
.hx-strip-sep { color: ${UI.faint}; opacity: .7; }
.hx-strip-right { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-left: auto; }
.hx-strip-busy { display: inline-flex; align-items: center; gap: 6px; color: ${UI.dim}; }
.hx-strip-scanbar { width: 72px; height: 2px; background: ${UI.lineSoft}; position: relative; overflow: hidden; display: inline-block; }
.hx-strip-scanbar i { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; background: linear-gradient(90deg, transparent, ${UI.accent}, transparent); animation: hx-sweep 900ms linear infinite; }
.hx-key { border: 1px solid ${UI.line}; padding: 1px 4px; color: ${UI.dim}; font-size: 9px; }
.hx-help { margin-top: 6px; border: 1px dashed ${UI.line}; background: ${UI.panel2}; padding: 7px 9px; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: ${UI.dim}; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.hx-kicker { font-size: 9px; letter-spacing: .2em; text-transform: uppercase; color: ${UI.dim}; }
.hx-hero { position: relative; overflow: hidden; background: linear-gradient(180deg, rgba(255,189,69,.045), transparent 45%), ${UI.panel}; padding: 16px 18px 14px; }
.hx-hero::before { content: ""; position: absolute; width: 10px; height: 10px; right: -1px; top: -1px; border-left: 1px solid ${UI.ink}; border-bottom: 1px solid ${UI.ink}; opacity: .55; }
.hx-hero-value { display: flex; align-items: baseline; gap: 8px; margin-top: 8px; }
.hx-num { font-size: 30px; font-weight: 800; line-height: 1; letter-spacing: -.01em; font-variant-numeric: tabular-nums; }
.hx-unit { font-size: 9px; letter-spacing: .14em; text-transform: uppercase; color: ${UI.dim}; }
.hx-hero-sub { margin-top: 8px; font-size: 11px; line-height: 1.5; color: ${UI.dim}; }
.hx-tag { display: inline-flex; align-items: center; border: 1px solid currentColor; padding: 4px 7px; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; white-space: nowrap; }
.hx-hero-chart { position: relative; margin-top: 12px; border-top: 1px solid ${UI.lineSoft}; padding-top: 8px; }
.hx-segments { position: relative; display: grid; gap: 3px; }
.hx-threshold { position: absolute; top: -4px; bottom: -4px; width: 1px; background: ${UI.dim}; opacity: .8; }
.hx-threshold::after { content: attr(data-label); position: absolute; top: -10px; left: 3px; line-height: 1; font-size: 9px; letter-spacing: .06em; text-transform: uppercase; color: ${UI.faint}; white-space: nowrap; }
.hx-meter { position: relative; margin-top: 14px; }
.hx-meter:first-child { margin-top: 0; }
.hx-meter-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 11px; margin-bottom: 14px; }
.hx-meter-foot { display: flex; justify-content: space-between; gap: 8px; margin-top: 5px; font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: ${UI.faint}; }
.hx-meter-tip { position: absolute; right: 0; top: -18px; border: 1px solid ${UI.line}; background: ${UI.bg}; color: ${UI.ink}; padding: 2px 6px; font-size: 9px; letter-spacing: .06em; white-space: nowrap; pointer-events: none; z-index: 5; }
.hx-spark-svg { display: block; width: 100%; }
.hx-spark-foot { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 10px; margin-top: 4px; font-size: 9px; letter-spacing: .1em; text-transform: uppercase; color: ${UI.faint}; }
.hx-tip { position: absolute; top: 0; transform: translateX(-50%); border: 1px solid ${UI.line}; background: ${UI.bg}; color: ${UI.ink}; padding: 2px 5px; font-size: 9px; letter-spacing: .06em; white-space: nowrap; pointer-events: none; z-index: 5; }
.hx-minibars { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 11px; align-items: stretch; }
.hx-minibar { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; }
.hx-minibar-track { position: relative; width: 100%; flex: 1; background: ${UI.lineSoft}; overflow: hidden; }
.hx-minibar:hover .hx-minibar-track { outline: 1px solid ${UI.line}; }
.hx-minibar-fill { position: absolute; left: 0; right: 0; bottom: 0; }
.hx-minibar-val { font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; }
.hx-minibar-label { font-size: 9px; letter-spacing: .08em; text-transform: uppercase; color: ${UI.faint}; white-space: nowrap; }
.hx-empty { position: relative; overflow: hidden; min-height: 176px; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 20px; border: 1px dashed ${UI.line}; background: linear-gradient(rgba(255,189,69,.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,189,69,.03) 1px, transparent 1px), ${UI.panel2}; background-size: 24px 24px; margin: 12px 0; }
.hx-empty-prompt { font-size: 14px; font-weight: 800; letter-spacing: .16em; text-transform: uppercase; color: ${UI.ink}; }
.hx-empty p { margin: 8px 0 12px; font-size: 11px; color: ${UI.dim}; max-width: 340px; }
.hx-cmd { display: inline-flex; gap: 8px; align-items: center; border: 1px solid ${UI.line}; background: ${UI.panel}; padding: 7px 10px; font-size: 11px; color: ${UI.ink}; }
.hx-errbox { border: 1px solid ${UI.error}; background: rgba(255,107,74,.07); padding: 11px 12px; }
.hx-err-top { display: flex; align-items: center; gap: 8px; font-size: 9px; letter-spacing: .14em; text-transform: uppercase; color: ${UI.error}; font-weight: 700; }
.hx-err-body { margin-top: 6px; font-size: 11px; color: ${UI.dim}; line-height: 1.5; word-break: break-word; }
.hx-err-action { margin-top: 10px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.hx-banner { display: flex; align-items: flex-start; gap: 8px; border: 1px solid; padding: 9px 10px; font-size: 11px; line-height: 1.4; }
.hx-banner-tag { flex-shrink: 0; font-size: 9px; letter-spacing: .04em; }
.hx-loader { border: 1px solid ${UI.line}; background: ${UI.panel2}; padding: 10px; display: flex; align-items: center; gap: 10px; font-size: 11px; color: ${UI.dim}; }
.hx-scanbar { flex: 1; height: 2px; background: ${UI.lineSoft}; position: relative; overflow: hidden; }
.hx-scanbar i { position: absolute; top: 0; bottom: 0; left: 0; width: 40%; background: linear-gradient(90deg, transparent, ${UI.accent}, transparent); animation: hx-sweep 900ms linear infinite; }
.hx-grid-bg { background-image: linear-gradient(rgba(255,189,69,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,189,69,.06) 1px, transparent 1px); background-size: 26px 26px; }
.hx-scanline { position: absolute; left: 0; right: 0; top: 45%; height: 1px; background: linear-gradient(90deg, transparent, ${UI.accent}, transparent); box-shadow: 0 0 8px rgba(255,149,25,.55); opacity: .65; pointer-events: none; }
.hx-scanline[data-active="true"] { animation: hx-scanline 900ms linear infinite; }
.hx-reticle { width: 130px; height: 130px; position: relative; border: 1px solid rgba(255,189,69,.35); border-radius: 50%; transition: border-color 180ms ease-out; }
.hx-reticle::before, .hx-reticle::after { content: ""; position: absolute; background: rgba(255,189,69,.35); }
.hx-reticle::before { left: 50%; top: -18px; bottom: -18px; width: 1px; }
.hx-reticle::after { top: 50%; left: -18px; right: -18px; height: 1px; }
.hx-reticle .ring { position: absolute; inset: 28px; border: 1px solid ${UI.accent}; border-radius: 50%; opacity: .75; }
.hx-reticle .center { position: absolute; left: 50%; top: 50%; width: 7px; height: 7px; margin: -3.5px; background: ${UI.accent}; border-radius: 50%; box-shadow: 0 0 10px ${UI.accent}; }
.hx-reticle .mark { position: absolute; background: ${UI.accent}; }
.hx-reticle .mark.a { left: -4px; top: 50%; width: 9px; height: 1px; }
.hx-reticle .mark.b { right: -4px; top: 50%; width: 9px; height: 1px; }
.hx-reticle .mark.c { top: -4px; left: 50%; width: 1px; height: 9px; }
.hx-reticle .mark.d { bottom: -4px; left: 50%; width: 1px; height: 9px; }
.hx-reticle.locked { border-color: ${UI.accent}; }
.hx-reticle.locked .ring { border-color: ${UI.ink}; opacity: .95; }
.hx-reticle.locked::before, .hx-reticle.locked::after { background: rgba(255,149,25,.55); }
.hx-reel { width: 76px; height: 76px; border: 1px solid ${UI.line}; border-radius: 50%; position: relative; background: radial-gradient(circle at center, ${UI.panel2} 0 18%, transparent 19%), repeating-conic-gradient(from 0deg, ${UI.line} 0 3deg, transparent 3deg 45deg); flex-shrink: 0; }
.hx-reel::before, .hx-reel::after { content: ""; position: absolute; border-radius: 50%; border: 1px solid ${UI.line}; }
.hx-reel::before { inset: 12px; }
.hx-reel::after { inset: 22px; border-color: ${UI.accent}; opacity: .7; }
.hx-reel-spin { animation: hx-reel-spin 900ms linear 1; }
.hx-timecode { font-size: 14px; font-weight: 800; letter-spacing: .12em; color: ${UI.ink}; font-variant-numeric: tabular-nums; }
.hx-tape-line { height: 1px; background: linear-gradient(90deg, ${UI.line}, transparent); }
.hx-rack { display: grid; grid-template-columns: repeat(4, 56px); gap: 8px; }
.hx-slot { height: 58px; border: 1px solid ${UI.line}; background: ${UI.panel2}; padding: 6px; display: flex; flex-direction: column; justify-content: space-between; transition: border-color 120ms linear, background-color 120ms linear; }
.hx-slot:hover:not(:disabled), .hx-slot.active { border-color: ${UI.ink}; background: rgba(255,189,69,.09); }
.hx-slot:disabled { cursor: default; opacity: .55; }
.hx-slot .slotbar { height: 4px; background: ${UI.lineSoft}; }
.hx-slot .slotbar i { display: block; height: 100%; background: ${UI.ink}; }
.hx-m0 { margin: 0 !important; }
@keyframes hx-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes hx-pulse { 0%, 49% { opacity: 1; } 50%, 100% { opacity: .35; } }
@keyframes hx-boot { from { opacity: 0; transform: translateY(3px); } to { opacity: 1; transform: none; } }
@keyframes hx-change { from { opacity: .45; color: ${UI.accent}; } to { opacity: 1; } }
@keyframes hx-sweep { 0% { transform: translateX(-110%); } 100% { transform: translateX(260%); } }
@keyframes hx-scanline { 0% { top: 4%; } 100% { top: 96%; } }
@keyframes hx-reel-spin { to { transform: rotate(360deg); } }
@media (min-width: 1100px) {
  .hx-hero-grid { grid-template-columns: 1.65fr 1fr; }
  .hx-aside { grid-template-columns: 1fr; gap: 10px; }
}
@media (max-width: 639px) {
  .hx-aside { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .hx-blink, .hx-pulse, .hx-boot, .hx-change, .hx-scanbar i, .hx-strip-scanbar i, .hx-scanline, .hx-reel-spin { animation: none !important; }
  .hx-row, .hx-btn, .hx-slot, .hx-reticle { transition: none !important; }
  .hx-scanline { top: 45% !important; }
}
`;

export function useBootOnce(key = "hx-boot-shell-v1"): boolean {
  const [boot] = useState(() => {
    try {
      if (typeof window === "undefined") return false;
      if (window.sessionStorage.getItem(key)) return false;
      window.sessionStorage.setItem(key, "1");
      return true;
    } catch {
      return true;
    }
  });
  return boot;
}

export interface HxHotkeys {
  onRefresh?: () => void;
  onSearch?: () => void;
  onEscape?: () => void;
  onHelp?: () => void;
}

export function useHotkeys(handlers: HxHotkeys, enabled = true) {
  const ref = useRef(handlers);
  ref.current = handlers;
  useEffect(() => {
    if (!enabled) return;
    const listener = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape") {
        ref.current.onEscape?.();
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing =
        Boolean(target) &&
        (target!.tagName === "INPUT" ||
          target!.tagName === "TEXTAREA" ||
          target!.tagName === "SELECT" ||
          target!.isContentEditable);
      if (typing) return;
      if (event.key === "/") {
        event.preventDefault();
        ref.current.onSearch?.();
      } else if (event.key === "r" || event.key === "R") {
        event.preventDefault();
        ref.current.onRefresh?.();
      } else if (event.key === "?") {
        event.preventDefault();
        ref.current.onHelp?.();
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [enabled]);
}

export function StatusStrip({
  items,
  warnings = 0,
  warningDetail,
  busy,
  className,
}: {
  items: ReactNode[];
  warnings?: number;
  warningDetail?: string;
  busy?: string | null;
  className?: string;
}) {
  return (
    <div className={`hx-strip ${className ?? ""}`} role="status">
      <div className="hx-strip-items">
        {items.filter(Boolean).map((item, index) => (
          <span key={index} className="hx-strip-item">
            {index > 0 ? <span className="hx-strip-sep">·</span> : null}
            {item}
          </span>
        ))}
      </div>
      <div className="hx-strip-right">
        {busy ? (
          <span className="hx-strip-busy">
            <span style={{ color: UI.accent }}>&gt;</span>
            <span>{busy}</span>
            <span className="hx-strip-scanbar">
              <i />
            </span>
          </span>
        ) : null}
        {warnings > 0 ? (
          <span style={{ color: UI.warn }} title={warningDetail}>
            warning {warnings}
          </span>
        ) : (
          <span style={{ color: UI.faint }}>0 warning</span>
        )}
        <span className="hx-key">?</span>
      </div>
    </div>
  );
}

export function ShortcutHelp({ open, items }: { open: boolean; items: string[] }) {
  if (!open) return null;
  return (
    <div className="hx-help" role="status">
      <span style={{ color: UI.accent }}>&gt;</span>
      {items.map((item, index) => (
        <span key={item}>
          {index > 0 ? <span className="hx-strip-sep"> · </span> : null}
          <span>{item}</span>
        </span>
      ))}
      <span className="hx-blink" style={{ color: UI.accent }}>
        _
      </span>
    </div>
  );
}

export function TermButton({
  children,
  onClick,
  disabled,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className="hx-btn px-2.5 py-1.5 text-[9px] uppercase tracking-[0.14em] disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

export function PluginHeader({
  eyebrow,
  title,
  subtitle,
  clock,
  statusColor,
  statusPulse = false,
  statusLabel,
  statusMeta,
  actions,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  clock: string;
  statusColor: string;
  statusPulse?: boolean;
  statusLabel: string;
  statusMeta: string;
  actions: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: UI.line }}>
      <div className="min-w-0">
        <p className="text-[9px] uppercase tracking-[0.24em]" style={{ color: UI.dim }}>
          {eyebrow}
        </p>
        <h1 className="mt-1 text-[30px] font-bold uppercase tracking-[0.24em]" style={{ color: UI.ink }}>
          {title}
          <span className="hx-blink" style={{ color: UI.accent }}>
            _
          </span>
        </h1>
        <p className="mt-1 text-[11px]" style={{ color: UI.dim }}>
          {subtitle}
        </p>
      </div>
      <div className="flex flex-col items-end gap-2 text-right">
        <div className="text-[14px] font-bold leading-none tabular-nums tracking-[0.14em]" style={{ color: UI.ink }}>
          {clock}
        </div>
        <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em]" style={{ color: UI.dim }}>
          <span
            aria-hidden="true"
            className={statusPulse ? "hx-pulse" : ""}
            style={{ width: 7, height: 7, background: statusColor, boxShadow: `0 0 8px ${statusColor}` }}
          />
          <span>{statusLabel}</span>
          <span>·</span>
          <span>{statusMeta}</span>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">{actions}</div>
      </div>
    </header>
  );
}

export function SegmentedBar({
  percent,
  color,
  segments = 24,
  threshold = 80,
  thresholdLabel,
  height = 12,
  className,
}: {
  percent: number;
  color?: string;
  segments?: number;
  threshold?: number | null;
  thresholdLabel?: string;
  height?: number;
  className?: string;
}) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const on = Math.round((pct / 100) * segments);
  const tone = color ?? (pct >= 90 ? UI.error : pct >= 70 ? UI.warn : UI.ok);
  const rounded = Math.round(pct);
  return (
    <div
      className={`hx-segments ${className ?? ""}`}
      style={{ gridTemplateColumns: `repeat(${segments}, 1fr)`, height }}
      role="img"
      aria-label={`${rounded} per cento`}
      title={`${rounded}%${threshold !== null && threshold !== undefined ? ` · soglia ${threshold}%` : ""}`}
    >
      {Array.from({ length: segments }, (_, index) => (
        <span key={index} style={{ background: index < on ? tone : UI.lineSoft }} />
      ))}
      {threshold !== null && threshold !== undefined ? (
        <span
          className="hx-threshold"
          data-label={thresholdLabel ?? `soglia ${threshold}`}
          style={{ left: `${Math.max(0, Math.min(100, threshold))}%` }}
          aria-hidden="true"
        />
      ) : null}
    </div>
  );
}

export function SegmentedMeter({
  name,
  percent,
  color,
  footLeft,
  footRight,
  threshold = 80,
  thresholdLabel,
  className,
}: {
  name: string;
  percent: number;
  color?: string;
  footLeft?: ReactNode;
  footRight?: ReactNode;
  threshold?: number | null;
  thresholdLabel?: string;
  className?: string;
}) {
  const [hovered, setHovered] = useState(false);
  const pct = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const tone = color ?? (pct >= 90 ? UI.error : pct >= 70 ? UI.warn : UI.ok);
  const rounded = Math.round(pct);
  return (
    <div
      className={`hx-meter ${className ?? ""}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="hx-meter-top">
        <span className="min-w-0 truncate" style={{ color: UI.dim }}>
          {name}
        </span>
        <span key={rounded} className="hx-change shrink-0 font-bold tabular-nums" style={{ color: tone }}>
          {rounded}%
        </span>
      </div>
      <SegmentedBar percent={pct} color={tone} threshold={threshold} thresholdLabel={thresholdLabel} />
      {hovered ? (
        <span className="hx-meter-tip" role="tooltip">
          esatto {rounded}% · soglia {threshold !== null && threshold !== undefined ? `${threshold}%` : "—"}
        </span>
      ) : null}
      {footLeft || footRight ? (
        <div className="hx-meter-foot">
          <span>{footLeft}</span>
          <span>{footRight}</span>
        </div>
      ) : null}
    </div>
  );
}

function compactNumber(value: number): string {
  if (!Number.isFinite(value)) return "—";
  if (Number.isInteger(value)) return value.toLocaleString("it-IT");
  return value.toLocaleString("it-IT", { maximumFractionDigits: 1 });
}

export function Sparkline({
  values,
  color = UI.ink,
  height = 96,
  area = true,
  step = false,
  grid = true,
  stats = true,
  footLeft,
  ariaLabel,
  className,
}: {
  values: number[];
  color?: string;
  height?: number;
  area?: boolean;
  step?: boolean;
  grid?: boolean;
  stats?: boolean;
  footLeft?: ReactNode;
  ariaLabel?: string;
  className?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const clean = values.filter((value) => Number.isFinite(value));
  if (clean.length === 0) {
    return (
      <div className={`text-[11px] ${className ?? ""}`} style={{ color: UI.faint }}>
        &gt; in attesa di campioni…
      </div>
    );
  }
  const source = clean.length > 120 ? clean.filter((_, index) => index % Math.ceil(clean.length / 120) === 0 || index === clean.length - 1) : clean;
  const width = 640;
  const top = Math.round(height * 0.17);
  const bottom = Math.round(height * 0.17);
  const plotTop = top;
  const plotBottom = height - bottom;
  const plotSpan = Math.max(1, plotBottom - plotTop);
  const min = Math.min(...source);
  const max = Math.max(...source);
  const range = max - min;
  const xFor = (index: number) => (source.length === 1 ? 624 : (index / (source.length - 1)) * 624);
  const yFor = (value: number) => (range === 0 ? plotTop + plotSpan / 2 : plotBottom - ((value - min) / range) * plotSpan);
  const points = source.map((value, index) => ({ x: xFor(index), y: yFor(value) }));
  let line = `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let index = 1; index < points.length; index += 1) {
    const point = points[index];
    if (step) {
      line += ` L${point.x.toFixed(1)},${points[index - 1].y.toFixed(1)} L${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    } else {
      line += ` L${point.x.toFixed(1)},${point.y.toFixed(1)}`;
    }
  }
  const last = points[points.length - 1];
  const active = hover !== null ? points[hover] : null;
  const areaPath = `${line} L${last.x.toFixed(1)},${height} L${points[0].x.toFixed(1)},${height} Z`;
  const gridYs = grid ? [plotTop + plotSpan * 0.2, plotTop + plotSpan * 0.5, plotTop + plotSpan * 0.8] : [];
  const lastValue = source[source.length - 1];
  return (
    <div className={className}>
      <div
        className="relative"
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          if (rect.width <= 0) return;
          const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
          setHover(Math.round(ratio * (source.length - 1)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <svg
          className="hx-spark-svg"
          viewBox={`0 0 ${width} ${height}`}
          style={{ height }}
          preserveAspectRatio="none"
          role="img"
          aria-label={ariaLabel ?? "sparkline"}
        >
          {gridYs.map((y) => (
            <line key={y} x1="0" y1={y} x2={width} y2={y} stroke={UI.lineSoft} strokeWidth="1" strokeDasharray="3 5" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" y1={height - 0.5} x2={width} y2={height - 0.5} stroke={UI.lineSoft} strokeWidth="1" vectorEffect="non-scaling-stroke" />
          {area ? <path d={areaPath} fill={color} opacity="0.09" /> : null}
          <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
          <line x1={last.x} y1={last.y} x2={last.x} y2={height} stroke={UI.line} strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <circle cx={last.x} cy={last.y} r="4" fill={UI.accent} />
          <circle cx={last.x} cy={last.y} r="8" fill="none" stroke={UI.accent} opacity="0.35" />
          {active ? (
            <>
              <line
                x1={active.x}
                y1={plotTop - 4}
                x2={active.x}
                y2={height}
                stroke={color}
                strokeWidth="1"
                strokeDasharray="2 3"
                opacity="0.6"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={active.x} cy={active.y} r="3.5" fill={UI.bg} stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </>
          ) : null}
        </svg>
        {active && hover !== null ? (
          <div
            className="hx-tip"
            style={{ left: `${Math.min(88, Math.max(12, (active.x / width) * 100))}%` }}
          >
            <span style={{ color: UI.faint }}>#{hover + 1}</span> {compactNumber(source[hover])}
          </div>
        ) : null}
      </div>
      {stats ? (
        <div className="hx-spark-foot">
          <span>{footLeft ?? "locale"}</span>
          <span>min {compactNumber(min)}</span>
          <span>max {compactNumber(max)}</span>
          <span>ultimo {compactNumber(lastValue)}</span>
        </div>
      ) : null}
    </div>
  );
}

export function MiniBars({
  items,
  height = 88,
  ariaLabel,
}: {
  items: { label: string; value: number; color?: string }[];
  height?: number;
  ariaLabel?: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  return (
    <div className="hx-minibars" style={{ height }} role="img" aria-label={ariaLabel ?? "distribuzione"}>
      {items.map((item) => (
        <div key={item.label} className="hx-minibar" title={`${item.label}: ${item.value}`}>
          <div className="hx-minibar-track">
            <div
              className="hx-minibar-fill"
              style={{
                height: `${item.value > 0 ? Math.max(4, (item.value / max) * 100) : 0}%`,
                background: item.color ?? UI.ink,
              }}
            />
          </div>
          <div className="hx-minibar-val" style={{ color: item.color ?? UI.ink }}>
            {item.value}
          </div>
          <div className="hx-minibar-label">{item.label}</div>
        </div>
      ))}
    </div>
  );
}

export function HeroMetric({
  kicker,
  value,
  unit,
  sub,
  tone = UI.ink,
  tag,
  tagColor = UI.dim,
  children,
  className,
}: {
  kicker: string;
  value: string;
  unit?: string;
  sub?: ReactNode;
  tone?: string;
  tag?: string;
  tagColor?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`hx-hero border ${className ?? ""}`} style={{ borderColor: UI.line }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="hx-kicker">// {kicker}</div>
          <div className="hx-hero-value">
            <span key={value} className="hx-change hx-num" style={{ color: tone }}>
              {value}
            </span>
            {unit ? <span className="hx-unit">{unit}</span> : null}
          </div>
          {sub ? <div className="hx-hero-sub">{sub}</div> : null}
        </div>
        {tag ? (
          <span className="hx-tag shrink-0" style={{ color: tagColor }}>
            {tag}
          </span>
        ) : null}
      </div>
      {children ? <div className="hx-hero-chart">{children}</div> : null}
    </section>
  );
}

export function MetricCard({
  label,
  value,
  unit,
  sub,
  tone = UI.ink,
  bar,
  className,
}: {
  label: string;
  value: string;
  unit?: string;
  sub?: ReactNode;
  tone?: string;
  bar?: { percent: number; color: string } | null;
  className?: string;
}) {
  return (
    <div className={`hx-section pt-3 ${className ?? ""}`}>
      <div className="flex items-center justify-between gap-2 text-[9px] uppercase tracking-[0.2em]" style={{ color: UI.dim }}>
        <span>// {label}</span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span key={value} className="hx-change text-[14px] font-bold leading-none tabular-nums" style={{ color: tone }}>
          {value}
        </span>
        {unit ? (
          <span className="text-[9px] uppercase tracking-[0.14em]" style={{ color: UI.dim }}>
            {unit}
          </span>
        ) : null}
      </div>
      {bar ? (
        <SegmentedBar className="mt-2" percent={bar.percent} color={bar.color} threshold={null} height={10} />
      ) : null}
      {sub ? (
        <div className="mt-2 text-[11px] leading-relaxed" style={{ color: UI.dim }}>
          {sub}
        </div>
      ) : null}
    </div>
  );
}

export function PanelHeader({
  title,
  count,
  action,
}: {
  title: string;
  count?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b py-2.5" style={{ borderColor: UI.lineSoft }}>
      <h2 className="text-[14px] font-bold uppercase tracking-[0.14em]" style={{ color: UI.ink }}>
        // {title}
        {count ? <span className="ml-2 text-[9px] font-normal tracking-[0.12em]" style={{ color: UI.faint }}>· {count}</span> : null}
      </h2>
      {action}
    </div>
  );
}

export function Chip({ label, color }: { label: string; color: string }) {
  return (
    <span
      className="inline-flex items-center border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em]"
      style={{ borderColor: color, color }}
    >
      {label}
    </span>
  );
}

export function Led({ color, pulse = false }: { color: string; pulse?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={pulse ? "hx-pulse mt-1 inline-block shrink-0" : "mt-1 inline-block shrink-0"}
      style={{ width: 6, height: 6, background: color, boxShadow: `0 0 7px ${color}` }}
    />
  );
}

export function Banner({
  tone = "info",
  role,
  className = "mt-4",
  children,
}: {
  tone?: "info" | "ok" | "warn" | "error";
  role?: string;
  className?: string;
  children: ReactNode;
}) {
  const color = tone === "error" ? UI.error : tone === "warn" ? UI.warn : tone === "ok" ? UI.ok : UI.ink;
  const background =
    tone === "error"
      ? "rgba(255,107,74,.08)"
      : tone === "warn"
        ? "rgba(255,176,32,.06)"
        : tone === "ok"
          ? "rgba(166,217,106,.06)"
          : UI.panel;
  const borderColor = tone === "info" ? UI.line : color;
  const label = tone === "error" ? "[ERR ]" : tone === "warn" ? "[WARN]" : tone === "ok" ? "[ OK ]" : "[INFO]";
  return (
    <div
      role={role}
      className={`${className} hx-banner`}
      style={{ borderColor, background, color }}
    >
      <span className="hx-dot" style={{ background: color, boxShadow: `0 0 8px ${color}`, marginTop: 4 }} aria-hidden="true" />
      <span className="hx-banner-tag shrink-0" style={{ color }}>{label}</span>
      <span className="min-w-0 flex-1" style={{ color: tone === "info" ? UI.ink : color }}>{children}</span>
    </div>
  );
}

export function EmptyState({
  title = "NESSUN SEGNALE",
  message,
  command,
  action,
  className,
}: {
  title?: string;
  message?: ReactNode;
  command?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`hx-empty ${className ?? ""}`}>
      <div className="hx-empty-prompt">
        <span style={{ color: UI.accent }}>&gt;</span> {title}
        <span className="hx-blink" style={{ color: UI.accent }}>
          _
        </span>
      </div>
      {message ? <p>{message}</p> : null}
      {command ? (
        <div className="hx-cmd">
          <span style={{ color: UI.accent }}>$</span>
          <span>{command}</span>
        </div>
      ) : null}
      {action ? <div className="mt-2.5">{action}</div> : null}
    </div>
  );
}

export function ErrorBox({
  title = "Operazione fallita",
  detail,
  actions,
  className = "mt-4",
}: {
  title?: string;
  detail?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div role="alert" className={`${className} hx-errbox`}>
      <div className="hx-err-top">
        <span className="hx-dot" style={{ background: UI.error, boxShadow: `0 0 8px ${UI.error}` }} aria-hidden="true" />
        <span>[ERR ] {title}</span>
      </div>
      {detail ? <div className="hx-err-body">{detail}</div> : null}
      {actions ? <div className="hx-err-action">{actions}</div> : null}
    </div>
  );
}

export function LoadLine({ label }: { label: string }) {
  return (
    <div role="status" className="hx-loader">
      <span style={{ color: UI.accent }}>&gt;</span>
      <span>{label}</span>
      <span className="hx-scanbar">
        <i />
      </span>
    </div>
  );
}
