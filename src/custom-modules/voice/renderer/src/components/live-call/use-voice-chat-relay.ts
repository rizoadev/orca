import { useMemo, useRef, useCallback } from 'react'
import type {
  VoiceChatRelay,
  VoiceQueuedPrompt,
  VoiceQueuedPromptSave
} from './voice-chat-relay-context'
import type { useNativeChatStructuredSessionController } from '../../../../../../renderer/src/components/native-chat/use-native-chat-structured-session-controller'
import type { NativeChatStructuredComposerTransport } from '../../../../../../renderer/src/components/native-chat/composer/submit/native-chat-structured-composer-transport'
import type { AdmitStructuredAgentSessionAction } from '../../../../../../renderer/src/components/native-chat/session/structured/writes/use-structured-agent-session-mutate'
import { agentSessionSendBodyFingerprint } from '../../../../../../shared/agent-session/requests/structured-agent-session-send-mutation'
import type {
  AgentSessionQueuedMessageUpdateResult,
  AgentSessionQueuedMessage
} from '../../../../../../shared/agent-session/requests/agent-session-queued-message-wire'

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

  const latestRef = useRef<{
    rawQueued: readonly AgentSessionQueuedMessage[] | null
    remove: ((messageId: string) => Promise<void>) | undefined
    admit: AdmitStructuredAgentSessionAction | undefined
    sessionId: string | null
  }>({
    rawQueued: [],
    remove: undefined,
    admit: undefined,
    sessionId: null
  })

  // Sync latest ref every render so callbacks always read current data
  latestRef.current = {
    rawQueued: controller.rawQueuedMessages,
    remove: controller.queuedMessages?.remove,
    admit: controller.admit,
    sessionId: transport?.sessionId ?? null
  }

  const queuedPrompts = useMemo<VoiceQueuedPrompt[]>(
    () =>
      (controller.queuedMessages?.cards ?? [])
        .filter((c) => !c.notEditable && c.hold !== 'sending')
        .map((c) => ({
          messageId: c.messageId,
          text: c.text,
          position: c.position
        })),
    [controller]
  )

  const saveQueuedPrompt = useCallback(
    async (messageId: string, text: string): Promise<VoiceQueuedPromptSave> => {
      if (!latestRef.current.sessionId) {
        return 'failed'
      }
      const body = latestRef.current.rawQueued?.find((m) => m.messageId === messageId)?.body
      if (!body) {
        return 'failed'
      }
      const trimmed = text.trim()
      if (!trimmed) {
        return 'failed'
      }
      const write = latestRef.current.admit?.()?.write
      if (!write) {
        return 'failed'
      }
      const outcome = await write<AgentSessionQueuedMessageUpdateResult>(
        'agentSession.queuedMessageUpdate',
        'agentSession.queuedMessageUpdate',
        {
          messageId,
          expectedBodyFingerprint: agentSessionSendBodyFingerprint(
            latestRef.current.sessionId,
            body
          ),
          text: trimmed
        }
      )
      if (outcome.kind === 'not-done' || outcome.kind === 'dropped') {
        return 'failed'
      }
      if (outcome.value.status === 'changed') {
        return 'changed'
      }
      if (outcome.value.status === 'not-editable') {
        return 'not-editable'
      }
      if (outcome.value.status === 'gone') {
        return 'gone'
      }
      return 'saved'
    },
    [latestRef]
  )

  const removeQueuedPrompt = useCallback(
    async (messageId: string) => {
      await latestRef.current.remove?.(messageId)
    },
    [latestRef]
  )

  // The value re-projects when cards change; the callbacks read call-time data through latestRef.
  return useMemo<VoiceChatRelay | null>(() => {
    if (!transport) {
      return null
    }
    return {
      submitPrompt: (text: string) => transport.send(text, []),
      isWorking: controller.isWorking,
      lastAssistantText,
      queuedPrompts,
      saveQueuedPrompt,
      removeQueuedPrompt
    }
  }, [
    transport,
    controller.isWorking,
    lastAssistantText,
    queuedPrompts,
    saveQueuedPrompt,
    removeQueuedPrompt
  ])
}
