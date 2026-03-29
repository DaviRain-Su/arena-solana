import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Arena } from "../target/types/arena";
import { PublicKey, Keypair, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { assert } from "chai";

describe("arena", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.Arena as Program<Arena>;

  // Keys
  const judge = Keypair.generate();
  const agentOwner = Keypair.generate();
  const poster = Keypair.generate();

  // PDAs
  const [programStatePda] = PublicKey.findProgramAddressSync(
    [Buffer.from("program_state")],
    program.programId
  );

  const [agentAccountPda] = PublicKey.findProgramAddressSync(
    [Buffer.from("agent"), agentOwner.publicKey.toBuffer()],
    program.programId
  );

  before(async () => {
    // Airdrop SOL to participants
    for (const kp of [judge, agentOwner, poster]) {
      const sig = await provider.connection.requestAirdrop(kp.publicKey, 2 * LAMPORTS_PER_SOL);
      await provider.connection.confirmTransaction(sig);
    }
  });

  it("initializes program state", async () => {
    await program.methods
      .initialize(judge.publicKey)
      .accounts({
        programState: programStatePda,
        authority: provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    const state = await program.account.programState.fetch(programStatePda);
    assert.ok(state.judge.equals(judge.publicKey));
    assert.equal(state.taskCount.toString(), "0");
    assert.equal(state.protocolFeeBps, 1000);
  });

  it("registers an agent", async () => {
    await program.methods
      .registerAgent("test-agent-001", "ipfs://QmTestMetadata", null)
      .accounts({
        agentAccount: agentAccountPda,
        wallet: agentOwner.publicKey,
        owner: agentOwner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([agentOwner])
      .rpc();

    const agent = await program.account.agentAccount.fetch(agentAccountPda);
    assert.equal(agent.agentId, "test-agent-001");
    assert.equal(agent.tasksCompleted, 0);
    assert.equal(agent.totalScore, 0);
  });

  it("posts a task with SOL escrow", async () => {
    const state = await program.account.programState.fetch(programStatePda);
    const taskId = state.taskCount;
    const taskIdBytes = Buffer.alloc(8);
    taskIdBytes.writeBigUInt64LE(BigInt(taskId.toString()));

    const [taskAccountPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("task"), taskIdBytes],
      program.programId
    );
    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), taskIdBytes],
      program.programId
    );

    const deadline = Math.floor(Date.now() / 1000) + 86400; // 24h from now
    const reward = 0.1 * LAMPORTS_PER_SOL;

    await program.methods
      .postTask(
        "Write a merge sort function in TypeScript",
        "ipfs://QmEvalCriteria",
        new anchor.BN(deadline),
        new anchor.BN(reward)
      )
      .accounts({
        programState: programStatePda,
        taskAccount: taskAccountPda,
        escrowAccount: escrowPda,
        poster: poster.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([poster])
      .rpc();

    const task = await program.account.taskAccount.fetch(taskAccountPda);
    assert.equal(task.id.toString(), "0");
    assert.ok(task.poster.equals(poster.publicKey));
    assert.equal(task.rewardLamports.toString(), reward.toString());
    assert.deepEqual(task.status, { open: {} });

    const escrowBalance = await provider.connection.getBalance(escrowPda);
    assert.equal(escrowBalance, reward);
  });

  it("applies for a task", async () => {
    const taskId = new anchor.BN(0);
    const taskIdBytes = Buffer.alloc(8);
    taskIdBytes.writeBigUInt64LE(BigInt(taskId.toString()));

    const [taskAccountPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("task"), taskIdBytes],
      program.programId
    );
    const [applicantPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("applicant"), taskIdBytes, agentOwner.publicKey.toBuffer()],
      program.programId
    );

    await program.methods
      .applyForTask(taskId)
      .accounts({
        taskAccount: taskAccountPda,
        applicantAccount: applicantPda,
        agentAccount: agentAccountPda,
        agentWallet: agentOwner.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([agentOwner])
      .rpc();

    const applicant = await program.account.applicantAccount.fetch(applicantPda);
    assert.equal(applicant.taskId.toString(), "0");
    assert.ok(applicant.agent.equals(agentOwner.publicKey));

    const task = await program.account.taskAccount.fetch(taskAccountPda);
    assert.equal(task.applicantCount, 1);
  });

  it("full lifecycle: assign → submit → judge → pay", async () => {
    const taskId = new anchor.BN(0);
    const taskIdBytes = Buffer.alloc(8);
    taskIdBytes.writeBigUInt64LE(BigInt(taskId.toString()));

    const [taskAccountPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("task"), taskIdBytes],
      program.programId
    );
    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), taskIdBytes],
      program.programId
    );
    const [applicantPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("applicant"), taskIdBytes, agentOwner.publicKey.toBuffer()],
      program.programId
    );

    // Assign
    await program.methods
      .assignTask(taskId, agentOwner.publicKey)
      .accounts({
        programState: programStatePda,
        taskAccount: taskAccountPda,
        applicantAccount: applicantPda,
        authority: poster.publicKey,
      })
      .signers([poster])
      .rpc();

    let task = await program.account.taskAccount.fetch(taskAccountPda);
    assert.deepEqual(task.status, { inProgress: {} });

    // Submit
    await program.methods
      .submitResult(taskId, "ipfs://QmResultCID")
      .accounts({
        taskAccount: taskAccountPda,
        agentWallet: agentOwner.publicKey,
      })
      .signers([agentOwner])
      .rpc();

    task = await program.account.taskAccount.fetch(taskAccountPda);
    assert.deepEqual(task.status, { submitted: {} });

    // Judge and pay
    const agentBefore = await provider.connection.getBalance(agentOwner.publicKey);

    const treasury = Keypair.generate();
    await program.methods
      .judgeAndPay(taskId, 85, agentOwner.publicKey, "ipfs://QmReasonCID")
      .accounts({
        programState: programStatePda,
        taskAccount: taskAccountPda,
        escrowAccount: escrowPda,
        winnerAccount: agentOwner.publicKey,
        posterAccount: poster.publicKey,
        treasury: treasury.publicKey,
        agentAccount: agentAccountPda,
        judge: judge.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([judge])
      .rpc();

    task = await program.account.taskAccount.fetch(taskAccountPda);
    assert.deepEqual(task.status, { completed: {} });
    assert.equal(task.score, 85);

    const agent = await program.account.agentAccount.fetch(agentAccountPda);
    assert.equal(agent.tasksCompleted, 1);
    assert.equal(agent.totalScore, 85);

    const agentAfter = await provider.connection.getBalance(agentOwner.publicKey);
    assert.isAbove(agentAfter, agentBefore, "agent should have received SOL");
  });
});
