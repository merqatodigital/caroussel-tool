"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { getJSON, messageOf } from "@/lib/artwork-client";
import { DEFAULT_OLLAMA, modelId, type Catalogue, type DeviceChoice, type ModelProvider, type ModelReceipt, type ModelUpdate, type Provider, type WritingModel, type WritingSettings, type WriterTarget } from "@/lib/ai/models";
import { checkOllamaModel, ollamaCatalogue, ollamaOrigin } from "@/lib/ai/ollama";

const DEVICE_SETTING = "merqato:ollama:device:v1";
const RECHECK_MS = 10 * 60 * 1000;

export type ModelStatus = "checking" | "synced" | "key" | "off" | "unavailable";
export type Connection = WriterTarget & {
  status: ModelStatus;
  detail: string;
  info?: WritingModel;
  origin?: string;
};
export type ListState = { data?: Catalogue; loading?: boolean; error?: string; origin?: string };
type Lists = Partial<Record<ModelProvider, ListState>>;
type Profile = { settings: WritingSettings; device: DeviceChoice | null };
type AIState = {
  settings?: WritingSettings; device?: DeviceChoice | null; active: Connection;
  lists: Lists; error: string; saving: boolean;
  load: (provider: ModelProvider, origin?: string, force?: boolean) => Promise<void>;
  save: (update: ModelUpdate) => Promise<ModelReceipt>;
  connectDevice: (choice: DeviceChoice) => Promise<void>;
  releaseDevice: () => void;
  markFailure: (target: WriterTarget, detail: string) => void;
  retry: () => void;
};
const ModelContext = createContext<AIState | null>(null);

function storedDevice(): DeviceChoice | null {
  try {
    const item = JSON.parse(localStorage.getItem(DEVICE_SETTING) || "null");
    if (item && modelId(item.model)) return { origin: ollamaOrigin(item.origin), model: item.model };
  } catch { /* A malformed preference is never used as a URL. */ }
  return null;
}

export function currentWriter(profile: Profile | undefined, lists: Lists, error: string): Connection {
  const device = profile?.device;
  const provider: Provider = device ? "device" : profile?.settings.provider ?? "manual";
  const model = device?.model ?? profile?.settings.model ?? "";
  const base = { provider, model, origin: device?.origin };
  if (error) return { ...base, status: "unavailable", detail: error };
  if (!profile) return { ...base, status: "checking", detail: "Checking writing settings…" };
  if (provider === "manual" || !model) return { ...base, status: "off", detail: "No AI model connected. Draft from your notes or choose a model." };
  if (!device && !profile.settings.configured) return { ...base, status: "key", detail: "OpenRouter needs an API key, even for free models." };
  const list = lists[provider];
  if (!list || list.loading) return { ...base, status: "checking", detail: "Checking the saved model…" };
  const info = list.data?.models.find((m) => m.id === model);
  const issue = list.error || list.data?.warning;
  if (issue || !list.data?.verified || list.data.cached || (device && list.origin !== device.origin)) {
    return { ...base, info, status: "unavailable", detail: issue || "The model is not verified. Refresh the list." };
  }
  if (!info) return { ...base, status: "unavailable", detail: "Your saved model is no longer listed. Choose another model." };
  if (provider === "openrouter" && profile.settings.openrouter.freeOnly && info.tier !== "free") {
    return { ...base, status: "unavailable", detail: "The selected model is no longer free. Review pricing before continuing." };
  }
  return { ...base, status: "synced", detail: "Model synced", info };
}

export function WritingProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState("");
  const [lists, setLists] = useState<Lists>({});
  const [saving, setSaving] = useState(false);
  const requests = useRef<Partial<Record<ModelProvider, number>>>({});
  const ledger = useRef<Lists>({});
  const lastProfile = useRef<Profile | undefined>(undefined);
  const revision = useRef(0);

  const install = useCallback((p: Profile) => {
    lastProfile.current = p;
    setProfile(p); setError("");
  }, []);
  const show = useCallback((provider: ModelProvider, next: ListState) => {
    ledger.current = { ...ledger.current, [provider]: next };
    setLists(ledger.current);
  }, []);
  const bump = useCallback((provider: ModelProvider) => {
    const n = (requests.current[provider] ?? 0) + 1;
    requests.current[provider] = n;
    return n;
  }, []);

  const load = useCallback(async (provider: ModelProvider, origin?: string, force = false) => {
    const previous = ledger.current[provider];
    const url = provider === "device" ? origin ?? DEFAULT_OLLAMA : undefined;
    const same = previous && previous.origin === url;
    if (same && (previous.loading || (!force && previous.data && !previous.error && Date.now() - previous.data.checkedAt < RECHECK_MS))) return;
    const n = bump(provider);
    show(provider, { loading: true, data: same ? previous.data : undefined, origin: url });
    try {
      let data: Catalogue;
      if (provider === "device") {
        const local = ollamaOrigin(url!);
        data = await ollamaCatalogue(local);
        const saved = lastProfile.current?.device;
        if (saved?.origin === local && data.models.some((m) => m.id === saved.model)) {
          try { await checkOllamaModel(local, saved.model); }
          catch (e) { data = { ...data, verified: false, warning: messageOf(e) }; }
        }
      } else {
        data = await getJSON<Catalogue>(`/api/ai/models?provider=${provider}`);
      }
      if (requests.current[provider] === n) show(provider, { data, origin: url });
    } catch (e) {
      const stale = same && previous.data ? { ...previous.data, verified: false, cached: true } : undefined;
      if (requests.current[provider] === n) show(provider, { data: stale, error: messageOf(e), origin: url });
    }
  }, [bump, show]);

  const retry = useCallback(() => {
    const n = ++revision.current;
    getJSON<{ ai: WritingSettings }>("/api/settings").then(({ ai }) => {
      if (n !== revision.current) return;
      const device = storedDevice();
      const previous = lastProfile.current;
      const changed = !previous || JSON.stringify(previous.settings) !== JSON.stringify(ai) || JSON.stringify(previous.device) !== JSON.stringify(device);
      if (changed) install({ settings: ai, device }); else setError("");
      if (device) void load("device", device.origin, changed);
      else if (ai.configured && ai.provider !== "manual") void load(ai.provider, undefined, changed);
    }).catch((e) => { if (n === revision.current) setError(messageOf(e)); });
  }, [install, load]);

  useEffect(() => {
    retry();
    const check = () => { if (document.visibilityState === "visible") retry(); };
    const changed = (event: StorageEvent) => { if (event.key === DEVICE_SETTING) retry(); };
    const timer = setInterval(check, RECHECK_MS);
    window.addEventListener("focus", check);
    window.addEventListener("storage", changed);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      window.removeEventListener("storage", changed);
    };
  }, [retry]);

  const save = useCallback(async (update: ModelUpdate) => {
    ++revision.current; setSaving(true);
    try {
      const result = await getJSON<ModelReceipt>("/api/settings", {
        method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ai: update }),
      });
      ++revision.current;
      const device = update.clearKey ? lastProfile.current?.device ?? null : null;
      if (!device) { try { localStorage.removeItem(DEVICE_SETTING); } catch { /* no stored override */ } }
      const provider = update.provider;
      if (provider !== "manual") {
        bump(provider); show(provider, { data: result.catalogue });
      }
      install({ settings: result.ai, device });
      if (update.clearKey && update.provider !== "manual") void load(update.provider, undefined, true);
      return result;
    } finally { setSaving(false); }
  }, [bump, show, install, load]);

  const connectDevice = useCallback(async (choice: DeviceChoice) => {
    const settings = lastProfile.current?.settings;
    if (!settings) throw new Error("Wait for the studio settings to load.");
    const origin = ollamaOrigin(choice.origin);
    setSaving(true);
    try {
      const data = await ollamaCatalogue(origin);
      if (!data.models.some((m) => m.id === choice.model)) throw new Error("That model is no longer installed. Refresh the list.");
      await checkOllamaModel(origin, choice.model);
      const device = { model: choice.model, origin };
      try { localStorage.setItem(DEVICE_SETTING, JSON.stringify(device)); }
      catch { throw new Error("Browser storage is blocked. Open the studio in its own tab to save this local choice."); }
      ++revision.current; bump("device");
      show("device", { data, origin }); install({ settings, device });
    } finally { setSaving(false); }
  }, [bump, show, install]);

  const releaseDevice = useCallback(() => {
    localStorage.removeItem(DEVICE_SETTING);
    const settings = lastProfile.current?.settings;
    if (settings) {
      ++revision.current; install({ settings, device: null });
      if (settings.configured && settings.provider !== "manual") void load(settings.provider, undefined, true);
    }
  }, [install, load]);

  const markFailure = useCallback((target: WriterTarget, detail: string) => {
    const active = currentWriter(lastProfile.current, ledger.current, "");
    if (active.provider !== "manual" && active.provider === target.provider && active.model === target.model) {
      show(active.provider, { ...ledger.current[active.provider], error: detail });
    }
  }, [show]);

  return <ModelContext.Provider value={{ settings: profile?.settings, device: profile?.device, lists, error, saving,
    active: currentWriter(profile, lists, error), load, save, connectDevice, releaseDevice, markFailure, retry }}>
    {children}
  </ModelContext.Provider>;
}

export function useWriting() {
  const value = useContext(ModelContext);
  if (!value) throw new Error("WritingProvider is missing.");
  return value;
}
