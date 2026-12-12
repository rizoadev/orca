import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { usePiTerminalWatcher } from './use-pi-terminal-watcher'
import type { VoiceChatRelay } from '../components/live-call/voice-chat-relay-context'
import type { TranscriptEntry } from '../components/right-sidebar/voice-call-bubble'

type SetTranscript = (updater: (prev: TranscriptEntry[]) => TranscriptEntry[]) => void

/**
 * Owns the "summarise a finished response to speech" concern: watches the Pi CLI terminal for the
 * next response and speaks a short voice summary of a host-agent reply. Extracted from the panel
 * so it stays under the max-lines cap. `armedRef` is read/written by both this hook's auto-speak
 * effect and the panel's relay, so it is returned for sharing.
 */
export function useVoicePiSummary({
  callId,
  activePtyId,
  relay,
  autoSpeak,
  setTranscript
}: {
  callId: string | null
  activePtyId?: string
  relay: VoiceChatRelay | null
  autoSpeak: boolean
  setTranscript: SetTranscript
}): {
  markPromptSent: (ptyId?: string) => void
  armedRef: { current: boolean }
  /** Speak a short voice summary of a finished response (the Pi bubble's "Bacakan Ringkasan"). */
  speakWithGemini: (text: string) => void
} {
  const callIdRef = useRef(callId)
  callIdRef.current = callId
  const lastSpokenRef = useRef<{ key: string; at: number } | null>(null)
  const autoSpeakRef = useRef(autoSpeak)
  autoSpeakRef.current = autoSpeak
  const baselineRef = useRef<string | null>(null)
  const armedRef = useRef(false)
  const prevIsWorkingRef = useRef<boolean>(false)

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

  const handlePiResponse = useCallback(
    (cleanedOutput: string): void => {
      const now = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
      setTranscript((prev) => [
        ...prev,
        { id: `pi-${Date.now()}`, role: 'pi', text: cleanedOutput, timestamp: now }
      ])
      toast.info('Pi CLI telah menyelesaikan respon.')
      if (autoSpeakRef.current && callIdRef.current) {
        speakWithGemini(cleanedOutput)
      }
    },
    [setTranscript, speakWithGemini]
  )

  const { markPromptSent } = usePiTerminalWatcher({
    activePtyId,
    onPiResponse: handlePiResponse
  })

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

  return { markPromptSent, armedRef, speakWithGemini }
}
