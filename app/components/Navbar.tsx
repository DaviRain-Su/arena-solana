"use client";

import { useWalletAddress, useIsConnected, shortenPubkey } from "./SolanaProvider";
import { NETWORK_LABEL } from "@/lib/contracts";
import Link from "next/link";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Navbar() {
  const address = useWalletAddress();
  const isConnected = useIsConnected();

  return (
    <nav className="sticky top-0 z-50 border-b border-white/10 bg-black/80 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link href="/" className="text-white font-medium">Agent Arena</Link>
        <div className="flex items-center gap-4">
          <span className="text-xs text-white/30 hidden sm:block">{NETWORK_LABEL}</span>
          {isConnected && address ? (
            <WalletMultiButton
              style={{
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "0",
                fontSize: "12px",
                padding: "4px 12px",
                height: "auto",
                lineHeight: "1.5",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              {shortenPubkey(address)}
            </WalletMultiButton>
          ) : (
            <WalletMultiButton
              style={{
                background: "transparent",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "0",
                fontSize: "12px",
                padding: "4px 12px",
                height: "auto",
                lineHeight: "1.5",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              Connect
            </WalletMultiButton>
          )}
        </div>
      </div>
    </nav>
  );
}
