import { createContext, useContext } from 'react'

/** What a live call can do to the chat session that hosts it, when it sits in that session's composer. */
export type VoiceChatRelay = {
  /** Submit a spoken utterance to this session; `false` when the session cannot take it. */
  submitPrompt: (text: string) => boolean | 'queued' | Promise<boolean>
  /** The agent is mid-turn right now. */
  isWorking: boolean
  /** The newest finished assistant text in this session, or null until one exists. */
  lastAssistantText: string | null
}
export const VoiceChatRelayContext = createContext<VoiceChatRelay | null>(null)
export const useVoiceChatRelay = (): VoiceChatRelay | null => useContext(VoiceChatRelayContext)
