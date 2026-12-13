import React from 'react'
import { Mic, MicOff, Trash2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/i18n/use-translate'
import { VOICE_AGENT_PRESETS, VOICE_CUSTOM_AGENT_ID } from '../live-call/voice-agent-presets'
import { VoiceSettingsDialog } from './voice-settings-dialog'
import type { VoiceCallStatus } from '../../../../../../shared/voice-call-types'

type ControlsProps = {
  status: VoiceCallStatus
  isConnected: boolean
  micListening: boolean
  micLevel: number
  muted: boolean
  hasTranscript: boolean
  errorMessage?: string | null
  onClearTranscript: () => void
  onMuteToggle: () => void
  agentId: string
  customVoice: string
  speechRate: number
  liveModel: string
  customModel: string
  thinkingLevel: string
  onAgentChange: (agentId: string) => void
  onCustomVoiceChange: (value: string) => void
  onCustomVoiceBlur: () => void
  onSpeechRateChange: (rate: number) => void
  onLiveModelChange: (model: string) => void
  onCustomModelChange: (value: string) => void
  onCustomModelBlur: () => void
  onThinkingLevelChange: (level: string) => void
}

export function VoiceCallControls({
  status,
  isConnected,
  micListening,
  micLevel,
  muted,
  hasTranscript,
  errorMessage,
  onClearTranscript,
  onMuteToggle,
  agentId,
  customVoice,
  speechRate,
  liveModel,
  customModel,
  thinkingLevel,
  onAgentChange,
  onCustomVoiceChange,
  onCustomVoiceBlur,
  onSpeechRateChange,
  onLiveModelChange,
  onCustomModelChange,
  onCustomModelBlur,
  onThinkingLevelChange
}: ControlsProps): React.JSX.Element {
  const t = useTranslate()
  const preset = VOICE_AGENT_PRESETS.find((p) => p.id === agentId)
  // Read-only summary of the current config, e.g. `Leda · 1.0×` or `Fenrir(custom) · 1.5×`.
  const voiceLabel =
    agentId === VOICE_CUSTOM_AGENT_ID
      ? customVoice.trim()
        ? `${customVoice.trim()}${t('custom.voiceAgent.settings.customTag', '(custom)')}`
        : t('custom.voiceAgent.settings.custom', 'Custom')
      : (preset?.voiceName ?? 'Leda')
  const configLabel = t('custom.voiceAgent.settings.label', '{{name}} · {{rate}}×', {
    name: voiceLabel,
    rate: speechRate.toFixed(1)
  })
  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="size-4 shrink-0 text-primary" />
          <span className="text-sm font-medium">Google Voice</span>
          <span className="truncate text-xs text-muted-foreground">{configLabel}</span>
          <VoiceSettingsDialog
            agentId={agentId}
            customVoice={customVoice}
            speechRate={speechRate}
            liveModel={liveModel}
            customModel={customModel}
            thinkingLevel={thinkingLevel}
            onAgentChange={onAgentChange}
            onCustomVoiceChange={onCustomVoiceChange}
            onCustomVoiceBlur={onCustomVoiceBlur}
            onSpeechRateChange={onSpeechRateChange}
            onLiveModelChange={onLiveModelChange}
            onCustomModelChange={onCustomModelChange}
            onCustomModelBlur={onCustomModelBlur}
            onThinkingLevelChange={onThinkingLevelChange}
          />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            variant={muted ? 'secondary' : 'ghost'}
            size="icon"
            className="size-7"
            title={muted ? 'Mute off' : 'Mute mic'}
            aria-label={muted ? 'Mute off' : 'Mute mic'}
            onClick={onMuteToggle}
          >
            {muted ? (
              <MicOff className="size-3.5 text-destructive" />
            ) : (
              <Mic className="size-3.5 text-muted-foreground" />
            )}
          </Button>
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
              {muted ? (
                <>
                  <MicOff className="size-3.5 text-destructive" />
                  <span className="text-[10px] font-medium text-destructive">Mute</span>
                </>
              ) : micListening ? (
                <>
                  <Mic className="size-3.5 text-emerald-500" />
                  <div className="w-16 h-1.5 bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-75"
                      style={{ width: `${Math.min(100, Math.round(micLevel * 100))}%` }}
                    />
                  </div>
                </>
              ) : (
                <MicOff className="size-3.5 text-muted-foreground" />
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
