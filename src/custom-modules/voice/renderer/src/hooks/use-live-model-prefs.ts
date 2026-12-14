import { useState } from 'react'
import {
  isVoiceThinkingLevel,
  type VoiceThinkingLevel
} from '../../../../../shared/voice-call-types'
import {
  LIVE_MODEL_CUSTOM_ID,
  LIVE_MODEL_DEFAULT_ID,
  LIVE_MODEL_PRESETS,
  isTranscribeOnlyLiveModel
} from '../components/live-call/live-model-presets'

/** Persist payload for the Live model + thinking level settings. */
export type LiveModelPersistPayload = {
  liveModel?: string
  liveThinkingLevel?: VoiceThinkingLevel
}

type UseLiveModelPrefsOptions = {
  /** Persist the resolved raw model id + thinking level (undefined = default / unset). */
  persist: (payload: LiveModelPersistPayload) => void
}

type RestoreableVoicePrefs = {
  liveModel?: string
  liveThinkingLevel?: VoiceThinkingLevel
}

/**
 * Live model + thinking level state for the voice settings dialog: curated presets plus a
 * free-text custom id. The default preset resolves to undefined so GEMINI_LIVE_MODEL env
 * overrides keep working.
 */
export function useLiveModelPrefs({ persist }: UseLiveModelPrefsOptions): {
  liveModel: string
  customModel: string
  thinkingLevel: VoiceThinkingLevel
  resolveLiveModel: () => string | undefined
  handleLiveModelChange: (value: string) => void
  handleCustomModelChange: (value: string) => void
  handleCustomModelBlur: () => void
  handleThinkingLevelChange: (value: string) => void
  restoreFromPrefs: (prefs: RestoreableVoicePrefs) => void
} {
  const [liveModel, setLiveModel] = useState(LIVE_MODEL_DEFAULT_ID)
  const [customModel, setCustomModel] = useState('')
  const [thinkingLevel, setThinkingLevel] = useState<VoiceThinkingLevel>('LOW')

  const resolveLiveModel = (): string | undefined => {
    if (liveModel === LIVE_MODEL_CUSTOM_ID) {
      return customModel.trim() || undefined
    }
    return liveModel === LIVE_MODEL_DEFAULT_ID ? undefined : liveModel
  }

  const handleLiveModelChange = (value: string): void => {
    setLiveModel(value)
    persist({
      liveModel: value === LIVE_MODEL_CUSTOM_ID ? customModel.trim() || undefined : value,
      liveThinkingLevel: thinkingLevel
    })
  }

  const handleCustomModelChange = (value: string): void => {
    setCustomModel(value)
    persist({ liveModel: value.trim() || undefined, liveThinkingLevel: thinkingLevel })
  }

  const handleCustomModelBlur = (): void => {
    persist({ liveModel: resolveLiveModel(), liveThinkingLevel: thinkingLevel })
  }

  const handleThinkingLevelChange = (value: string): void => {
    const level = value.toUpperCase()
    if (!isVoiceThinkingLevel(level)) {
      return
    }
    setThinkingLevel(level)
    persist({ liveModel: resolveLiveModel(), liveThinkingLevel: level })
  }

  /** Restore persisted raw model id + thinking level into the dialog's state. */
  const restoreFromPrefs = (prefs: RestoreableVoicePrefs): void => {
    // Text-only transcribe models cannot speak, so a live call can never use one.
    if (prefs.liveModel && !isTranscribeOnlyLiveModel(prefs.liveModel)) {
      if (LIVE_MODEL_PRESETS.some((preset) => preset.id === prefs.liveModel)) {
        setLiveModel(prefs.liveModel)
      } else {
        setLiveModel(LIVE_MODEL_CUSTOM_ID)
        setCustomModel(prefs.liveModel)
      }
    }
    if (prefs.liveThinkingLevel) {
      setThinkingLevel(prefs.liveThinkingLevel)
    }
  }

  return {
    liveModel,
    customModel,
    thinkingLevel,
    resolveLiveModel,
    handleLiveModelChange,
    handleCustomModelChange,
    handleCustomModelBlur,
    handleThinkingLevelChange,
    restoreFromPrefs
  }
}
