/**
 * Right sidebar "Bots" panel: every bot's Home chat and every group's room, docked into the
 * floating panel on click — the same destinations as the floating "+" menu.
 */
import React from 'react'
import { toast } from 'sonner'
import { useBots } from '@/lib/bot-catalog'
import { botRefKey } from '@/lib/bot-hosts'
import { useBotGroups } from '@/lib/bot-group-list'
import { isSharedBotPlaceholder } from '@/lib/shared-bot-placeholder'
import { useTranslate } from '@/i18n/use-translate'
import { BotGroupFaces } from '@/components/bots/BotGroupFaces'
import { botErrorMessage } from '@/components/bots/bot-presentation'
import { botGroupTabFaces } from '../../shared/bots/bot-group-face-layout'
import {
  openBotGroupRoomInFloatingPanel,
  openBotHomeChatInFloatingPanel
} from '../bots-floating/open-bot-in-floating-panel'

const HEADING = 'px-3 pt-2.5 pb-1 text-xs font-medium text-muted-foreground'
const ROW =
  'flex w-full min-w-0 items-center gap-2 border-b border-sidebar-border px-3 py-2 text-left text-xs transition-colors hover:bg-sidebar-accent/55'
const HINT = 'shrink-0 text-muted-foreground'

export default function BotsSidebarPanel(): React.JSX.Element {
  const t = useTranslate()
  const groups = useBotGroups()
  // A placeholder's host hasn't listed its bot yet: its Home chat can't open.
  const bots = useBots().filter((bot) => !isSharedBotPlaceholder(bot))
  const reportFailure = (error: unknown): void => {
    toast.error(botErrorMessage(error))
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
        <button
          key={botRefKey(bot)}
          type="button"
          className={ROW}
          onClick={() => void openBotHomeChatInFloatingPanel(bot).catch(reportFailure)}
        >
          <BotGroupFaces
            faces={botGroupTabFaces([bot], (member) => member.id)}
            className="size-3"
          />
          <span className="min-w-0 flex-1 truncate">{bot.name}</span>
          <span className={HINT}>{t('bots.chats.home', 'Home Chat')}</span>
        </button>
      ))}
      {groups.map((group) => {
        const members = group.members.flatMap(
          (member) =>
            bots.find((bot) => bot.id === member.botId && bot.hostId === group.hostId) ?? []
        )
        return (
          <button
            key={group.id}
            type="button"
            className={ROW}
            onClick={() => openBotGroupRoomInFloatingPanel(group)}
          >
            <BotGroupFaces
              faces={botGroupTabFaces(members, (bot) => bot.id)}
              className={members.length > 1 ? 'h-3 w-5' : 'size-3'}
            />
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
          </button>
        )
      })}
    </div>
  )
}
