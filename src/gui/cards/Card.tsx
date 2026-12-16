import type { JSX } from "solid-js"

/** A titled block of the panel; `actions` sits at the right of the title. */
export function Card(props: {
  readonly title: string
  readonly actions?: JSX.Element
  readonly children: JSX.Element
}): JSX.Element {
  return (
    <section style={{ display: "flex", "flex-direction": "column", gap: "8px", padding: "12px 0" }}>
      <header style={{ display: "flex", "align-items": "center", "justify-content": "space-between" }}>
        <h3 style={{ margin: 0, "font-size": "13px", "font-weight": "600" }}>{props.title}</h3>
        {props.actions}
      </header>
      {props.children}
    </section>
  )
}

/** One `label … value` line of a card. */
export function Row(props: { readonly label: string; readonly value: string; readonly hint?: string }): JSX.Element {
  return (
    <div
      title={props.hint}
      style={{ display: "flex", "justify-content": "space-between", gap: "8px", "font-size": "12px" }}
    >
      <span style={{ opacity: 0.7 }}>{props.label}</span>
      <span style={{ "font-variant-numeric": "tabular-nums" }}>{props.value}</span>
    </div>
  )
}
