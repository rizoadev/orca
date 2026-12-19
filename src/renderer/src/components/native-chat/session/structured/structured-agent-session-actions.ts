import type { AgentSessionPromptResponse } from '../../../../../../shared/agent-session/requests/prompts/agent-session-question-answer'
import type { StructuredPromptItem } from '../../../../../../shared/agent-session/view/structured-agent-session-message-projection'
import {
  respondToStructuredAgentSessionPrompt,
  cancelStructuredAgentSessionPrompt
} from '../../prompts/structured-agent-session-prompt-response'
import { stopStructuredAgentSessionBackgroundTask } from './writes/use-structured-agent-session-stop'
import type {
  AdmitStructuredAgentSessionAction,
  StructuredAgentSessionMutate
} from './writes/use-structured-agent-session-mutate'

// Split from use-structured-agent-session.ts to keep it under the max-lines limit.
export function structuredAgentSessionActions(input: {
  admit: AdmitStructuredAgentSessionAction
  mutate: StructuredAgentSessionMutate
}) {
  return {
    cancel: (turnId: string | undefined, prompt?: { itemId: string; expectedRevision: number }) =>
      cancelStructuredAgentSessionPrompt(input.admit(), turnId, prompt),
    stopBackgroundTask: (taskId?: string) =>
      stopStructuredAgentSessionBackgroundTask(input.mutate, taskId),
    respond: (item: StructuredPromptItem, response: AgentSessionPromptResponse) =>
      respondToStructuredAgentSessionPrompt({ item, response, action: input.admit() })
  }
}
