import { useState } from 'react'
import {
  LIVE_MODEL_CUSTOM_ID,
  LIVE_MODEL_DEFAULT_ID,
  LIVE_MODEL_PRESETS
} from '../components/live-call/live-model-presets'

type UseLiveModelPrefsOptions = {
  /** Persist the resolved raw model id (undefined for the default preset / empty custom). */
  persist: (liveModel: string | undefined) => void
}

/**
 * Live model selection state for the voice settings dialog: curated presets plus a free-text
 * custom id. The default preset resolves to undefined so GEMINI_LIVE_MODEL env overrides
 * keep working.
 */
export function useLiveModelPrefs({ persist }: UseLiveModelPrefsOptions): {
  liveModel: string
  customModel: string
  resolveLiveModel: () => string | undefined
  handleLiveModelChange: (value: string) => void
  handleCustomModelChange: (value: string) => void
  handleCustomModelBlur: () => void
  restoreFromPrefs: (liveModelPref?: string) => void
} {
  const [liveModel, setLiveModel] = useState(LIVE_MODEL_DEFAULT_ID)
  const [customModel, setCustomModel] = useState('')

  const resolveLiveModel = (): string | undefined => {
    if (liveModel === LIVE_MODEL_CUSTOM_ID) {
      return customModel.trim() || undefined
    }
    return liveModel === LIVE_MODEL_DEFAULT_ID ? undefined : liveModel
  }

  const handleLiveModelChange = (value: string): void => {
    setLiveModel(value)
    persist(value === LIVE_MODEL_CUSTOM_ID ? customModel.trim() || undefined : value)
  }

  const handleCustomModelChange = (value: string): void => {
    setCustomModel(value)
    persist(value.trim() || undefined)
  }

  const handleCustomModelBlur = (): void => {
    persist(resolveLiveModel())
  }

  /** Restore a persisted raw model id into the dialog's select + custom-input state. */
  const restoreFromPrefs = (liveModelPref?: string): void => {
    if (!liveModelPref) {
      return
    }
    if (LIVE_MODEL_PRESETS.some((preset) => preset.id === liveModelPref)) {
      setLiveModel(liveModelPref)
    } else {
      setLiveModel(LIVE_MODEL_CUSTOM_ID)
      setCustomModel(liveModelPref)
    }
  }

  return {
    liveModel,
    customModel,
    resolveLiveModel,
    handleLiveModelChange,
    handleCustomModelChange,
    handleCustomModelBlur,
    restoreFromPrefs
  }
}
