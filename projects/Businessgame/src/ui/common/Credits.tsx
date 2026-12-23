import { useTranslation } from 'react-i18next'

/** Quellenangaben. GeoNames (CC BY 4.0) verlangt eine Namensnennung. */
export function Credits() {
  const { t } = useTranslation()
  return (
    <div className="pointer-events-auto text-[10px] whitespace-nowrap text-slate-500">
      {t('credits.map')}{' '}
      <a
        className="underline hover:text-slate-300"
        href="https://www.naturalearthdata.com/"
        target="_blank"
        rel="noreferrer"
      >
        Natural Earth
      </a>{' '}
      · {t('credits.cities')}{' '}
      <a
        className="underline hover:text-slate-300"
        href="https://www.geonames.org/"
        target="_blank"
        rel="noreferrer"
      >
        GeoNames
      </a>{' '}
      (
      <a
        className="underline hover:text-slate-300"
        href="https://creativecommons.org/licenses/by/4.0/"
        target="_blank"
        rel="noreferrer"
      >
        CC BY 4.0
      </a>
      )
    </div>
  )
}
