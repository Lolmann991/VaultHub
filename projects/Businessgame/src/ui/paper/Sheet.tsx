import type { CSSProperties, ReactNode } from 'react'

/** Ein Blatt Papier auf dem Schreibtisch (leicht gedreht). */
export function Sheet({ children, rotate, wide }: { children: ReactNode; rotate: number; wide?: boolean }) {
  return (
    <div
      className={`paper paper-in pointer-events-auto relative px-6 pt-5 pb-5 text-ink ${wide ? 'w-80' : 'w-72'}`}
      style={{ '--paper-rot': `${rotate}deg` } as CSSProperties}
    >
      {children}
    </div>
  )
}

/** Zeile Beschriftung – Wert auf Papier */
export function PaperRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-b border-ink/15 py-0.5 text-sm">
      <span className="opacity-75">{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  )
}
