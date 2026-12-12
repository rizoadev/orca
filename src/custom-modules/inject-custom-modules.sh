#!/usr/bin/env bash
# ──────────────────────────────────────────────────────────────
# inject-custom-modules.sh
#
# Run after every `git merge upstream/main` to re-apply the
# minimal upstream touch-points that wire custom modules in.
# Everything else lives in src/custom-modules/ untouched.
#
# Usage:
#   ./src/custom-modules/inject-custom-modules.sh
#   # or after upstream merge conflict:
#   git merge upstream/main
#   ./src/custom-modules/inject-custom-modules.sh
# ──────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
FAIL=0

# ─────────────────────────────────────────────────────────────
# Helper: inject one import line after the last ^import in a file
# Usage: inject_import FILE "import { Foo } from './bar'"
# ─────────────────────────────────────────────────────────────
inject_import() {
  local file="$1" line="$2"
  if grep -qF "$line" "$file"; then
    return 0  # already present
  fi
  local last
  last=$(grep -n '^import ' "$file" | tail -1 | cut -d: -f1)
  if [ -z "$last" ]; then
    echo "✗ no import lines in $file"
    return 1
  fi
  sed -i "${last}a\\${line}" "$file"
}

# ─────────────────────────────────────────────────────────────
# ── 1. hero — TabGroupSplitLayout.tsx
# ─────────────────────────────────────────────────────────────
LAYOUT="$ROOT/src/renderer/src/components/tab-group/TabGroupSplitLayout.tsx"
if [ ! -f "$LAYOUT" ]; then
  echo "✗ TabGroupSplitLayout.tsx not found"
  FAIL=1
else
  if grep -qF 'MainWindowHero' "$LAYOUT"; then
    echo "✓ TabGroupSplitLayout.tsx — already injected"
  else
    inject_import "$LAYOUT" "import { MainWindowHero } from '../../../../custom-modules/MainWindowHero'"
    RENDER_LINE="          <MainWindowHero worktreeId={worktreeId} />"
    if grep -qF 'data-terminal-focus-release-surface' "$LAYOUT"; then
      sed -i '/data-terminal-focus-release-surface/a\'"${RENDER_LINE}" "$LAYOUT"
      echo "✓ TabGroupSplitLayout.tsx — injected"
    else
      echo "✗ TabGroupSplitLayout.tsx — drag strip marker not found, inject <MainWindowHero> manually"
      FAIL=1
    fi
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 2. hero — main.css
# ─────────────────────────────────────────────────────────────
MAINCSS="$ROOT/src/renderer/src/assets/main.css"
CSS_IMPORT="@import '../../../custom-modules/hero/pet-hero.css';"
if [ ! -f "$MAINCSS" ]; then
  echo "✗ main.css not found"
  FAIL=1
else
  if grep -qF 'custom-modules/hero' "$MAINCSS"; then
    echo "✓ main.css — already injected"
  else
    LAST_CSS=$(grep -n '^@import ' "$MAINCSS" | tail -1 | cut -d: -f1)
    if [ -z "$LAST_CSS" ]; then
      sed -i "1i\\${CSS_IMPORT}" "$MAINCSS"
    else
      sed -i "${LAST_CSS}a\\${CSS_IMPORT}" "$MAINCSS"
    fi
    echo "✓ main.css — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 3. cloudflare + turso — settings/global-settings-base.ts (custom settings intersection; base has max-lines headroom)
# ─────────────────────────────────────────────────────────────
SETTINGS="$ROOT/src/shared/settings/global-settings-base.ts"
if [ ! -f "$SETTINGS" ]; then
  echo "✗ settings/global-settings-base.ts not found"
  FAIL=1
else
  if grep -qF 'CloudflareRelaySettings' "$SETTINGS"; then
    echo "✓ global-settings-base.ts — already injected"
  else
    inject_import "$SETTINGS" "import type { CloudflareRelaySettings } from '../cloudflare-relay-settings'"
    inject_import "$SETTINGS" "import type { TursoSettings } from '../turso/turso-settings'"
    if grep -qE '^  EditorSaveSettings$' "$SETTINGS"; then
      sed -i 's/^  EditorSaveSettings$/  EditorSaveSettings \&\n  CloudflareRelaySettings \&\n  TursoSettings/' "$SETTINGS"
      echo "✓ global-settings-base.ts — injected"
    else
      echo "✗ global-settings-base.ts — EditorSaveSettings anchor not found, add intersection manually"
      FAIL=1
    fi
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 4. cloudflare — shared/cloudflare-relay-status.ts (new file)
# ─────────────────────────────────────────────────────────────
CF_SHARED="$ROOT/src/shared/cloudflare-relay-status.ts"
if [ -f "$CF_SHARED" ]; then
  echo "✓ shared/cloudflare-relay-status.ts — already present"
else
  cat > "$CF_SHARED" << 'EOF'
// Cloudflare Relay status types — shared between main process and renderer.
// Custom module: src/custom-modules/cloudflare/
// Why in shared/: preload/api/mobile-api.ts imports from here so the type
// is available in the renderer without crossing the custom-modules boundary.

export type CloudflareRelayStatusState = 'disabled' | 'provisioning' | 'running' | 'error'

export type CloudflareRelayStatusPayload = {
  configured: boolean
  state: CloudflareRelayStatusState
  hostname: string
  message?: string
  wsPort: number | null
}
EOF
  echo "✓ shared/cloudflare-relay-status.ts — created"
fi

# ─────────────────────────────────────────────────────────────
# ── 5. cloudflare — preload/api/mobile/mobile-api.ts (import + 3 methods)
# ─────────────────────────────────────────────────────────────
MOBILE_API="$ROOT/src/preload/api/mobile/mobile-api.ts"
if [ ! -f "$MOBILE_API" ]; then
  echo "✗ preload/api/mobile/mobile-api.ts not found"
  FAIL=1
else
  if grep -qF 'cloudflare-relay-status' "$MOBILE_API"; then
    echo "✓ mobile-api.ts — already injected"
  else
    inject_import "$MOBILE_API" "import type { CloudflareRelayStatusPayload } from '../../../shared/cloudflare-relay-status'"
    # Add 3 methods before closing brace of MobileApi type
    sed -i "/onUnpairedDeviceAuthFailure/a\\  getCloudflareRelayStatus?: () => Promise<CloudflareRelayStatusPayload>\\n  restartCloudflareRelay?: () => Promise<{ ok: boolean; error?: string }>\\n  setCloudflareRelay?: (enabled: boolean) => Promise<{ ok: boolean; error?: string }>" "$MOBILE_API"
    echo "✓ mobile-api.ts — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 6. cloudflare — main/ipc/mobile.ts (import + 1 call)
# ─────────────────────────────────────────────────────────────
MOBILE_IPC="$ROOT/src/main/ipc/mobile.ts"
if [ ! -f "$MOBILE_IPC" ]; then
  echo "✗ mobile.ts not found"
  FAIL=1
else
  if grep -qF 'registerCloudflareRelayHandlers' "$MOBILE_IPC"; then
    echo "✓ mobile.ts — already injected"
  else
    inject_import "$MOBILE_IPC" "import { registerCloudflareRelayHandlers } from '../../custom-modules/cloudflare/main/cloudflare-relay-ipc'"
    sed -i "/^): void {$/a\\  registerCloudflareRelayHandlers() \/\/ custom-modules\/cloudflare" "$MOBILE_IPC"
    echo "✓ mobile.ts — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 7. cloudflare — MobilePane.tsx (import + 1 render)
# ─────────────────────────────────────────────────────────────
MOBILE_PANE="$ROOT/src/renderer/src/components/settings/mobile/MobilePane.tsx"
if [ ! -f "$MOBILE_PANE" ]; then
  echo "✗ MobilePane.tsx not found"
  FAIL=1
else
  if grep -qF 'CloudflareRelaySection' "$MOBILE_PANE"; then
    echo "✓ MobilePane.tsx — already injected"
  else
    inject_import "$MOBILE_PANE" "import { CloudflareRelaySection } from '../../../../custom-modules/cloudflare/CloudflareRelaySection'"
    sed -i "/MobileAutoRestoreFitSection/,/\/>/{/\/>/{/MobileAutoRestoreFit/!d}}" "$MOBILE_PANE"
    # Simpler: add before closing </div> of the settings wrapper
    sed -i 's|      <MobileAutoRestoreFitSection|      <CloudflareRelaySection />\n      <MobileAutoRestoreFitSection|' "$MOBILE_PANE"
    echo "✓ MobilePane.tsx — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 8. right sidebar — custom activity items
# ─────────────────────────────────────────────────────────────
ACT_ITEMS="$ROOT/src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts"
if [ ! -f "$ACT_ITEMS" ]; then
  echo "✗ activity-bar/use-right-sidebar-activity-items.ts not found"
  FAIL=1
else
  if grep -qF 'getCustomActivityItems' "$ACT_ITEMS"; then
    echo "✓ use-right-sidebar-activity-items.ts — already injected"
  else
    inject_import "$ACT_ITEMS" "import { getCustomActivityItems } from '../../../../../custom-modules/custom-activity-items'"
    # Insert before the plugin-tabs spread inside the returned array.
    sed -i '/Append plugin tabs to preserve built-in navigation positions./i\      ...getCustomActivityItems(),' "$ACT_ITEMS"
    echo "✓ use-right-sidebar-activity-items.ts — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 9. right sidebar — custom panel content
# ─────────────────────────────────────────────────────────────
PANEL_CONTENT="$ROOT/src/renderer/src/components/right-sidebar/right-sidebar-panel-content.tsx"
if [ ! -f "$PANEL_CONTENT" ]; then
  echo "✗ right-sidebar-panel-content.tsx not found"
  FAIL=1
else
  if grep -qF 'CustomPanelContent' "$PANEL_CONTENT"; then
    echo "✓ right-sidebar-panel-content.tsx — already injected"
  else
    inject_import "$PANEL_CONTENT" "import { CustomPanelContent } from '../../../../custom-modules/custom-panel-content'"
    sed -i 's|<Suspense fallback={null}>|<Suspense fallback={null}>\n          <CustomPanelContent tab={effectiveTab} rightSidebarOpen={rightSidebarOpen} />|' "$PANEL_CONTENT"
    echo "✓ right-sidebar-panel-content.tsx — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 10. voice — preload/index.ts (standby + live call bridge)
# Note: main's sections 17–18 also cover preload/api-types.ts & preload/index.ts
# for the relay-era wiring; the guards below keep injection idempotent.
# ─────────────────────────────────────────────────────────────
PRELOAD_INDEX="$ROOT/src/preload/index.ts"
if [ ! -f "$PRELOAD_INDEX" ]; then
  echo "✗ preload/index.ts not found"
  FAIL=1
else
  if grep -qF 'voiceCallBridge' "$PRELOAD_INDEX"; then
    echo "✓ preload/index.ts — already injected"
  else
    inject_import "$PRELOAD_INDEX" "import { voiceCallBridge } from './api/voice-call-bridge'"
    sed -i '/speech: speechApi/a\  voiceCall: voiceCallBridge,' "$PRELOAD_INDEX"
    echo "✓ preload/index.ts — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 11. voice — main/ipc/lazy-speech-handlers.ts + register-core-handlers.ts
# ─────────────────────────────────────────────────────────────
LAZY_SPEECH="$ROOT/src/main/ipc/lazy-speech-handlers.ts"
if [ ! -f "$LAZY_SPEECH" ]; then
  echo "✗ main/ipc/lazy-speech-handlers.ts not found"
  FAIL=1
else
  if grep -qF 'registerLazyVoiceCallHandlers' "$LAZY_SPEECH"; then
    echo "✓ main/ipc/lazy-speech-handlers.ts — already injected"
  else
    cat >> "$LAZY_SPEECH" << 'EOF'

// custom-modules/voice: standby + live call Gemini Live API channels.
export const VOICE_CALL_IPC_CHANNELS = [
  'voiceCall:getKeyStatus',
  'voiceCall:saveGeminiApiKey',
  'voiceCall:clearGeminiApiKey',
  'voiceCall:start',
  'voiceCall:stop',
  'voiceCall:close',
  'voiceCall:sendText'
] as const

export const VOICE_LIVE_IPC_CHANNELS = [
  'voiceLive:start',
  'voiceLive:stop',
  'voiceLive:close',
  'voiceLive:setMuted'
] as const

export function registerLazyVoiceCallHandlers(): void {
  registerLazyIpcHandleGroup(VOICE_CALL_IPC_CHANNELS, async (ipc) => {
    const { registerVoiceCallHandlers } = await import('../../custom-modules/voice/main/ipc/voice-call')
    registerVoiceCallHandlers(ipc)
  })
  registerLazyIpcHandleGroup(VOICE_LIVE_IPC_CHANNELS, async (ipc) => {
    const { registerVoiceLiveHandlers } = await import('../../custom-modules/voice/main/ipc/voice-live')
    registerVoiceLiveHandlers(ipc)
  })
}
EOF
    echo "✓ main/ipc/lazy-speech-handlers.ts — injected"
  fi
fi

CORE_HANDLERS="$ROOT/src/main/ipc/register-core-handlers/register-core-handlers.ts"
if [ ! -f "$CORE_HANDLERS" ]; then
  echo "✗ main/ipc/register-core-handlers.ts not found"
  FAIL=1
else
  if grep -qF 'registerLazyVoiceCallHandlers()' "$CORE_HANDLERS"; then
    echo "✓ register-core-handlers.ts — already injected"
  else
    sed -i 's|import { registerLazySpeechHandlers } .*/lazy-speech-handlers.|import { registerLazySpeechHandlers, registerLazyVoiceCallHandlers } from \x27../lazy-speech-handlers\x27|' "$CORE_HANDLERS"
    sed -i '/registerLazySpeechHandlers(store, commitMessageAgentEnv)/a\    registerLazyVoiceCallHandlers() // custom-modules/voice' "$CORE_HANDLERS"
    echo "✓ register-core-handlers.ts — injected"
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── 12. localization — catalog source roots
# ─────────────────────────────────────────────────────────────
# Without this root the fork's own keys never reach en.json and the catalog gates fail.
SURFACES="$ROOT/config/scripts/localization/catalog-validation/localization-surfaces.mjs"
if [ ! -f "$SURFACES" ]; then
  echo "✗ localization-surfaces.mjs not found"
  FAIL=1
elif grep -qF "path.join('src', 'custom-modules')" "$SURFACES"; then
  echo "✓ localization-surfaces.mjs — already injected"
else
  sed -i "s|^      path.join('src', 'main'),$|      path.join('src', 'main'),\n      // Fork-local modules the desktop draws; without this root their keys never reach the catalog.\n      path.join('src', 'custom-modules'),|" "$SURFACES"
  echo "✓ localization-surfaces.mjs — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 13. bots in the floating panel — create-menu entries
# ─────────────────────────────────────────────────────────────
# Bots live in src/custom-modules/bots-floating/; upstream only gets one import + one render line.
NEWTABMENU="$ROOT/src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx"
if [ ! -f "$NEWTABMENU" ]; then
  echo "✗ create-menu/TabBarNewTabMenuContent.tsx not found"
  FAIL=1
elif grep -qF 'custom-modules/bots-floating' "$NEWTABMENU"; then
  echo "✓ TabBarNewTabMenuContent.tsx — already injected"
else
  inject_import "$NEWTABMENU" "import { BotMenu } from '../../../../../custom-modules/bots-floating/BotMenu'"
  BOT_MENU_LINE="      {showStaticCreateMenuItems && !terminalOnly ? <BotMenu surface={newTabMenuSurface} /> : null}"
  if grep -qF 'showStaticCreateMenuItems && showAgentLaunchItems' "$NEWTABMENU"; then
    awk -v line="$BOT_MENU_LINE" '
      !done && /showStaticCreateMenuItems && showAgentLaunchItems/ { print line; done = 1 }
      { print }
    ' "$NEWTABMENU" > "$NEWTABMENU.tmp" && mv "$NEWTABMENU.tmp" "$NEWTABMENU"
    echo "✓ TabBarNewTabMenuContent.tsx — injected"
  else
    echo "✗ TabBarNewTabMenuContent.tsx — agent-launch anchor not found, add <BotMenu> manually"
    FAIL=1
  fi
fi

# ─────────────────────────────────────────────────────────────
# 14. Right sidebar route — custom tab ids survive a restart
#     (normalizeRightSidebarRoute sends unknown ids back to explorer) and the
#     ActiveRightSidebarTab re-export the custom modules import.
# ─────────────────────────────────────────────────────────────
ROUTE="src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts"
if [ ! -f "$ROUTE" ]; then
  echo "✗ right-sidebar-route.ts not found"
  FAIL=1
elif grep -qF "custom-modules/bots" "$ROUTE"; then
  echo "✓ right-sidebar-route.ts — already injected"
else
  if ! grep -qF "export type { ActiveRightSidebarTab }" "$ROUTE"; then
    awk '
      !done && /isPluginPanelTabKey/ { print; print ""; print "export type { ActiveRightSidebarTab } from \x27../../../../../shared/ui-chrome/ui-chrome-types\x27"; done = 1; next }
      { print }
    ' "$ROUTE" > "$ROUTE.tmp" && mv "$ROUTE.tmp" "$ROUTE"
  fi
  if ! grep -qF "custom-modules/issues" "$ROUTE"; then
    awk -v line="    tab === 'issues' || // custom-modules/issues" '
      !done && /tab === .ports./ { print; print line; done = 1; next }
      { print }
    ' "$ROUTE" > "$ROUTE.tmp" && mv "$ROUTE.tmp" "$ROUTE"
  fi
  if ! grep -qF "custom-modules/voice" "$ROUTE"; then
    awk -v line="    tab === 'voice' || // custom-modules/voice" '
      !done && /custom-modules\/issues/ { print; print line; done = 1; next }
      { print }
    ' "$ROUTE" > "$ROUTE.tmp" && mv "$ROUTE.tmp" "$ROUTE"
  fi
  if grep -qF "tab === 'bot-people'" "$ROUTE"; then
    awk -v line="    tab === 'bots' || // custom-modules/bots" '
      !done && /tab === .bot-people./ { print line; done = 1 }
      { print }
    ' "$ROUTE" > "$ROUTE.tmp" && mv "$ROUTE.tmp" "$ROUTE"
    echo "✓ right-sidebar-route.ts — injected"
  else
    echo "✗ right-sidebar-route.ts — bot-people anchor not found, add the custom tab ids manually"
    FAIL=1
  fi
fi

# ─────────────────────────────────────────────────────────────
# 15. Right sidebar tab union — the custom tab ids the activity bar carries
#     (ActiveRightSidebarTab is derived from this list)
# ─────────────────────────────────────────────────────────────
TABS="src/shared/ui-chrome/ui-chrome-types.ts"
if [ ! -f "$TABS" ]; then
  echo "✗ ui-chrome-types.ts not found"
  FAIL=1
elif grep -qF "custom-modules/bots" "$TABS"; then
  echo "✓ ui-chrome-types.ts — already injected"
else
  if grep -qF "custom-modules/issues -> orchestration board" "$TABS"; then
    awk -v line="  'bots', // custom-modules/bots" '
      !done && /custom-modules\/issues -> orchestration board/ { print; print line; done = 1; next }
      { print }
    ' "$TABS" > "$TABS.tmp" && mv "$TABS.tmp" "$TABS"
  elif grep -qF "  'ports'," "$TABS"; then
    awk '
      !done && /^  .ports.,$/ {
        print
        print "  \x27issues\x27, // custom-modules/issues"
        print "  \x27voice\x27, // custom-modules/voice"
        print "  \x27orchestration\x27, // custom-modules/issues -> orchestration board"
        print "  \x27bots\x27, // custom-modules/bots"
        done = 1
        next
      }
      { print }
    ' "$TABS" > "$TABS.tmp" && mv "$TABS.tmp" "$TABS"
  else
    echo "✗ ui-chrome-types.ts — ports anchor not found, add the custom tab ids manually"
    FAIL=1
  fi
  grep -qF "custom-modules/bots" "$TABS" && echo "✓ ui-chrome-types.ts — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 16. voice (live call) — main/ipc/lazy-speech-handlers.ts
# ─────────────────────────────────────────────────────────────
LAZY_SPEECH="$ROOT/src/main/ipc/lazy-speech-handlers.ts"
if [ ! -f "$LAZY_SPEECH" ]; then
  echo "✗ lazy-speech-handlers.ts not found"
  FAIL=1
elif grep -qF 'registerVoiceCallHandlers' "$LAZY_SPEECH"; then
  echo "✓ lazy-speech-handlers.ts — already injected"
else
  awk '
    $0 == "): void {" && !done { print; print "  registerVoiceCallHandlers() // custom-modules/voice"; done = 1; next }
    $0 == "import { ipcMain, type IpcMainEvent } from \x27electron\x27" { print; print "import { registerVoiceCallHandlers } from \x27../../custom-modules/voice/main/ipc/voice-call\x27"; next }
    { print }
  ' "$LAZY_SPEECH" > "$LAZY_SPEECH.tmp" && mv "$LAZY_SPEECH.tmp" "$LAZY_SPEECH"
  grep -qF 'registerVoiceCallHandlers' "$LAZY_SPEECH" && echo "✓ lazy-speech-handlers.ts — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 17. voice (live call) — preload/api-types.ts
# ─────────────────────────────────────────────────────────────
API_TYPES="$ROOT/src/preload/api-types.ts"
if [ ! -f "$API_TYPES" ]; then
  echo "✗ preload/api-types.ts not found"
  FAIL=1
elif grep -qF 'voiceCall?: VoiceCallApi' "$API_TYPES"; then
  echo "✓ preload/api-types.ts — already injected"
else
  awk '
    $0 == "import type { SpeechApi } from \x27./api/speech/speech-api\x27" { print; print "import type { VoiceCallApi } from \x27../shared/voice-call-types\x27"; next }
    $0 == "  speech: SpeechApi" && !done { print; print "  /** custom-modules/voice: Gemini Live call IPC (absent in some builds; guarded at use sites). */"; print "  voiceCall?: VoiceCallApi"; done = 1; next }
    { print }
  ' "$API_TYPES" > "$API_TYPES.tmp" && mv "$API_TYPES.tmp" "$API_TYPES"
  grep -qF 'voiceCall?: VoiceCallApi' "$API_TYPES" && echo "✓ preload/api-types.ts — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 18. voice (live call) — preload/index.ts
# ─────────────────────────────────────────────────────────────
PRELOAD_INDEX="$ROOT/src/preload/index.ts"
if [ ! -f "$PRELOAD_INDEX" ]; then
  echo "✗ preload/index.ts not found"
  FAIL=1
elif grep -qF 'voiceCall: voiceCallBridge' "$PRELOAD_INDEX"; then
  echo "✓ preload/index.ts — already injected"
else
  awk '
    $0 == "import { speechApi } from \x27./api/speech/speech-bridge\x27" { print; print "import { voiceCallBridge } from \x27./api/voice-call-bridge\x27"; next }
    $0 == "  speech: speechApi" && !done { print "  speech: speechApi,"; print "  voiceCall: voiceCallBridge"; done = 1; next }
    { print }
  ' "$PRELOAD_INDEX" > "$PRELOAD_INDEX.tmp" && mv "$PRELOAD_INDEX.tmp" "$PRELOAD_INDEX"
  grep -qF 'voiceCall: voiceCallBridge' "$PRELOAD_INDEX" && echo "✓ preload/index.ts — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 19. voice (live call) — NativeChatComposerActions.tsx
# ─────────────────────────────────────────────────────────────
COMPOSER="src/renderer/src/components/native-chat/composer/controls/NativeChatComposerActions.tsx"
if [ ! -f "$COMPOSER" ]; then
  echo "✗ NativeChatComposerActions.tsx not found"
  FAIL=1
elif grep -qF 'LiveCallToggleButton' "$COMPOSER"; then
  echo "✓ NativeChatComposerActions.tsx — already injected"
else
  awk '
    $0 == "import { memo, useContext } from \x27react\x27" { print "import { memo, useContext, useState } from \x27react\x27"; next }
    $0 == "import { NativeChatComposerGoalChip } from \x27./NativeChatComposerGoalChip\x27" {
      print
      print "import {"
      print "  LiveCallToggleButton,"
      print "  LiveCallPanel"
      print "} from \x27../../../../../../custom-modules/voice/renderer/src/components/live-call/live-call-composer-controls\x27"
      next
    }
    $0 == "  const roomReplies = useContext(NativeChatRoomContext)?.replies" { print; print "  const [liveCallOpen, setLiveCallOpen] = useState(false)"; next }
    $0 == "  const right: NativeChatComposerControl[] = [" {
      print "  const liveCall = ("
      print "    <LiveCallToggleButton open={liveCallOpen} onToggle={() => setLiveCallOpen((open) => !open)} />"
      print "  )"
      print
      next
    }
    $0 == "    { id: \x27dictation\x27, priority: 2, content: dictation }," { print; print "    { id: \x27live-call\x27, priority: 2, content: liveCall },"; next }
    $0 == "    return toolbar" && !fragDone {
      print "    return ("
      print "      <>"
      print "        {liveCallOpen ? <LiveCallPanel /> : null}"
      print "        {toolbar}"
      print "      </>"
      print "    )"
      fragDone = 1
      next
    }
    $0 == "    <>" && !retDone { print; print "      {liveCallOpen ? <LiveCallPanel /> : null}"; retDone = 1; next }
    { print }
  ' "$COMPOSER" > "$COMPOSER.tmp" && mv "$COMPOSER.tmp" "$COMPOSER"
  grep -qF 'LiveCallToggleButton' "$COMPOSER" && echo "✓ NativeChatComposerActions.tsx — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 20. voice (live call) — BotItemCommentBox.tsx
# ─────────────────────────────────────────────────────────────
BOTBOX="src/renderer/src/components/bots/items/BotItemCommentBox.tsx"
if [ ! -f "$BOTBOX" ]; then
  echo "✗ BotItemCommentBox.tsx not found"
  FAIL=1
elif grep -qF 'LiveCallToggleButton' "$BOTBOX"; then
  echo "✓ BotItemCommentBox.tsx — already injected"
else
  awk '
    $0 == "import { BOT_ITEM_TOOL_ROW_TOUCH_FIT } from \x27./BotItemStepper\x27" {
      print
      print "import {"
      print "  LiveCallToggleButton,"
      print "  LiveCallPanel"
      print "} from \x27../../../../../custom-modules/voice/renderer/src/components/live-call/live-call-composer-controls\x27"
      next
    }
    $0 == "  const [caret, setCaret] = useState(draft.length)" { print; print "  const [liveCallOpen, setLiveCallOpen] = useState(false)"; next }
    $0 == "        <div className={cn(\x27flex flex-wrap items-end gap-0.5\x27, nav && BOT_ITEM_TOOL_ROW_TOUCH_FIT)}>" { print "        {liveCallOpen ? <LiveCallPanel /> : null}"; print; next }
    $0 == "          <span className=\x22ml-auto flex shrink-0\x22>" {
      print "          <span className=\x22ml-auto flex shrink-0 items-center gap-0.5\x22>"
      print "            <LiveCallToggleButton"
      print "              open={liveCallOpen}"
      print "              onToggle={() => setLiveCallOpen((open) => !open)}"
      print "            />"
      next
    }
    { print }
  ' "$BOTBOX" > "$BOTBOX.tmp" && mv "$BOTBOX.tmp" "$BOTBOX"
  grep -qF 'LiveCallToggleButton' "$BOTBOX" && echo "✓ BotItemCommentBox.tsx — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 21. voice (live call) — NativeChatStructuredSession.tsx
#     Provider wrap stays un-indented (minimal line inserts, no re-indent of the tree).
# ─────────────────────────────────────────────────────────────
SESSION="src/renderer/src/components/native-chat/NativeChatStructuredSession.tsx"
if [ ! -f "$SESSION" ]; then
  echo "✗ NativeChatStructuredSession.tsx not found"
  FAIL=1
elif grep -qF 'VoiceChatRelayContext' "$SESSION"; then
  echo "✓ NativeChatStructuredSession.tsx — already injected"
else
  awk '
    NR == 1 { print "/* eslint-disable max-lines -- composition root of the structured chat; the voice-relay wiring lives here too */" }
    $0 == "import { useNativeChatInstallSlot } from \x27./host-access/NativeChatInstallSlot\x27" {
      print
      print "import { VoiceChatRelayContext } from \x27../../../../custom-modules/voice/renderer/src/components/live-call/voice-chat-relay-context\x27"
      print "import { useVoiceChatRelayValue } from \x27../../../../custom-modules/voice/renderer/src/components/live-call/use-voice-chat-relay\x27"
      next
    }
    $0 == "  const home = ownerWorktreeId ? { worktreeId: ownerWorktreeId, target: props.target } : null" { print "  const voiceChatRelay = useVoiceChatRelayValue(controller, transport)"; print ""; print; next }
    $0 == "      <NativeChatSlackMirrorContext.Provider value={slackMirror}>" && !openDone { print; print "        <VoiceChatRelayContext.Provider value={voiceChatRelay}>"; openDone = 1; next }
    $0 == "      </NativeChatSlackMirrorContext.Provider>" && !closeDone { print "        </VoiceChatRelayContext.Provider>"; print; closeDone = 1; next }
    { print }
  ' "$SESSION" > "$SESSION.tmp" && mv "$SESSION.tmp" "$SESSION"
  grep -qF 'VoiceChatRelayContext' "$SESSION" && echo "✓ NativeChatStructuredSession.tsx — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 22. voice (live call) — accounts-pane-gemini-section.tsx
# ─────────────────────────────────────────────────────────────
GEMINI="src/renderer/src/components/settings/accounts/providers/accounts-pane-gemini-section.tsx"
if [ ! -f "$GEMINI" ]; then
  echo "✗ accounts-pane-gemini-section.tsx not found"
  FAIL=1
elif grep -qF 'GeminiApiKeyRow' "$GEMINI"; then
  echo "✓ accounts-pane-gemini-section.tsx — already injected"
else
  awk '
    $0 == "import type { AccountsPaneSectionModel } from \x27../accounts-pane-types\x27" { print; print "import { GeminiApiKeyRow } from \x27../../../../../../custom-modules/voice/renderer/src/components/settings/gemini-api-key-row\x27"; next }
    $0 == "      </SettingsGroup>" && !done { print "        <GeminiApiKeyRow t={t} />"; print; done = 1; next }
    { print }
  ' "$GEMINI" > "$GEMINI.tmp" && mv "$GEMINI.tmp" "$GEMINI"
  grep -qF 'GeminiApiKeyRow' "$GEMINI" && echo "✓ accounts-pane-gemini-section.tsx — injected"
fi

# ─────────────────────────────────────────────────────────────
# ── 23. voice (live call) — i18n en.json (custom.voiceCall keys)
# ─────────────────────────────────────────────────────────────
ENJSON="$ROOT/src/renderer/src/i18n/locales/en.json"
if [ ! -f "$ENJSON" ]; then
  echo "✗ en.json not found"
  FAIL=1
else
  if EN_JSON_FILE="$ENJSON" node <<'NODE'
const fs = require('fs')
const f = process.env.EN_JSON_FILE
const text = fs.readFileSync(f, 'utf8')
if (JSON.parse(text).custom?.voiceCall) process.exit(0) // already present
const start = text.indexOf('\n  "custom": {')
if (start === -1) {
  console.error('no top-level "custom" block in en.json')
  process.exit(1)
}
// Walk the custom block and insert the keys before its closing brace, keeping the file\u2019s formatting.
let i = text.indexOf('{', start)
let depth = 0
for (; i < text.length; i++) {
  if (text[i] === '{') depth++
  else if (text[i] === '}') {
    depth--
    if (depth === 0) break
  }
}
const close = i
const body =
  '    "voiceCall": {\n' +
  '      "close": "Tutup Live Call",\n' +
  '      "open": "Buka Live Call",\n' +
  '      "loading": "Memuat Live Call…",\n' +
  '      "chatPromptSent": "Prompt dikirim ke chat"\n' +
  '    }'
const trimmedBefore = text.slice(0, close).replace(/\s+$/, '')
const empty = trimmedBefore.replace(/\s/g, '').endsWith('{')
const next =
  (empty ? trimmedBefore + '\n' : trimmedBefore + ',\n') +
  body +
  '\n  ' +
  text.slice(close)
JSON.parse(next) // fail hard if we broke the JSON
fs.writeFileSync(f, next)
console.log('injected custom.voiceCall')
NODE
  then
    echo "✓ en.json — custom.voiceCall keys ensured"
  else
    echo "✗ en.json — could not ensure custom.voiceCall keys"
    FAIL=1
  fi
fi

# ─────────────────────────────────────────────────────────────
# ── Summary
# ─────────────────────────────────────────────────────────────
echo ""
if [ $FAIL -eq 0 ]; then
  echo "✅ All custom module injection points applied."
  echo ""
  echo "Upstream files touched:"
  echo "  1. src/renderer/src/components/tab-group/TabGroupSplitLayout.tsx  — hero banner"
  echo "  2. src/renderer/src/assets/main.css                               — hero CSS"
  echo "  3. src/shared/settings/global-settings-base.ts                   — cloudflare fields"
  echo "  4. src/shared/cloudflare-relay-status.ts                          — new shared type"
  echo "  5. src/preload/api/mobile/mobile-api.ts                           — cloudflare methods"
  echo "  6. src/main/ipc/mobile.ts                                         — cloudflare handlers"
  echo "  7. src/renderer/src/components/settings/mobile/MobilePane.tsx          — cloudflare UI"
  echo "  8. src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts — sidebar tab buttons"
  echo "  9. src/renderer/src/components/right-sidebar/right-sidebar-panel-content.tsx    — sidebar panel router"
  echo " 10. src/preload/index.ts                                           — voice preload bridge"
  echo " 11. src/main/ipc/speech.ts                                         — voice IPC handlers"
  echo " 12. config/scripts/localization/catalog-validation/localization-surfaces.mjs — custom-modules catalog root"
  echo " 13. src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx — floating bots menu"
  echo " 14. src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts  — custom sidebar tab ids"
  echo " 15. src/shared/ui-chrome/ui-chrome-types.ts                       — custom sidebar tab union"
  echo " 16. src/main/ipc/lazy-speech-handlers.ts                          — voice (live call) IPC handlers"
  echo " 17. src/preload/api-types.ts                                      — voice (live call) PreloadApi field"
  echo " 18. src/preload/index.ts                                          — voice (live call) preload bridge"
  echo " 19. src/renderer/src/components/native-chat/composer/controls/NativeChatComposerActions.tsx — live-call toggle + panel in the chat composer"
  echo " 20. src/renderer/src/components/bots/items/BotItemCommentBox.tsx  — live-call toggle + panel in bot comment boxes"
  echo " 21. src/renderer/src/components/native-chat/NativeChatStructuredSession.tsx — VoiceChatRelayContext provider wrap"
  echo " 22. src/renderer/src/components/settings/accounts/providers/accounts-pane-gemini-section.tsx — Gemini API key row"
  echo " 23. src/renderer/src/i18n/locales/en.json                         — custom.voiceCall i18n keys"
else
  echo "⚠️  Some injections failed — check messages above and apply manually."
  echo "     See src/custom-modules/docs/ for exact lines."
  exit 1
fi
