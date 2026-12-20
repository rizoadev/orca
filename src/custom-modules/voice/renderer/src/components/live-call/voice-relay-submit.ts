import { toast } from 'sonner'
import type { Translate } from '@/i18n/use-translate'
import type { VoiceChatRelay } from './voice-chat-relay-context'

/**
 * Submit the user's spoken utterance into the host chat session's composer queue. When the
 * distill bridge is available, only the distilled instruction is submitted (never raw text);
 * a skipped distill forwards nothing. Falls back to the raw utterance on older builds.
 */
export async function submitVoiceRelay(d: {
  relay: VoiceChatRelay | null
  t: Translate
  text: string
  /** Distill context: the agent's newest spoken reply (falls back to the relay's last assistant text). */
  agentReply?: string | null
  onArmed: (armed: boolean) => void
  onNoTarget: () => void
}): Promise<{ outcome: 'sent' | 'skipped'; submitted?: string }> {
  const text = d.text.trim()
  if (!text) {
    return { outcome: 'skipped' }
  }
  if (!d.relay) {
    d.onNoTarget()
    return { outcome: 'skipped' }
  }

  const distill = window.api?.voiceCall?.distillVoiceRelay
  if (distill) {
    let result
    try {
      result = await distill({
        userUtterance: text,
        agentReply: d.agentReply ?? d.relay.lastAssistantText ?? ''
      })
    } catch {
      d.onArmed(false)
      toast.error(
        d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.')
      )
      return { outcome: 'skipped' }
    }
    if (result.skipped || !result.submit) {
      d.onArmed(false)
      return { outcome: 'skipped' }
    }
    return finish(d.relay, d, result.submit)
  }

  return finish(d.relay, d, text)
}

async function finish(
  relay: VoiceChatRelay,
  d: { t: Translate; onArmed: (armed: boolean) => void },
  instruction: string
): Promise<{ outcome: 'sent' | 'skipped'; submitted?: string }> {
  try {
    const sent = await relay.submitPrompt(instruction)
    d.onArmed(sent !== false)
    if (sent === false || sent === undefined) {
      toast.error(
        d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.')
      )
    } else if (sent === 'queued') {
      toast(d.t('custom.voiceAgent.queued', 'Instruksi diantrikan ke chat.'))
    } else {
      toast.success(d.t('custom.voiceAgent.processedSent', 'Instruksi dikirim ke chat'))
    }
    return { outcome: 'sent', submitted: instruction }
  } catch {
    d.onArmed(false)
    toast.error(d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.'))
    return { outcome: 'skipped' }
  }
}
