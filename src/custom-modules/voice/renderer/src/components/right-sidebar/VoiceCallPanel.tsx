import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, Send } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { useVoiceChatRelay } from '../live-call/voice-chat-relay-context'
import { useAudioPlayback } from '../../hooks/use-audio-playback'
import { useVoiceMic } from '../../hooks/use-voice-mic'
import { useVoicePiSummary } from '../../hooks/use-voice-pi-summary'
import { useStandbyCallEvents } from '../../hooks/use-standby-call-events'
import { useLiveCall } from '../../hooks/use-live-call'
import { VoiceCallBubble, type TranscriptEntry } from './voice-call-bubble'
import { VoiceCallControls } from './voice-call-controls'
import { LiveCallPanel } from './live-call-panel'
import { VoiceCallHeader } from './VoiceCallHeader'
import { playCallChime } from '../../hooks/voice-call-chime'
import { VOICE_CUSTOM_AGENT_ID, resolveVoiceAgent } from '../live-call/voice-agent-presets'
import type { VoiceCallStatus, VoicePrefs } from '../../../../../../shared/voice-call-types'

export type VoiceMode = 'standby' | 'live'

export function VoiceCallPanel(): React.JSX.Element {
  const [mode, setMode] = useState<VoiceMode>('standby')
  const [callId, setCallId] = useState<string | null>(null)
  const [status, setStatus] = useState<VoiceCallStatus>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [autoSendToTerminal] = useState(true)
  const [autoSpeakPiResponse] = useState(true)
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([])
  const [agentId, setAgentId] = useState('leda')
  const [customVoice, setCustomVoice] = useState('')
  const [speechRate, setSpeechRate] = useState(1)
  const prefsLoadedRef = useRef(false)
  // User mute, independent of the echo gate: hold your mic without stopping the call.
  const mutedRef = useRef(false)
  const [muted, setMuted] = useState(false)
  // Gemini API key state for the shared header (standby + live modes).
  const [apiKeyConfigured, setApiKeyConfigured] = useState<boolean | null>(null)
  const [maskedKey, setMaskedKey] = useState('')
  const [apiKeyInput, setApiKeyInput] = useState('')
  const [showKeySetup, setShowKeySetup] = useState(false)
  const [inputText, setInputText] = useState('')
  const distillFailureNotifiedRef = useRef(false)

  const activeTabId = useAppStore((s) => s.activeTabId)
  const activePtyId = useAppStore((s) =>
    activeTabId ? s.ptyIdsByTabId[activeTabId]?.[0] : undefined
  )

  // True permits capture; playingRef blocks queued playback after turnComplete.
  const micGateRef = useRef(true)

  const { enqueue: playAudio, stop: stopAudio, playingRef } = useAudioPlayback(speechRate)
  const {
    listening: micListening,
    level: micLevel,
    error: micError,
    start: startMic,
    stop: stopMic
  } = useVoiceMic({ callId, gateRef: micGateRef, mutedRef, playbackRef: playingRef })

  useEffect(() => {
    if (micError) {
      setErrorMessage(micError)
      toast.error(micError)
    }
  }, [micError])

  const callIdRef = useRef(callId)
  callIdRef.current = callId

  const scrollRef = useRef<HTMLDivElement | null>(null)

  const relay = useVoiceChatRelay()
  const t = useTranslate()

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript])

  const { markPromptSent, armedRef, speakWithGemini } = useVoicePiSummary({
    callId,
    activePtyId,
    relay,
    autoSpeak: autoSpeakPiResponse,
    setTranscript
  })

  const dispatchToTerminal = useCallback(
    (text: string): boolean => {
      const state = useAppStore.getState()
      const currentTab = state.activeTabId
      const ptyId = currentTab ? state.ptyIdsByTabId[currentTab]?.[0] : undefined

      if (ptyId && window.api?.pty?.writeAccepted) {
        void window.api.pty.writeAccepted(ptyId, `${text}\r`, 'driving')
        markPromptSent(ptyId)
        return true
      }
      return false
    },
    [markPromptSent]
  )

  const toggleMute = useCallback((): void => {
    mutedRef.current = !mutedRef.current
    setMuted(mutedRef.current)
  }, [])

  const refreshKeyStatus = useCallback(async (): Promise<void> => {
    try {
      const res = await window.api?.voiceCall?.getKeyStatus()
      setApiKeyConfigured(res?.gemini ?? false)
      setMaskedKey(res?.maskedKey ?? '')
    } catch {
      setApiKeyConfigured(false)
    }
  }, [])

  useEffect(() => {
    void refreshKeyStatus()
  }, [refreshKeyStatus])

  const { resetCallNotices } = useStandbyCallEvents({
    relay,
    t,
    autoSend: autoSendToTerminal,
    dispatchToTerminal,
    playAudio,
    startMic,
    stopMic,
    armedRef,
    micGateRef,
    setStatus,
    setErrorMessage,
    setTranscript
  })

  const liveCall = useLiveCall({
    apiKeyConfigured,
    onNeedKey: () => setShowKeySetup(true),
    setErrorMessage,
    setTranscript
  })

  const statusRef = useRef<VoiceCallStatus>(status)
  statusRef.current = status

  const persistPrefs = (prefs: VoicePrefs): void => {
    if (prefsLoadedRef.current) {
      void window.api?.voiceCall?.saveVoicePrefs?.(prefs)
    }
  }

  const startCall = async (options?: { agentId?: string; customVoice?: string }): Promise<void> => {
    try {
      const res = await window.api?.voiceCall?.getKeyStatus()
      setApiKeyConfigured(res?.gemini ?? false)
      setMaskedKey(res?.maskedKey ?? '')
      if (!res?.gemini) {
        toast.error('Google Gemini API key belum diatur. Set di Settings → Accounts → Gemini.')
        return
      }
    } catch {
      toast.error('Google Gemini API key belum diatur. Set di Settings → Accounts → Gemini.')
      return
    }
    if (!window.api?.voiceCall?.start) {
      toast.error('Voice call IPC tidak tersedia di build ini.')
      return
    }
    const resolved = resolveVoiceAgent({
      agentId: options?.agentId ?? agentId,
      customVoice: options?.customVoice ?? customVoice
    })
    const newId = `voice-${Math.random().toString(36).slice(2, 9)}`
    distillFailureNotifiedRef.current = false
    resetCallNotices()
    micGateRef.current = true
    setCallId(newId)
    setStatus('connecting')
    setErrorMessage(null)
    try {
      playCallChime('start')
      await window.api?.voiceCall?.start(newId, {
        voice: resolved.voice,
        systemInstruction: resolved.systemInstruction
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memulai koneksi voice')
      setStatus('idle')
    }
  }

  const restartCall = async (options: { agentId: string; customVoice: string }): Promise<void> => {
    const id = callIdRef.current
    if (id) {
      stopMic()
      stopAudio()
      micGateRef.current = true
      void window.api?.voiceCall?.close(id)
    }
    await startCall(options)
  }

  const handleAgentChange = (nextAgentId: string): void => {
    setAgentId(nextAgentId)
    persistPrefs({ agentId: nextAgentId, customVoice, speechRate })
    void restartCall({ agentId: nextAgentId, customVoice })
  }

  const handleCustomVoiceChange = (value: string): void => {
    setCustomVoice(value)
    persistPrefs({ agentId, customVoice: value, speechRate })
  }

  const handleCustomVoiceBlur = (): void => {
    if (agentId === VOICE_CUSTOM_AGENT_ID && callIdRef.current) {
      void restartCall({ agentId, customVoice })
    }
  }

  const handleSpeechRateChange = (value: number): void => {
    setSpeechRate(value)
    persistPrefs({ agentId, customVoice, speechRate: value })
  }

  const endCall = async (): Promise<void> => {
    if (callId) {
      stopMic()
      stopAudio()
      await window.api?.voiceCall?.close(callId)
      setCallId(null)
      setStatus('idle')
    }
  }

  const toggleMode = (next: VoiceMode): void => {
    if (next === mode) {
      return
    }
    if (mode === 'standby' && callId) {
      void endCall()
    }
    if (mode === 'live' && liveCall.liveCallId) {
      void liveCall.endLiveCall()
    }
    setErrorMessage(null)
    setMode(next)
  }

  const handleSendManual = (): void => {
    const text = inputText.trim()
    if (!text) {
      return
    }
    setInputText('')
    const sent = dispatchToTerminal(text)
    if (sent) {
      toast.success(`Terkirim ke Pi CLI: "${text}"`)
    }
    setTranscript((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        role: 'user',
        text,
        sentToPty: sent,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ])
  }

  const saveKey = async (): Promise<void> => {
    if (!apiKeyInput.trim()) {
      return
    }
    try {
      await window.api?.voiceCall?.saveGeminiApiKey(apiKeyInput.trim())
      setApiKeyInput('')
      setShowKeySetup(false)
      await refreshKeyStatus()
      toast.success('Gemini API key berhasil disimpan permanen!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan key')
    }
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
      prefsLoadedRef.current = true
      void startCall({ agentId: prefs.agentId, customVoice: prefs.customVoice })
    }
    void boot()
    return () => {
      cancelled = true
      const id = callIdRef.current
      if (id) {
        stopMic()
        stopAudio()
        void window.api?.voiceCall?.close(id)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const isConnected = status === 'listening' || status === 'speaking' || status === 'thinking'

  const sharedHeader = (
    <VoiceCallHeader
      mode={mode}
      onToggleMode={toggleMode}
      apiKeyConfigured={apiKeyConfigured}
      maskedKey={maskedKey}
      showKeySetup={showKeySetup}
      onToggleKeySetup={() => setShowKeySetup((v) => !v)}
      apiKeyInput={apiKeyInput}
      onApiKeyInputChange={setApiKeyInput}
      onSaveKey={() => void saveKey()}
    />
  )

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
      {sharedHeader}
      {mode === 'live' ? (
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
      ) : (
        <>
          <VoiceCallControls
            status={status}
            isConnected={isConnected}
            micListening={micListening}
            micLevel={micLevel}
            hasTranscript={transcript.length > 0}
            errorMessage={errorMessage}
            onClearTranscript={() => setTranscript([])}
            agentId={agentId}
            customVoice={customVoice}
            speechRate={speechRate}
            onAgentChange={handleAgentChange}
            onCustomVoiceChange={handleCustomVoiceChange}
            onCustomVoiceBlur={handleCustomVoiceBlur}
            onSpeechRateChange={handleSpeechRateChange}
            muted={muted}
            onMuteToggle={toggleMute}
          />
          {/* Transcript Log */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
            {transcript.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-4">
                <Mic className="size-8 stroke-[1.5] mb-2 opacity-50" />
                <p className="font-medium text-foreground mb-1">Google Voice Standby</p>
                <p className="text-[11px] leading-relaxed max-w-[220px]">
                  Klik tombol di atas untuk standby. Begitu Anda bicara, suara akan ditranskrip dan
                  langsung ditulis ke terminal Pi CLI. Respon Pi akan otomatis dibacakan kembali
                  dengan suara Google.
                </p>
              </div>
            ) : (
              transcript.map((item) => (
                <VoiceCallBubble
                  key={item.id}
                  item={item}
                  onResendToPty={dispatchToTerminal}
                  onSpeakText={speakWithGemini}
                />
              ))
            )}
          </div>
          {/* Manual Input Footer */}
          <div className="border-t border-border p-2 bg-card">
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSendManual()
              }}
              className="flex gap-1.5"
            >
              <Input
                placeholder="Ketik prompt atau bicara…"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                className="h-8 text-xs flex-1"
              />
              <Button type="submit" size="sm" className="h-8 px-2.5" disabled={!inputText.trim()}>
                <Send className="size-3.5" />
              </Button>
            </form>
          </div>
        </>
      )}
    </div>
  )
}
