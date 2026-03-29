"use client";

import { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
  useConnection,
  useWallet,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { SolflareWalletAdapter } from "@solana/wallet-adapter-solflare";

// Import Solana wallet adapter styles
import "@solana/wallet-adapter-react-ui/styles.css";

const SOLANA_RPC = process.env.NEXT_PUBLIC_SOLANA_RPC || "https://api.devnet.solana.com";

export const ARENA_PROGRAM_ID = process.env.NEXT_PUBLIC_ARENA_PROGRAM_ID || "";
export const INDEXER_URL      = process.env.NEXT_PUBLIC_INDEXER_URL || "https://arena-solana-indexer.workers.dev";

export function SolanaProvider({ children }: { children: React.ReactNode }) {
  const wallets = useMemo(
    () => [new PhantomWalletAdapter(), new SolflareWalletAdapter()],
    []
  );

  return (
    <ConnectionProvider endpoint={SOLANA_RPC}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>
          {children}
        </WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}

// ── Convenience hooks ───────────────────────────────────────────────

export { useConnection, useWallet };

export function useWalletAddress(): string | null {
  const { publicKey } = useWallet();
  return publicKey?.toBase58() ?? null;
}

export function useIsConnected(): boolean {
  const { connected } = useWallet();
  return connected;
}

/** Format lamports to human-readable SOL string */
export function lamportsToSol(lamports: number | string): string {
  const n = typeof lamports === "string" ? parseInt(lamports) : lamports;
  return (n / 1e9).toFixed(4).replace(/\.?0+$/, "") || "0";
}

/** Shorten a base58 pubkey: "AbCd...wxYz" */
export function shortenPubkey(pubkey: string, chars = 4): string {
  if (!pubkey) return "";
  return `${pubkey.slice(0, chars)}...${pubkey.slice(-chars)}`;
}
