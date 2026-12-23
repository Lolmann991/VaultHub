import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useUiStore } from '../../store/uiStore'
import { AbroadApp } from './apps/AbroadApp'
import { FinanceApp } from './apps/FinanceApp'
import { MarketingApp } from './apps/MarketingApp'
import { MessagesApp } from './apps/MessagesApp'
import { PartnersApp } from './apps/PartnersApp'
import { NetworkApp } from './apps/NetworkApp'
import { ResearchApp } from './apps/ResearchApp'
import { SavesApp } from './apps/SavesApp'
import { CustomersApp } from './apps/CustomersApp'
import { TariffsApp } from './apps/TariffsApp'

/** Geöffnete Tablet-App als Fenster links. */
export function AppWindow() {
  const { t } = useTranslation()
  const openApp = useUiStore((s) => s.openApp)
  const setOpenApp = useUiStore((s) => s.setOpenApp)
  if (!openApp) return null

  return (
    <div
      className={`tablet pointer-events-auto flex max-h-full flex-col ${openApp === 'research' ? 'w-[46rem]' : 'w-[30rem]'}`}
    >
      <div className="tablet-screen flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
          <h2 className="text-sm font-semibold tracking-wide">{t(`apps.${openApp}`)}</h2>
          <button
            type="button"
            onClick={() => setOpenApp(null)}
            className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label={t('apps.close')}
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          {openApp === 'network' && <NetworkApp />}
          {openApp === 'finance' && <FinanceApp />}
          {openApp === 'messages' && <MessagesApp />}
          {openApp === 'tariffs' && <TariffsApp />}
          {openApp === 'customers' && <CustomersApp />}
          {openApp === 'saves' && <SavesApp />}
          {openApp === 'research' && <ResearchApp />}
          {openApp === 'marketing' && <MarketingApp />}
          {openApp === 'partners' && <PartnersApp />}
          {openApp === 'abroad' && <AbroadApp />}
        </div>
      </div>
    </div>
  )
}
