/**
 * Custom right-sidebar tab registry.
 * Add new tab IDs here, then wire in custom-activity-items.ts and custom-panel-content.tsx.
 */
import type { ActiveRightSidebarTab } from '@/store/slices/right-sidebar/right-sidebar-route'

export const CUSTOM_SIDEBAR_TAB_IDS = ['issues', 'bots', 'voice'] as const
// Voice module: two modes — 'standby' (Pi CLI injection) and 'live' (real-time audio call, no injection).

export type CustomSidebarTabId = (typeof CUSTOM_SIDEBAR_TAB_IDS)[number]

export function isCustomSidebarTab(tab: ActiveRightSidebarTab): tab is CustomSidebarTabId {
  return (CUSTOM_SIDEBAR_TAB_IDS as readonly string[]).includes(tab)
}
