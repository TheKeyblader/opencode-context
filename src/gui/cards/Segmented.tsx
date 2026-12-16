import { For, type JSX } from "solid-js"
import { SUBTLE } from "../charts/palette"

/** Small toggle buttons for one choice among a few, with `aria-pressed` on the chosen one. */
export function Segmented<T extends string>(props: {
  readonly value: T
  readonly options: ReadonlyArray<{ readonly value: T; readonly label: string }>
  readonly onChange: (value: T) => void
}): JSX.Element {
  return (
    <span style={{ display: "inline-flex", gap: "2px" }}>
      <For each={props.options}>
        {(option) => (
          <button
            type="button"
            aria-pressed={props.value === option.value}
            onClick={() => props.onChange(option.value)}
            style={{
              border: "none",
              "border-radius": "5px",
              padding: "1px 6px",
              font: "inherit",
              "font-size": "11px",
              color: "inherit",
              cursor: "pointer",
              background: props.value === option.value ? SUBTLE : "transparent",
              opacity: props.value === option.value ? 1 : 0.6,
            }}
          >
            {option.label}
          </button>
        )}
      </For>
    </span>
  )
}
