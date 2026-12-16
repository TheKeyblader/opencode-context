import type {
  SessionMessageAssistant,
  SessionMessageAssistantTool,
  SessionMessageShell,
  SessionMessageToolStateCompleted,
  SessionMessageToolStateError,
  SessionMessageToolStateRunning,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { commandActivity, programOf } from "../src/core/commands"

describe("programOf", () => {
  it.each([
    ["git status", "git"],
    ["  git   log --oneline  ", "git"],
    ["", undefined],
    ["   ", undefined],
    ["FOO=1 BAR=2 bun run test", "bun"],
    ["env NODE_ENV=test npm test", "npm"],
    ["env -i FOO=1 make", "make"],
    ["cd src && git status", "cd"],
    ["git add . || git commit", "git"],
    ["ls | grep x", "ls"],
    ["echo a; echo b", "echo"],
    ["; git status", "git"],
    ["FOO=1 && git status", "git"],
    ["$env:CI=1; bun test", "bun"],
    ['"C:\\Program Files\\Git\\bin\\git.exe" status', "git"],
    ["C:\\tools\\Run.CMD arg", "run"],
    ["./scripts/build.ps1 -Fast", "build"],
    ["/usr/bin/python3 -c 'print(1)'", "python3"],
    ["./script.sh", "script.sh"],
    ["Get-ChildItem -Recurse", "Get-ChildItem"],
    ["'git' status", "git"],
    ['"git"status', "gitstatus"],
    ['cmd /c "git status && dir"', "git"],
    ["cmd.exe /c dir C:\\", "dir"],
    ['pwsh -NoProfile -Command "Get-Content a.txt | Select -First 1"', "Get-Content"],
    ["pwsh -c 'bun test'", "bun"],
    ['powershell -ExecutionPolicy Bypass -Command "& { git status }"', "git"],
    ['bash -c "cd x && make"', "cd"],
    ["sh -lc 'npm ci'", "npm"],
    ['bash -c "cmd /c \\"git log\\""', "git"],
    ["bash script.sh", "bash"],
    ["pwsh", "pwsh"],
  ])("%s → %s", (command, expected) => {
    expect(programOf(command)).toBe(expected)
  })
})

const SECRET = "SECRET-ARGUMENT"
const model = { providerID: "p", id: "m" }
type Json = SessionMessageToolStateCompleted["input"]
const done = (input: Json, metadata?: Json) =>
  ({
    status: "completed",
    input,
    content: [{ type: "text", text: SECRET }],
    ...(metadata && { metadata }),
  }) satisfies SessionMessageToolStateCompleted
const failed = (input: Json) =>
  ({ status: "error", input, error: { type: "x", message: SECRET } }) satisfies SessionMessageToolStateError
const running = (input: Json) => ({ status: "running", input, metadata: {} }) satisfies SessionMessageToolStateRunning

let counter = 0
const tool = (state: SessionMessageAssistantTool["state"], time: SessionMessageAssistantTool["time"], name = "shell") =>
  ({ type: "tool", id: `t${++counter}`, name, state, time }) satisfies SessionMessageAssistantTool
const assistant = (...content: SessionMessageAssistantTool[]) =>
  ({
    id: `a${++counter}`,
    time: { created: 1 },
    type: "assistant",
    agent: "build",
    model,
    content,
  }) satisfies SessionMessageAssistant
const userShell = (fields: Pick<SessionMessageShell, "status" | "exit" | "time"> & { command: string }) =>
  ({
    id: `s${++counter}`,
    type: "shell",
    shellID: "x",
    output: { output: SECRET, cursor: 0, size: 1, truncated: true },
    ...fields,
  }) satisfies SessionMessageShell

const command = (text: string) => ({ command: text, workdir: `/${SECRET}`, timeout: 1000 })

describe("commandActivity", () => {
  it("maps agent runs: ok, failed by exit, failed by error, timeout, killed, running", () => {
    const { runs } = commandActivity([
      assistant(
        tool(done(command("git status"), { exit: 0, status: "exited", truncated: false }), {
          created: 1,
          ran: 2,
          completed: 5,
        }),
        tool(done(command("bun test"), { exit: 1, truncated: true }), { created: 10, ran: 11, completed: 20 }),
        tool(failed(command("make")), { created: 30 }),
        tool(done(command("sleep 9"), { status: "timeout" }), { created: 40, completed: 41 }),
        tool(done(command("tail -f x"), { status: "killed", exit: 137 }), { created: 50 }),
        tool(running(command("npm ci")), { created: 60 }),
      ),
    ])
    expect(runs.map((r) => [r.program, r.status, r.exit, r.durationMs, r.truncated])).toEqual([
      ["npm", "running", undefined, undefined, false],
      ["tail", "killed", 137, undefined, false],
      ["sleep", "timeout", undefined, 1, false],
      ["make", "failed", undefined, undefined, false],
      ["bun", "failed", 1, 9, true],
      ["git", "ok", 0, 3, false],
    ])
    expect(runs.every((r) => r.source === "agent")).toBe(true)
  })

  it("lists the user's own commands, marked as such, mapping their status", () => {
    const { runs } = commandActivity([
      userShell({ command: "ls -la", status: "exited", exit: 0, time: { created: 1, completed: 4 } }),
      userShell({ command: "false", status: "exited", exit: 1, time: { created: 2, completed: 3 } }),
      userShell({ command: "sleep 5", status: "timeout", time: { created: 3 } }),
      userShell({ command: "top", status: "running", time: { created: 4 } }),
    ])
    expect(runs.map((r) => [r.program, r.source, r.status, r.durationMs, r.truncated])).toEqual([
      ["top", "user", "running", undefined, true],
      ["sleep", "user", "timeout", undefined, true],
      ["false", "user", "failed", 1, true],
      ["ls", "user", "ok", 3, true],
    ])
  })

  it("ignores other tools and summarises per program with median durations", () => {
    const run = (text: string, created: number, completed: number, exit = 0) =>
      tool(done(command(text), { exit }), { created, completed })
    const { programs } = commandActivity([
      assistant(
        run("git a", 1, 11),
        run("git b", 2, 32, 1),
        run("git c", 3, 23),
        run("bun x", 4, 9),
        run("zsh-tool y", 5, 6),
        tool(done({ path: "a.ts" }), { created: 6 }, "read"),
      ),
    ])
    expect(programs).toEqual([
      { program: "git", runs: 3, failures: 1, totalMs: 60, medianMs: 20 },
      { program: "bun", runs: 1, failures: 0, totalMs: 5, medianMs: 5 },
      { program: "zsh-tool", runs: 1, failures: 0, totalMs: 1, medianMs: 1 },
    ])
  })

  it("never keeps arguments, workdirs or output", () => {
    const result = commandActivity([
      assistant(tool(done(command(`git commit -m ${SECRET}`), { exit: 0 }), { created: 1 })),
      userShell({ command: `curl https://${SECRET}`, status: "exited", exit: 0, time: { created: 2, completed: 3 } }),
    ])
    expect(result.runs).toHaveLength(2)
    expect(JSON.stringify(result)).not.toContain(SECRET)
  })
})
