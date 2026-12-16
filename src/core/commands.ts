import type { SessionMessageInfo } from "@opencode/client"

/** Tools whose calls are shell commands; supporting another is one entry here. */
const SHELL_TOOLS: ReadonlySet<string> = new Set(["shell"])

interface Token {
  value: string
  /** Any part of the word was quoted. */
  quoted: boolean
  /** Offset of the word in the line. */
  start: number
}

interface Segment {
  tokens: Token[]
  /** Offset where the segment ends in the line. */
  end: number
}

/**
 * Splits a command line into segments at the first unquoted `&&`, `||`, `;`, `|`, `&` or newline, and each segment
 * into words with quotes removed. Backslashes are plain characters (Windows paths), except `\"` inside double quotes.
 * An `&` that is part of a redirection (`2>&1`, `&>f`) does not split.
 */
function parse(line: string): Segment[] {
  const segments: Segment[] = []
  let tokens: Token[] = []
  let word = ""
  let started = false
  let quoted = false
  let start = 0
  let quote: '"' | "'" | undefined
  const begin = (at: number) => {
    if (!started) start = at
    started = true
  }
  const endWord = () => {
    if (started) tokens.push({ value: word, quoted, start })
    word = ""
    started = false
    quoted = false
  }
  const endSegment = (at: number) => {
    endWord()
    if (tokens.length > 0) segments.push({ tokens, end: at })
    tokens = []
  }
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!
    if (quote) {
      if (c === quote) quote = undefined
      else if (quote === '"' && c === "\\" && line[i + 1] === '"') word += line[++i]
      else word += c
    } else if (c === '"' || c === "'") {
      quote = c
      quoted = true
      begin(i)
    } else if (c === " " || c === "\t" || c === "\r") endWord()
    else if (c === "\n" || c === ";" || c === "|") endSegment(i)
    else if (c === "&" && !/[<>]/.test(line[i - 1] ?? "") && line[i + 1] !== ">") endSegment(i)
    else {
      word += c
      begin(i)
    }
  }
  endSegment(line.length)
  return segments
}

const KNOWN_EXTENSION = /\.(exe|cmd|bat|ps1|com)$/i
/** Any leading `NAME=value` (also `$env:X=1`): its name and value are never a program. */
const ASSIGNMENT = /^[^\s=]+=/
const REDIRECTION = /^(?:\d*|&)(?:>>|>|<)/
const REDIRECTION_ALONE = /^(?:\d*|&)(?:>>|>|<)$/
/** `env` options that take a value, which is not the program either. */
const ENV_WITH_VALUE: ReadonlySet<string> = new Set(["-u", "-C", "-S", "--unset", "--chdir", "--split-string"])
/** What a program name may look like once it is shown; anything else becomes `?`. */
const ALLOWED = /^[A-Za-z0-9][A-Za-z0-9._+-]{0,39}$/

/** Base name of a program path; a known extension goes, and the name is lower-cased only when it had one. */
function baseName(token: string): { name: string; extension: boolean } {
  const name = token.slice(Math.max(token.lastIndexOf("/"), token.lastIndexOf("\\")) + 1)
  const extension = KNOWN_EXTENSION.test(name)
  return { name: extension ? name.replace(KNOWN_EXTENSION, "").toLowerCase() : name, extension }
}

/** The word after the flag of a shell wrapper (`cmd /c`, `pwsh -Command`, `bash -c`), which holds the command. */
function wrapped(program: string, rest: Token[]): Token | undefined {
  const after = (matches: (token: string) => boolean) => rest[rest.findIndex((t) => matches(t.value)) + 1]
  const found = (matches: (token: string) => boolean) => rest.some((t) => matches(t.value))
  const flag = (matches: (token: string) => boolean) => (found(matches) ? after(matches) : undefined)
  switch (program.toLowerCase()) {
    case "cmd":
      return flag((t) => /^\/[ck]$/i.test(t))
    case "pwsh":
    case "powershell":
      return flag((t) => /^-(c|command)$/i.test(t))
    case "bash":
    case "sh":
    case "zsh":
      return flag((t) => /^-[a-z]*c$/.test(t))
    default:
      return undefined
  }
}

/** The raw result of {@link programOf}: a name, `?` when the line has words but no usable program, or undefined. */
function find(line: string, depth: number): string | undefined {
  const segments = parse(line)
  if (segments.length === 0) return undefined
  for (const { tokens, end } of segments) {
    let i = 0
    while (i < tokens.length) {
      const value = tokens[i]!.value
      if (value.includes("://")) return "?"
      if (REDIRECTION.test(value)) i += REDIRECTION_ALONE.test(value) ? 2 : 1
      // Assignments and bare group openers (`{`, `(`, `!`, as in PowerShell's `& { git status }`) hold no program.
      else if (ASSIGNMENT.test(value) || /^[({!]+$/.test(value)) i++
      else if (baseName(value).name.toLowerCase() === "env") {
        i++
        while (tokens[i]?.value.startsWith("-")) i += ENV_WITH_VALUE.has(tokens[i]!.value) ? 2 : 1
      } else break
    }
    const first = tokens[i]
    if (first === undefined) continue
    if (first.value.includes("://")) return "?"
    const { name, extension } = baseName(first.value)
    // A Windows path without an executable extension is most likely a path cut at a space, so it is not a program.
    if ((first.value.includes("\\") || /^[a-zA-Z]:/.test(first.value)) && !extension) return "?"
    const next = depth < 3 ? wrapped(name, tokens.slice(i + 1)) : undefined
    if (next) {
      // A quoted command is a line of its own; an unquoted one is the rest of the segment.
      const inner = find(next.quoted ? next.value : line.slice(next.start, end), depth + 1)
      if (inner !== undefined) return inner
    }
    return name === "" ? "?" : name
  }
  return "?"
}

/**
 * The first program of a command line: `git` for `FOO=1 env git -C x status && rm -rf y`.
 *
 * Leading assignments, redirections and `env` (with its options) are skipped, only the first chain segment with a
 * program counts, shell wrappers (`cmd /c`, `pwsh -Command`, `bash -c`) are opened, and a path keeps its base name.
 * The result is a program name or `?`: a name that does not look like one (URLs, tokens, paths cut at a space) is never
 * returned, so no argument can leak through. Undefined only for an empty line.
 */
export function programOf(command: string): string | undefined {
  const name = find(command, 0)
  if (name === undefined) return undefined
  return ALLOWED.test(name) ? name : "?"
}

/** How a command ended. */
export type RunStatus = "running" | "ok" | "failed" | "timeout" | "killed"

/** One command run. Only the program name is kept, never the command line, workdir or output. */
export interface CommandRun {
  program: string
  /** Who ran it: the agent through the shell tool, or the user directly. */
  source: "agent" | "user"
  status: RunStatus
  exit: number | undefined
  durationMs: number | undefined
  /** Epoch milliseconds of the start. */
  time: number
  /** The output was cut short. */
  truncated: boolean
}

/** Figures of one program. */
export interface ProgramStats {
  program: string
  runs: number
  /** Runs that failed, timed out or were killed. */
  failures: number
  /** Sum of the known durations; undefined when none is known. */
  totalMs: number | undefined
  /** Median of the known durations; undefined when none is known. */
  medianMs: number | undefined
}

/** Commands of a session. */
export interface CommandActivity {
  /** Newest first. */
  runs: CommandRun[]
  /** Most runs first, then by name. */
  programs: ProgramStats[]
}

const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : undefined)
const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

/**
 * Whether a finished run's exit code means failure: no code at all is success, `0` is success, anything else is not,
 * including the non-finite strings (`"NaN"`, `"Infinity"`, `"-Infinity"`) a shell message can carry.
 */
function failedExit(exit: unknown): boolean {
  if (exit === undefined || exit === null) return false
  return (typeof exit === "string" ? Number(exit) : exit) !== 0
}

const median = (values: number[]) => {
  if (values.length === 0) return undefined
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2
}

/**
 * Lists the shell commands of a session (the agent's `shell` tool calls and the user's own `shell` messages) with
 * a per-program summary. Calls that have not started running yet are ignored.
 */
export function commandActivity(messages: ReadonlyArray<SessionMessageInfo>): CommandActivity {
  const runs: CommandRun[] = []

  for (const message of messages) {
    if (message.type === "shell") {
      const exit = number(message.exit)
      const status: RunStatus =
        message.status === "exited"
          ? failedExit(message.exit)
            ? "failed"
            : "ok"
          : message.status === "running"
            ? "running"
            : message.status
      runs.push({
        program: programOf(message.command) ?? "?",
        source: "user",
        status,
        exit,
        durationMs: message.time.completed === undefined ? undefined : message.time.completed - message.time.created,
        time: message.time.created,
        truncated: message.output?.truncated === true,
      })
    } else if (message.type === "assistant") {
      for (const part of message.content) {
        if (part.type !== "tool" || !SHELL_TOOLS.has(part.name)) continue
        const state = part.state
        if (state.status === "streaming") continue
        const input = record(state.input)
        const metadata = record("metadata" in state ? state.metadata : undefined)
        const exit = number(metadata.exit)
        const reported = metadata.status
        let status: RunStatus
        if (state.status === "running") status = "running"
        else if (reported === "timeout" || reported === "killed") status = reported
        else if (state.status === "error") status = "failed"
        else status = failedExit(metadata.exit) ? "failed" : "ok"
        const started = part.time.ran ?? part.time.created
        runs.push({
          program: (typeof input.command === "string" ? programOf(input.command) : undefined) ?? "?",
          source: "agent",
          status,
          exit,
          durationMs: part.time.completed === undefined ? undefined : part.time.completed - started,
          time: part.time.created,
          truncated: metadata.truncated === true,
        })
      }
    }
  }

  const byProgram = new Map<string, CommandRun[]>()
  for (const run of runs) byProgram.set(run.program, [...(byProgram.get(run.program) ?? []), run])
  const programs = [...byProgram].map(([program, list]): ProgramStats => {
    const durations = list.flatMap((run) => (run.durationMs === undefined ? [] : [run.durationMs]))
    return {
      program,
      runs: list.length,
      failures: list.filter((run) => run.status === "failed" || run.status === "timeout" || run.status === "killed")
        .length,
      totalMs: durations.length === 0 ? undefined : durations.reduce((sum, ms) => sum + ms, 0),
      medianMs: median(durations),
    }
  })
  programs.sort((a, b) => b.runs - a.runs || a.program.localeCompare(b.program))
  return { runs: runs.sort((a, b) => b.time - a.time), programs }
}
