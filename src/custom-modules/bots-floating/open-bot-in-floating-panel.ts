/**
 * Bots in the floating panel: a bot's Home chat and a group's room drawn beside the current
 * workspace instead of switching to their home folder.
 *
 * The host anchors every bot chat/room tab to the bot's home workspace and has no RPC to place it
 * elsewhere, so the tab is drawn client-side in `global-floating-terminal`.
 */
import type { Bot } from '../../shared/bot-types'
import type { BotGroup } from '../../shared/bots/bot-group'
import { botGroupRoomLabel } from '@/lib/bot-group-room-label'
import { openBotChat } from '@/lib/bot-home-open'
import { useAppStore } from '@/store'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../shared/workspace/identity/floating-workspace-id'
import { structuredAgentSessionTabId } from '../../shared/agent-session/view/structured-agent-session-projection'
import { ORCA_LAYOUT_OWNER_IS_MAIN } from '../../shared/workspace-layout/layout-owner-switch'
import { openContentTabThroughLayoutOwner } from '@/runtime/workspace-layout/intents/layout-owner-content-tab-open'
import { createNonSecureContextUuid } from '../../shared/identifiers/non-secure-context-uuid'

const FLOATING = FLOATING_TERMINAL_WORKTREE_ID

function showTab(tabId: string): void {
  const state = useAppStore.getState()
  // Docking must reveal the panel even when it is closed for this window.
  state.openFloatingWorkspaceForWindow()
  const groupId = state.getTab(tabId)?.groupId
  if (groupId) {
    state.focusGroup(FLOATING, groupId)
  }
  state.activateTab(tabId, { worktreeId: FLOATING })
  state.setActiveTabType('agent-session', FLOATING)
}

export async function openBotHomeChatInFloatingPanel(bot: Bot): Promise<void> {
  const sessionId = await openBotChat({ id: bot.id, hostId: bot.hostId })
  const tabId = structuredAgentSessionTabId(sessionId)
  const state = useAppStore.getState()
  const tab =
    state.unifiedTabsByWorktree[FLOATING]?.find((entry) => entry.id === tabId) ??
    // `agentSessionAgent` is required: the overlay drops agent-session tabs without it.
    state.createUnifiedTab(FLOATING, 'agent-session', {
      id: tabId,
      entityId: sessionId,
      executionHostId: bot.hostId,
      agentSessionAgent: bot.agent,
      label: bot.name
    })
  showTab(tab.id)
}

export function openBotGroupRoomInFloatingPanel(
  group: BotGroup,
  roomId?: string,
  label?: string
): void {
  const room = roomId ?? group.id
  const title = label ?? (roomId ? botGroupRoomLabel(group, roomId) : group.name)
  const state = useAppStore.getState()
  const existing = state.unifiedTabsByWorktree[FLOATING]?.find(
    (tab) => tab.contentType === 'room' && tab.entityId === room
  )
  if (existing) {
    showTab(existing.id)
    return
  }
  const drawHere = (tabId?: string): string =>
    state.createUnifiedTab(FLOATING, 'room', {
      ...(tabId ? { id: tabId } : {}),
      entityId: room,
      executionHostId: group.hostId,
      label: title
    }).id
  const groupId = ORCA_LAYOUT_OWNER_IS_MAIN ? state.activeGroupIdByWorktree[FLOATING] : undefined
  if (groupId) {
    const tabId = createNonSecureContextUuid()
    const sent = openContentTabThroughLayoutOwner(state, {
      worktreeId: FLOATING,
      entityId: room,
      command: { type: 'openRoomTab', tabId, botGroupId: room, groupId },
      facts: { label: title },
      shown: showTab,
      drawHere: () => drawHere(tabId)
    })
    if (sent) {
      return
    }
  }
  showTab(drawHere())
}
