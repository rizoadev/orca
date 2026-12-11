import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAppStore } from '@/store'
import { useTranslate } from '@/i18n/use-translate'
import { useVoiceChatRelay } from '../live-call/voice-chat-relay-context'
import { useAudioPlayback } from '../../hooks/use-audio-playback'
import { useVoiceMic } from '../../hooks/use-voice-mic'
import { usePiTerminalWatcher } from '../../hooks/use-pi-terminal-watcher'
import { VoiceCallBubble, type TranscriptEntry } from './voice-call-bubble'
import { VoiceCallControls } from './voice-call-controls'
import {
  VOICE_CUSTOM_AGENT_ID,
  extractProcessedRelayText,
  resolveVoiceAgent
} from '../live-call/voice-agent-presets'
import type {
  VoiceCallEvent,
  VoiceCallStatus,
  VoicePrefs
} from '../../../../../../shared/voice-call-types'

export function VoiceCallPanel(): React.JSX.Element {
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
  const lastAgentTextRef = useRef<string | null>(null)

  const activeTabId = useAppStore((s) => s.activeTabId)
  const activePtyId = useAppStore((s) =>
    activeTabId ? s.ptyIdsByTabId[activeTabId]?.[0] : undefined
  )

  const micGateRef = useRef(true)

  const { enqueue: playAudio, stop: stopAudio } = useAudioPlayback(speechRate)
  const {
    listening: micListening,
    level: micLevel,
    start: startMic,
    stop: stopMic
  } = useVoiceMic({ callId, gateRef: micGateRef })

  const autoSendRef = useRef(autoSendToTerminal)
  autoSendRef.current = autoSendToTerminal

  const autoSpeakRef = useRef(autoSpeakPiResponse)
  autoSpeakRef.current = autoSpeakPiResponse

  const callIdRef = useRef(callId)
  callIdRef.current = callId

  const lastSpokenRef = useRef<{ key: string; at: number } | null>(null)
  const lastUtteranceRef = useRef<{ text: string; at: number } | null>(null)

  const scrollRef = useRef<HTMLDivElement | null>(null)

  const relay = useVoiceChatRelay()
  const t = useTranslate()
  const baselineRef = useRef<string | null>(null)
  const armedRef = useRef(false)
  const prevIsWorkingRef = useRef<boolean>(false)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript])

  const speakWithGemini = useCallback((textToSummarize: string): void => {
    const currentCallId = callIdRef.current
    if (!currentCallId) {
      return
    }
    const dedupeKey = textToSummarize.slice(0, 200)
    const last = lastSpokenRef.current
    if (last && last.key === dedupeKey && Date.now() - last.at < 5000) {
      return
    }
    lastSpokenRef.current = { key: dedupeKey, at: Date.now() }
    const prompt = `Berikut hasil respon dari terminal Pi CLI:\n\n${textToSummarize.slice(
      0,
      1200
    )}\n\nSampaikan ringkasan hasilnya dengan suara secara singkat, padat, dan jelas (1-2 kalimat saja dalam Bahasa Indonesia).`
    void window.api?.voiceCall?.sendText(currentCallId, prompt)
  }, [])

  useEffect(() => {
    if (!relay) {
      return
    }
    const wasWorking = prevIsWorkingRef.current
    const lastText = relay.lastAssistantText
    if (
      armedRef.current &&
      wasWorking &&
      !relay.isWorking &&
      lastText &&
      lastText !== baselineRef.current
    ) {
      if (autoSpeakRef.current) {
        speakWithGemini(lastText)
      }
      baselineRef.current = lastText
      armedRef.current = false
    }
    if (!relay.isWorking && !armedRef.current && lastText && lastText !== baselineRef.current) {
      baselineRef.current = lastText
    }
    prevIsWorkingRef.current = relay.isWorking
  }, [relay, speakWithGemini])

  const handlePiResponse = useCallback(
    (cleanedOutput: string): void => {
      const now = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })

      setTranscript((prev) => [
        ...prev,
        {
          id: `pi-${Date.now()}`,
          role: 'pi',
          text: cleanedOutput,
          timestamp: now
        }
      ])

      toast.info('Pi CLI telah menyelesaikan respon.')

      if (autoSpeakRef.current && callIdRef.current) {
        speakWithGemini(cleanedOutput)
      }
    },
    [speakWithGemini]
  )

  const { markPromptSent } = usePiTerminalWatcher({
    activePtyId,
    onPiResponse: handlePiResponse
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

  useEffect(() => {
    if (!window.api?.voiceCall?.onEvent) {
      return
    }
    const off = window.api.voiceCall.onEvent((event: VoiceCallEvent) => {
      switch (event.type) {
        case 'status':
          setStatus(event.status)
          if (event.status === 'listening') {
            setErrorMessage(null)
            micGateRef.current = true
            void startMic()
          } else if (event.status === 'error' || event.status === 'idle') {
            micGateRef.current = true
            stopMic()
            if (event.error) {
              setErrorMessage(event.error)
              toast.error(event.error, { duration: 6000 })
            }
          }
          break

        case 'userUtteranceFinal': {
          const now = Date.now()
          const prevUtterance = lastUtteranceRef.current
          if (prevUtterance && prevUtterance.text === event.text && now - prevUtterance.at < 5000) {
            break
          }
          lastUtteranceRef.current = { text: event.text, at: now }
          if (relay) {
            // The raw utterance is never queued as-is; only the agent's processed result
            // is relayed to the host chat (see the turnComplete branch below).
            setTranscript((prev) => [
              ...prev,
              {
                id: `user-${Date.now()}`,
                role: 'user',
                text: event.text,
                timestamp: new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })
              }
            ])
          } else {
            const sent = autoSendRef.current ? dispatchToTerminal(event.text) : false
            if (sent) {
              toast.success(`Terkirim ke Pi CLI: "${event.text}"`)
            } else if (autoSendRef.current) {
              toast.warning('Tidak ada terminal aktif untuk menerima prompt.')
            }
            setTranscript((prev) => [
              ...prev,
              {
                id: `user-${Date.now()}`,
                role: 'user',
                text: event.text,
                sentToPty: sent,
                timestamp: new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit'
                })
              }
            ])
          }
          break
        }

        case 'agentTranscript':
          if (event.text) {
            // Live API transcripts are cumulative; the newest event holds the full reply so far.
            lastAgentTextRef.current = event.text
          }
          setTranscript((prev) => {
            const last = prev.at(-1)
            if (last && last.role === 'gemini') {
              const updated = { ...last, text: `${last.text}${event.text}` }
              return [...prev.slice(0, -1), updated]
            }
            return [
              ...prev,
              {
                id: `gemini-${Date.now()}`,
                role: 'gemini',
                text: event.text,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }
            ]
          })
          break

        case 'audioChunk':
          micGateRef.current = false
          playAudio(event.data, event.sampleRate)
          break

        case 'turnComplete': {
          micGateRef.current = true
          const agentText = lastAgentTextRef.current ?? ''
          lastAgentTextRef.current = null
          const processed = extractProcessedRelayText(agentText)
          if (processed && relay) {
            const ok = relay.submitPrompt(processed)
            armedRef.current = ok !== false
            toast.success(t('custom.voiceAgent.processedSent', 'Hasil proses dikirim ke chat'))
          }
          break
        }
      }
    })

    return () => {
      off()
    }
  }, [relay, t, dispatchToTerminal, playAudio, startMic, stopMic])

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
    setCallId(newId)
    setStatus('connecting')
    setErrorMessage(null)
    try {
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

  return (
    <div className="flex h-full flex-col bg-background text-foreground">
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
      />

      {/* Transcript Log */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 text-xs">
        {transcript.map((item) => (
          <VoiceCallBubble
            key={item.id}
            item={item}
            onResendToPty={dispatchToTerminal}
            onSpeakText={speakWithGemini}
          />
        ))}
      </div>
    </div>
  )
}
