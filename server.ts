// Credit Scope — backend: campiona i crediti Cloud, calcola burn/ETA, serve RPC, realtime e CLI.
import { defineRpcContract, type RoomPluginApi } from "@cloudroom-dev/plugin-sdk";
import { z } from "zod";
import {
  DOCK_IDS,
  SKIN_IDS,
  buildCreditRadar,
  clamp,
  formatReport,
  normalizeDock,
  normalizeSkin,
  parseHistory,
  type BurningThread,
  type ScopeSample,
  type ScopeSnapshot,
  type ScopeSource,
} from "./shared/format";

export const configSchema = z.object({
  enabled: z.boolean(),
  showOnMobile: z.boolean(),
  compactPanel: z.boolean(),
  lockPosition: z.boolean(),
  skin: z.enum(SKIN_IDS),
  dock: z.enum(DOCK_IDS),
  ghostSeconds: z.number().int().min(0).max(300),
  alertHours: z.number().min(0.1).max(48),
  criticalMinutes: z.number().int().min(1).max(240),
});
export type ScopeConfig = z.infer<typeof configSchema>;

const configPatchSchema = z.object({
  enabled: z.boolean().optional(),
  showOnMobile: z.boolean().optional(),
  compactPanel: z.boolean().optional(),
  lockPosition: z.boolean().optional(),
  skin: z.enum(SKIN_IDS).optional(),
  dock: z.enum(DOCK_IDS).optional(),
  ghostSeconds: z.number().int().min(0).max(300).optional(),
  alertHours: z.number().min(0.1).max(48).optional(),
  criticalMinutes: z.number().int().min(1).max(240).optional(),
});

const sampleSchema: z.ZodType<ScopeSample> = z.object({
  at: z.number(),
  credits: z.number().nullable(),
  creditsLimit: z.number().nullable(),
  extraCredits: z.number().nullable(),
  running: z.number().nullable().optional(),
  total: z.number().nullable().optional(),
});

const sourceSchema: z.ZodType<ScopeSource> = z.object({
  key: z.string(),
  name: z.string(),
  credits: z.number(),
  percent: z.number(),
});

const burningSchema: z.ZodType<BurningThread> = z.object({
  threadId: z.string(),
  credits: z.number(),
  subagents: z.number(),
});

export const snapshotSchema: z.ZodType<ScopeSnapshot> = z.object({
  at: z.number(),
  plan: z.string().nullable(),
  planUsed: z.number().nullable(),
  planLimit: z.number().nullable(),
  planRemaining: z.number().nullable(),
  planUsedPercent: z.number().nullable(),
  extraCredits: z.number().nullable(),
  extraTotal: z.number().nullable(),
  extraRemainingPercent: z.number().nullable(),
  available: z.number().nullable(),
  resetsAt: z.string().nullable(),
  resetAt: z.number().nullable(),
  burnPerHour: z.number().nullable(),
  etaHours: z.number().nullable(),
  etaAt: z.number().nullable(),
  trend: z.enum(["burning", "steady", "exhausted", "unknown"]),
  windowMinutes: z.number(),
  sampleCount: z.number(),
  avg7dPerHour: z.number().nullable(),
  ratioToAvg: z.number().nullable(),
  last7: z.number().nullable(),
  idleBurn: z.number().nullable(),
  sources: z.array(sourceSchema),
  burning: z.array(burningSchema),
  running: z.number().nullable(),
  total: z.number().nullable(),
  samples: z.array(sampleSchema),
  warnings: z.array(z.string()),
});

export const rpcContract = defineRpcContract({
  scope_get: {
    input: z.object({ force: z.boolean().optional() }),
    output: z.object({ snapshot: snapshotSchema, config: configSchema }),
  },
  scope_set: {
    input: configPatchSchema,
    output: configSchema,
  },
});

const SAMPLES_KEY = "samples_v1";
const EXTRA_TOTAL_KEY = "extra_total_ref";
const CONFIG_CHANNEL = "scope:config";
const SNAPSHOT_CHANNEL = "scope:snapshot";
const SNAPSHOT_TTL_MS = 10_000;
const SAMPLE_MIN_INTERVAL_MS = 15_000;
const SAMPLE_RETENTION_MS = 6 * 3600_000;
const MAX_SAMPLES = 1500;

type RawValues = {
  enabled?: unknown;
  showOnMobile?: unknown;
  compactPanel?: unknown;
  lockPosition?: unknown;
  skin?: unknown;
  dock?: unknown;
  ghostSeconds?: unknown;
  alertHours?: unknown;
  criticalMinutes?: unknown;
};

function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function configFromValues(values: RawValues): ScopeConfig {
  const ghostRaw = numberOrNull(values.ghostSeconds);
  const alertRaw = numberOrNull(values.alertHours);
  const criticalRaw = numberOrNull(values.criticalMinutes);
  const dockRaw = values.dock;
  const dock =
    dockRaw === null || dockRaw === undefined || dockRaw === ""
      ? "top"
      : normalizeDock(dockRaw);
  return {
    enabled: values.enabled !== false,
    showOnMobile: values.showOnMobile !== false,
    compactPanel: values.compactPanel !== false,
    lockPosition: values.lockPosition === true,
    skin: normalizeSkin(values.skin),
    dock,
    ghostSeconds: ghostRaw !== null ? clamp(Math.round(ghostRaw), 0, 300) : 10,
    alertHours: alertRaw !== null ? clamp(alertRaw, 0.1, 48) : 2,
    criticalMinutes: criticalRaw !== null ? clamp(Math.round(criticalRaw), 1, 240) : 15,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function shortText(value: string | null | undefined, max = 140): string {
  const text = (value ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timeout ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

async function attempt<T>(
  label: string,
  warnings: string[],
  fallback: T,
  run: () => Promise<T>,
  ms = 3500,
): Promise<T> {
  try {
    return await withTimeout(run(), ms);
  } catch (error) {
    warnings.push(`${label}: ${shortText(errorMessage(error), 80)}`);
    return fallback;
  }
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

export default async function plugin(room: RoomPluginApi) {
  room.log.info("Credit Scope si è acceso");

  const settings = room.settings.define({
    enabled: {
      type: "boolean",
      label: "Overlay attivo",
      description: "Mostra Credit Scope sopra Cloudroom.",
      default: true,
    },
    showOnMobile: {
      type: "boolean",
      label: "Mostra sul telefono",
      description: "Mostra l'overlay anche su schermi stretti o touch.",
      default: true,
    },
    compactPanel: {
      type: "boolean",
      label: "Pannello compatto",
      description: "All'apertura nasconde sorgenti e thread caldi; si mostrano con il toggle Dettagli nel pannello.",
      default: true,
    },
    lockPosition: {
      type: "boolean",
      label: "Blocca posizione",
      description: "Impedisce di trascinare l'overlay.",
      default: false,
    },
    skin: {
      type: "select",
      label: "Skin",
      description: "Aspetto dell'overlay. Scope è quella predefinita.",
      options: [...SKIN_IDS],
      experimental_optionLabels: { scope: "Scope (oscilloscopio)", tank: "Serbatoio", sentinel: "Sentinella" },
      default: "scope",
    },
    dock: {
      type: "select",
      label: "Aggancio Sentinella",
      description: "Solo per la skin Sentinella: bordo alto, basso o posizione libera.",
      options: [...DOCK_IDS],
      experimental_optionLabels: { free: "Libero", top: "Alto", bottom: "Basso" },
      default: "top",
    },
    ghostSeconds: {
      type: "number",
      label: "Modalità fantasma Sentinella (secondi)",
      description: "Dopo N secondi senza hover la striscia scende al 55% di opacità. 0 = mai.",
      default: 10,
    },
    alertHours: {
      type: "number",
      label: "Soglia attenzione (ore)",
      description: "Se l'ETA di esaurimento scende sotto questa soglia, lo stato passa ad ambra.",
      default: 2,
    },
    criticalMinutes: {
      type: "number",
      label: "Soglia critica (minuti)",
      description: "Se l'ETA di esaurimento scende sotto questa soglia, lo stato passa a rosso.",
      default: 15,
    },
  });

  const getConfig = async (): Promise<ScopeConfig> => configFromValues(await settings.get());

  const applyConfig = async (patch: Partial<ScopeConfig>): Promise<ScopeConfig> => {
    const next = await settings.experimental_set(patch);
    return configFromValues(next);
  };

  let samples: ScopeSample[] = [];
  try {
    const stored = await room.storage.kv.get<unknown>(SAMPLES_KEY);
    if (Array.isArray(stored)) {
      samples = stored
        .map((item) => sampleSchema.safeParse(item))
        .filter((result): result is z.ZodSafeParseSuccess<ScopeSample> => result.success)
        .map((result) => result.data)
        .sort((a, b) => a.at - b.at)
        .slice(-MAX_SAMPLES);
    }
  } catch (error) {
    room.log.warn(`Campioni Credit Scope non caricati: ${errorMessage(error)}`);
  }

  let extraTotalRef: number | null = null;
  try {
    const stored = await room.storage.kv.get<unknown>(EXTRA_TOTAL_KEY);
    extraTotalRef = num(stored);
  } catch {
    extraTotalRef = null;
  }

  let samplesPersistChain: Promise<void> = Promise.resolve();
  const persistSamples = () => {
    samplesPersistChain = samplesPersistChain
      .then(() => room.storage.kv.set(SAMPLES_KEY, samples))
      .catch((error: unknown) => {
        room.log.warn(`Campioni Credit Scope non salvati: ${errorMessage(error)}`);
      });
    return samplesPersistChain;
  };

  const rememberExtraTotal = (value: number): void => {
    if (extraTotalRef !== null && value <= extraTotalRef) return;
    extraTotalRef = value;
    void room.storage.kv.set(EXTRA_TOTAL_KEY, value).catch((error: unknown) => {
      room.log.warn(`Riferimento extra non salvato: ${errorMessage(error)}`);
    });
  };

  let snapshotCache: { at: number; snapshot: ScopeSnapshot } | null = null;

  const collectSnapshot = async (force: boolean): Promise<ScopeSnapshot> => {
    const startedAt = Date.now();
    if (!force && snapshotCache && startedAt - snapshotCache.at < SNAPSHOT_TTL_MS) {
      return snapshotCache.snapshot;
    }

    const warnings: string[] = [];
    const [usageRes, statusRes, runningRes, totalRes] = await Promise.all([
      attempt("Crediti Cloud", warnings, null, () => room.sdk.cloudroom.usage(), 3500),
      attempt("Stato Cloud", warnings, null, () => room.sdk.cloudroom.status(), 3000),
      attempt("Thread attivi", warnings, null, () => room.sdk.threads.listRunning(), 2000),
      attempt("Conteggio thread", warnings, null, () => room.sdk.threads.count(), 2000),
    ]);

    const usageRaw = (usageRes ?? null) as unknown as Record<string, unknown> | null;
    const status = statusRes;
    const planUsage = status?.planUsage ?? null;

    const plan = str(usageRaw?.plan) ?? planUsage?.plan ?? status?.plan ?? null;
    const planUsed = num(usageRaw?.credits) ?? num(planUsage?.credits);
    const planLimit = num(usageRaw?.credits_limit) ?? num(planUsage?.creditsLimit);
    const extraCredits = num(usageRaw?.extra_credits) ?? num(planUsage?.extraCredits);
    const extraTotalRaw = num(usageRaw?.extra_credits_total) ?? num(planUsage?.extraCreditsTotal);
    const resetsAt = str(usageRaw?.resets_at) ?? str(planUsage?.resetsAt);
    const resetParsed = resetsAt ? Date.parse(resetsAt) : NaN;
    const resetAt = Number.isFinite(resetParsed) ? resetParsed : null;

    if (extraTotalRaw !== null) rememberExtraTotal(extraTotalRaw);
    if (extraCredits !== null) rememberExtraTotal(extraCredits);
    const extraTotal = extraTotalRaw ?? extraTotalRef;

    const planRemaining =
      planUsed !== null && planLimit !== null && planLimit > 0 ? Math.max(0, planLimit - planUsed) : null;
    const available =
      planRemaining !== null
        ? planRemaining + Math.max(0, extraCredits ?? 0)
        : extraCredits !== null
          ? Math.max(0, extraCredits)
          : null;
    const planUsedPercent =
      planUsed !== null && planLimit !== null && planLimit > 0
        ? clamp((planUsed / planLimit) * 100, 0, 100)
        : null;
    const extraRemainingPercent =
      extraCredits !== null && extraTotal !== null && extraTotal > 0
        ? clamp((extraCredits / extraTotal) * 100, 0, 100)
        : null;

    const history = parseHistory(usageRaw?.history);
    const avg7dPerHour = history.last7 !== null ? history.last7 / (7 * 24) : null;

    const running = Array.isArray(runningRes) ? runningRes.length : null;
    const total = num((totalRes as { total?: unknown } | null)?.total);

    const collectedAt = Date.now();
    const lastSample = samples[samples.length - 1];
    const hasData = planUsed !== null || extraCredits !== null;
    if (hasData && (!lastSample || collectedAt - lastSample.at >= SAMPLE_MIN_INTERVAL_MS)) {
      const cutoff = collectedAt - SAMPLE_RETENTION_MS;
      samples = [
        ...samples,
        {
          at: collectedAt,
          credits: planUsed,
          creditsLimit: planLimit,
          extraCredits,
          running,
          total,
        },
      ]
        .filter((sample) => sample.at >= cutoff)
        .slice(-MAX_SAMPLES)
        .sort((a, b) => a.at - b.at);
      void persistSamples();
    }

    const radar = buildCreditRadar(samples, available, collectedAt);
    const ratioToAvg =
      radar.burnPerHour !== null && avg7dPerHour !== null && avg7dPerHour > 0
        ? radar.burnPerHour / avg7dPerHour
        : null;

    const burning: BurningThread[] = Object.entries(status?.burning ?? {})
      .map(([threadId, entry]) => ({
        threadId,
        credits: num(entry?.credits) ?? 0,
        subagents: num(entry?.subagents) ?? 0,
      }))
      .filter((entry) => entry.credits > 0)
      .sort((a, b) => b.credits - a.credits)
      .slice(0, 6);

    const snapshot: ScopeSnapshot = {
      at: collectedAt,
      plan,
      planUsed,
      planLimit,
      planRemaining,
      planUsedPercent,
      extraCredits,
      extraTotal,
      extraRemainingPercent,
      available,
      resetsAt,
      resetAt,
      burnPerHour: radar.burnPerHour,
      etaHours: radar.etaHours,
      etaAt: radar.etaAt,
      trend: radar.trend,
      windowMinutes: radar.windowMinutes,
      sampleCount: radar.sampleCount,
      avg7dPerHour,
      ratioToAvg,
      last7: history.last7,
      idleBurn: history.idleBurn,
      sources: history.sources,
      burning,
      running,
      total,
      samples: radar.samples,
      warnings,
    };
    snapshotCache = { at: snapshot.at, snapshot };
    return snapshot;
  };

  settings.onChange((next) => {
    const config = configFromValues(next);
    room.realtime.publish(CONFIG_CHANNEL, config);
    void collectSnapshot(true)
      .then((snapshot) => room.realtime.publish(SNAPSHOT_CHANNEL, snapshot))
      .catch((error: unknown) => room.log.warn(`Refresh dopo impostazioni: ${errorMessage(error)}`));
  });

  room.rpc.register(rpcContract, {
    scope_get: async ({ force }) => ({
      snapshot: await collectSnapshot(Boolean(force)),
      config: await getConfig(),
    }),
    scope_set: (patch) => applyConfig(patch),
  });

  room.background.service("scope-sampler", {
    async start(signal) {
      const wait = (ms: number) =>
        new Promise<void>((resolveWait) => {
          if (signal.aborted) {
            resolveWait();
            return;
          }
          let timer: ReturnType<typeof setTimeout>;
          const onAbort = () => {
            clearTimeout(timer);
            resolveWait();
          };
          timer = setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolveWait();
          }, ms);
          signal.addEventListener("abort", onAbort, { once: true });
        });
      const tick = async () => {
        try {
          const snapshot = await collectSnapshot(true);
          room.realtime.publish(SNAPSHOT_CHANNEL, snapshot);
        } catch (error) {
          room.log.warn(`Campionamento Credit Scope: ${errorMessage(error)}`);
        }
      };
      await wait(600);
      await tick();
      while (!signal.aborted) {
        await wait(SAMPLE_MIN_INTERVAL_MS);
        if (signal.aborted) break;
        await tick();
      }
    },
  });

  const help = [
    "Credit Scope — overlay crediti Cloudroom",
    "",
    "Uso:",
    "  room-cli scope status [--json]",
    "  room-cli scope skin [scope|tank|sentinel]",
    "  room-cli scope dock [free|top|bottom]",
    "  room-cli scope ghost [secondi]",
    "  room-cli scope lock [on|off]",
    "  room-cli scope on|off",
    "",
    "Status: disponibili, piano, extra, burn orario, ETA di esaurimento, reset, sorgenti e thread caldi.",
  ].join("\n");

  room.cli.register({
    name: "scope",
    summary: "Credit Scope: crediti disponibili, burn orario, ETA di esaurimento e reset del piano",
    commands: [
      { name: "status", summary: "Stampa lo stato crediti", usage: "room-cli scope status [--json]" },
      { name: "skin", summary: "Leggi o imposta la skin dell'overlay", usage: "room-cli scope skin [scope|tank|sentinel]" },
      { name: "dock", summary: "Leggi o imposta l'aggancio della Sentinella", usage: "room-cli scope dock [free|top|bottom]" },
      { name: "ghost", summary: "Leggi o imposta la modalità fantasma della Sentinella", usage: "room-cli scope ghost [secondi]" },
      { name: "lock", summary: "Leggi o imposta il blocco posizione dell'overlay", usage: "room-cli scope lock [on|off]" },
      { name: "on", summary: "Accendi l'overlay", usage: "room-cli scope on" },
      { name: "off", summary: "Spegni l'overlay", usage: "room-cli scope off" },
    ],
    async run(argv) {
      const wantsJson = argv.includes("--json");
      const fail = (message: string) => ({
        exitCode: 1,
        ...(wantsJson
          ? { stdout: JSON.stringify({ ok: false, error: { code: "invalid_value", message } }, null, 2) }
          : {}),
        stderr: `${message}\n`,
      });
      const ok = (payload: unknown, text: string) => ({
        exitCode: 0,
        stdout: wantsJson ? JSON.stringify(payload, null, 2) : text,
      });
      try {
        const [subcommand, ...rest] = argv;
        if (!subcommand || subcommand === "help" || subcommand === "--help" || subcommand === "-h") {
          return { exitCode: 0, stdout: help };
        }
        if (subcommand === "status") {
          for (const token of rest) if (token !== "--json") return fail(`Opzione sconosciuta: ${token}`);
          const snapshot = await collectSnapshot(true);
          return ok(snapshot, formatReport(snapshot));
        }
        if (subcommand === "skin") {
          if (rest.length === 0) {
            const config = await getConfig();
            return ok(config, `skin: ${config.skin}`);
          }
          const raw = rest[0] ?? "";
          if (!(SKIN_IDS as readonly string[]).includes(raw)) return fail(`Skin sconosciuta: ${raw}`);
          const config = await applyConfig({ skin: normalizeSkin(raw) });
          room.realtime.publish(CONFIG_CHANNEL, config);
          return ok(config, `skin: ${config.skin}`);
        }
        if (subcommand === "dock") {
          if (rest.length === 0) {
            const config = await getConfig();
            return ok(config, `dock: ${config.dock}`);
          }
          const raw = rest[0] ?? "";
          if (!(DOCK_IDS as readonly string[]).includes(raw)) return fail(`Aggancio sconosciuto: ${raw}`);
          const config = await applyConfig({ dock: normalizeDock(raw) });
          room.realtime.publish(CONFIG_CHANNEL, config);
          return ok(config, `dock: ${config.dock}`);
        }
        if (subcommand === "ghost") {
          if (rest.length === 0) {
            const config = await getConfig();
            return ok(config, `ghost: ${config.ghostSeconds}s`);
          }
          const parsed = Number(rest[0]);
          if (!Number.isFinite(parsed) || parsed < 0 || parsed > 300) return fail("Secondi non validi (0-300)");
          const config = await applyConfig({ ghostSeconds: clamp(Math.round(parsed), 0, 300) });
          room.realtime.publish(CONFIG_CHANNEL, config);
          return ok(config, `ghost: ${config.ghostSeconds}s`);
        }
        if (subcommand === "lock") {
          if (rest.length === 0) {
            const config = await getConfig();
            return ok(config, `posizione: ${config.lockPosition ? "bloccata" : "libera"}`);
          }
          const raw = (rest[0] ?? "").toLowerCase();
          if (!["on", "off", "true", "false", "1", "0"].includes(raw)) return fail("Uso: room-cli scope lock [on|off]");
          const locked = raw === "on" || raw === "true" || raw === "1";
          const config = await applyConfig({ lockPosition: locked });
          room.realtime.publish(CONFIG_CHANNEL, config);
          return ok(config, `posizione ${locked ? "bloccata" : "sbloccata"}`);
        }
        if (subcommand === "on" || subcommand === "off") {
          const config = await applyConfig({ enabled: subcommand === "on" });
          room.realtime.publish(CONFIG_CHANNEL, config);
          return ok(config, `overlay: ${config.enabled ? "on" : "off"}`);
        }
        return fail(`Sottocomando sconosciuto: ${subcommand}. Prova: room-cli scope help`);
      } catch (error) {
        return fail(errorMessage(error));
      }
    },
  });

  room.onDispose(() => {
    room.log.info("Credit Scope in standby");
  });
}
