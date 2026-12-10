/**
 * Right sidebar "Bots" panel: every bot's Home chat and every group's room. A row opens the chat
 * here, in the panel; its trailing button docks it into the floating panel instead.
 */
import React, { useState } from 'react'
import { ChevronLeft, PictureInPicture2 } from 'lucide-react'
import { toast } from 'sonner'
import { useBots } from '@/lib/bot-catalog'
import { botRefKey } from '@/lib/bot-hosts'
import { useBotGroups } from '@/lib/bot-group-list'
import { isSharedBotPlaceholder } from '@/lib/shared-bot-placeholder'
import { useTranslate } from '@/i18n/use-translate'
import { BotGroupFaces } from '@/components/bots/BotGroupFaces'
import { botErrorMessage } from '@/components/bots/bot-presentation'
import type { Bot } from '../../shared/bot-types'
import type { BotGroup } from '../../shared/bots/bot-group'
import { botGroupTabFaces } from '../../shared/bots/bot-group-face-layout'
import {
  openBotGroupRoomInFloatingPanel,
  openBotHomeChatInFloatingPanel
} from '../bots-floating/open-bot-in-floating-panel'
import { BotHomeSidebarChat, BotRoomSidebarChat } from './SidebarChatPane'

const HEADING = 'px-3 pt-2.5 pb-1 text-xs font-medium text-muted-foreground'
const ROW =
  'flex w-full min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-sidebar-accent/55'
const HINT = 'shrink-0 text-muted-foreground'
const DOCK_BUTTON =
  'shrink-0 rounded-sm p-1 text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground'
const CHAT_HEADER = 'flex shrink-0 items-center gap-1 border-b border-sidebar-border px-1.5 py-1'
const HEADER_BUTTON =
  'flex min-w-0 items-center gap-1 rounded-sm px-1 py-0.5 text-xs transition-colors hover:bg-sidebar-accent'

type Selection = { title: string } & (
  | { kind: 'bot'; bot: Bot }
  | { kind: 'group'; group: BotGroup; roomId: string }
)

export default function BotsSidebarPanel(): React.JSX.Element {
  const t = useTranslate()
  const groups = useBotGroups()
  // A placeholder's host hasn't listed its bot yet: its Home chat can't open.
  const bots = useBots().filter((bot) => !isSharedBotPlaceholder(bot))
  const [selection, setSelection] = useState<Selection | null>(null)

  const reportFailure = (error: unknown): void => {
    toast.error(botErrorMessage(error))
  }
  const back = (): void => setSelection(null)
  const dockBot = (bot: Bot): void => {
    void openBotHomeChatInFloatingPanel(bot).catch(reportFailure)
    setSelection(null)
  }
  const dockGroup = (group: BotGroup): void => {
    openBotGroupRoomInFloatingPanel(group)
    setSelection(null)
  }

  if (selection) {
    return (
      <div className="flex min-h-0 flex-1 flex-col" data-bots-sidebar-panel="">
        <div className={CHAT_HEADER}>
          <button
            type="button"
            className={HEADER_BUTTON}
            onClick={back}
            aria-label={t('custom.botsBack', 'Back')}
          >
            <ChevronLeft className="size-3.5" />
            <span className="truncate">{selection.title}</span>
          </button>
          <span className="flex-1" />
          <button
            type="button"
            className={DOCK_BUTTON}
            aria-label={t('custom.botsOpenFloating', 'Open in the floating panel')}
            title={t('custom.botsOpenFloating', 'Open in the floating panel')}
            onClick={() =>
              selection.kind === 'bot' ? dockBot(selection.bot) : dockGroup(selection.group)
            }
          >
            <PictureInPicture2 className="size-3.5" />
          </button>
        </div>
        <div className="flex min-h-0 flex-1">
          {selection.kind === 'bot' ? (
            <BotHomeSidebarChat key={botRefKey(selection.bot)} bot={selection.bot} />
          ) : (
            <BotRoomSidebarChat key={selection.roomId} roomId={selection.roomId} />
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto" data-bots-sidebar-panel="">
      <p className={HEADING}>{t('custom.botsTitle', 'Bots')}</p>
      {bots.length === 0 && groups.length === 0 ? (
        <p className="px-3 py-1.5 text-2xs text-muted-foreground">
          {t('custom.botsEmpty', 'No bots yet')}
        </p>
      ) : null}
      {bots.map((bot) => (
        <div key={botRefKey(bot)} className="flex items-center border-b border-sidebar-border">
          <button
            type="button"
            className={ROW}
            onClick={() => setSelection({ kind: 'bot', bot, title: bot.name })}
          >
            <BotGroupFaces
              faces={botGroupTabFaces([bot], (member) => member.id)}
              className="size-3"
            />
            <span className="min-w-0 flex-1 truncate">{bot.name}</span>
            <span className={HINT}>{t('bots.chats.home', 'Home Chat')}</span>
          </button>
          <button
            type="button"
            className={DOCK_BUTTON}
            aria-label={t('custom.botsOpenFloating', 'Open in the floating panel')}
            title={t('custom.botsOpenFloating', 'Open in the floating panel')}
            onClick={() => dockBot(bot)}
          >
            <PictureInPicture2 className="size-3.5" />
          </button>
        </div>
      ))}
      {groups.map((group) => {
        const members = group.members.flatMap(
          (member) =>
            bots.find((bot) => bot.id === member.botId && bot.hostId === group.hostId) ?? []
        )
        return (
          <div key={group.id} className="flex items-center border-b border-sidebar-border">
            <button
              type="button"
              className={ROW}
              onClick={() =>
                setSelection({ kind: 'group', group, roomId: group.id, title: group.name })
              }
            >
              <BotGroupFaces
                faces={botGroupTabFaces(members, (bot) => bot.id)}
                className={members.length > 1 ? 'h-3 w-5' : 'size-3'}
              />
              <span className="min-w-0 flex-1 truncate">{group.name}</span>
            </button>
            <button
              type="button"
              className={DOCK_BUTTON}
              aria-label={t('custom.botsOpenFloating', 'Open in the floating panel')}
              title={t('custom.botsOpenFloating', 'Open in the floating panel')}
              onClick={() => dockGroup(group)}
            >
              <PictureInPicture2 className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
