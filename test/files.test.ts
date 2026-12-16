import type {
  SessionMessageAssistant,
  SessionMessageAssistantTool,
  SessionMessageToolStateCompleted,
  SessionMessageToolStateError,
  SessionMessageToolStateRunning,
} from "@opencode/client"
import { describe, expect, it } from "vitest"
import { fileActivity, normalisePath } from "../src/core/files"

const SECRET = "SECRET-CONTENT"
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
const tool = (name: string, state: SessionMessageAssistantTool["state"], created: number) =>
  ({ type: "tool", id: `t${++counter}`, name, state, time: { created } }) satisfies SessionMessageAssistantTool
const assistant = (...content: SessionMessageAssistantTool[]) =>
  ({
    id: `a${++counter}`,
    time: { created: 1 },
    type: "assistant",
    agent: "build",
    model,
    content,
  }) satisfies SessionMessageAssistant

const POSIX = "/home/me/proj"
const WIN = "C:\\Work\\Proj"

describe("normalisePath", () => {
  it.each([
    ["/home/me/proj/src/a.ts", POSIX, "src/a.ts"],
    ["/home/me/project/a.ts", POSIX, "/home/me/project/a.ts"],
    ["/elsewhere/a.ts", POSIX, "/elsewhere/a.ts"],
    ["./src/a.ts", POSIX, "src/a.ts"],
    ["/home/me/proj/", POSIX + "/", "."],
    ["c:\\work\\proj\\src\\a.ts", WIN, "src/a.ts"],
    ["C:/Work/Proj/src/a.ts", WIN + "\\", "src/a.ts"],
    ["D:\\Other\\a.ts", WIN, "D:/Other/a.ts"],
    ["C:\\Work\\ProjX\\a.ts", WIN, "C:/Work/ProjX/a.ts"],
  ])("%s in %s → %s", (path, directory, expected) => {
    expect(normalisePath(path, directory)).toBe(expected)
  })
})

describe("fileActivity", () => {
  it("counts each file tool and sorts files by last touch", () => {
    const { files } = fileActivity(
      [
        assistant(
          tool("read", done({ path: `${POSIX}/a.ts`, offset: 1, limit: 10 }), 10),
          tool("read", done({ path: `${POSIX}/a.ts` }), 20),
          tool("write", done({ path: `${POSIX}/b.ts`, content: "l1\nl2\nl3\n" }), 15),
          tool(
            "edit",
            done(
              { path: `${POSIX}/c.ts`, oldString: SECRET, newString: SECRET },
              { files: [{ file: `${POSIX}/c.ts`, status: "modified", additions: 3, deletions: 1, patch: SECRET }] },
            ),
            12,
          ),
        ),
      ],
      POSIX,
    )
    expect(files).toEqual([
      { path: "a.ts", reads: 2, writes: 0, edits: 0, additions: 0, deletions: 0, errors: 0, lastTime: 20 },
      { path: "b.ts", reads: 0, writes: 1, edits: 0, additions: 3, deletions: 0, errors: 0, lastTime: 15 },
      { path: "c.ts", reads: 0, writes: 0, edits: 1, additions: 3, deletions: 1, errors: 0, lastTime: 12 },
    ])
  })

  it("splits an edit across every file its metadata lists, and falls back to the input path", () => {
    const { files } = fileActivity(
      [
        assistant(
          tool(
            "edit",
            done(
              { path: `${POSIX}/x.ts` },
              {
                files: [
                  { file: `${POSIX}/x.ts`, additions: 1, deletions: 0 },
                  { file: `${POSIX}/y.ts`, additions: 2, deletions: 2 },
                ],
              },
            ),
            5,
          ),
          tool("edit", done({ path: `${POSIX}/z.ts` }), 6),
        ),
      ],
      POSIX,
    )
    expect(files.map((f) => [f.path, f.edits, f.additions, f.deletions]).sort()).toEqual([
      ["x.ts", 1, 1, 0],
      ["y.ts", 1, 2, 2],
      ["z.ts", 1, 0, 0],
    ])
  })

  it("counts failures as errors only, and ignores unfinished and unknown tools", () => {
    const { files, searches } = fileActivity(
      [
        assistant(
          tool("read", failed({ path: `${POSIX}/a.ts` }), 5),
          tool("read", running({ path: `${POSIX}/b.ts` }), 6),
          tool("bash", done({ path: `${POSIX}/c.ts` }), 7),
        ),
      ],
      POSIX,
    )
    expect(files).toEqual([
      { path: "a.ts", reads: 0, writes: 0, edits: 0, additions: 0, deletions: 0, errors: 1, lastTime: 5 },
    ])
    expect(searches).toEqual([])
  })

  it("groups Windows paths case-insensitively and keeps paths outside the directory as given", () => {
    const { files } = fileActivity(
      [
        assistant(
          tool("read", done({ path: "C:\\Work\\Proj\\Src\\A.ts" }), 1),
          tool("read", done({ path: "c:/work/proj/src/a.ts" }), 2),
          tool("read", done({ path: "D:\\Other\\n.txt" }), 3),
        ),
      ],
      WIN,
    )
    expect(files.map((f) => [f.path, f.reads])).toEqual([
      ["D:/Other/n.txt", 1],
      ["Src/A.ts", 2],
    ])
  })

  it("counts a file listed twice in one edit as one edit, with both line counts", () => {
    const { files } = fileActivity(
      [
        assistant(
          tool(
            "edit",
            done(
              { path: `${POSIX}/x.ts` },
              {
                files: [
                  { file: `${POSIX}/x.ts`, additions: 1, deletions: 2 },
                  { file: `${POSIX}/x.ts`, additions: 3, deletions: 0 },
                ],
              },
            ),
            5,
          ),
          tool("edit", done({ oldString: SECRET }), 6),
        ),
      ],
      POSIX,
    )
    expect(files.map((f) => [f.path, f.edits, f.additions, f.deletions])).toEqual([["x.ts", 1, 4, 2]])
  })

  it("lists searches newest first with their match count and no pattern, failed ones flagged", () => {
    const { searches } = fileActivity(
      [
        assistant(
          tool("grep", done({ pattern: SECRET, path: `${POSIX}/src` }, { matches: 7 }), 1),
          tool("glob", done({ pattern: SECRET }), 2),
          tool("grep", failed({ pattern: SECRET }), 3),
        ),
      ],
      POSIX,
    )
    expect(searches).toEqual([
      { tool: "grep", path: ".", matches: undefined, failed: true, time: 3 },
      { tool: "glob", path: ".", matches: undefined, failed: false, time: 2 },
      { tool: "grep", path: "src", matches: 7, failed: false, time: 1 },
    ])
  })

  it("never copies content, patterns, patches or old and new strings", () => {
    const result = fileActivity(
      [
        assistant(
          tool("write", done({ path: `${POSIX}/w.ts`, content: SECRET }), 1),
          tool(
            "edit",
            done(
              { path: `${POSIX}/e.ts`, oldString: SECRET, newString: SECRET },
              { files: [{ file: `${POSIX}/e.ts`, additions: 1, deletions: 1, patch: SECRET }] },
            ),
            2,
          ),
          tool("grep", done({ pattern: SECRET, path: POSIX }, { matches: 1 }), 3),
          tool("read", failed({ path: `${POSIX}/r.ts` }), 4),
        ),
      ],
      POSIX,
    )
    expect(result.files).toHaveLength(3)
    expect(JSON.stringify(result)).not.toContain(SECRET)
  })
})
