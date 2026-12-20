import { useEffect, useRef, useState } from 'react'
import { useTranslate } from '@/i18n/use-translate'
import { useLiveCall } from '../../hooks/use-live-call'
import { useLiveTerminalDispatch } from '../../hooks/use-live-terminal-dispatch'
import { useVoiceChatRelay } from '../live-call/voice-chat-relay-context'
import { useGeminiKeySetup } from '../../hooks/use-gemini-key-setup'
import { useLiveModelPrefs } from '../../hooks/use-live-model-prefs'
import type { LiveModelPersistPayload } from '../../hooks/use-live-model-prefs'
import { VoiceSettingsDialog } from './voice-settings-dialog'
import { LiveCallPanel } from './live-call-panel'
import { VoiceCallHeader } from './VoiceCallHeader'
import type { TranscriptEntry } from './voice-call-bubble'
import type { VoicePrefs } from '../../../../../../shared/voice-call-types'

/**
 * Voice right-sidebar panel: real-time Gemini Live call only. The standby
 * (Pi CLI injection) mode was removed; the main-process standby session/IPC remain
 * available for other entry points.
 */
export function VoiceCallPanel(): React.JSX.Element {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [agentId, setAgentId] = useState('leda')
  const [customVoice, setCustomVoice] = useState('')
  const [speechRate, setSpeechRate] = useState(1)
  const prefsLoadedRef = useRef(false)

  const keySetup = useGeminiKeySetup()
  const t = useTranslate()

  // Forwarding targets: the host chat relay when this panel sits inside a native chat
  // session (null outside one), else the active Pi CLI terminal as fallback.
  const relay = useVoiceChatRelay()
  const dispatchToTerminal = useLiveTerminalDispatch()

  const persistPrefs = (prefs: VoicePrefs): void => {
    if (prefsLoadedRef.current) {
      void window.api?.voiceCall?.saveVoicePrefs?.(prefs)
    }
  }

  const persistModelPref = (payload: LiveModelPersistPayload): void => {
    persistPrefs({ agentId, customVoice, speechRate, ...payload })
  }

  const modelPrefs = useLiveModelPrefs({ persist: persistModelPref })

  // Per-render resolved values so every persist call keeps the model prefs intact.
  const modelPersist = {
    liveModel: modelPrefs.resolveLiveModel(),
    liveThinkingLevel: modelPrefs.thinkingLevel
  }

  const liveCall = useLiveCall({
    apiKeyConfigured: keySetup.apiKeyConfigured,
    onNeedKey: () => keySetup.setShowKeySetup(true),
    setErrorMessage,
    setTranscript,
    resolveModel: modelPrefs.resolveLiveModel,
    resolveThinkingLevel: () => modelPrefs.thinkingLevel,
    relay,
    dispatchToTerminal,
    t
  })

  const handleAgentChange = (nextAgentId: string): void => {
    setAgentId(nextAgentId)
    persistPrefs({ agentId: nextAgentId, customVoice, speechRate, ...modelPersist })
  }

  const handleCustomVoiceChange = (value: string): void => {
    setCustomVoice(value)
    persistPrefs({ agentId, customVoice: value, speechRate, ...modelPersist })
  }

  const handleCustomVoiceBlur = (): void => {
    persistPrefs({ agentId, customVoice, speechRate, ...modelPersist })
  }

  const handleSpeechRateChange = (value: number): void => {
    setSpeechRate(value)
    persistPrefs({ agentId, customVoice, speechRate: value, ...modelPersist })
  }

  useEffect(() => {
    let cancelled = false
    const boot = async (): Promise<void> => {
      let prefs: VoicePrefs
      try {
        prefs = (await window.api?.voiceCall?.getVoicePrefs()) ?? {}
      } catch {
        prefs = {}
      }
      if (cancelled) {
        return
      }
      if (prefs.agentId) {
        setAgentId(prefs.agentId)
      }
      if (prefs.customVoice) {
        setCustomVoice(prefs.customVoice)
      }
      if (prefs.speechRate) {
        setSpeechRate(prefs.speechRate)
      }
      modelPrefs.restoreFromPrefs(prefs)
      prefsLoadedRef.current = true
    }
    void boot()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      <VoiceCallHeader
        apiKeyConfigured={keySetup.apiKeyConfigured}
        maskedKey={keySetup.maskedKey}
        showKeySetup={keySetup.showKeySetup}
        onToggleKeySetup={() => keySetup.setShowKeySetup((v) => !v)}
        apiKeyInput={keySetup.apiKeyInput}
        onApiKeyInputChange={keySetup.setApiKeyInput}
        onSaveKey={() => void keySetup.saveKey()}
      />
      {/* Settings gear: agent, voice, tempo, Live model + thinking level */}
      <div className="flex items-center justify-between border-b border-border px-2 py-1">
        <span className="text-[11px] text-muted-foreground">
          {t('custom.voiceAgent.settings.subtitle', 'Agent & model')}
        </span>
        <VoiceSettingsDialog
          agentId={agentId}
          customVoice={customVoice}
          speechRate={speechRate}
          liveModel={modelPrefs.liveModel}
          customModel={modelPrefs.customModel}
          thinkingLevel={modelPrefs.thinkingLevel}
          onAgentChange={handleAgentChange}
          onCustomVoiceChange={handleCustomVoiceChange}
          onCustomVoiceBlur={handleCustomVoiceBlur}
          onSpeechRateChange={handleSpeechRateChange}
          onLiveModelChange={modelPrefs.handleLiveModelChange}
          onCustomModelChange={modelPrefs.handleCustomModelChange}
          onCustomModelBlur={modelPrefs.handleCustomModelBlur}
          onThinkingLevelChange={modelPrefs.handleThinkingLevelChange}
        />
      </div>
      <LiveCallPanel
        callId={liveCall.liveCallId}
        status={liveCall.liveStatus}
        muted={liveCall.liveMuted}
        transcript={transcript}
        errorMessage={errorMessage}
        onToggleMute={() => liveCall.setLiveMuted((v) => !v)}
        onToggleCall={() =>
          void (liveCall.liveCallId ? liveCall.endLiveCall() : liveCall.startLiveCall())
        }
      />
    </div>
  )
}
