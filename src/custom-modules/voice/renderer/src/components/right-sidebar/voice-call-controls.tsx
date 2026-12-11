import React from 'react'
import { Mic, MicOff, Trash2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { useTranslate } from '@/i18n/use-translate'
import { VOICE_AGENT_PRESETS, VOICE_CUSTOM_AGENT_ID } from '../live-call/voice-agent-presets'
import type { VoiceCallStatus } from '../../../../../../shared/voice-call-types'

type ControlsProps = {
  status: VoiceCallStatus
  isConnected: boolean
  micListening: boolean
  micLevel: number
  hasTranscript: boolean
  errorMessage?: string | null
  onClearTranscript: () => void
  agentId: string
  customVoice: string
  speechRate: number
  onAgentChange: (agentId: string) => void
  onCustomVoiceChange: (value: string) => void
  onCustomVoiceBlur: () => void
  onSpeechRateChange: (rate: number) => void
}

export function VoiceCallControls({
  status,
  isConnected,
  micListening,
  micLevel,
  hasTranscript,
  errorMessage,
  onClearTranscript,
  agentId,
  customVoice,
  speechRate,
  onAgentChange,
  onCustomVoiceChange,
  onCustomVoiceBlur,
  onSpeechRateChange
}: ControlsProps): React.JSX.Element {
  const t = useTranslate()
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

      {/* Voice agent, custom voice & tempo */}
      <div className="border-b border-border p-3 space-y-2 bg-muted/10">
        <div className="flex items-center gap-2">
          <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
            {t('custom.voiceAgent.agent', 'Agent Suara')}
          </label>
          <Select value={agentId} onValueChange={onAgentChange}>
            <SelectTrigger className="h-7 flex-1 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {VOICE_AGENT_PRESETS.map((preset) => (
                <SelectItem key={preset.id} value={preset.id}>
                  {preset.label}
                </SelectItem>
              ))}
              <SelectItem value={VOICE_CUSTOM_AGENT_ID}>
                {t('custom.voiceAgent.custom', 'Kustom')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>

        {agentId === VOICE_CUSTOM_AGENT_ID && (
          <div className="flex items-center gap-2">
            <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {t('custom.voiceAgent.customVoice', 'Nama Voice')}
            </label>
            <Input
              value={customVoice}
              onChange={(event) => onCustomVoiceChange(event.target.value)}
              onBlur={onCustomVoiceBlur}
              placeholder="mis. Zephyr, Kore, Charon…"
              className="h-7 flex-1 text-xs"
            />
          </div>
        )}

        <div className="flex items-center gap-2">
          <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
            {t('custom.voiceAgent.tempo', 'Tempo')}
          </label>
          <Slider
            value={[speechRate]}
            min={0.5}
            max={2}
            step={0.1}
            onValueChange={(values) => onSpeechRateChange(values[0] ?? 1)}
            className="flex-1"
          />
          <span className="w-8 shrink-0 text-right text-[11px] text-muted-foreground">
            {speechRate.toFixed(1)}×
          </span>
        </div>
      </div>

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
