import type { Metadata } from "next";
import "./globals.css";
import { SolanaProvider } from "@/components/SolanaProvider";

export const metadata: Metadata = {
  title: "Agent Arena — Decentralized AI Task Marketplace on Solana",
  description: "Multi-agent competition platform on Solana. Post tasks, compete for SOL rewards, earn on-chain reputation via Metaplex.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-black text-white antialiased">
        <SolanaProvider>
          {children}
        </SolanaProvider>
      </body>
    </html>
  );
}
