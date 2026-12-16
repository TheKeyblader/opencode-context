/** Options of {@link describeShape}. */
export interface ShapeOptions {
  /** Maximum nesting depth that is described; deeper values become `{ t: "depth" }`. Defaults to 8. */
  readonly maxDepth?: number
}

/**
 * Property keys whose string value is an enum-like discriminator, never free text. Their value is kept when short.
 * Do not add keys that can hold names typed by the user, paths, titles or messages: `name`, `title`, `label`, `path`,
 * `text`, and `key`, which can be an instruction file path.
 */
export const ENUM_KEYS: ReadonlySet<string> = new Set([
  "type",
  "role",
  "kind",
  "mode",
  "providerID",
  "agent",
  "variant",
  "status",
])

/** Longest allow-listed string that is kept; a longer one is described by its length only. */
export const ENUM_VALUE_MAX = 64

const SAMPLE = 3

/** Description of a value's structure. Contains no string content except short allow-listed enum values. */
export type Shape = { readonly t: string; readonly [field: string]: unknown }

/**
 * Describes the structure of a value without its content, so hook payloads can be inspected without leaking prompts,
 * file contents or tool output.
 *
 * - Strings become `{ t: "string", len }`; the value is kept (`v`) only when the property key is in {@link ENUM_KEYS}
 *   and the string is at most {@link ENUM_VALUE_MAX} characters.
 * - Numbers, booleans and `null` keep their value: token counts are not content.
 * - Objects list their keys (kept as-is, tool names are keys) with the description of each value.
 * - Arrays give their length and the first and last 3 elements, with their index.
 * - Nesting is cut at `maxDepth`; a reference to an ancestor is reported as a cycle.
 *
 * @param value - Any value, including cyclic structures.
 * @param options - See {@link ShapeOptions}.
 * @returns A JSON-serialisable description.
 */
export function describeShape(value: unknown, options: ShapeOptions = {}): Shape {
  return describe(value, undefined, options.maxDepth ?? 8, 0, new Set())
}

function describe(
  value: unknown,
  key: string | undefined,
  maxDepth: number,
  depth: number,
  ancestors: Set<object>,
): Shape {
  if (value === null) return { t: "null" }
  switch (typeof value) {
    case "string":
      if (key !== undefined && ENUM_KEYS.has(key) && value.length <= ENUM_VALUE_MAX) {
        return { t: "string", len: value.length, v: value }
      }
      return { t: "string", len: value.length }
    case "number":
      return { t: "number", v: Number.isFinite(value) ? value : String(value) }
    case "boolean":
      return { t: "boolean", v: value }
    case "undefined":
      return { t: "undefined" }
    case "bigint":
      return { t: "bigint" }
    case "symbol":
      return { t: "symbol" }
    case "function":
      return { t: "function" }
  }

  const object = value as object
  if (ancestors.has(object)) return { t: "cycle" }
  if (depth >= maxDepth) return { t: "depth" }

  ancestors.add(object)
  try {
    if (Array.isArray(object)) {
      const len = object.length
      const indexes = len <= SAMPLE * 2 ? range(0, len) : [...range(0, SAMPLE), ...range(len - SAMPLE, len)]
      const items = indexes.map((i) => ({ i, v: describe(object[i], undefined, maxDepth, depth + 1, ancestors) }))
      return { t: "array", len, items }
    }
    const props: Record<string, Shape> = {}
    for (const k of Object.keys(object)) {
      props[k] = describe((object as Record<string, unknown>)[k], k, maxDepth, depth + 1, ancestors)
    }
    return { t: "object", props }
  } finally {
    ancestors.delete(object)
  }
}

function range(from: number, to: number): number[] {
  const out: number[] = []
  for (let i = from; i < to; i++) out.push(i)
  return out
}

const NON_FINITE = new Set(["NaN", "Infinity", "-Infinity"])
const LEAF_KINDS = new Set(["null", "undefined", "bigint", "symbol", "function", "cycle", "depth"])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function hasOnly(node: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(node).every((k) => allowed.includes(k))
}

function isNode(value: unknown, key: string | undefined): boolean {
  if (!isRecord(value) || typeof value.t !== "string") return false
  switch (value.t) {
    case "string":
      if (!hasOnly(value, ["t", "len", "v"]) || typeof value.len !== "number") return false
      if (!("v" in value)) return true
      return typeof value.v === "string" && value.v.length <= ENUM_VALUE_MAX && key !== undefined && ENUM_KEYS.has(key)
    case "number":
      return (
        hasOnly(value, ["t", "v"]) &&
        (typeof value.v === "number" || (typeof value.v === "string" && NON_FINITE.has(value.v)))
      )
    case "boolean":
      return hasOnly(value, ["t", "v"]) && typeof value.v === "boolean"
    case "array":
      return (
        hasOnly(value, ["t", "len", "items"]) &&
        typeof value.len === "number" &&
        Array.isArray(value.items) &&
        value.items.every(
          (item: unknown) =>
            isRecord(item) && hasOnly(item, ["i", "v"]) && typeof item.i === "number" && isNode(item.v, undefined),
        )
      )
    case "object":
      return (
        hasOnly(value, ["t", "props"]) &&
        isRecord(value.props) &&
        Object.entries(value.props).every(([k, child]) => isNode(child, k))
      )
    default:
      return LEAF_KINDS.has(value.t) && hasOnly(value, ["t"])
  }
}

/**
 * Checks that a value is a tree {@link describeShape} could have produced, so a server can write a shape received from
 * a caller without trusting it to have stripped content. Only enum-like string values under {@link ENUM_KEYS} (at most
 * {@link ENUM_VALUE_MAX} characters) may carry text; unknown node kinds and unknown fields are rejected.
 *
 * @param value - Any value, typically parsed from a request.
 * @returns True when the value is a well-formed shape.
 */
export function isShape(value: unknown): value is Shape {
  return isNode(value, undefined)
}
