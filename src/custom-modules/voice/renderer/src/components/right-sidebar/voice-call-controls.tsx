import React from 'react'
import { Mic, MicOff, Trash2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { VoiceCallStatus } from '../../../../../../shared/voice-call-types'

type ControlsProps = {
  status: VoiceCallStatus
  isConnected: boolean
  micListening: boolean
  micLevel: number
  hasTranscript: boolean
  errorMessage?: string | null
  onClearTranscript: () => void
}

export function VoiceCallControls({
  status,
  isConnected,
  micListening,
  micLevel,
  hasTranscript,
  errorMessage,
  onClearTranscript
}: ControlsProps): React.JSX.Element {
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-primary" />
          <span className="text-sm font-medium">Google Voice (Pi Standby)</span>
        </div>
        <div className="flex items-center gap-1">
          {hasTranscript && (
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              title="Bersihkan riwayat"
              onClick={onClearTranscript}
            >
              <Trash2 className="size-3.5 text-muted-foreground" />
            </Button>
          )}
        </div>
      </div>

      {/* Error Alert Banner */}
      {errorMessage && (
        <div className="border-b border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive space-y-1">
          <p className="font-semibold text-destructive">Koneksi Gagal</p>
          <p className="text-[11px] leading-relaxed opacity-90">{errorMessage}</p>
        </div>
      )}

      {/* Standby Buttons & VU */}
      <div className="border-b border-border p-3 space-y-3 bg-muted/20">
        {/* Status indicator */}
        <div className="flex items-center justify-between text-xs text-muted-foreground px-1">
          <div className="flex items-center gap-2">
            <span
              className={`size-2 rounded-full ${
                isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/40'
              }`}
            />
            <span>
              {status === 'listening'
                ? 'Standby mendengarkan…'
                : status === 'connecting'
                  ? 'Menghubungkan ke Gemini Live…'
                  : status === 'thinking'
                    ? 'Memproses ucapan…'
                    : status === 'speaking'
                      ? 'Gemini berbicara…'
                      : 'Standby mati'}
            </span>
          </div>

          {isConnected && (
            <div className="flex items-center gap-1.5">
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
    </>
  )
}
