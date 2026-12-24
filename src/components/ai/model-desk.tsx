/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, CheckCircle2, ChevronDown, Eye, EyeOff, KeyRound, LoaderCircle, Monitor, Server, Unplug } from "lucide-react";
import { getJSON, messageOf } from "@/lib/artwork-client";
import { contextLabel, isLocal, rateSummary, providerNames, DEFAULT_OLLAMA, type Catalogue, type ModelProvider, type WritingModel, type WritingSettings } from "@/lib/ai/models";
import { ollamaOrigin } from "@/lib/ai/ollama";
import { useWriting, type ModelStatus, type ListState } from "./context";
import { Light } from "./status";
import { ModelList } from "./model-list";
import { ModelMark } from "./mark";

export function ModelDesk({ onClose }: { onClose?: () => void }) {
  const studio = useWriting();
  return <div className={`writer-desk${onClose ? " writer-compact" : ""}`}>
    <div className="writer-masthead">
      <div>
        <h1 className="display">AI Models<span>.</span></h1>
        <p>Choose a writer for story drafts, page edits and social captions.</p>
      </div>
      <img src="/plates/writing-desk.webp" alt="" className="writer-engraving" />
    </div>
    {studio.settings && studio.error && <div className="writer-warning" role="alert">{studio.error} <button type="button" className="writer-text-link" onClick={studio.retry}>Retry connection</button></div>}
    {studio.settings ? <Workspace settings={studio.settings} onClose={onClose} /> :
      <div className="writer-empty"><p role="status">{studio.error || "Loading writing settings…"}</p>
        {studio.error && <button type="button" className="art-button" onClick={studio.retry}>Retry</button>}
      </div>}
  </div>;
}

function Workspace({ settings, onClose }: { settings: WritingSettings; onClose?: () => void }) {
  const studio = useWriting();
  const { active, load, device, lists, saving } = studio;
  const [provider, setProvider] = useState<ModelProvider>(active.provider === "manual" ? "openrouter" : active.provider);
  const [address, setAddress] = useState(device?.origin || DEFAULT_OLLAMA);
  const [localTab, setLocalTab] = useState<"ollama" | "device">(active.provider === "ollama" ? "ollama" : "device");
  const [picks, setPicks] = useState<Partial<Record<ModelProvider, string>>>({});
  const [key, setKey] = useState("");
  const [reveal, setReveal] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [preview, setPreview] = useState<Catalogue>();
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState("");
  const [notice, setNotice] = useState("");
  const connection = useRef<HTMLElement>(null);
  const browser = useRef<HTMLDivElement>(null);
  const local = isLocal(provider);
  const open = provider === "openrouter";
  const machine = provider === "device";
  const source = open ? settings.openrouter.keySource : provider === "custom" ? settings.custom.keySource : "none";
  const previous = machine ? device?.model || "" : settings[provider].model;
  const hasKey = !!key.trim() || source !== "none";
  const raw = lists[provider];
  const addressChanged = machine && !!raw && raw.origin !== address.trim().replace(/\/+$/, "");
  const list: ListState = preview && open ? { data: preview, loading: checking } : { ...raw, loading: checking || raw?.loading };
  const items = list.data?.models ?? [];
  const preferred = open ? items.find((m) => m.id === "openrouter/free") ?? items.find((m) => m.tier === "free") : items[0];
  const selectedId = picks[provider] ?? (previous || preferred?.id || "");
  const selection = items.find((m) => m.id === selectedId);
  const current = active.provider === provider && active.model === selectedId && !key.trim() && (!machine || device?.origin === address);
  const notFree = open && selection && selection.tier !== "free";
  const locked = saving || checking;
  const loaded = !!list.data && !list.data.cached && !list.loading;
  const ready = !!selection && loaded && !locked && !addressChanged;
  const needsKey = open && !hasKey;
  const blocking = needsKey && !!(settings.configured || device);
  const status: ModelStatus = saving || checking || list.loading ? "checking" : failure || list.error || list.data?.cached ? "unavailable" : current ? active.status : "off";

  // Localhost is touched only after selecting Ollama or restoring a choice
  // explicitly made in this browser. Do not probe the address on every keypress.
  useEffect(() => {
    void load(provider, provider === "device" ? device?.origin || DEFAULT_OLLAMA : undefined);
  }, [provider, load, device?.origin]);

  function reset() { setFailure(""); setNotice(""); setConfirm(false); }
  function switchTo(next: ModelProvider) {
    if (provider === next) return;
    reset(); setKey(""); setReveal(false); setPreview(undefined);
    if (next === "device" || next === "ollama") setLocalTab(next);
    if (next === "device") setAddress(device?.origin || DEFAULT_OLLAMA);
    setProvider(next);
  }
  function choose(item: WritingModel) {
    reset(); setPicks((v) => ({ ...v, [provider]: item.id }));
    if (window.matchMedia("(max-width: 800px)").matches) {
      connection.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }
  async function refresh() {
    if (locked) return;
    reset();
    if (open && key.trim()) {
      setChecking(true);
      try {
        const data = await getJSON<Catalogue>("/api/ai/models", {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider, apiKey: key.trim() }),
        });
        setPreview(data); setNotice("Key verified. Save & sync to use it in the studio.");
      } catch (e) { setPreview(undefined); setFailure(messageOf(e)); }
      finally { setChecking(false); }
    } else {
      try {
        const origin = machine ? ollamaOrigin(address) : undefined;
        if (origin) setAddress(origin);
        await load(provider, origin, true);
      } catch (e) { setFailure(messageOf(e)); }
    }
  }
  async function apply() {
    if (!ready || blocking) return;
    reset();
    try {
      if (machine) {
        await studio.connectDevice({ origin: address, model: selectedId });
        setNotice("Synced on this computer. Writing requests will use your installed model.");
      } else {
        const result = await studio.save({ provider, model: selectedId, apiKey: key.trim() || undefined, freeOnly: selection?.tier === "free" });
        setNotice(result.ai.configured ? "Model synced. The studio will use it for writing requests." : "Selection saved. Add a key to enable AI writing.");
      }
      setKey(""); setReveal(false); setPreview(undefined);
    } catch (e) {
      setFailure(messageOf(e));
      if (current) studio.markFailure(active, messageOf(e));
    }
  }
  async function removeKey() {
    if (provider !== "openrouter" && provider !== "custom") return;
    reset();
    try {
      const result = await studio.save({ provider, clearKey: true });
      setKey(""); setReveal(false); setPreview(undefined);
      setNotice(result.ai[provider].keySource === "environment" ? "Stored key removed. The server environment key is now in use." : "Stored key removed.");
    } catch (e) { setFailure(messageOf(e)); }
  }
  async function disconnect() {
    reset();
    try {
      if (device) {
        studio.releaseDevice();
        setNotice(settings.configured ? `This computer now uses the studio default: ${settings.model}.` : "Local model disconnected. Drafting without AI.");
      } else {
        await studio.save({ provider: "manual" });
        setNotice("Writing without AI. You can sync a model again at any time.");
      }
    } catch (e) { setFailure(messageOf(e)); }
  }

  return <div className="writer-layout">
    <section className="writer-connection" ref={connection} aria-label="Writing connection">
      <div className="writer-block-heading">
        <h2 className="display">Connection</h2>
        <Light status={status} label={status === "off" && active.provider !== "manual" ? "Not active" : undefined} />
      </div>
      <div className="writer-section">
        <div className="writer-label">Provider</div>
        <div className="writer-providers" role="group" aria-label="Writing provider">
          <button type="button" aria-pressed={open} disabled={locked} onClick={() => switchTo("openrouter")}><ModelMark owner="openrouter" size={22} /> OpenRouter</button>
          <button type="button" aria-pressed={local} disabled={locked} onClick={() => switchTo(localTab)}><ModelMark owner="ollama" size={23} /> Ollama</button>
          {!!settings.custom.baseUrl && <button type="button" aria-pressed={provider === "custom"} disabled={locked} onClick={() => switchTo("custom")}>Custom</button>}
        </div>
      </div>
      {local ? <div className="writer-section">
        <div className="writer-label">Run Ollama on</div>
        <div className="writer-machines" role="group" aria-label="Ollama location">
          <button type="button" disabled={locked} aria-pressed={machine} onClick={() => switchTo("device")}><Monitor size={16} /> This computer</button>
          <button type="button" disabled={locked} aria-pressed={!machine} onClick={() => switchTo("ollama")}><Server size={15} /> Studio server</button>
        </div>
        {machine && <label className="writer-address"><span>Ollama address</span>
          <input aria-label="Ollama address" type="url" className="art-field" value={address} disabled={locked} spellCheck={false} onChange={(e) => { setAddress(e.target.value); reset(); }}
            onKeyDown={(e) => { if (e.key === "Enter") void refresh(); }} />
        </label>}
        <p className="writer-help">{machine ? "This browser connects directly to your local Ollama. No OpenRouter key required." : "Use the Ollama instance configured by the studio host. No API key required."}</p>
        {addressChanged && <button type="button" className="writer-text-link" onClick={refresh}>Connect to this address</button>}
        <LocalInstructions machine={machine} />
      </div> : <div className="writer-section">
        <div className="writer-label">
          <label htmlFor="writer-key">{open ? "OpenRouter API key" : "Provider API key"}</label>
          {open && <a href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer" className="writer-text-link">Get a key <ArrowUpRight size={13} /></a>}
        </div>
        <div className="writer-key">
          <KeyRound size={17} aria-hidden="true" />
          <input id="writer-key" type={reveal ? "text" : "password"} value={key} autoComplete="off" spellCheck={false}
            disabled={locked} autoCapitalize="off" maxLength={512}
            placeholder={source !== "none" ? "••••••••••••••••" : open ? "sk-or-v1-…" : "Optional API key"}
            onChange={(e) => { setKey(e.target.value); reset(); setPreview(undefined); }} />
          <button type="button" disabled={!key} onClick={() => setReveal(!reveal)} title={reveal ? "Hide key" : "Show new key"} aria-label={reveal ? "Hide key" : "Show new key"}>{reveal ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
        <div className="writer-key-note">
          <p className="writer-help">{key.trim() ? preview?.verified ? "Verified · Not saved yet" : "Save to verify and store this key on the server." :
            source === "environment" ? "Provided by the server environment." : source === "studio" ? "Stored on the studio server." : open ? "A key is required for both free and paid models." : `Using ${settings.custom.baseUrl}`}</p>
          {open && key.trim() && !preview && <button className="writer-text-link" type="button" disabled={locked} onClick={refresh}>Verify key</button>}
          {source === "studio" && !key.trim() && !confirm && <button className="writer-text-link" type="button" disabled={locked} onClick={() => setConfirm(true)}>Remove key</button>}
        </div>
        {key.trim() && <p className="writer-help writer-privacy">Anyone with access to this studio can use a saved key. Save it only on a private installation.</p>}
        {confirm && <div className="writer-warning">Remove this key from the studio?
          <div className="writer-key-note"><button type="button" className="writer-text-link" onClick={() => setConfirm(false)}>Cancel</button><button type="button" className="writer-text-link" disabled={saving} onClick={removeKey}>Yes, remove key</button></div>
        </div>}
      </div>}

      <div className="writer-selection">
        <div className="writer-label">Selected model
          <button type="button" className="writer-text-link jump-models" onClick={() => browser.current?.scrollIntoView({ block: "start", behavior: "instant" })}>Browse models <ArrowDown size={14}/></button>
        </div>
        {selection ? <>
          <div className="writer-pick">
            <ModelMark owner={selection.owner} size={29}/>
            <div><strong>{selection.name.replace(/^[^:]+:\s+/, "")}</strong><small>{selection.id}</small></div>
            {current && status === "synced" && <CheckCircle2 size={19} className="writer-check" />}
          </div>
          <div className="writer-pick-meta">
            <p>{rateSummary(selection)}</p>
            <p>{selection.context ? `${contextLabel(selection.context)} context · ` : ""}{selection.json ? "JSON output supported" : "Standard text output"}</p>
          </div>
        </> : <p className="writer-help">{list.loading ? "Checking model availability…" : selectedId ? `${selectedId} · Not available` : "Choose a model from the list."}</p>}
      </div>
      {failure && <p className="writer-warning" role="alert">{failure}</p>}
      {notice && <p className="writer-confirmation" role="status"><Check size={16} />{notice}</p>}
      {current && active.status === "unavailable" && !failure && !list.error && !list.data?.warning && selection && <p className="writer-warning" role="alert">{active.detail}</p>}
      <button type="button" className="art-button red writer-apply" disabled={!ready || blocking} onClick={apply}>
        {saving ? <><LoaderCircle size={16} className="animate-spin" />Saving…</> : needsKey ? "Save selection" : current && status === "synced" ? "Recheck connection" : "Save & sync"}
      </button>
      <p className="writer-help writer-tip">{blocking ? "Enter your key before switching to OpenRouter." : needsKey ? "Save a preference now, then add your key to start writing." :
        machine ? "Applies only to this browser. Drafts still save to the studio database." : notFree ? "Writing with this model uses OpenRouter credits. Syncing is free." :
        "Sync checks model access without sending any writing requests."}</p>
      {active.provider !== "manual" && <div className="writer-current">
        {!current && <p className="writer-help">{active.status === "synced" ? "Still active" : "Saved preference"}: {providerNames[active.provider]} · {active.model}</p>}
        <button type="button" className="writer-subtle" disabled={locked} onClick={disconnect}><Unplug size={14}/>{device ? "Use studio default" : "Turn off AI writing"}</button>
      </div>}
      {onClose && <button type="button" className="art-button writer-back" disabled={locked} onClick={onClose}>Return to writing</button>}
    </section>
    <div className="writer-list-area" ref={browser}>
      <ModelList key={provider} provider={provider} state={list} initial={previous} selected={selectedId} select={choose} refresh={refresh} locked={locked} />
    </div>
  </div>;
}

function LocalInstructions({ machine }: { machine: boolean }) {
  return <details className="writer-setup">
    <summary>Ollama setup <ChevronDown size={14}/></summary>
    <p>Start <a href="https://ollama.com/download" target="_blank" rel="noreferrer">Ollama</a> and install a chat model on {machine ? "this computer" : "the studio server"}. Try <code>ollama pull llama3.2</code> in a terminal, then refresh the list.</p>
    {machine ? <p>Allow local network access in your browser. If the origin is blocked, add <code>{typeof window === "undefined" ? "the studio origin" : window.location.origin}</code> to <code>OLLAMA_ORIGINS</code> and restart Ollama. Keep the service on loopback. If using an embedded preview, try the studio in its own tab.</p>
      : <p>The default address is <code>{DEFAULT_OLLAMA}</code> on the host. Set <code>OLLAMA_BASE_URL</code> in the server environment to use a different trusted instance.</p>}
  </details>;
}
