import type { ReactNode } from 'react'

export function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-white/5 py-1 text-sm">
      <span className="text-slate-400">{label}</span>
      <span className="text-right tabular-nums">{value}</span>
    </div>
  )
}

export function InfoTitle({ icon, kind, name }: { icon: ReactNode; kind: string; name: string }) {
  return (
    <div className="mb-2">
      <div className="flex items-center gap-1.5 text-xs text-signal">
        {icon}
        {kind}
      </div>
      <div className="text-lg leading-tight font-semibold">{name}</div>
    </div>
  )
}
