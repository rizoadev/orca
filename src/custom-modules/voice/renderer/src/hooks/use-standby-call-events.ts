import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import type { Translate } from '@/i18n/use-translate'
import type { VoiceChatRelay } from '../components/live-call/voice-chat-relay-context'
import { submitVoiceRelay } from '../components/live-call/voice-relay-submit'
import type { TranscriptEntry } from '../components/right-sidebar/voice-call-bubble'
import { playCallChime } from './voice-call-chime'
import type { VoiceCallStatus } from '../../../../../shared/voice-call-types'

type UseStandbyCallEventsOptions = {
  relay: VoiceChatRelay | null
  t: Translate
  autoSend: boolean
  dispatchToTerminal: (text: string) => boolean
  playAudio: (data: string, sampleRate: number) => void
  startMic: () => Promise<void>
  stopMic: () => void
  armedRef: React.RefObject<boolean>
  micGateRef: React.RefObject<boolean>
  setStatus: React.Dispatch<React.SetStateAction<VoiceCallStatus>>
  setErrorMessage: (message: string | null) => void
  setTranscript: React.Dispatch<React.SetStateAction<TranscriptEntry[]>>
}

/**
 * Standby-mode voice-call events: mic gating, Pi CLI / host-chat relay of
 * user utterances, agent transcripts and audio playback.
 */
export function useStandbyCallEvents({
  relay,
  t,
  autoSend,
  dispatchToTerminal,
  playAudio,
  startMic,
  stopMic,
  armedRef,
  micGateRef,
  setStatus,
  setErrorMessage,
  setTranscript
}: UseStandbyCallEventsOptions): {
  resetCallNotices: () => void
} {
  const autoSendRef = useRef(autoSend)
  autoSendRef.current = autoSend
  const noTargetNotifiedRef = useRef(false)
  const prevStatusRef = useRef<VoiceCallStatus | null>(null)
  const lastUtteranceRef = useRef<{ text: string; at: number } | null>(null)

  useEffect(() => {
    if (!window.api?.voiceCall?.onEvent) {
      return
    }
    const off = window.api.voiceCall.onEvent((event) => {
      switch (event.type) {
        case 'status': {
          const prevStatus = prevStatusRef.current
          prevStatusRef.current = event.status
          setStatus(event.status)
          if (prevStatus === 'connecting' && event.status === 'listening') {
            playCallChime('ready')
          }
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
        }

        case 'userTranscript':
          // Partial user speech; the final text arrives via userUtteranceFinal.
          break

        case 'userUtteranceFinal': {
          const now = Date.now()
          const prevUtterance = lastUtteranceRef.current
          if (prevUtterance && prevUtterance.text === event.text && now - prevUtterance.at < 5000) {
            break
          }
          lastUtteranceRef.current = { text: event.text, at: now }
          if (relay) {
            // Straight into the host chat's composer queue — no distill step.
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
            void submitVoiceRelay({
              relay,
              t,
              text: event.text,
              onArmed: (armed) => {
                armedRef.current = armed
              },
              onNoTarget: () => {
                if (!noTargetNotifiedRef.current) {
                  noTargetNotifiedRef.current = true
                  toast(
                    t(
                      'custom.voiceAgent.noTarget',
                      'Ada instruksi, tapi tidak ada chat aktif untuk meneruskannya.'
                    )
                  )
                }
              }
            })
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

        case 'turnComplete':
          micGateRef.current = true
          break
      }
    })

    return () => {
      off()
    }
  }, [
    relay,
    t,
    dispatchToTerminal,
    playAudio,
    startMic,
    stopMic,
    armedRef,
    micGateRef,
    setStatus,
    setErrorMessage,
    setTranscript
  ])

  const resetCallNotices = (): void => {
    noTargetNotifiedRef.current = false
  }

  return { resetCallNotices }
}
