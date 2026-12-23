import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, FilePlus2, FolderOpen, Save, Trash2, Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { dayToDate } from '../../../game/calendar'
import { MAX_MANUAL_SAVES } from '../../../save/manager'
import { useGameStore } from '../../../store/gameStore'
import { currentPlaySeconds, useSaveStore } from '../../../store/saveStore'
import { useSettingsStore } from '../../../store/settingsStore'
import { useUiStore } from '../../../store/uiStore'
import { formatDate, formatDuration, formatMoney, formatMonth, formatRealTime } from '../../common/format'
import type { SaveMeta } from '../../../save/format'

/** Spielstände: speichern, laden, überschreiben, löschen, exportieren, importieren, neues Spiel. */
export function SavesApp() {
  const { t } = useTranslation()
  const game = useGameStore((s) => s.game)
  const { saves, persistent, ready, gameId, lastSavedAt, protectedStorage } = useSaveStore()
  const store = useSaveStore.getState
  const autosaveOn = useSettingsStore((s) => s.autosave)
  const setSettings = useSettingsStore((s) => s.set)
  const showToast = useUiStore((s) => s.showToast)
  const showDocument = useUiStore((s) => s.showDocument)
  const date = dayToDate(game.day)
  const [name, setName] = useState(() => `${game.companyName} – ${formatMonth(date.year, date.month)}`)
  const fileInput = useRef<HTMLInputElement>(null)
  const manual = saves.filter((m) => !m.auto).length

  const saveError = (e: string) => showToast('error', t(`saves.error.${e}`, { max: MAX_MANUAL_SAVES }))

  return (
    <div className="space-y-5">
      {ready && !persistent && (
        <p className="rounded-lg bg-amber-400/15 px-3 py-2 text-xs text-amber-200">
          {t('saves.notPersistent')}
        </p>
      )}
      {ready && persistent && protectedStorage === true && (
        <p className="rounded-lg bg-emerald-400/10 px-3 py-2 text-xs text-emerald-200">
          {t('saves.protected')}
        </p>
      )}
      {ready && persistent && protectedStorage === false && (
        <div className="rounded-lg bg-amber-400/15 px-3 py-2 text-xs text-amber-200">
          <p>{t('saves.notProtected')}</p>
          <button
            type="button"
            onClick={() => void store().protectStorage()}
            className="mt-1.5 rounded-md border border-amber-200/40 px-2 py-0.5 hover:bg-amber-200/10"
          >
            {t('saves.protectButton')}
          </button>
        </div>
      )}

      <Section title={t('saves.current')}>
        <div className="mb-2 text-sm">
          <div className="font-semibold">{game.companyName}</div>
          <div className="text-xs text-slate-400">
            {formatDate(date)} · {formatMoney(game.money)} ·{' '}
            {t('saves.playTime', { time: formatDuration(t, currentPlaySeconds()) })}
            <br />
            {lastSavedAt
              ? t('saves.lastSaved', { time: formatRealTime(lastSavedAt) })
              : t('saves.neverSaved')}
          </div>
        </div>
        {gameId ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              void store()
                .saveAs(name)
                .then((r) =>
                  r.ok ? showToast('success', t('saves.saved', { name: r.meta.name })) : saveError(r.error),
                )
            }}
          >
            <input
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
              aria-label={t('saves.slotName')}
              className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-sm outline-none focus:border-signal"
            />
            <button
              type="submit"
              disabled={!name.trim()}
              className="flex items-center gap-1.5 rounded-lg bg-signal px-3 py-1.5 text-sm font-semibold text-tablet hover:brightness-110 disabled:opacity-40"
            >
              <Save className="size-4" /> {t('saves.save')}
            </button>
          </form>
        ) : (
          <p className="text-xs text-slate-400">{t('saves.noGame')}</p>
        )}
        <label className="mt-2 flex items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={autosaveOn}
            onChange={(e) => setSettings({ autosave: e.target.checked })}
          />
          {t('saves.autosave')}
        </label>
        <div className="mt-2 flex flex-wrap gap-2">
          <SmallButton icon={<Download className="size-3.5" />} onClick={() => store().exportCurrent()}>
            {t('saves.exportCurrent')}
          </SmallButton>
          <SmallButton
            icon={<FilePlus2 className="size-3.5" />}
            onClick={() => {
              useGameStore.getState().setSpeed(0)
              showDocument({ kind: 'welcome', returnable: true })
            }}
          >
            {t('saves.newGame')}
          </SmallButton>
        </div>
      </Section>

      <Section title={t('saves.list', { count: saves.length })}>
        {saves.length === 0 ? (
          <p className="text-sm text-slate-400">{ready ? t('saves.empty') : t('saves.loading')}</p>
        ) : (
          <ul className="space-y-2">
            {saves.map((m) => (
              <SaveRow key={m.id} meta={m} current={m.gameId === gameId} />
            ))}
          </ul>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <SmallButton icon={<Upload className="size-3.5" />} onClick={() => fileInput.current?.click()}>
            {t('saves.import')}
          </SmallButton>
          <span className="text-[11px] text-slate-500">
            {t('saves.slots', { count: manual, max: MAX_MANUAL_SAVES })}
          </span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          data-testid="import-file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            void store()
              .importFile(file)
              .then((r) =>
                r.ok
                  ? showToast('success', t('saves.imported', { name: r.file.meta.name }))
                  : saveError(r.error),
              )
          }}
        />
        <p className="mt-2 text-[11px] text-slate-500">{t('saves.help')}</p>
      </Section>
    </div>
  )
}

function SaveRow({ meta, current }: { meta: SaveMeta; current: boolean }) {
  const { t } = useTranslation()
  const showToast = useUiStore((s) => s.showToast)
  const store = useSaveStore.getState
  const loadError = (e: string) => showToast('error', t(`saves.error.${e}`))
  return (
    <li className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{meta.name}</span>
            {meta.auto && (
              <span className="shrink-0 rounded bg-sky-400/20 px-1.5 text-[10px] text-sky-200 uppercase">
                {t('saves.auto')}
              </span>
            )}
            {current && (
              <span className="shrink-0 rounded bg-emerald-400/20 px-1.5 text-[10px] text-emerald-200 uppercase">
                {t('saves.thisGame')}
              </span>
            )}
          </div>
          <div className="text-xs text-slate-400">
            {meta.companyName} · {formatDate(dayToDate(meta.day))} · {formatMoney(meta.money)}
          </div>
          <div className="text-[11px] text-slate-500">
            {formatRealTime(meta.savedAt)} ·{' '}
            {t('saves.playTime', { time: formatDuration(t, meta.playSeconds) })}
          </div>
        </div>
      </div>
      <div className="mt-1.5 flex flex-wrap justify-end gap-1">
        <ConfirmButton
          icon={<FolderOpen className="size-3.5" />}
          label={t('saves.load')}
          confirm={t('saves.confirmLoad')}
          primary
          onConfirm={() =>
            void store()
              .load(meta.id)
              .then((r) =>
                r.ok ? showToast('success', t('saves.loaded', { name: meta.name })) : loadError(r.error),
              )
          }
        />
        {!meta.auto && (
          <ConfirmButton
            icon={<Save className="size-3.5" />}
            label={t('saves.overwrite')}
            confirm={t('saves.confirmOverwrite')}
            onConfirm={() =>
              void store()
                .overwrite(meta.id)
                .then((r) =>
                  r.ok ? showToast('success', t('saves.saved', { name: meta.name })) : loadError(r.error),
                )
            }
          />
        )}
        <SmallButton
          icon={<Download className="size-3.5" />}
          onClick={() =>
            void store()
              .exportSave(meta.id)
              .then((r) => !r.ok && loadError(r.error))
          }
        >
          {t('saves.export')}
        </SmallButton>
        <ConfirmButton
          icon={<Trash2 className="size-3.5" />}
          label={t('saves.delete')}
          confirm={t('saves.confirmDelete')}
          danger
          onConfirm={() => void store().remove(meta.id)}
        />
      </div>
    </li>
  )
}

/** Erster Klick fragt nach, zweiter führt aus (nach 4 s zurück). */
function ConfirmButton({
  icon,
  label,
  confirm,
  onConfirm,
  primary,
  danger,
}: {
  icon: ReactNode
  label: string
  confirm: string
  onConfirm: () => void
  primary?: boolean
  danger?: boolean
}) {
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const timer = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(timer)
  }, [armed])
  return (
    <SmallButton
      icon={icon}
      primary={primary && !armed}
      danger={armed && danger}
      warn={armed && !danger}
      onClick={() => {
        if (!armed) return setArmed(true)
        setArmed(false)
        onConfirm()
      }}
    >
      {armed ? confirm : label}
    </SmallButton>
  )
}

function SmallButton({
  icon,
  onClick,
  children,
  primary,
  danger,
  warn,
}: {
  icon: ReactNode
  onClick: () => void
  children: ReactNode
  primary?: boolean
  danger?: boolean
  warn?: boolean
}) {
  const tone = danger
    ? 'bg-red-500/80 text-white'
    : warn
      ? 'bg-amber-400 text-tablet'
      : primary
        ? 'bg-signal/20 text-signal hover:bg-signal/30'
        : 'bg-white/5 text-slate-200 hover:bg-white/10'
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs ${tone}`}
    >
      {icon}
      {children}
    </button>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-1.5 text-xs tracking-widest text-slate-500 uppercase">{title}</h3>
      {children}
    </section>
  )
}
