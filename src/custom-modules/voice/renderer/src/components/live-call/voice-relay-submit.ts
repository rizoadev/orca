import { toast } from 'sonner'
import type { Translate } from '@/i18n/use-translate'
import type { VoiceChatRelay } from './voice-chat-relay-context'

/**
 * Submit the user's spoken utterance straight into the host chat session's composer queue.
 * No distill step: the raw instruction is what gets submitted.
 */
export async function submitVoiceRelay(d: {
  relay: VoiceChatRelay | null
  t: Translate
  text: string
  onArmed: (armed: boolean) => void
  onNoTarget: () => void
}): Promise<void> {
  const text = d.text.trim()
  if (!text) {
    return
  }
  if (!d.relay) {
    d.onNoTarget()
    return
  }
  try {
    const sent = await d.relay.submitPrompt(text)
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
  } catch {
    d.onArmed(false)
    toast.error(d.t('custom.voiceAgent.sendFailed', 'Instruksi gagal dikirim ke chat. Coba lagi.'))
  }
}
