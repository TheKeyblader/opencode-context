import type { SessionMessageInfo } from "@opencode/client"

/**
 * The tools this view understands: file operations and searches. Anything else is ignored; supporting a tool is one
 * line here.
 */
const TOOLS = {
  read: "read",
  write: "write",
  edit: "edit",
  grep: "search",
  glob: "search",
} as const satisfies Record<string, "read" | "write" | "edit" | "search">

/** What happened to one file over the session. */
export interface FileEntry {
  /** Relative to the session directory when inside it, else as given; `/` separators. */
  path: string
  reads: number
  writes: number
  edits: number
  additions: number
  deletions: number
  /** Failed operations on the file; they are not counted as reads, writes or edits. */
  errors: number
  /** Epoch milliseconds of the last operation, failed ones included. */
  lastTime: number
}

/** One `grep` or `glob` call. The pattern is never kept. */
export interface SearchEntry {
  tool: string
  /** The searched path, normalised like file paths; `.` when the call gave none. */
  path: string
  /** Undefined when the tool reported none, or when the search failed. */
  matches: number | undefined
  /** The call ended in an error; shown muted. */
  failed: boolean
  time: number
}

/** File operations and searches of a session. */
export interface FileActivity {
  /** Most recently touched first. */
  files: FileEntry[]
  /** Newest first. */
  searches: SearchEntry[]
}

const isWindows = (path: string) => /^[a-zA-Z]:/.test(path)

const slashes = (path: string) => {
  let result = path.replace(/\\/g, "/")
  while (result.startsWith("./")) result = result.slice(2)
  while (result.length > 1 && result.endsWith("/") && !/^[a-zA-Z]:\/$/.test(result)) result = result.slice(0, -1)
  return result
}

/**
 * Normalises a path for display and grouping: `/` separators, no `./` prefix or trailing slash, and relative to
 * `directory` when it lies inside it. Drive-letter paths compare case-insensitively, as Windows does. `..` segments
 * and UNC paths are not resolved: they are shown as the tool gave them.
 */
export function normalisePath(path: string, directory: string): string {
  const p = slashes(path)
  const dir = slashes(directory)
  const windows = isWindows(p) || isWindows(dir)
  const same = (a: string, b: string) => (windows ? a.toLowerCase() === b.toLowerCase() : a === b)
  if (dir === "" || dir === "/") return p
  if (same(p, dir)) return "."
  const prefix = `${dir}/`
  return same(p.slice(0, prefix.length), prefix) ? p.slice(prefix.length) : p
}

// Tool states are loosely typed JSON; read only what is a string or a number, never assume.
const text = (value: unknown) => (typeof value === "string" ? value : undefined)
const count = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : 0)
const record = (value: unknown): Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {}

/** Number of lines of `content`; a final newline does not start another line. */
function lineCount(content: string): number {
  if (content === "") return 0
  return content.split("\n").length - (content.endsWith("\n") ? 1 : 0)
}

/**
 * Reads the tool parts of assistant messages into per-file and per-search figures.
 *
 * Only paths, counts and times are kept: file content, patterns, patches and old or new strings are read for their
 * length or not at all, and never copied. Operations that have not finished are ignored; failed file operations only
 * add to `errors`, failed searches are listed with `failed`. Operations inside Code Mode are not seen.
 */
export function fileActivity(messages: ReadonlyArray<SessionMessageInfo>, directory: string): FileActivity {
  const byPath = new Map<string, FileEntry>()
  const searches: SearchEntry[] = []

  const entry = (path: string, time: number) => {
    const normalised = normalisePath(path, directory)
    const key = isWindows(normalised) || isWindows(directory) ? normalised.toLowerCase() : normalised
    let file = byPath.get(key)
    if (!file) {
      file = { path: normalised, reads: 0, writes: 0, edits: 0, additions: 0, deletions: 0, errors: 0, lastTime: time }
      byPath.set(key, file)
    }
    file.lastTime = Math.max(file.lastTime, time)
    return file
  }

  for (const message of messages) {
    if (message.type !== "assistant") continue
    for (const part of message.content) {
      if (part.type !== "tool" || !Object.hasOwn(TOOLS, part.name)) continue
      const kind = TOOLS[part.name as keyof typeof TOOLS]
      const state = part.state
      if (state.status !== "completed" && state.status !== "error") continue
      const time = part.time.completed ?? part.time.ran ?? part.time.created
      const input = record(state.input)
      const metadata = record(state.metadata)
      const path = text(input.path)

      if (kind === "search") {
        const failed = state.status === "error"
        const matches = failed || typeof metadata.matches !== "number" ? undefined : count(metadata.matches)
        searches.push({ tool: part.name, path: normalisePath(path ?? ".", directory), matches, failed, time })
        continue
      }
      if (state.status === "error") {
        if (path !== undefined) entry(path, time).errors++
        continue
      }
      if (kind === "read" && path !== undefined) entry(path, time).reads++
      if (kind === "write" && path !== undefined) {
        const file = entry(path, time)
        file.writes++
        file.additions += lineCount(text(input.content) ?? "")
      }
      if (kind === "edit") {
        // One edit can touch several files; `metadata.files` says which, and how much.
        const touched = Array.isArray(metadata.files) ? metadata.files.map(record) : []
        const named = touched.flatMap((item) => {
          const file = text(item.file)
          return file === undefined
            ? []
            : [{ file, additions: count(item.additions), deletions: count(item.deletions) }]
        })
        if (named.length === 0 && path !== undefined) entry(path, time).edits++
        // A file listed twice in one call is still one edit; its line counts add up.
        const edited = new Set<FileEntry>()
        for (const item of named) {
          const file = entry(item.file, time)
          if (!edited.has(file)) file.edits++
          edited.add(file)
          file.additions += item.additions
          file.deletions += item.deletions
        }
      }
    }
  }
  return {
    files: [...byPath.values()].sort((a, b) => b.lastTime - a.lastTime),
    searches: searches.sort((a, b) => b.time - a.time),
  }
}
