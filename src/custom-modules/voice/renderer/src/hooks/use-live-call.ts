import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { TranscriptEntry } from '../components/right-sidebar/voice-call-bubble'
import type { VoiceLiveStatus, VoiceThinkingLevel } from '../../../../../shared/voice-call-types'

type UseLiveCallOptions = {
  apiKeyConfigured: boolean | null
  onNeedKey: () => void
  setErrorMessage: (message: string | null) => void
  setTranscript: React.Dispatch<React.SetStateAction<TranscriptEntry[]>>
  /** Resolved Gemini Live model id for a new session (undefined = prefs/env default). */
  resolveModel: () => string | undefined
  /** Resolved thinking level for a new session (applied only to thinking-capable models). */
  resolveThinkingLevel: () => VoiceThinkingLevel
}

/** Live output-transcription chunks arrive without spacing; join them readably. */
function joinTranscript(current: string, chunk: string): string {
  if (!current) {
    return chunk
  }
  if (!chunk) {
    return current
  }
  return /[\s\u2014-]$/.test(current) || /^[\s.,!?;:)\]}]/.test(chunk)
    ? `${current}${chunk}`
    : `${current} ${chunk}`
}

/** Live call mode state: real-time two-way Gemini audio, no Pi CLI injection. */
export function useLiveCall({
  apiKeyConfigured,
  onNeedKey,
  setErrorMessage,
  setTranscript,
  resolveModel,
  resolveThinkingLevel
}: UseLiveCallOptions) {
  const [liveCallId, setLiveCallId] = useState<string | null>(null)
  const [liveStatus, setLiveStatus] = useState<VoiceLiveStatus>('idle')
  const [liveMuted, setLiveMuted] = useState(false)

  useEffect(() => {
    if (!window.api?.voiceCall?.live?.onEvent) {
      return
    }
    const off = window.api.voiceCall.live.onEvent((event) => {
      switch (event.type) {
        case 'status':
          setLiveStatus(event.status)
          if (event.status === 'listening') {
            setErrorMessage(null)
          } else if (event.status === 'error') {
            setErrorMessage(event.error ?? null)
            if (event.error) {
              toast.error(event.error, { duration: 6000 })
            }
          } else if (event.status === 'idle') {
            setLiveCallId(null)
          }
          break

        case 'userTranscript':
          // Partial user speech; final text arrives via userUtteranceFinal.
          break

        case 'userUtteranceFinal':
          setTranscript((prev) => [
            ...prev,
            {
              id: `live-user-${Date.now()}`,
              role: 'user',
              text: event.text,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              })
            }
          ])
          break

        case 'agentTranscript':
          setTranscript((prev) => {
            const last = prev.at(-1)
            if (event.text && last && last.role === 'gemini') {
              return [
                ...prev.slice(0, -1),
                { ...last, text: joinTranscript(last.text, event.text) }
              ]
            }
            if (!event.text) {
              return prev
            }
            return [
              ...prev,
              {
                id: `live-gemini-${Date.now()}`,
                role: 'gemini',
                text: event.text,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              }
            ]
          })
          break

        default:
          break
      }
    })
    return off
  }, [setErrorMessage, setTranscript])

  const startLiveCall = async (): Promise<void> => {
    if (!apiKeyConfigured) {
      onNeedKey()
      return
    }
    const newId = `live-${Math.random().toString(36).slice(2, 9)}`
    setLiveCallId(newId)
    setLiveStatus('connecting')
    setLiveMuted(false)
    setErrorMessage(null)
    try {
      // Live keeps its own conversational instruction: the standby agent presets describe a
      // coding-agent front-end and make the live model talk about terminals and tools.
      await window.api?.voiceCall?.live?.start(newId, {
        model: resolveModel(),
        thinkingLevel: resolveThinkingLevel()
      })
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memulai live call')
      setLiveStatus('idle')
      setLiveCallId(null)
    }
  }

  const endLiveCall = async (): Promise<void> => {
    if (liveCallId) {
      await window.api?.voiceCall?.live?.close(liveCallId)
      setLiveCallId(null)
      setLiveStatus('idle')
    }
  }

  return { liveCallId, liveStatus, liveMuted, setLiveMuted, startLiveCall, endLiveCall }
}
