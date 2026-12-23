import { useUiStore } from '../../store/uiStore'

/** Kurze Hinweismeldung oben in der Mitte (z. B. „Nicht genug Geld“). */
export function ToastView() {
  const toast = useUiStore((s) => s.toast)
  if (!toast) return null
  const color =
    toast.kind === 'error'
      ? 'border-red-400/50 text-red-200'
      : toast.kind === 'success'
        ? 'border-emerald-400/50 text-emerald-200'
        : 'border-sky-400/40 text-sky-100'
  return (
    <div
      key={toast.id}
      role="status"
      className={`paper-in pointer-events-none rounded-xl border bg-slate-900/90 px-4 py-2 text-sm shadow-lg ${color}`}
    >
      {toast.text}
    </div>
  )
}
