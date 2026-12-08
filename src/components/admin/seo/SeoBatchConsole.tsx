"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";

interface SeoBatchConsoleProps {
  autoPipelineStatus: {
    activeTopicId?: string;
    queuePos?: number;
    queueTotal?: number;
    doneCount?: number;
    failedCount?: number;
    startedAtMs?: number;
    keyword: string;
    step: number;
    stepLabel: string;
  } | null;
  serverJob: any;
  isBatchJobActive: boolean;
  serverDisconnected: boolean;
  onPauseBatch: () => void;
  onResumeBatch: () => void;
  onCancelBatch: (clearRemainingQueue?: boolean) => void;
  onClearBatchConsole: () => void;
}

export const SeoBatchConsole: React.FC<SeoBatchConsoleProps> = ({
  autoPipelineStatus,
  serverJob,
  isBatchJobActive,
  serverDisconnected,
  onPauseBatch,
  onResumeBatch,
  onCancelBatch,
  onClearBatchConsole,
}) => {
  const showSingle = Boolean(autoPipelineStatus && !isBatchJobActive);
  const showServer = Boolean(
    serverJob && (serverJob.status !== "IDLE" || (Array.isArray(serverJob.logs) && serverJob.logs.length > 0))
  );

  if (!showSingle && !showServer) return null;

  return (
    <div className="space-y-3">
      {showSingle && autoPipelineStatus && (() => {
        const total = Math.max(1, autoPipelineStatus.queueTotal || 1);
        const done = autoPipelineStatus.doneCount || 0;
        const pct = Math.min(100, Math.round((done / total) * 100));
        return (
          <div className="p-3.5 rounded-2xl bg-cyan-50 border border-cyan-300 space-y-2 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-cyan-900 font-semibold min-w-0">
                <Loader2 className="w-4 h-4 animate-spin text-cyan-800 shrink-0" />
                <span className="truncate">
                  [{done}/{total} • {pct}%] &ldquo;{autoPipelineStatus.keyword}&rdquo;
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-100 text-cyan-900 font-mono font-bold">
                Step {autoPipelineStatus.step}/4: {autoPipelineStatus.stepLabel}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-white overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                style={{ width: `${Math.max(10, pct)}%` }}
              />
            </div>
          </div>
        );
      })()}

      {showServer && serverJob && (() => {
        const total = Math.max(1, serverJob.totalTargets || 1);
        const processed = (serverJob.doneCount || 0) + (serverJob.failedCount || 0);
        const pct = serverJob.pctComplete ?? Math.min(100, Math.round((processed / total) * 100));
        const remaining = Math.max(0, total - processed);
        const etaLabel =
          serverJob.etaSec > 0
            ? serverJob.etaSec >= 60
              ? `${Math.floor(serverJob.etaSec / 60)}m ${serverJob.etaSec % 60}s`
              : `${serverJob.etaSec}s`
            : serverJob.status === "RUNNING"
            ? "calc..."
            : "0s";
        const topStep = serverJob.activeWorkers?.[0]?.currentStep || (serverJob.status === "COMPLETED" ? 4 : 0);
        const stepsDef = [
          { num: 1, title: "Tailor Blueprint" },
          { num: 2, title: "AI Humanize & Strip Tells" },
          { num: 3, title: "Quality & Gate A Audit" },
          { num: 4, title: "Push Live + Sync OCI" },
        ];
        const lc = serverJob.lastCompleted;

        return (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-300 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold font-mono inline-flex items-center gap-1.5 ${
                    serverDisconnected
                      ? "bg-red-600 text-white"
                      : serverJob.status === "RUNNING"
                      ? "bg-emerald-600 text-white"
                      : serverJob.status === "PAUSING" || serverJob.status === "PAUSED"
                      ? "bg-amber-500 text-slate-950"
                      : serverJob.status === "CANCELLING" || serverJob.status === "CANCELLED"
                      ? "bg-rose-600 text-white"
                      : serverJob.status === "COMPLETED"
                      ? "bg-cyan-600 text-white"
                      : "bg-slate-600 text-white"
                  }`}
                >
                  {(serverJob.status === "RUNNING" ||
                    serverJob.status === "PAUSING" ||
                    serverJob.status === "CANCELLING" ||
                    serverDisconnected) && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>
                    {serverDisconnected
                      ? "SERVER DOWN (RECONNECTING)"
                      : `${serverJob.status} (${serverJob.workerCount || 1}x BG)`}
                  </span>
                </span>
                <span className="font-mono font-black text-slate-900 text-sm">
                  {pct}% ({serverJob.doneCount || 0}/{total} Live
                  {serverJob.failedCount > 0 ? ` • ${serverJob.failedCount} Failed` : ""})
                </span>
                <span className="text-[11px] text-slate-600 font-mono">
                  Remaining: {remaining}
                  {serverJob.ratePerMin > 0 ? ` • ${serverJob.ratePerMin}/min • ETA ${etaLabel}` : ""}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                  Disk Checkpoint + Safe Tab/Reload
                </span>
                {isBatchJobActive && (
                  <>
                    <button
                      type="button"
                      onClick={onPauseBatch}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-extrabold"
                    >
                      Pause
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelBatch(false)}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-extrabold"
                    >
                      Cancel
                    </button>
                  </>
                )}
                {serverJob.status === "PAUSED" && (
                  <>
                    <button
                      type="button"
                      onClick={onResumeBatch}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-extrabold"
                    >
                      Resume Remaining
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelBatch(false)}
                      className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[10px] font-extrabold"
                    >
                      Cancel Job
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelBatch(true)}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-800 text-[10px] font-bold"
                    >
                      Cancel &amp; Clear Queued
                    </button>
                  </>
                )}
                {!isBatchJobActive && (
                  <button
                    type="button"
                    onClick={onClearBatchConsole}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[10px] font-bold text-slate-700"
                  >
                    Clear Console
                  </button>
                )}
              </div>
            </div>

            {serverDisconnected && (
              <div className="p-2.5 rounded-xl bg-red-50 border border-red-300 text-red-900 text-[11px] font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                <span>
                  Local server unreachable / restarting — queue checkpoint is saved on disk (logs/seo-batch-state.json). Auto-reconnecting every 2s...
                </span>
              </div>
            )}

            {!serverDisconnected && serverJob.pausedReason && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{serverJob.pausedReason}</span>
              </div>
            )}

            <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {stepsDef.map((st) => {
                const isDoneStep = serverJob.status === "COMPLETED" || topStep > st.num;
                const isActiveStep = serverJob.status === "RUNNING" && topStep === st.num;
                return (
                  <div
                    key={st.num}
                    className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-bold flex items-center gap-1.5 ${
                      isDoneStep
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : isActiveStep
                        ? "bg-cyan-50 border-cyan-400 text-cyan-900"
                        : "bg-white border-slate-200 text-slate-500"
                    }`}
                  >
                    {isActiveStep ? (
                      <Loader2 className="w-3 h-3 animate-spin text-cyan-700 shrink-0" />
                    ) : isDoneStep ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-700 shrink-0" />
                    ) : (
                      <span className="w-3 h-3 rounded-full border border-slate-300 inline-block shrink-0" />
                    )}
                    <span className="truncate">{st.num}. {st.title}</span>
                  </div>
                );
              })}
            </div>

            {Array.isArray(serverJob.activeWorkers) && serverJob.activeWorkers.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                {serverJob.activeWorkers.map((w: any) => (
                  <div key={w.workerId} className="p-2.5 rounded-xl bg-white border border-cyan-200 space-y-1 text-[10px]">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono font-bold text-cyan-800">
                        Worker #{w.workerId} ({w.targetGeo})
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-900 font-bold">
                        Step {w.currentStep}/4
                      </span>
                    </div>
                    <div className="font-semibold text-slate-900 truncate">{w.keyword}</div>
                    <div className="text-slate-600 truncate">{w.stepDetails || w.stepLabel}</div>
                  </div>
                ))}
              </div>
            )}

            {lc && (
              <div className="p-2.5 rounded-xl bg-white border border-emerald-200 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="font-bold text-emerald-800 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Last Verified Guide: /guides/{lc.slug}</span>
                  </span>
                  <span className="font-mono font-bold text-slate-800">
                    {lc.wordCount?.toLocaleString()}w • Grade {lc.grade} {lc.pct}% • Score {lc.scoreTotal}/100 • {lc.faqsCount} FAQs
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  {[
                    `Contractions: ${lc.contractionsDetail}`,
                    `Transitions: ${lc.transitionsDetail}`,
                    lc.underscoresDetail,
                    lc.aiTellsDetail,
                    `Passive: ${lc.passiveDetail}`,
                    lc.reviewerDetail,
                  ].map((badge, bi) => (
                    <span
                      key={bi}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800"
                    >
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {Array.isArray(serverJob.logs) && serverJob.logs.length > 0 && (
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 max-h-48 overflow-y-auto font-mono text-[10px] space-y-1">
                {serverJob.logs.map((ev: any) => (
                  <div key={ev.id} className="flex items-start gap-2 leading-relaxed">
                    <span className="text-slate-400 shrink-0">[{ev.ts}]</span>
                    <span
                      className={`px-1.5 rounded font-bold shrink-0 ${
                        ev.level === "LIVE"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : ev.level === "PASS"
                          ? "bg-cyan-500/20 text-cyan-300"
                          : ev.level === "FAIL"
                          ? "bg-red-500/20 text-red-300"
                          : ev.level === "WARN"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {ev.level}
                    </span>
                    <span className="text-slate-200 break-words">{ev.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
