import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import type { Translate } from '@/i18n/use-translate'
import type { TranscriptEntry } from '../components/right-sidebar/voice-call-bubble'
import type { VoiceChatRelay } from '../components/live-call/voice-chat-relay-context'
import { submitVoiceRelay } from '../components/live-call/voice-relay-submit'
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
  /** Host chat relay when the panel sits inside a native chat session; null otherwise. */
  relay: VoiceChatRelay | null
  /** Terminal fallback (Pi CLI pty) used when no relay chat is available. */
  dispatchToTerminal: (text: string) => boolean
  t: Translate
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

/**
 * Live call mode state: real-time two-way Gemini audio. Final user utterances are
 * forwarded to the host chat (VoiceChatRelay) when available, otherwise to the
 * active Pi CLI terminal; the distill bridge filters small talk out of both paths.
 */
export function useLiveCall({
  apiKeyConfigured,
  onNeedKey,
  setErrorMessage,
  setTranscript,
  resolveModel,
  resolveThinkingLevel,
  relay,
  dispatchToTerminal,
  t
}: UseLiveCallOptions) {
  const [liveCallId, setLiveCallId] = useState<string | null>(null)
  const [liveStatus, setLiveStatus] = useState<VoiceLiveStatus>('idle')
  const [liveMuted, setLiveMuted] = useState(false)

  // Forwarding bookkeeping: dedupe repeats, remember the agent's newest spoken line as
  // distill context, and warn at most once per call that no forwarding target exists.
  const lastUtteranceRef = useRef<{ text: string; at: number } | null>(null)
  const agentUtteranceRef = useRef('')
  const lastAgentTextRef = useRef('')
  const noTargetNotifiedRef = useRef(false)

  /**
   * Terminal fallback: distill the utterance through the shared bridge so small talk
   * never lands in the Pi CLI; fall back to the raw text when the bridge is missing
   * or fails (better to forward than to drop).
   */
  const resolveTerminalInstruction = useCallback(
    async (text: string, agentReply: string): Promise<string | null> => {
      const trimmed = text.trim()
      if (!trimmed) {
        return null
      }
      const distill = window.api?.voiceCall?.distillVoiceRelay
      if (!distill) {
        return trimmed
      }
      try {
        const result = await distill({ userUtterance: trimmed, agentReply })
        if (result.skipped) {
          return null
        }
        return result.submit?.trim() || null
      } catch {
        return trimmed
      }
    },
    []
  )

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

        case 'userUtteranceFinal': {
          const now = Date.now()
          const prevUtterance = lastUtteranceRef.current
          if (prevUtterance && prevUtterance.text === event.text && now - prevUtterance.at < 5000) {
            break
          }
          lastUtteranceRef.current = { text: event.text, at: now }
          const entryId = `live-user-${now}`
          setTranscript((prev) => [
            ...prev,
            {
              id: entryId,
              role: 'user',
              text: event.text,
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
              })
            }
          ])

          if (relay) {
            // Straight into the host chat's composer queue (distill step inside).
            void submitVoiceRelay({
              relay,
              t,
              text: event.text,
              agentReply: lastAgentTextRef.current || null,
              onArmed: () => {
                /* Live mode keeps the mic open; no gating. */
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
            }).then(({ outcome, submitted }) => {
              setTranscript((prev) =>
                prev.map((e) =>
                  e.id === entryId
                    ? { ...e, relay: { submit: submitted, skipped: outcome === 'skipped' } }
                    : e
                )
              )
            })
          } else {
            // No host chat: forward the distilled instruction to the Pi CLI terminal.
            void resolveTerminalInstruction(event.text, lastAgentTextRef.current).then(
              (instruction) => {
                if (!instruction) {
                  return // Small talk, not an instruction — nothing to forward.
                }
                const sent = dispatchToTerminal(instruction)
                if (sent) {
                  setTranscript((prev) =>
                    prev.map((e) => (e.id === entryId ? { ...e, sentToPty: true } : e))
                  )
                  toast.success(
                    t(
                      'custom.voiceAgent.liveTerminalSent',
                      `Terkirim ke terminal Pi CLI: "${instruction}"`
                    ),
                    { duration: 4000 }
                  )
                } else if (!noTargetNotifiedRef.current) {
                  noTargetNotifiedRef.current = true
                  toast(
                    t(
                      'custom.voiceAgent.liveNoTarget',
                      'Ada instruksi, tapi tidak ada terminal Pi aktif untuk meneruskannya.'
                    )
                  )
                }
              }
            )
          }
          break
        }

        case 'audioChunk':
          // Agent audio playback is owned by the live call panel (useAudioPlayback);
          // this hook only forwards finalized user utterances, so chunks pass through.
          break

        case 'bargeIn':
          // Barge-in ducking is handled by the panel's mic gate; nothing to forward.
          break

        case 'agentTranscript': {
          if (event.text) {
            agentUtteranceRef.current = joinTranscript(agentUtteranceRef.current, event.text)
          } else if (event.final) {
            lastAgentTextRef.current = agentUtteranceRef.current
            agentUtteranceRef.current = ''
          }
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
        }
      }
    })
    return off
  }, [relay, dispatchToTerminal, t, setErrorMessage, setTranscript, resolveTerminalInstruction])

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
    noTargetNotifiedRef.current = false
    agentUtteranceRef.current = ''
    lastAgentTextRef.current = ''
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
