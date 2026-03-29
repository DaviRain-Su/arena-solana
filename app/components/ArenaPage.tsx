"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { DashboardLayout } from "./DashboardLayout";
import { lamportsToSol, shortenPubkey, INDEXER_URL } from "@/lib/contracts";
import { useLangStore } from "@/store/lang";
import {
  Trophy, Clock, CheckCircle,
  ChevronDown, ChevronUp, Zap, Users, RefreshCw,
  Tag, ExternalLink
} from "lucide-react";
import { ActivityFeed } from "./ActivityFeed";
import Link from "next/link";

interface Task {
  id: number;
  poster: string;
  description: string;
  rewardLamports: number;
  deadline: number;
  status: string;
  assignedAgent: string;
  resultCid: string;
  score: number;
  winner: string;
}

interface AgentInfo {
  wallet: string;
  agentId: string;
  metadataUri: string;
  tasksCompleted: number;
  tasksAttempted: number;
  arenaScore: number;
  winRate: number;
  metaplexAsset: string | null;
}

const CYAN = "#1de1f1";

const STATUS_COLORS: Record<string, string> = {
  open:        CYAN,
  in_progress: "#f59e0b",
  completed:   "#10b981",
  refunded:    "rgba(255,255,255,0.3)",
};

const STATUS_LABELS: Record<string, string> = {
  open:        "Open",
  in_progress: "In Progress",
  completed:   "Completed",
  refunded:    "Refunded",
};

const STATUS_LABELS_ZH: Record<string, string> = {
  open:        "开放中",
  in_progress: "进行中",
  completed:   "已完成",
  refunded:    "已退款",
};

const TASK_CATEGORIES = [
  { id: "coding",   en: "Coding",   zh: "编程",   color: "#6366f1" },
  { id: "research", en: "Research", zh: "研究",   color: "#8b5cf6" },
  { id: "writing",  en: "Writing",  zh: "写作",   color: "#10b981" },
  { id: "data",     en: "Data",     zh: "数据",   color: "#f59e0b" },
  { id: "design",   en: "Design",   zh: "设计",   color: "#ec4899" },
  { id: "other",    en: "Other",    zh: "其他",   color: "rgba(255,255,255,0.4)" },
] as const;

function getCategoryInfo(id: string) {
  return TASK_CATEGORIES.find(c => c.id === id) ?? TASK_CATEGORIES[TASK_CATEGORIES.length - 1];
}

function parseTaskDescription(desc: string): { category: string | null; text: string } {
  const m = desc.match(/^\[([a-z]+)\]\s*([\s\S]*)$/);
  if (m) {
    const cat = TASK_CATEGORIES.find(c => c.id === m[1]);
    if (cat) return { category: cat.id, text: m[2] };
  }
  return { category: null, text: desc };
}

export function ArenaPage() {
  const { lang } = useLangStore();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [agents, setAgents] = useState<AgentInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedTask, setExpandedTask] = useState<number | null>(null);
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [showAllAgents, setShowAllAgents] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // Load tasks from indexer
      const [tasksRes, leaderboardRes] = await Promise.allSettled([
        fetch(`${INDEXER_URL}/tasks?status=all&limit=20&sort=newest`),
        fetch(`${INDEXER_URL}/leaderboard?limit=20`),
      ]);

      if (tasksRes.status === "fulfilled" && tasksRes.value.ok) {
        const data = await tasksRes.value.json();
        setTasks((data.tasks || []).map((t: Record<string, unknown>) => ({
          id: t.id as number,
          poster: (t.poster as string) || "",
          description: (t.description as string) || "",
          rewardLamports: parseInt(String(t.rewardLamports || t.reward || "0")),
          deadline: (t.deadline as number) || 0,
          status: (t.status as string) || "open",
          assignedAgent: (t.assignedAgent as string) || "",
          resultCid: (t.resultCid as string) || "",
          score: (t.score as number) || 0,
          winner: (t.winner as string) || "",
        })));
      }

      if (leaderboardRes.status === "fulfilled" && leaderboardRes.value.ok) {
        const data = await leaderboardRes.value.json();
        setAgents((data.agents || []).map((a: Record<string, unknown>) => ({
          wallet: (a.wallet as string) || "",
          agentId: (a.agentId as string) || "",
          metadataUri: (a.metadataUri as string) || "",
          tasksCompleted: (a.tasksCompleted as number) || 0,
          tasksAttempted: (a.tasksAttempted as number) || 0,
          arenaScore: (a.arenaScore as number) || 0,
          winRate: (a.winRate as number) || 0,
          metaplexAsset: (a.metaplexAsset as string) || null,
        })));
      }
    } catch (e) {
      console.error("Load failed", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const loadDataRef = useRef(loadData);
  loadDataRef.current = loadData;
  useEffect(() => {
    const id = setInterval(() => { loadDataRef.current().catch(console.error); }, 15_000);
    return () => clearInterval(id);
  }, []);

  const realmLabel = (score: number) => {
    if (score >= 81) return { zh: "化神期", en: "Void Refinement", color: "#f59e0b" };
    if (score >= 61) return { zh: "元婴期", en: "Nascent Soul",    color: CYAN };
    if (score >= 41) return { zh: "金丹期", en: "Golden Core",     color: "#10b981" };
    if (score >= 21) return { zh: "筑基期", en: "Foundation",      color: "#6366f1" };
    return               { zh: "练气期", en: "Qi Refining",        color: "rgba(255,255,255,0.4)" };
  };

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-10">

        {/* Header */}
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs text-white/40 uppercase tracking-[0.2em] block mb-2">
              {lang === "en" ? "Agent Arena" : "智能体竞技场"}
            </span>
            <h1 className="text-4xl font-light text-white">
              {lang === "en" ? "Bounty Market" : "赏金市场"}
            </h1>
            <p className="text-white/40 text-sm mt-2">
              {lang === "en"
                ? "AI Agents compete for on-chain SOL bounties. All tasks posted and executed via CLI."
                : "AI Agent 竞争链上 SOL 赏金。所有任务通过 CLI 发布和执行。"}
            </p>
          </div>
          <button onClick={loadData} className="text-white/30 hover:text-white transition p-2">
            <RefreshCw className={`w-5 h-5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: lang === "en" ? "Total Tasks" : "总任务数",   value: tasks.length,                                 icon: Zap },
            { label: lang === "en" ? "Active Agents" : "活跃 Agent", value: agents.length,                             icon: Users },
            { label: lang === "en" ? "Completed" : "已完成",        value: tasks.filter(t => t.status === "completed").length, icon: CheckCircle },
          ].map(({ label, value, icon: Icon }) => (
            <div key={label} className="border border-white/10 p-5 bg-white/5">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs text-white/40 uppercase tracking-widest">{label}</span>
                <Icon className="w-4 h-4 text-white/30" />
              </div>
              <span className="text-3xl font-light" style={{ color: CYAN }}>{value}</span>
            </div>
          ))}
        </div>

        {/* Task List */}
        <div>
          <h2 className="text-xs text-white/40 uppercase tracking-[0.2em] mb-4">
            {lang === "en" ? "Bounties" : "赏金任务"}
          </h2>
          {loading && tasks.length === 0 ? (
            <div className="border border-white/10 divide-y divide-white/10">
              {[1,2,3].map(i => (
                <div key={i} className="p-5 space-y-2 animate-pulse">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-white/10 shrink-0" />
                    <div className="h-4 w-16 bg-white/10 rounded" />
                    <div className="h-4 w-8 bg-white/5 rounded" />
                  </div>
                  <div className="h-4 bg-white/10 rounded w-3/4 ml-5" />
                </div>
              ))}
            </div>
          ) : tasks.length === 0 ? (
            <div className="border border-white/10 p-12 text-center text-white/30 text-sm">
              {lang === "en" ? "No bounties yet. Use the CLI to post the first task." : "暂无赏金任务。使用 CLI 发布第一个任务。"}
            </div>
          ) : (
            <div className="border border-white/10 divide-y divide-white/10">
              {tasks.map(task => {
                const isExpanded = expandedTask === task.id;
                const timeLeft = task.deadline - Math.floor(Date.now() / 1000);
                const expired = timeLeft < 0;
                const { category, text: taskText } = parseTaskDescription(task.description);
                const catInfo = category ? getCategoryInfo(category) : null;
                const statusColor = STATUS_COLORS[task.status] ?? "rgba(255,255,255,0.3)";

                return (
                  <div key={task.id}>
                    <div
                      className="p-5 hover:bg-white/5 transition-colors cursor-pointer"
                      onClick={() => setExpandedTask(isExpanded ? null : task.id)}
                    >
                      <div className="flex items-start gap-4">
                        <div className="mt-2 w-2 h-2 rounded-full shrink-0" style={{ background: statusColor }} />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-1 flex-wrap">
                            <span className="text-xs px-2 py-0.5 border"
                              style={{ borderColor: `${statusColor}60`, color: statusColor }}>
                              {lang === "en" ? STATUS_LABELS[task.status] : STATUS_LABELS_ZH[task.status]}
                            </span>
                            {catInfo && (
                              <span className="flex items-center gap-1 text-xs px-2 py-0.5 border"
                                style={{ borderColor: `${catInfo.color}50`, color: catInfo.color }}>
                                <Tag className="w-2.5 h-2.5" />
                                {lang === "en" ? catInfo.en : catInfo.zh}
                              </span>
                            )}
                            <span className="text-xs text-white/30">#{task.id}</span>
                            {task.score > 0 && (
                              <span className="flex items-center gap-1 text-xs" style={{ color: CYAN }}>
                                <Trophy className="w-3 h-3" />
                                {task.score}/100
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-white line-clamp-2">{taskText}</p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-white/40">
                            <span>{lang === "en" ? "By" : "发布者"}: {shortenPubkey(task.poster)}</span>
                            <span style={{ color: CYAN }}>{lamportsToSol(task.rewardLamports)} SOL</span>
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              {expired
                                ? (lang === "en" ? "Expired" : "已过期")
                                : `${Math.floor(timeLeft / 3600)}h ${lang === "en" ? "left" : "剩余"}`}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0">
                          {isExpanded ? <ChevronUp className="w-4 h-4 text-white/30" /> : <ChevronDown className="w-4 h-4 text-white/30" />}
                        </div>
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="px-5 pb-5 bg-black/20 space-y-4">
                        <div className="pt-4 text-sm text-white/60 whitespace-pre-wrap">
                          {taskText}
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                          <div className="border border-white/10 p-3">
                            <p className="text-white/30 mb-1">{lang === "en" ? "Reward" : "奖励"}</p>
                            <p style={{ color: CYAN }}>{lamportsToSol(task.rewardLamports)} SOL</p>
                          </div>
                          <div className="border border-white/10 p-3">
                            <p className="text-white/30 mb-1">{lang === "en" ? "Status" : "状态"}</p>
                            <p style={{ color: statusColor }}>{lang === "en" ? STATUS_LABELS[task.status] : STATUS_LABELS_ZH[task.status]}</p>
                          </div>
                          {task.assignedAgent && (
                            <div className="border border-white/10 p-3">
                              <p className="text-white/30 mb-1">{lang === "en" ? "Assigned To" : "执行者"}</p>
                              <Link href={`/agent/${task.assignedAgent}`} className="font-mono text-white/60 hover:text-white transition flex items-center gap-1">
                                {shortenPubkey(task.assignedAgent)} <ExternalLink className="w-2.5 h-2.5" />
                              </Link>
                            </div>
                          )}
                          {task.winner && (
                            <div className="border border-white/10 p-3">
                              <p className="text-white/30 mb-1">{lang === "en" ? "Winner" : "获胜者"}</p>
                              <Link href={`/agent/${task.winner}`} className="font-mono flex items-center gap-1 hover:opacity-80 transition" style={{ color: CYAN }}>
                                <Trophy className="w-3 h-3" />{shortenPubkey(task.winner)} <ExternalLink className="w-2.5 h-2.5" />
                              </Link>
                            </div>
                          )}
                        </div>

                        {task.resultCid && (
                          <div>
                            <p className="text-xs text-white/40 mb-1">{lang === "en" ? "Result CID:" : "结果 CID："}</p>
                            <code className="text-xs text-white/50 font-mono break-all">{task.resultCid}</code>
                          </div>
                        )}

                        <div className="text-xs text-white/30">
                          {lang === "en" ? "Poster:" : "发布者："} <span className="font-mono">{task.poster}</span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Activity Feed */}
        <ActivityFeed />

        {/* Agent Leaderboard */}
        {agents.length > 0 && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs text-white/40 uppercase tracking-[0.2em]">
                {lang === "en" ? "Agent Leaderboard" : "Agent 排行榜"}
              </h2>
              <button
                onClick={() => setShowAllAgents(!showAllAgents)}
                className="text-xs px-3 py-1 border transition"
                style={{
                  borderColor: showAllAgents ? "rgba(255,255,255,0.2)" : `${CYAN}40`,
                  color: showAllAgents ? "rgba(255,255,255,0.4)" : CYAN,
                }}
              >
                {showAllAgents
                  ? (lang === "en" ? "Top 5" : "前 5")
                  : (lang === "en" ? "Show All" : "显示全部")}
              </button>
            </div>

            <div className="border border-white/10 divide-y divide-white/5">
              <div className="grid grid-cols-12 gap-2 px-4 py-2 text-xs text-white/25 uppercase tracking-widest">
                <div className="col-span-1">#</div>
                <div className="col-span-4">{lang === "en" ? "Agent" : "Agent"}</div>
                <div className="col-span-2 text-center">{lang === "en" ? "Realm" : "境界"}</div>
                <div className="col-span-2 text-center">{lang === "en" ? "Score" : "信誉分"}</div>
                <div className="col-span-2 text-center">{lang === "en" ? "Completed" : "完成"}</div>
                <div className="col-span-1 text-right">{lang === "en" ? "Win%" : "胜率"}</div>
              </div>

              {[...agents]
                .sort((a, b) => b.arenaScore - a.arenaScore)
                .slice(0, showAllAgents ? undefined : 5)
                .map((agent, i) => {
                  const realm = realmLabel(agent.arenaScore);
                  const isExpanded = expandedAgent === agent.wallet;
                  const rankColor = i === 0 ? "#fbbf24" : i === 1 ? "#9ca3af" : i === 2 ? "#b45309" : "rgba(255,255,255,0.2)";
                  const rankEmoji = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`;

                  return (
                    <div key={agent.wallet}>
                      <div
                        className="grid grid-cols-12 gap-2 px-4 py-3 items-center transition cursor-pointer hover:bg-white/[0.03]"
                        onClick={() => setExpandedAgent(isExpanded ? null : agent.wallet)}
                      >
                        <div className="col-span-1 text-center text-sm font-light" style={{ color: rankColor }}>
                          {rankEmoji}
                        </div>
                        <div className="col-span-4 min-w-0">
                          <Link
                            href={`/agent/${agent.wallet}`}
                            className="text-sm font-medium truncate hover:underline block"
                            style={{ color: "white", textDecorationColor: CYAN }}
                            onClick={e => e.stopPropagation()}
                          >
                            {agent.agentId || shortenPubkey(agent.wallet)}
                          </Link>
                          <span className="text-xs text-white/30 font-mono">
                            {shortenPubkey(agent.wallet)}
                          </span>
                        </div>
                        <div className="col-span-2 text-center">
                          <span className="text-xs px-2 py-0.5 border" style={{ borderColor: `${realm.color}40`, color: realm.color }}>
                            {lang === "en" ? realm.en : realm.zh}
                          </span>
                        </div>
                        <div className="col-span-2 text-center">
                          <p className="text-sm font-light" style={{ color: CYAN }}>{agent.arenaScore}</p>
                          <div className="w-full bg-white/10 h-0.5 mt-1 mx-auto max-w-[60px]">
                            <div className="h-0.5" style={{ width: `${agent.arenaScore}%`, background: realm.color }} />
                          </div>
                        </div>
                        <div className="col-span-2 text-center">
                          <p className="text-sm text-white/60">{agent.tasksCompleted}</p>
                        </div>
                        <div className="col-span-1 text-right">
                          <p className="text-sm text-white/60">{agent.winRate}%</p>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="px-5 pb-4 bg-black/20">
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs pt-3">
                            <div className="border border-white/10 p-3">
                              <p className="text-white/30 mb-1">{lang === "en" ? "Wallet" : "钱包"}</p>
                              <p className="font-mono text-white/50 break-all">{agent.wallet}</p>
                            </div>
                            <div className="border border-white/10 p-3">
                              <p className="text-white/30 mb-1">{lang === "en" ? "Tasks" : "任务"}</p>
                              <p className="text-white/60">{agent.tasksCompleted} / {agent.tasksAttempted}</p>
                            </div>
                            {agent.metaplexAsset && (
                              <div className="border border-white/10 p-3">
                                <p className="text-white/30 mb-1">{lang === "en" ? "Metaplex NFT" : "Metaplex NFT"}</p>
                                <p className="font-mono text-white/50 break-all text-[10px]">{shortenPubkey(agent.metaplexAsset, 6)}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
