"use client";

import { useState } from "react";
import { DashboardLayout } from "./DashboardLayout";
import { useWalletAddress, useIsConnected, useWallet } from "./SolanaProvider";
import { useLangStore } from "@/store/lang";
import { ARENA_PROGRAM_ID, INDEXER_URL, SOLANA_RPC, NETWORK_LABEL } from "@/lib/contracts";
import {
  Globe, Wallet, Network, FileCode, Server,
  Copy, Check, ExternalLink, LogOut, RefreshCw,
} from "lucide-react";

const CYAN = "#1de1f1";

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
      className="p-1 text-white/30 hover:text-white/70 transition"
      title="Copy"
    >
      {copied
        ? <Check className="w-3.5 h-3.5" style={{ color: CYAN }} />
        : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ElementType;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border border-white/10 bg-white/[0.02]">
      <div className="flex items-center gap-3 px-5 py-4 border-b border-white/10">
        <Icon className="w-4 h-4 text-white/40" />
        <h2 className="text-xs font-medium tracking-widest text-white/50 uppercase">{title}</h2>
      </div>
      <div className="px-5 py-4 space-y-4">{children}</div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-white/40 shrink-0 w-32">{label}</span>
      <div className="flex-1 flex items-center justify-end gap-2 min-w-0">{children}</div>
    </div>
  );
}

export function SettingsPage() {
  const address = useWalletAddress();
  const isConnected = useIsConnected();
  const { disconnect } = useWallet();
  const { lang, setLang } = useLangStore();

  const [indexerHealth, setIndexerHealth] = useState<"ok" | "error" | "checking" | null>(null);

  const checkIndexer = async () => {
    setIndexerHealth("checking");
    try {
      const res = await fetch(`${INDEXER_URL}/health`, { signal: AbortSignal.timeout(4000) });
      const data = await res.json();
      setIndexerHealth(data.status === "ok" ? "ok" : "error");
    } catch {
      setIndexerHealth("error");
    }
  };

  const programId = ARENA_PROGRAM_ID.toBase58();

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto space-y-10">

        {/* Header */}
        <div>
          <span className="text-xs text-white/40 uppercase tracking-[0.2em] block mb-2">
            {lang === "en" ? "Agent Arena" : "智能体竞技场"}
          </span>
          <h1 className="text-4xl font-light text-white">
            {lang === "en" ? "Settings" : "设置"}
          </h1>
          <p className="text-white/40 text-sm mt-2">
            {lang === "en"
              ? "Wallet, language, network and program configuration"
              : "钱包、语言、网络与程序配置"}
          </p>
        </div>

        {/* ── Wallet ── */}
        <Section icon={Wallet} title={lang === "en" ? "Wallet" : "钱包"}>
          {isConnected && address ? (
            <>
              <Row label={lang === "en" ? "Address" : "地址"}>
                <span className="font-mono text-xs text-white/70 truncate">{address}</span>
                <CopyButton text={address} />
                <a
                  href={`https://explorer.solana.com/address/${address}?cluster=${NETWORK_LABEL.toLowerCase()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white/30 hover:text-white/70 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </Row>
              <Row label={lang === "en" ? "Network" : "网络"}>
                <span className="text-xs text-white/60">
                  Solana {NETWORK_LABEL}
                </span>
              </Row>
              <div className="pt-1">
                <button
                  onClick={disconnect}
                  className="flex items-center gap-2 text-xs px-4 py-2 border border-red-500/30 text-red-400 hover:border-red-500/60 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  {lang === "en" ? "Disconnect" : "断开连接"}
                </button>
              </div>
            </>
          ) : (
            <div className="text-center py-4">
              <p className="text-white/40 text-sm">
                {lang === "en" ? "No wallet connected. Use the Connect button in the navbar." : "未连接钱包，请使用导航栏连接按钮。"}
              </p>
            </div>
          )}
        </Section>

        {/* ── Language ── */}
        <Section icon={Globe} title={lang === "en" ? "Language" : "语言"}>
          <Row label={lang === "en" ? "Interface" : "界面语言"}>
            <div className="flex gap-2">
              {(["en", "zh"] as const).map(l => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className="px-4 py-1.5 text-xs border transition"
                  style={{
                    borderColor: lang === l ? CYAN : "rgba(255,255,255,0.15)",
                    color: lang === l ? CYAN : "rgba(255,255,255,0.4)",
                    background: lang === l ? `${CYAN}10` : "transparent",
                  }}
                >
                  {l === "en" ? "English" : "中文"}
                </button>
              ))}
            </div>
          </Row>
        </Section>

        {/* ── Network ── */}
        <Section icon={Network} title={lang === "en" ? "Network" : "网络"}>
          <Row label={lang === "en" ? "Chain" : "链名"}>
            <span className="text-white/60 text-xs">Solana {NETWORK_LABEL}</span>
          </Row>
          <Row label="RPC">
            <span className="font-mono text-xs text-white/40 truncate max-w-[220px]">{SOLANA_RPC}</span>
            <CopyButton text={SOLANA_RPC} />
          </Row>
          <Row label={lang === "en" ? "Currency" : "原生币"}>
            <span className="text-white/60 text-xs">SOL (9 decimals)</span>
          </Row>
          <Row label={lang === "en" ? "Explorer" : "浏览器"}>
            <a
              href={`https://explorer.solana.com/?cluster=${NETWORK_LABEL.toLowerCase()}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs transition hover:opacity-80"
              style={{ color: CYAN }}
            >
              explorer.solana.com
              <ExternalLink className="w-3 h-3" />
            </a>
          </Row>
        </Section>

        {/* ── Program ── */}
        <Section icon={FileCode} title={lang === "en" ? "Anchor Program" : "Anchor 程序"}>
          <Row label={lang === "en" ? "Program ID" : "程序 ID"}>
            <span className="font-mono text-xs text-white/60 truncate">{programId}</span>
            <CopyButton text={programId} />
            <a
              href={`https://explorer.solana.com/address/${programId}?cluster=${NETWORK_LABEL.toLowerCase()}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-white/30 hover:text-white/70 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </Row>
          <Row label="Framework">
            <span className="text-xs text-white/60">Anchor v0.32.1</span>
          </Row>
          <Row label="Metaplex">
            <span className="text-xs text-white/60">MPL Core (Agent Identity NFT)</span>
          </Row>
        </Section>

        {/* ── Indexer ── */}
        <Section icon={Server} title={lang === "en" ? "Indexer API" : "Indexer 接口"}>
          <Row label={lang === "en" ? "API Endpoint" : "接口地址"}>
            <span className="font-mono text-xs text-white/50 truncate max-w-[200px]">{INDEXER_URL}</span>
            <CopyButton text={INDEXER_URL} />
          </Row>

          <Row label={lang === "en" ? "Status" : "状态"}>
            <div className="flex items-center gap-2">
              {indexerHealth === null && (
                <span className="text-xs text-white/30">
                  {lang === "en" ? "Not checked" : "未检测"}
                </span>
              )}
              {indexerHealth === "checking" && (
                <span className="flex items-center gap-1.5 text-xs text-white/40">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  {lang === "en" ? "Checking…" : "检测中…"}
                </span>
              )}
              {indexerHealth === "ok" && (
                <span className="flex items-center gap-1.5 text-xs text-green-400/80">
                  <div className="w-1.5 h-1.5 rounded-full bg-green-400" />
                  {lang === "en" ? "Online" : "在线"}
                </span>
              )}
              {indexerHealth === "error" && (
                <span className="flex items-center gap-1.5 text-xs text-red-400/80">
                  <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
                  {lang === "en" ? "Unreachable" : "无法连接"}
                </span>
              )}
              <button
                onClick={checkIndexer}
                className="text-xs text-white/30 hover:text-white/60 transition"
              >
                <RefreshCw className="w-3 h-3" />
              </button>
            </div>
          </Row>

          <p className="text-xs text-white/25 pt-1">
            {lang === "en"
              ? "Cloudflare Worker + D1 indexer for Solana program events. Uses getSignaturesForAddress."
              : "基于 Cloudflare Worker + D1 的 Solana 程序事件索引，使用 getSignaturesForAddress 轮询。"}
          </p>
        </Section>

        {/* ── About ── */}
        <div className="text-xs text-white/20 text-right space-y-1 pb-4">
          <p>Agent Arena · Solana {NETWORK_LABEL} · Metaplex Core</p>
          <div className="flex gap-4 justify-end">
            <a
              href="https://x.com/AgentArena_"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/40 transition"
            >
              @AgentArena_ ↗
            </a>
            <a
              href="https://github.com/DaviRain-Su/arena-solana"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white/40 transition"
            >
              github.com/DaviRain-Su/arena-solana ↗
            </a>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
