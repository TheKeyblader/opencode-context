import type { JSX } from "solid-js"
import { SUBTLE } from "../charts/palette"

/** A framed, titled block of the panel; `actions` sits at the right of the title. */
export function Card(props: {
  readonly title: string
  readonly actions?: JSX.Element
  readonly children: JSX.Element
}): JSX.Element {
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
        <h3
          style={{
            margin: 0,
            "font-size": "11px",
            "font-weight": "600",
            "letter-spacing": "0.04em",
            "text-transform": "uppercase",
            opacity: 0.7,
          }}
        >
          {props.title}
        </h3>
        {props.actions}
      </header>
      {props.children}
    </section>
  )
}

/** Two-column grid of {@link Tile}s. */
export function TileGrid(props: { readonly children: JSX.Element }): JSX.Element {
  return <div style={{ display: "grid", "grid-template-columns": "1fr 1fr", gap: "8px" }}>{props.children}</div>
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
