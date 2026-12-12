import { toast } from 'sonner'
import type { Translate } from '@/i18n/use-translate'
import type { VoiceChatRelay } from './voice-chat-relay-context'
import type { VoiceDistillResult } from '../../../../../../shared/voice-call-types'
import type { TranscriptEntry } from '../right-sidebar/voice-call-bubble'

/**
 * Distill a finished voice exchange (a text-only Gemini call in the main process) and, only
 * when it yields an actionable instruction, relay it into the host chat session. Keeps the
 * panel's `turnComplete` branch small. The outcome is recorded on the newest user transcript
 * line so its "Kirim ulang" sends the distilled text (or is hidden when skipped).
 */
export async function runDistillAndRelay(d: {
  relay: VoiceChatRelay | null
  t: Translate
  setTranscript: (updater: (prev: TranscriptEntry[]) => TranscriptEntry[]) => void
  userUtterance: string
  agentReply: string
  onArmed: (armed: boolean) => void
  onNoTarget: () => void
}): Promise<void> {
  let outcome: VoiceDistillResult
  try {
    outcome = (await window.api?.voiceCall?.distillVoiceRelay({
      userUtterance: d.userUtterance,
      agentReply: d.agentReply
    })) ?? { skipped: true, reason: 'Voice relay API unavailable' }
  } catch {
    outcome = { skipped: true, reason: 'Voice relay request failed' }
  }
  d.setTranscript((prev) => {
    const index = prev.findLastIndex((entry) => entry.role === 'user')
    if (index === -1) {
      return prev
    }
    return prev.map((entry, i) => (i === index ? { ...entry, relay: outcome } : entry))
  })
  const submit = outcome.submit?.trim()
  if (!submit) {
    if (outcome.reason) {
      toast.error(
        d.t('custom.voiceAgent.distillFailed', 'Instruksi suara gagal diproses. Coba lagi.'),
        {
          description: outcome.reason
        }
      )
    }
    return // nothing actionable → submit nothing, stay quiet
  }
  if (!d.relay) {
    d.onNoTarget()
    return
  }
  try {
    const sent = await d.relay.submitPrompt(submit)
    d.onArmed(sent !== false)
    if (sent === false || sent === undefined) {
      toast.error(
        d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.')
      )
    } else if (sent === 'queued') {
      toast(d.t('custom.voiceAgent.queued', 'Instruksi diantrikan ke chat.'))
    } else {
      toast.success(d.t('custom.voiceAgent.processedSent', 'Hasil proses dikirim ke chat'))
    }
  } catch {
    d.onArmed(false)
    toast.error(d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.'))
  }
}
