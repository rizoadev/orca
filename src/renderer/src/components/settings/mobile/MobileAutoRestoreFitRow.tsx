import { useAppStoreKey } from '@/store/use-app-store-keys'
import { appStoreActions } from '@/store/actions'
import { MobileAutoRestoreFitSection } from './MobileAutoRestoreFitSection'

/** Self-contained settings row so MobilePane stays under its line budget. */
export function MobileAutoRestoreFitRow(): React.JSX.Element {
  const autoRestoreFitMs = useAppStoreKey(
    'settings',
    (settings) => settings?.mobileAutoRestoreFitMs ?? null
  )
  const updateSettings = appStoreActions.updateSettings
  return (
    <div data-settings-row="" className="py-4">
      <MobileAutoRestoreFitSection
        autoRestoreFitMs={autoRestoreFitMs}
        onAutoRestoreFitChange={(ms) => void updateSettings({ mobileAutoRestoreFitMs: ms })}
      />
    </div>
  )
}
