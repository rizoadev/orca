import { useCallback, useEffect, useRef } from 'react'
import { Loader2, Mic, MicOff, Phone, PhoneOff, Volume2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAudioPlayback } from '../../hooks/use-audio-playback'
import { useVoiceMic } from '../../hooks/use-voice-mic'
import type { TranscriptEntry } from './voice-call-bubble'
import type { VoiceLiveEvent, VoiceLiveStatus } from '../../../../../../shared/voice-call-types'

type Props = {
  callId: string | null
  status: VoiceLiveStatus
  muted: boolean
  transcript: TranscriptEntry[]
  errorMessage: string | null
  onToggleMute: () => void
  onToggleCall: () => void
}

function statusLabel(status: VoiceLiveStatus): string {
  switch (status) {
    case 'listening':
      return 'Mendengarkan…'
    case 'speaking':
      return 'Gemini berbicara…'
    case 'connecting':
      return 'Menghubungkan ke Gemini Live…'
    case 'error':
      return 'Koneksi error'
    case 'idle':
      return 'Live call mati'
  }
}

export function LiveCallPanel({
  callId,
  status,
  muted,
  transcript,
  errorMessage,
  onToggleMute,
  onToggleCall
}: Props): React.JSX.Element {
  const { enqueue: playAudio, stop: stopAudio } = useAudioPlayback(1)

  const mutedRef = useRef(muted)
  mutedRef.current = muted
  const agentSpeakingRef = useRef(false)

  const handleBargeIn = useCallback((): void => {
    if (!agentSpeakingRef.current) {
      return
    }
    agentSpeakingRef.current = false
    stopAudio()
  }, [stopAudio])

  const {
    listening: micListening,
    level: micLevel,
    start: startMic,
    stop: stopMic
  } = useVoiceMic({
    callId,
    live: true,
    onSpeech: handleBargeIn
  })

  useEffect(() => {
    if (!window.api?.voiceCall?.live?.onEvent) {
      return
    }
    const off = window.api.voiceCall.live.onEvent((event: VoiceLiveEvent) => {
      switch (event.type) {
        case 'status':
          if (event.status === 'listening') {
            agentSpeakingRef.current = false
            void startMic()
          } else if (event.status === 'error' || event.status === 'idle') {
            agentSpeakingRef.current = false
            stopMic()
          }
          break
        case 'agentTranscript':
          if (event.text) {
            agentSpeakingRef.current = true
          } else if (event.final) {
            agentSpeakingRef.current = false
          }
          break
        case 'audioChunk':
          if (!mutedRef.current) {
            playAudio(event.data, event.sampleRate)
            agentSpeakingRef.current = true
          }
          break
        case 'userTranscript':
        case 'userUtteranceFinal':
          // User transcripts are appended by the host panel's useLiveCall; only
          // agent audio/utterances matter for playback and barge-in gating here.
          break
        case 'bargeIn':
          // Server-confirmed barge-in: stop the agent's audio immediately.
          handleBargeIn()
          break
      }
    })
    return off
  }, [handleBargeIn, playAudio, startMic, stopMic])

  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [transcript])

  const isConnected = status === 'listening' || status === 'speaking'

  // Prompter view: the agent line currently being spoken stays large and highlighted;
  // everything before it is dimmed history. User speech is a small muted line.
  const activeAgentId = isConnected
    ? [...transcript].toReversed().find((entry) => entry.role === 'gemini')?.id
    : undefined

  return (
    <div className="flex h-full flex-col">
      {/* Start / Stop / Mute + status */}
      <div className="border-b border-border p-3 space-y-3 bg-muted/20">
        <Button
          variant={isConnected ? 'destructive' : 'default'}
          className="w-full gap-2 font-medium"
          disabled={status === 'connecting'}
          onClick={onToggleCall}
        >
          {status === 'connecting' ? (
            <>
              <Loader2 className="size-4 animate-spin" /> Menghubungkan…
            </>
          ) : isConnected ? (
            <>
              <PhoneOff className="size-4" /> Akhiri Live Call
            </>
          ) : (
            <>
              <Phone className="size-4" /> Mulai Live Call
            </>
          )}
        </Button>

        {errorMessage && (
          <div className="border-b border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive space-y-1">
            <p className="font-semibold text-destructive">Koneksi Gagal</p>
            <p className="text-[11px] leading-relaxed opacity-90">{errorMessage}</p>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <div className="flex items-center gap-2">
            <span
              className={`size-2 rounded-full ${
                isConnected
                  ? 'bg-emerald-500 animate-pulse'
                  : status === 'connecting'
                    ? 'bg-amber-500 animate-pulse'
                    : 'bg-muted-foreground/40'
              }`}
            />
            <span>{statusLabel(status)}</span>
          </div>

          {isConnected && (
            <div className="flex items-center gap-1.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title={muted ? 'Nyalakan audio Gemini' : 'Matikan audio Gemini'}
                onClick={onToggleMute}
              >
                {muted ? (
                  <MicOff className="size-3.5 text-muted-foreground" />
                ) : (
                  <Volume2 className="size-3.5 text-emerald-500" />
                )}
              </Button>
              {micListening ? (
                <Mic className="size-3.5 text-emerald-500" />
              ) : (
                <MicOff className="size-3.5 text-muted-foreground" />
              )}
              <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-75"
                  style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Prompter transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-2">
        {transcript.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground p-4">
            <Mic className="size-8 stroke-[1.5] mb-2 opacity-50" />
            <p className="font-medium text-foreground mb-1">Live Call Gemini</p>
            <p className="text-[11px] leading-relaxed max-w-[220px]">
              Bicara dua arah real-time dengan Gemini. Instruksi yang Anda ucapkan diteruskan ke
              chat host, atau ke terminal Pi CLI bila tak ada chat aktif.
            </p>
          </div>
        ) : (
          transcript.map((item) =>
            item.role === 'user' ? (
              <p key={item.id} className="text-[11px] leading-snug text-muted-foreground">
                <span className="mr-1.5 opacity-70">Anda</span>
                {item.text}
                {item.sentToPty ? (
                  <span className="ml-1.5 text-emerald-500" title="Diteruskan ke terminal Pi CLI">
                    → Pi CLI
                  </span>
                ) : null}
                {!item.sentToPty && item.relay?.submit ? (
                  <span className="ml-1.5 text-emerald-500" title="Diteruskan ke chat host">
                    → chat
                  </span>
                ) : null}
              </p>
            ) : (
              <p
                key={item.id}
                className={
                  item.id === activeAgentId
                    ? 'rounded-md bg-muted/50 px-2 py-1.5 text-base font-medium leading-relaxed text-foreground'
                    : 'text-xs leading-relaxed text-muted-foreground'
                }
              >
                {item.text}
              </p>
            )
          )
        )}
      </div>
    </div>
  )
}
