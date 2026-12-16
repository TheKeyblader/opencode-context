import type { SessionMessageInfo } from "@opencode/client"
import { timeline } from "./timeline"

/** What the Fleet needs to know about one sub-agent session. */
export interface FleetInput {
  id: string
  parentID?: string
  /** The task description the parent gave the sub-agent; empty when none. */
  title: string
  agent: string
  /** Model id (without the provider); empty when unknown. */
  model: string
  status: "idle" | "running"
  /**
   * Cost of the session including its own sub-agents, as the GUI's `data.session.cost` gives it. Totals therefore add
   * up the first level only.
   */
  cost: number
  /** Epoch milliseconds. */
  created: number
  updated: number
  /** Prompt size of the last real step, when the session's messages are loaded. */
  lastPrompt?: number
}

/** A session placed in the tree. */
export interface FleetNode extends FleetInput {
  /** 1 for a direct child of the root, 2 for its children, and so on. */
  depth: number
}

/** The sub-agents of one session, in tree order. */
export interface Fleet {
  nodes: FleetNode[]
  totals: {
    /** Sessions in the tree. */
    children: number
    /** Of those, the ones running now. */
    running: number
    /** Cost of the first level, which already includes the levels below it. */
    cost: number
  }
}

const byCreated = (a: FleetInput, b: FleetInput) => a.created - b.created || a.id.localeCompare(b.id)

/**
 * Arranges sub-agent sessions under `rootID`: depth-first, siblings by creation time. A session whose parent is not in
 * the list hangs under the root, and so does one caught in a parent cycle, so every session appears exactly once. The
 * root itself is ignored if it is in the list.
 */
export function fleetTree(rootID: string, sessions: ReadonlyArray<FleetInput>): Fleet {
  const list = sessions.filter((session) => session.id !== rootID)
  const ids = new Set(list.map((session) => session.id))
  const children = new Map<string, FleetInput[]>()
  for (const session of list) {
    const parent = session.parentID !== undefined && ids.has(session.parentID) ? session.parentID : rootID
    children.set(parent, [...(children.get(parent) ?? []), session])
  }

  const nodes: FleetNode[] = []
  const seen = new Set<string>()
  const visit = (parent: string, depth: number) => {
    for (const session of (children.get(parent) ?? []).sort(byCreated)) {
      if (seen.has(session.id)) continue
      seen.add(session.id)
      nodes.push({ ...session, depth })
      visit(session.id, depth + 1)
    }
  }
  visit(rootID, 1)
  // Sessions in a cycle are not reachable from the root: place them at the first level, oldest first.
  for (const session of list.filter((s) => !seen.has(s.id)).sort(byCreated)) {
    if (seen.has(session.id)) continue
    seen.add(session.id)
    nodes.push({ ...session, depth: 1 })
    visit(session.id, 2)
  }

  return {
    nodes,
    totals: {
      children: nodes.length,
      running: nodes.filter((node) => node.status === "running").length,
      cost: nodes.filter((node) => node.depth === 1).reduce((sum, node) => sum + node.cost, 0),
    },
  }
}

/** Prompt size of the last real step of a session (see {@link timeline}); undefined when it has none loaded. */
export function lastPrompt(messages: ReadonlyArray<SessionMessageInfo>): number | undefined {
  return timeline(messages).points.at(-1)?.prompt
}
