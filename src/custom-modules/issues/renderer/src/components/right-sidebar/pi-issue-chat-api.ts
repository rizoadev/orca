import type {
  PiIssueChatEvent,
  PiIssueChatSessionSnapshot,
  PiModelOption,
  PiSessionInfo
} from '../../../../shared/pi-issue-chat-types'

/**
 * Structural shape of the fork's `window.api.piIssueChat` preload bridge. Kept here
 * (instead of widening the upstream PreloadApi) so call sites type-check and can
 * degrade to a read-only state when the bridge is absent from a given build.
 */
export type PiIssueChatApi = {
  start: (args: {
    sessionId: string
    cwd: string
    issueContext: string
    modelRef?: string
  }) => Promise<PiIssueChatSessionSnapshot>
  newSession: (args: {
    sessionId: string
    cwd: string
    issueContext: string
  }) => Promise<PiIssueChatSessionSnapshot>
  switchSession: (args: {
    sessionId: string
    cwd: string
    issueContext: string
    sessionPath: string
  }) => Promise<PiIssueChatSessionSnapshot>
  deleteSession: (args: { sessionId: string; sessionPath: string }) => Promise<void>
  detach: (sessionId: string) => Promise<void>
  send: (args: { sessionId: string; text: string }) => Promise<void>
  stop: (sessionId: string) => Promise<void>
  setModel: (args: { sessionId: string; modelRef: string }) => Promise<string>
  listSessions: (args: { sessionId: string; cwd: string }) => Promise<PiSessionInfo[]>
  listModels: () => Promise<PiModelOption[]>
  onEvent: (listener: (event: PiIssueChatEvent) => void) => () => void
}

export function getPiIssueChatApi(): PiIssueChatApi | undefined {
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: the fork preload bridge may be absent in a build; this structural accessor yields undefined when missing, which callers treat as read-only
  return (window.api as { piIssueChat?: PiIssueChatApi }).piIssueChat
}
