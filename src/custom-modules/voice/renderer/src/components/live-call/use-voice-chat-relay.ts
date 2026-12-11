import { useMemo } from 'react'
import type { useNativeChatStructuredSessionController } from '../../../../../../renderer/src/components/native-chat/use-native-chat-structured-session-controller'
import type { NativeChatStructuredComposerTransport } from '../../../../../../renderer/src/components/native-chat/composer/submit/native-chat-structured-composer-transport'
import type { VoiceChatRelay } from './voice-chat-relay-context'

export function useVoiceChatRelayValue(
  controller: ReturnType<typeof useNativeChatStructuredSessionController>['controller'],
  transport: NativeChatStructuredComposerTransport | undefined
): VoiceChatRelay | null {
  const lastAssistantText = useMemo(() => {
    const assistantMessage = controller.messages.findLast((msg) => msg.role === 'assistant')
    if (!assistantMessage) {
      return null
    }
    const text = assistantMessage.blocks
      .flatMap((block) => (block.type === 'text' && block.text ? [block.text] : []))
      .join('')
    return text || null
  }, [controller.messages])

  return useMemo<VoiceChatRelay | null>(() => {
    if (!transport) {
      return null
    }
    return {
      submitPrompt: (text: string) => transport.send(text, []),
      isWorking: controller.isWorking,
      lastAssistantText
    }
  }, [transport, controller.isWorking, lastAssistantText])
}
