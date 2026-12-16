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
  /** Cost of this session alone, not of its own sub-agents (the GUI's `data.session.cost` is that only for a root). */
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

/** The descendants of one session, in tree order. */
export interface Fleet {
  nodes: FleetNode[]
  totals: {
    /** Descendants of the session, at every depth. */
    children: number
    /** Of those, the ones running now. */
    running: number
    /** Sum of the own cost of every descendant. */
    cost: number
    /** The session's own cost plus `cost`: what the session and everything below it spent. */
    withRoot: number
  }
}

const byCreated = (a: FleetInput, b: FleetInput) => a.created - b.created || a.id.localeCompare(b.id)

/**
 * Arranges the descendants of `rootID`: depth-first, siblings by creation time.
 *
 * Only sessions whose `parentID` chain leads to `rootID` are listed. A chain that meets an id missing from `sessions`,
 * or loops, is dropped rather than guessed at, so mounting on a child never lists its parent or siblings. `rootCost` is
 * the root's own cost; the root itself, if in `sessions`, is ignored.
 */
export function fleetTree(rootID: string, sessions: ReadonlyArray<FleetInput>, rootCost: number): Fleet {
  const byID = new Map(sessions.filter((session) => session.id !== rootID).map((session) => [session.id, session]))
  const reachesRoot = (session: FleetInput) => {
    const path = new Set<string>()
    let current: FleetInput | undefined = session
    while (current && !path.has(current.id)) {
      if (current.parentID === rootID) return true
      path.add(current.id)
      current = current.parentID === undefined ? undefined : byID.get(current.parentID)
    }
    return false
  }
  const children = new Map<string, FleetInput[]>()
  for (const session of byID.values()) {
    if (!reachesRoot(session)) continue
    children.set(session.parentID!, [...(children.get(session.parentID!) ?? []), session])
  }

  const nodes: FleetNode[] = []
  const visit = (parent: string, depth: number) => {
    for (const session of (children.get(parent) ?? []).sort(byCreated)) {
      nodes.push({ ...session, depth })
      visit(session.id, depth + 1)
    }
  }
  visit(rootID, 1)

  const cost = nodes.reduce((sum, node) => sum + node.cost, 0)
  return {
    nodes,
    totals: {
      children: nodes.length,
      running: nodes.filter((node) => node.status === "running").length,
      cost,
      withRoot: rootCost + cost,
    },
  }
}

/** Prompt size of the last real step of a session (see {@link timeline}); undefined when it has none loaded. */
export function lastPrompt(messages: ReadonlyArray<SessionMessageInfo>): number | undefined {
  return timeline(messages).points.at(-1)?.prompt
}
