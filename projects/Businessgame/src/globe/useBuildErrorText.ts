import { useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { NODE } from '../game/data/network'
import type { BuildError } from '../game/network/build'

/** Übersetzt Baufehler in einen Hinweistext. */
export function useBuildErrorText(): (
  reason: BuildError | 'outsideRegion' | 'needEntity' | 'nothingToBuild',
) => string {
  const { t } = useTranslation()
  return useCallback((reason) => t(`buildError.${reason}`, { max: NODE.maxLinks }), [t])
}
