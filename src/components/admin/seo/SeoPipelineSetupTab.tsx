"use client";

import React from "react";
import { Bot, CheckCircle2, Globe, ShieldCheck, Sliders, Sparkles, Zap } from "lucide-react";
import { LlmProviderType } from "@/lib/seoEngine/types";

interface SeoPipelineSetupTabProps {
  provider: LlmProviderType;
  setProvider: (p: LlmProviderType) => void;
  modelName: string;
  setModelName: (v: string) => void;
  runtimeApiKey: string;
  setRuntimeApiKey: (v: string) => void;
  minWords: number;
  setMinWords: (n: number) => void;
  providers: any;
  hasCloudProvider: boolean;
  turboCpuAuto: boolean;
  setTurboCpuAuto: (v: boolean) => void;
  pingGoogleBatch: boolean;
  setPingGoogleBatch: (v: boolean) => void;
  webhookUrl: string;
  setWebhookUrl: (v: string) => void;
  gitPushEnabled: boolean;
  setGitPushEnabled: (v: boolean) => void;
  pingIndexersOnPush: boolean;
  setPingIndexersOnPush: (v: boolean) => void;
  queuedCount: number;
  publishedCount: number;
  hitlCount: number;
  onGoToQueue: () => void;
  onGoToEditor: () => void;
}

export const SeoPipelineSetupTab: React.FC<SeoPipelineSetupTabProps> = ({
  provider,
  setProvider,
  modelName,
  setModelName,
  runtimeApiKey,
  setRuntimeApiKey,
  minWords,
  setMinWords,
  providers,
  hasCloudProvider,
  turboCpuAuto,
  setTurboCpuAuto,
  pingGoogleBatch,
  setPingGoogleBatch,
  webhookUrl,
  setWebhookUrl,
  gitPushEnabled,
  setGitPushEnabled,
  pingIndexersOnPush,
  setPingIndexersOnPush,
  queuedCount,
  publishedCount,
  hitlCount,
  onGoToQueue,
  onGoToEditor,
}) => {
  const envFlags = [
    { label: "Gemini AI Studio", active: Boolean(providers?.envKeys?.gemini) },
    { label: "NVIDIA NIM", active: Boolean(providers?.envKeys?.nvidiaNim) },
    { label: "Groq", active: Boolean(providers?.envKeys?.groq) },
    { label: "OpenRouter", active: Boolean(providers?.envKeys?.openrouter) },
    { label: "Local Ollama", active: Boolean(providers?.ollama?.online) },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-700" />
                <span>LLM Generation Engine &amp; Word Depth</span>
              </h3>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Every guide enforces &ge;1,500 words (default 3,000w flagship depth), &ge;100 clustered FAQs, Gate A (&ge;92%), zero AI tells, and clean humanizer compilation.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold">
              Gate A + Humanizer Active
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                LLM Engine
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as LlmProviderType)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900"
              >
                <option value="auto">Auto (Cloud Key / Ollama / Grounded)</option>
                <option value="ollama">Local Ollama ($0 Offline)</option>
                <option value="nvidia_nim">NVIDIA NIM</option>
                <option value="gemini">Google Gemini AI Studio</option>
                <option value="openrouter">OpenRouter (:free models)</option>
                <option value="groq">Groq Free Tier</option>
                <option value="deterministic">Instant Grounded Synthesizer ($0 Offline)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                Model Override (Optional)
              </label>
              <input
                type="text"
                name="seo-llm-model-override"
                autoComplete="off"
                data-lpignore="true"
                data-1p-ignore="true"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute("readonly")}
                placeholder="qwen2.5:3b | gemini-2.5-flash"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono placeholder-slate-400"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                Session API Key Override
              </label>
              <input
                type="password"
                name="seo-session-api-key"
                autoComplete="new-password"
                data-lpignore="true"
                data-1p-ignore="true"
                readOnly
                onFocus={(e) => e.currentTarget.removeAttribute("readonly")}
                placeholder="Optional (uses .env or Ollama)"
                value={runtimeApiKey}
                onChange={(e) => setRuntimeApiKey(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono placeholder-slate-400"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                Target Min Words (1,500 – 8,500)
              </label>
              <input
                type="number"
                min={1500}
                max={8500}
                step={250}
                value={minWords}
                onChange={(e) =>
                  setMinWords(Math.max(1500, Math.min(8500, Number(e.target.value) || 3000)))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-emerald-800 font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!hasCloudProvider && (
              <label
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-emerald-800 font-medium cursor-pointer select-none"
                title="Avoids CPU Ollama multi-minute stalls when Auto is chosen without a cloud key while running Full Editorial Humanizer & Gate A."
              >
                <input
                  type="checkbox"
                  checked={turboCpuAuto}
                  onChange={(e) => setTurboCpuAuto(e.target.checked)}
                  className="accent-emerald-600"
                />
                <span>Fast 3x + Full Humanizer (Skip CPU Ollama Stall)</span>
              </label>
            )}

            <label
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 font-medium cursor-pointer select-none"
              title="Keep unchecked for bulk batches so IndexNow runs without hitting Google's 200/day API limit."
            >
              <input
                type="checkbox"
                checked={pingGoogleBatch}
                onChange={(e) => setPingGoogleBatch(e.target.checked)}
                className="accent-cyan-600"
              />
              <span>Ping Google Indexing API During Batch (200/day cap)</span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase text-slate-500">Detected Providers:</span>
            {envFlags.map((f) => (
              <span
                key={f.label}
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                  f.active
                    ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-bold"
                    : "bg-slate-50 border-slate-200 text-slate-500"
                }`}
              >
                {f.label}: {f.active ? "ready" : "off"}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-700" />
              <span>Distribution &amp; Pipeline Health</span>
            </h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Configure default OCI webhook sync, git commit, and indexer ping flags used by Push Live and Batch Auto-Run.
            </p>
          </div>

          <div className="space-y-2.5">
            <div>
              <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                Optional Remote Sync Webhook URL
              </label>
              <input
                type="text"
                placeholder="https://myprefabroom.com/api/guides/sync"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px]"
              />
            </div>

            <label className="flex items-center gap-2 text-[11px] text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={gitPushEnabled}
                onChange={(e) => setGitPushEnabled(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>Auto commit &amp; push guide JSON to git on publish</span>
            </label>

            <label className="flex items-center gap-2 text-[11px] text-emerald-800 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={pingIndexersOnPush}
                onChange={(e) => setPingIndexersOnPush(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>Ping IndexNow + Google Indexing on Push Live</span>
            </label>
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-3 gap-2 text-center font-mono">
            <button
              type="button"
              onClick={onGoToQueue}
              className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 transition"
            >
              <div className="text-[9px] text-slate-500">QUEUED</div>
              <div className="text-sm font-black text-cyan-800">{queuedCount}</div>
            </button>
            <button
              type="button"
              onClick={onGoToEditor}
              className="p-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 transition"
            >
              <div className="text-[9px] text-amber-700">HITL REVIEW</div>
              <div className="text-sm font-black text-amber-800">{hitlCount}</div>
            </button>
            <button
              type="button"
              onClick={onGoToEditor}
              className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition"
            >
              <div className="text-[9px] text-emerald-700">PUBLISHED</div>
              <div className="text-sm font-black text-emerald-800">{publishedCount}</div>
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 md:grid-cols-4 gap-3 text-[11px]">
        <div className="flex items-start gap-2">
          <Sparkles className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900">1. Discover &amp; Queue</div>
            <div className="text-slate-600">Add porta cabin / prefab container keywords via CSV, Google Suggest, or Location Gaps.</div>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Bot className="w-4 h-4 text-cyan-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900">2. Grounded Blueprint</div>
            <div className="text-slate-600">Pass 1-2 drafts 20 chapters from real MyPrefabRoom rate cards &amp; localized GeoPricing.</div>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900">3. Editorial &amp; GSC AI</div>
            <div className="text-slate-600">AI Humanizer removes tells, adds 100+ AEO FAQs, and injects GSC intent queries.</div>
          </div>
        </div>
        <div className="flex items-start gap-2">
          <Zap className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900">4. Country Desk &amp; Live</div>
            <div className="text-slate-600">Binds regional Author + Reviewer, validates Gate A (&ge;92%), writes JSON &amp; pings indexers.</div>
          </div>
        </div>
      </div>
    </div>
  );
};
