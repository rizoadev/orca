/**
 * The floating panel's "+" menu: every bot's Home chat and every group's room, opening beside the
 * current workspace instead of switching to their homes.
 *
 * Upstream touch point is one line in `TabBarNewTabMenuContent.tsx`, which owns the
 * `showStaticCreateMenuItems`/`terminalOnly` gate (`surface` gates the rest here).
 */
import React from 'react'
import { toast } from 'sonner'
import { DropdownMenuItem, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useBots } from '@/lib/bot-catalog'
import { botRefKey } from '@/lib/bot-hosts'
import { isSharedBotPlaceholder } from '@/lib/shared-bot-placeholder'
import { useBotGroups } from '@/lib/bot-group-list'
import { BotGroupFaces } from '@/components/bots/BotGroupFaces'
import { botErrorMessage } from '@/components/bots/bot-presentation'
import { botGroupTabFaces } from '../../shared/bots/bot-group-face-layout'
import type { NewTabMenuSurface } from '../../shared/new-tab-menu/new-tab-menu-layout'
import {
  openBotGroupRoomInFloatingPanel,
  openBotHomeChatInFloatingPanel
} from './open-bot-in-floating-panel'

export function BotMenu({
  surface
}: {
  surface: NewTabMenuSurface | undefined
}): React.JSX.Element | null {
  const t = useTranslate()
  const groups = useBotGroups()
  // A placeholder's host hasn't listed its bot yet: its Home chat can't open.
  const bots = useBots().filter((bot) => !isSharedBotPlaceholder(bot))
  if (surface !== 'floating-panel') {
    return null
  }
  if (bots.length === 0 && groups.length === 0) {
    return (
      <>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="create" disabled>
          <span className="text-muted-foreground">{t('custom.botsEmpty', 'No bots yet')}</span>
        </DropdownMenuItem>
      </>
    )
  }
  return (
    <>
      <DropdownMenuSeparator />
      {bots.map((bot) => (
        <DropdownMenuItem
          key={botRefKey(bot)}
          variant="create"
          onSelect={() =>
            void openBotHomeChatInFloatingPanel(bot).catch((error: unknown) => {
              toast.error(botErrorMessage(error))
            })
          }
        >
          <BotGroupFaces
            faces={botGroupTabFaces([bot], (member) => member.id)}
            className="size-3"
          />
          <span className="min-w-0 flex-1 truncate">{bot.name}</span>
          <span className="font-normal text-muted-foreground">
            {t('bots.chats.home', 'Home Chat')}
          </span>
        </DropdownMenuItem>
      ))}
      {groups.map((group) => {
        const members = group.members.flatMap(
          (member) =>
            bots.find((bot) => bot.id === member.botId && bot.hostId === group.hostId) ?? []
        )
        return (
          <DropdownMenuItem
            key={group.id}
            variant="create"
            onSelect={() => openBotGroupRoomInFloatingPanel(group)}
          >
            <BotGroupFaces
              faces={botGroupTabFaces(members, (bot) => bot.id)}
              className={members.length > 1 ? 'h-3 w-5' : 'size-3'}
            />
            <span className="min-w-0 flex-1 truncate">{group.name}</span>
          </DropdownMenuItem>
        )
      })}
    </>
  )
}
