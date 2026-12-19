import { createContext, useContext } from 'react'

/** A single editable queued prompt shown in the voice call card. */
export type VoiceQueuedPrompt = {
  messageId: string
  text: string
  position: number
}
/** The CAS save verdict of one queued-prompt edit. */
export type VoiceQueuedPromptSave = 'saved' | 'changed' | 'not-editable' | 'gone' | 'failed'

/** What a live call can do to the chat session that hosts it, when it sits in that session's composer. */
export type VoiceChatRelay = {
  /** Submit a spoken utterance to this session; `false` when the session cannot take it. */
  submitPrompt: (text: string) => boolean | 'queued' | Promise<boolean>
  /** The agent is mid-turn right now. */
  isWorking: boolean
  /** The newest finished assistant text in this session, or null until one exists. */
  lastAssistantText: string | null
  /** This session's live queued prompts, editable and deletable in place. */
  queuedPrompts: VoiceQueuedPrompt[]
  /** Save an edited queued prompt (text-only, compare-and-swap). */
  saveQueuedPrompt: (messageId: string, text: string) => Promise<VoiceQueuedPromptSave>
  /** Drop a queued prompt. */
  removeQueuedPrompt: (messageId: string) => Promise<void>
}
export const VoiceChatRelayContext = createContext<VoiceChatRelay | null>(null)
export const useVoiceChatRelay = (): VoiceChatRelay | null => useContext(VoiceChatRelayContext)
