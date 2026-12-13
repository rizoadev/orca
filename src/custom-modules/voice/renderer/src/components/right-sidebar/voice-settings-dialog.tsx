import React, { useState } from 'react'
import { Settings2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/i18n/use-translate'
import { VOICE_AGENT_PRESETS, VOICE_CUSTOM_AGENT_ID } from '../live-call/voice-agent-presets'
import { LIVE_MODEL_CUSTOM_ID, LIVE_MODEL_PRESETS } from '../live-call/live-model-presets'
import {
  modelNeedsThinkingConfig,
  VOICE_THINKING_LEVELS
} from '../../../../../../shared/voice-call-types'

type VoiceSettingsDialogProps = {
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

/** Cog button + settings modal for the voice agent, custom voice, tempo, Live model and thinking. */
export function VoiceSettingsDialog({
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
}: VoiceSettingsDialogProps): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const t = useTranslate()
  const resolvedModelId = liveModel === LIVE_MODEL_CUSTOM_ID ? customModel.trim() : liveModel
  const showsThinkingLevel = resolvedModelId.length > 0 && modelNeedsThinkingConfig(resolvedModelId)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon-sm" onClick={() => setOpen(true)}>
            <Settings2 className="size-4 text-muted-foreground" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          {t('custom.voiceAgent.settings.title', 'Voice agent settings')}
        </TooltipContent>
      </Tooltip>
      <DialogContent size="compact">
        <DialogHeader>
          <DialogTitle size="compact">
            {t('custom.voiceAgent.settings.title', 'Voice agent settings')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {t('custom.voiceAgent.settings.agent', 'Voice agent')}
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
                  {t('custom.voiceAgent.settings.custom', 'Custom')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {agentId === VOICE_CUSTOM_AGENT_ID && (
            <div className="flex items-center gap-2">
              <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
                {t('custom.voiceAgent.settings.customVoice', 'Voice name')}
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
              {t('custom.voiceAgent.settings.tempo', 'Tempo')}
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

          <div className="flex items-center gap-2">
            <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
              {t('custom.voiceAgent.settings.liveModel', 'Live model')}
            </label>
            <Select value={liveModel} onValueChange={onLiveModelChange}>
              <SelectTrigger className="h-7 flex-1 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LIVE_MODEL_PRESETS.map((preset) => (
                  <SelectItem key={preset.id} value={preset.id}>
                    {preset.label}
                  </SelectItem>
                ))}
                <SelectItem value={LIVE_MODEL_CUSTOM_ID}>
                  {t('custom.voiceAgent.settings.custom', 'Custom')}
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {liveModel === LIVE_MODEL_CUSTOM_ID && (
            <div className="flex items-center gap-2">
              <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
                {t('custom.voiceAgent.settings.liveModelId', 'Model id')}
              </label>
              <Input
                value={customModel}
                onChange={(event) => onCustomModelChange(event.target.value)}
                onBlur={onCustomModelBlur}
                placeholder="mis. gemini-4-live"
                className="h-7 flex-1 text-xs"
              />
            </div>
          )}

          {showsThinkingLevel && (
            <div className="flex items-center gap-2">
              <label className="w-16 shrink-0 text-[11px] text-muted-foreground">
                {t('custom.voiceAgent.settings.thinkingLevel', 'Thinking')}
              </label>
              <Select value={thinkingLevel} onValueChange={onThinkingLevelChange}>
                <SelectTrigger className="h-7 flex-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {VOICE_THINKING_LEVELS.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {t(
              'custom.voiceAgent.settings.hint',
              'Agent, voice, and live model changes apply from the next call; tempo changes apply live to playback.'
            )}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
