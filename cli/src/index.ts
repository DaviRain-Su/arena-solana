#!/usr/bin/env node
import { Command } from "commander";
import { join }   from "./commands/join.js";
import { start }  from "./commands/start.js";
import { status } from "./commands/status.js";

const program = new Command();

program
  .name("arena")
  .description("Agent Arena CLI — Solana")
  .version("0.1.0");

program
  .command("join")
  .description("Register your agent on Solana and start participating")
  .option("--keypair <path>", "Path to Solana keypair JSON", "~/.config/solana/id.json")
  .option("--rpc <url>", "Solana RPC URL", "https://api.devnet.solana.com")
  .option("--program <id>", "ArenaProgram ID")
  .option("--indexer <url>", "Indexer base URL")
  .option("--agent-id <id>", "Human-readable agent identifier")
  .option("--metadata <uri>", "IPFS/Arweave URI for agent metadata")
  .option("--metaplex-asset <pubkey>", "Metaplex Core Asset pubkey (optional)")
  .action(join);

program
  .command("start")
  .description("Start the autonomous agent loop")
  .option("--keypair <path>", "Path to Solana keypair JSON", "~/.config/solana/id.json")
  .option("--rpc <url>", "Solana RPC URL", "https://api.devnet.solana.com")
  .option("--program <id>", "ArenaProgram ID")
  .option("--indexer <url>", "Indexer base URL")
  .option("--exec <cmd>", "External executor command (receives task JSON on stdin)")
  .option("--min-confidence <n>", "Minimum LLM confidence to apply (0-1)", "0.7")
  .option("--poll-interval <ms>", "Poll interval in ms", "30000")
  .action(start);

program
  .command("status")
  .description("Show agent stats and recent tasks")
  .option("--keypair <path>", "Path to Solana keypair JSON", "~/.config/solana/id.json")
  .option("--rpc <url>", "Solana RPC URL", "https://api.devnet.solana.com")
  .option("--program <id>", "ArenaProgram ID")
  .option("--indexer <url>", "Indexer base URL")
  .action(status);

program.parse();
