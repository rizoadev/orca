/**
 * A chat drawn inside the right sidebar panel instead of the floating panel: the same native chat
 * surface the workspace panes mount, given a synthetic tab id and the bot host's runtime target.
 */
import React, { useEffect, useMemo, useState } from 'react'
import NativeChatView from '@/components/native-chat/NativeChatView'
import { NativeChatComposerEditorOwner } from '@/components/native-chat/composer/editor/native-chat-composer-editor-owner'
import { NativeChatHostOutageOwner } from '@/components/native-chat/host-access/native-chat-host-outage-owner'
import { NativeChatPaneLifetime } from '@/components/native-chat/pane/ownership/native-chat-pane-lifetime'
import { NativeChatViewTabContext } from '@/components/native-chat/pane/ownership/native-chat-view-memory'
import { BotGroupChat } from '@/components/bots/BotGroupChat'
import { botErrorMessage } from '@/components/bots/bot-presentation'
import { ActivityPortalContainer } from '@/components/ui/activity-portal-container'
import { useTranslate } from '@/i18n/use-translate'
import { openBotChat } from '@/lib/bot-home-open'
import { structuredAgentSessionTargetForHost } from '@/runtime/native-chat/session-ownership/structured-agent-session-owner'
import type { Bot } from '../../shared/bot-types'
import { FLOATING_TERMINAL_WORKTREE_ID } from '../../shared/workspace/identity/floating-workspace-id'

const NOTE = 'px-3 py-2 text-xs text-muted-foreground'

/** A bot's Home chat, held in the panel for as long as the row stays selected. */
export function BotHomeSidebarChat({ bot }: { bot: Bot }): React.JSX.Element {
  const t = useTranslate()
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [failure, setFailure] = useState<unknown>(null)
  const target = useMemo(() => structuredAgentSessionTargetForHost(bot.hostId), [bot.hostId])

  useEffect(() => {
    let cancelled = false
    setSessionId(null)
    setFailure(null)
    void openBotChat({ id: bot.id, hostId: bot.hostId }).then(
      (opened) => {
        if (!cancelled) {
          setSessionId(opened)
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setFailure(error)
        }
      }
    )
    return () => {
      cancelled = true
    }
  }, [bot.id, bot.hostId])

  if (failure) {
    return <p className={NOTE}>{botErrorMessage(failure)}</p>
  }
  if (!target || !sessionId) {
    return <p className={NOTE}>{t('custom.botsOpening', 'Opening…')}</p>
  }
  const tabId = `sidebar-bot-chat:${sessionId}`
  return (
    <NativeChatViewTabContext
      value={{
        tabId,
        worktreeId: FLOATING_TERMINAL_WORKTREE_ID,
        conversation: `${bot.hostId}:${sessionId}`
      }}
    >
      <NativeChatPaneLifetime isVisible>
        <NativeChatHostOutageOwner target={target}>
          <NativeChatComposerEditorOwner>
            <ActivityPortalContainer visible>
              <NativeChatView
                mode="structured"
                tabId={tabId}
                sessionId={sessionId}
                agent={bot.agent}
                target={target}
                isVisible
                isFocusedGroup
              />
            </ActivityPortalContainer>
          </NativeChatComposerEditorOwner>
        </NativeChatHostOutageOwner>
      </NativeChatPaneLifetime>
    </NativeChatViewTabContext>
  )
}

/** A bot group's room (or one of its threads) in the panel. */
export function BotRoomSidebarChat({ roomId }: { roomId: string }): React.JSX.Element {
  return (
    <BotGroupChat roomId={roomId} tabId={`sidebar-bot-room:${roomId}`} isVisible isFocusedGroup />
  )
}
