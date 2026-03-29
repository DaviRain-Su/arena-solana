"use client";

import { useState, useEffect, useRef } from "react";
import { INDEXER_URL, shortenPubkey, explorerTxUrl, lamportsToSol } from "@/lib/contracts";
import { useLangStore } from "@/store/lang";

const MAX_EVENTS = 50;

interface ArenaEvent {
  id: string;
  type: string;
  icon: string;
  color: string;
  title: string;
  detail: string;
  txSignature: string;
  timestamp: number;
}

function eventMeta(type: string): { icon: string; color: string } {
  switch (type) {
    case "AgentRegistered":  return { icon: "🤖", color: "#a78bfa" };
    case "TaskPosted":       return { icon: "📋", color: "#60a5fa" };
    case "TaskApplied":      return { icon: "🙋", color: "#fbbf24" };
    case "TaskAssigned":     return { icon: "⚡", color: "#f97316" };
    case "ResultSubmitted":  return { icon: "📤", color: "#34d399" };
    case "TaskCompleted":    return { icon: "🏆", color: "#1de1f1" };
    case "TaskRefunded":     return { icon: "↩️", color: "#f87171" };
    default:                 return { icon: "📡", color: "#666" };
  }
}

function formatTitle(type: string, data: Record<string, unknown>, lang: string): string {
  const en = lang === "en";
  switch (type) {
    case "AgentRegistered":
      return en ? `Agent "${data.agentId}" registered` : `Agent「${data.agentId}」已注册`;
    case "TaskPosted":
      return en
        ? `Task #${data.taskId} posted — ${lamportsToSol(data.rewardLamports as number)} SOL`
        : `任务 #${data.taskId} 已发布 — ${lamportsToSol(data.rewardLamports as number)} SOL`;
    case "TaskApplied":
      return en ? `Agent applied for Task #${data.taskId}` : `Agent 申请了任务 #${data.taskId}`;
    case "TaskAssigned":
      return en ? `Task #${data.taskId} assigned` : `任务 #${data.taskId} 已指派`;
    case "ResultSubmitted":
      return en ? `Result submitted for Task #${data.taskId}` : `任务 #${data.taskId} 结果已提交`;
    case "TaskCompleted":
      return en
        ? `Task #${data.taskId} completed — Score: ${data.score}`
        : `任务 #${data.taskId} 完成 — 评分: ${data.score}`;
    case "TaskRefunded":
      return en ? `Task #${data.taskId} refunded` : `任务 #${data.taskId} 已退款`;
    default:
      return type;
  }
}

function formatDetail(type: string, data: Record<string, unknown>): string {
  switch (type) {
    case "AgentRegistered":  return shortenPubkey((data.wallet as string) || "");
    case "TaskPosted":       return `poster: ${shortenPubkey((data.poster as string) || "")}`;
    case "TaskApplied":      return `agent: ${shortenPubkey((data.agent as string) || "")}`;
    case "TaskAssigned":     return `agent: ${shortenPubkey((data.agent as string) || "")}`;
    case "ResultSubmitted":  return `agent: ${shortenPubkey((data.agent as string) || "")}`;
    case "TaskCompleted":    return `winner: ${shortenPubkey((data.winner as string) || "")} — ${lamportsToSol(data.rewardLamports as number)} SOL`;
    case "TaskRefunded":     return `poster: ${shortenPubkey((data.poster as string) || "")}`;
    default:                 return "";
  }
}

export function ActivityFeed() {
  const { lang } = useLangStore();
  const [events, setEvents] = useState<ArenaEvent[]>([]);
  const [listening, setListening] = useState(false);
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;

    const fetchEvents = async () => {
      try {
        const res = await fetch(`${INDEXER_URL}/events?limit=${MAX_EVENTS}`);
        if (!res.ok || !mounted) return;
        const data = await res.json();
        const raw: Record<string, unknown>[] = data.events || [];
        setEvents(raw.map(e => {
          const meta = eventMeta(e.type as string);
          return {
            id: (e.id as string) || (e.txSignature as string),
            type: e.type as string,
            icon: meta.icon,
            color: meta.color,
            title: formatTitle(e.type as string, e, lang),
            detail: formatDetail(e.type as string, e),
            txSignature: (e.txSignature as string) || "",
            timestamp: (e.timestamp as number) || 0,
          };
        }));
        setListening(true);
      } catch {
        // silently ignore
      }
    };

    fetchEvents();
    const id = setInterval(fetchEvents, 15_000);

    return () => {
      mounted = false;
      clearInterval(id);
      setListening(false);
    };
  }, [lang]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xs text-white/40 uppercase tracking-[0.2em]">
          {lang === "en" ? "Activity Feed — 链上动态" : "链上活动流"}
        </h2>
        <div className="flex items-center gap-2">
          <span className={`w-1.5 h-1.5 rounded-full ${listening ? "bg-green-400 animate-pulse" : "bg-white/20"}`} />
          <span className="text-xs text-white/20">
            {listening ? (lang === "en" ? "Live" : "实时") : (lang === "en" ? "Offline" : "离线")}
          </span>
        </div>
      </div>

      <div ref={feedRef} className="border border-white/10 divide-y divide-white/5 max-h-[400px] overflow-y-auto">
        {events.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-white/20">
            {lang === "en" ? "No activity yet" : "暂无链上活动"}
          </div>
        ) : events.map(evt => (
          <div key={evt.id} className="px-4 py-2.5 flex items-start gap-3 hover:bg-white/[0.02] transition">
            <span className="text-base shrink-0 mt-0.5">{evt.icon}</span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-white/70">{evt.title}</p>
              <p className="text-xs text-white/30 font-mono truncate">{evt.detail}</p>
            </div>
            {evt.txSignature && (
              <a
                href={explorerTxUrl(evt.txSignature)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-white/15 hover:text-white/40 transition shrink-0 font-mono"
              >
                {evt.txSignature.slice(0, 8)}
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
