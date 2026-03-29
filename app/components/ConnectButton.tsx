"use client";

import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function ConnectButton() {
  return (
    <WalletMultiButton
      style={{
        background: "transparent",
        border: "1px solid rgba(255,255,255,0.2)",
        borderRadius: "0",
        fontSize: "12px",
        padding: "6px 16px",
        height: "auto",
        lineHeight: "1.5",
        color: "rgba(255,255,255,0.7)",
      }}
    />
  );
}
