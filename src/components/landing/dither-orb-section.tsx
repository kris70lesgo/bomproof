"use client"

import * as React from "react"
import Link from "next/link"
import {
  createChatcnSpeechLevel,
  DitherOrb,
  type OrbState,
} from "@/components/ui/dither-orb"

const STATES = {
  idle: { label: "Ready", detail: "Ready for a BOM comparison." },
  connecting: { label: "Reading BOMs", detail: "Reading the vendor and firmware inventories." },
  listening: { label: "Extracting records", detail: "Normalizing software, crypto, and AI components." },
  thinking: { label: "Comparing records", detail: "Comparing identifiers and declared versions." },
  speaking: { label: "Findings ready", detail: "Review conflicts, undeclared items, and evidence." },
  interrupted: { label: "Check interrupted", detail: "The comparison stopped before it could finish." },
  muted: { label: "Preview paused", detail: "Select another stage to continue the preview." },
  error: { label: "Evidence unavailable", detail: "Review scanner coverage before drawing conclusions." },
} satisfies Record<OrbState, { label: string; detail: string }>

/** A sample risk check that plays until the visitor picks a stage. */
const SCRIPT: [OrbState, number][] = [
  ["connecting", 1400],
  ["listening", 3400],
  ["thinking", 1800],
  ["speaking", 4200],
  ["idle", 1400],
]

export default function DitherOrbSection() {
  const [state, setState] = React.useState<OrbState>("connecting")
  const [auto, setAuto] = React.useState(true)
  const user = React.useMemo(() => createChatcnSpeechLevel({ seed: 3 }), [])
  const agent = React.useMemo(() => createChatcnSpeechLevel({ seed: 7, loudness: 0.85 }), [])

  React.useEffect(() => {
    user.setSpeaking(state === "listening")
    agent.setSpeaking(state === "speaking")
  }, [state, user, agent])

  React.useEffect(() => {
    if (!auto) return
    let step = 0
    let timer = 0
    const next = () => {
      const [s, ms] = SCRIPT[step % SCRIPT.length]
      setState(s)
      step++
      timer = window.setTimeout(next, ms)
    }
    next()
    return () => window.clearTimeout(timer)
  }, [auto])

  return (
    <div className="flex w-full flex-col items-center justify-center gap-8 px-6 py-12 sm:py-16">
      <div className="max-w-xl text-center">
        <h2 id="risk-preview-title" className="text-[clamp(2rem,4vw,3.5rem)] leading-[1.05] font-medium tracking-[-0.035em]">
          Follow the audit evidence.
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-neutral-600">
          Preview the review stages, then compare your own BOM files in the workspace.
        </p>
      </div>
      <div className="flex flex-col items-center gap-4">
        <DitherOrb
          size="lg"
          state={state}
          label={`Risk check preview: ${STATES[state].label}`}
          inputLevel={user.getLevel}
          outputLevel={agent.getLevel}
        />
        <div aria-live={auto ? "off" : "polite"} className="min-h-[3.5rem] max-w-sm text-center">
          <p className="text-sm font-medium">{STATES[state].label}</p>
          <p className="mt-1 text-sm leading-snug text-neutral-600">{STATES[state].detail}</p>
        </div>
      </div>
      <fieldset className="flex max-w-lg flex-wrap justify-center gap-1">
        <legend className="sr-only">Risk check preview stages</legend>
        {(Object.keys(STATES) as OrbState[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={s === state}
            onClick={() => {
              setAuto(false)
              setState(s)
            }}
            className="text-[0.8125rem]/[1.25rem] text-(color:--chatcn-fg-subtle) hover:text-(color:--chatcn-fg) hover:bg-(color:--chatcn-fill) aria-pressed:bg-(color:--chatcn-fill-active) aria-pressed:text-(color:--chatcn-fg) rounded-(--chatcn-radius-md) h-7 px-2.5 font-medium transition-colors"
          >
            {STATES[s].label}
          </button>
        ))}
      </fieldset>
      <Link href="/dashboard" className="text-sm font-medium underline underline-offset-4">
        Open dashboard
      </Link>
    </div>
  )
}
