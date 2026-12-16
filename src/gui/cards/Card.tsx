import { createSignal, Show, type JSX } from "solid-js"
import { SUBTLE } from "../charts/palette"

const TITLE: JSX.CSSProperties = {
  margin: 0,
  "font-size": "11px",
  "font-weight": "600",
  "letter-spacing": "0.04em",
  "text-transform": "uppercase",
  opacity: 0.7,
}

/**
 * A framed, titled block of the panel; `actions` sits at the right of the title. A `collapsible` card folds to its
 * title row, starting open or closed as `defaultOpen` says (open by default); its actions show only while it is open.
 */
export function Card(props: {
  readonly title: string
  readonly actions?: JSX.Element
  readonly collapsible?: boolean
  readonly defaultOpen?: boolean
  readonly children: JSX.Element
}): JSX.Element {
  // Read once: the default applies when the card mounts, then the user's choice holds.
  const [open, setOpen] = createSignal(props.defaultOpen ?? true)
  const shown = () => !props.collapsible || open()

  return (
    <section
      style={{
        display: "flex",
        "flex-direction": "column",
        gap: "10px",
        padding: "12px",
        border: `1px solid ${SUBTLE}`,
        "border-radius": "8px",
      }}
    >
      <header style={{ display: "flex", "align-items": "center", "justify-content": "space-between" }}>
        <Show when={props.collapsible} fallback={<h3 style={TITLE}>{props.title}</h3>}>
          <h3 style={{ margin: 0 }}>
            <button
              type="button"
              aria-expanded={open()}
              onClick={() => setOpen(!open())}
              style={{
                ...TITLE,
                display: "flex",
                "align-items": "center",
                gap: "6px",
                padding: 0,
                border: "none",
                background: "none",
                color: "inherit",
                cursor: "pointer",
              }}
            >
              <span aria-hidden="true">{open() ? "▾" : "▸"}</span>
              {props.title}
            </button>
          </h3>
        </Show>
        <Show when={shown()}>{props.actions}</Show>
      </header>
      <Show when={shown()}>{props.children}</Show>
    </section>
  )
}

/** Grid of {@link Tile}s: as many columns of at least 120px as the width allows. */
export function TileGrid(props: { readonly children: JSX.Element }): JSX.Element {
  return (
    <div style={{ display: "grid", "grid-template-columns": "repeat(auto-fill, minmax(120px, 1fr))", gap: "8px" }}>
      {props.children}
    </div>
  )
}

/** A metric: a small muted label above a larger value. */
export function Tile(props: { readonly label: string; readonly value: string; readonly hint?: string }): JSX.Element {
  return (
    <div title={props.hint} style={{ padding: "8px 10px", background: SUBTLE, "border-radius": "6px", "min-width": 0 }}>
      <div style={{ "font-size": "11px", opacity: 0.7 }}>{props.label}</div>
      <div style={{ "font-size": "15px", "font-weight": "600", "font-variant-numeric": "tabular-nums" }}>
        {props.value}
      </div>
    </div>
  )
}
