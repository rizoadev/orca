# BOTS-FLOATING-MODULE

Bots in the floating terminal panel **and** in the right sidebar. Both surfaces list every bot (Home
chat) and every bot group (room). From the "+" menu a chat docks into the floating panel; from the
sidebar's "Bots" tab a row opens the chat _inside the panel_, and its trailing button docks the same
chat into the floating panel instead.

## Touch points (upstream)

The floating menu: `src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx`

```tsx
import { BotMenu } from '../../../../../custom-modules/bots-floating/BotMenu'
// …
{
  showStaticCreateMenuItems && !terminalOnly ? <BotMenu surface={newTabMenuSurface} /> : null
}
```

Re-applied by `inject-custom-modules.sh` §13; checked by `verify-injections.sh`
(`custom-modules/bots-floating`). The injected line must stay ≤100 columns, otherwise oxfmt wraps
it and the script no longer matches it.

The right sidebar costs no new upstream lines: `use-right-sidebar-activity-items.ts` already spreads
`getCustomActivityItems()` and `right-sidebar-panel-content.tsx` already renders
`<CustomPanelContent>`, so the panel is wired entirely inside `src/custom-modules/`. Two shared
files still need to accept the id, and both are injected (§14, §15):

- `src/shared/ui-chrome/ui-chrome-types.ts` — `'bots'` in `STATIC_RIGHT_SIDEBAR_TABS`, otherwise
  `ActiveRightSidebarTab` rejects the id.
- `src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts` — `tab === 'bots'` in
  `normalizeRightSidebarRoute`, otherwise a restart drops the route back to Explorer.

## Files

| File                                          | Responsibility                                                    |
| --------------------------------------------- | ----------------------------------------------------------------- |
| `bots-floating/BotMenu.tsx`                   | Menu entries; returns null unless `surface === 'floating-panel'`. |
| `bots-floating/open-bot-in-floating-panel.ts` | Draws the chat/room tab in `global-floating-terminal`.            |
| `bots-sidebar/BotsSidebarPanel.tsx`           | The right sidebar "Bots" tab: same rows, same destinations.       |

The sidebar wiring is the existing custom-module bridge: `custom-right-sidebar-tabs.ts` (`'bots'`),
`custom-activity-items.ts` (activity bar button) and `custom-panel-content.tsx` (lazy panel).

## Chat inside the sidebar panel

The sidebar panel renders the chat directly instead of a tab: `SidebarChatPane.tsx` mounts
`NativeChatView` (`mode="structured"`) with the bots-sidebar wrappers the workspace overlay uses —
`NativeChatViewTabContext`, `NativeChatPaneLifetime`, `NativeChatHostOutageOwner`,
`NativeChatComposerEditorOwner`, `ActivityPortalContainer` — under a synthetic tab id
(`sidebar-bot-chat:<sessionId>`) and `structuredAgentSessionTargetForHost(bot.hostId)` as the target.
A room reuses `BotGroupChat` as-is. Nothing is added to a worktree, so the panel needs no tab.

Every pane owns its `PaneLifetime`, so the panel chat and the floating chat can show the same session
at once (verified in the dev build: no console errors).

## Why the tab is drawn client-side

`session.tabs.activate` on the floating worktree throws `tab_not_found`: the host anchors a bot
chat's tab to the bot's home folder workspace, and no RPC places a session tab into another
workspace (`orchestration.partyOpen`/`partyLocation` only locate a party).

So `openBotHomeChatInFloatingPanel` calls the normal `openBotChat` RPC (which focuses the home tab
on the host) and then creates the agent-session tab locally in `FLOATING_TERMINAL_WORKTREE_ID`.
The tab needs `agentSessionAgent`: `isStructuredTab(tab)` requires it and the chat overlay renders
nothing for an `agent-session` tab without it.

Rooms follow the same pattern through `openContentTabThroughLayoutOwner` (layout-owner relay when
the desktop owns layout) with a local `createUnifiedTab` fallback.

## Known limits

- The docked tab points at the session that existed when it was opened; a `bots.chat.reset` on the
  home tab does not rewrite it. Re-open from the menu to pick up the new session.
- Floating worktree tabs are client-owned (the retirement census seeds
  `FLOATING_TERMINAL_WORKTREE_ID`), so host snapshots do not delete the docked tab.
