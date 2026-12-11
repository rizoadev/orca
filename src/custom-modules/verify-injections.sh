#!/usr/bin/env bash
# Verifies every custom-module touch point listed in docs/INJECTION-MAP.md after an upstream merge.
# Prints one line per check and exits non-zero if any injection is missing.
#   ./src/custom-modules/verify-injections.sh
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT" || exit 1
FAIL=0

# grep_marker <file> <marker>: marker must appear at least once.
grep_marker() {
  local file="$1" marker="$2" count
  if [ ! -f "$file" ]; then
    printf '✗ MISSING FILE  %s\n' "$file"
    FAIL=1
    return
  fi
  count=$(grep -cF -- "$marker" "$file")
  if [ "$count" -eq 0 ]; then
    printf '✗ no %-38s %s\n' "$marker" "$file"
    FAIL=1
  else
    printf '✓ %-41s %s\n' "$marker" "$file"
  fi
}

# require_file <path>: file owned entirely by us must exist.
require_file() {
  if [ -f "$1" ]; then
    printf '✓ file present                            %s\n' "$1"
  else
    printf '✗ MISSING FILE  %s\n' "$1"
    FAIL=1
  fi
}

echo "── hero"
grep_marker src/renderer/src/components/tab-group/TabGroupSplitLayout.tsx MainWindowHero
grep_marker src/renderer/src/assets/main.css custom-modules/hero
grep_marker src/renderer/src/assets/main.css turso-toast-progress

echo "── cloudflare relay"
require_file src/shared/cloudflare-relay-settings.ts
require_file src/shared/cloudflare-relay-status.ts
grep_marker src/shared/settings/global-settings-base.ts CloudflareRelaySettings
grep_marker src/preload/api/mobile/mobile-api.ts getCloudflareRelayStatus
grep_marker src/preload/api/mobile/mobile-bridge.ts getCloudflareRelayStatus
grep_marker src/main/ipc/mobile.ts registerCloudflareRelayHandlers
grep_marker src/renderer/src/components/settings/mobile/MobilePane.tsx CloudflareRelaySection
grep_marker src/renderer/src/components/settings/runtime-environments/pairing/runtime-share-computer-section.tsx CloudflareRuntimeHint
grep_marker src/renderer/src/components/status-bar/StatusBarSurface.tsx CloudflareRelayStatusSegment

echo "── right sidebar tabs"
grep_marker src/shared/ui-chrome/ui-chrome-types.ts STATIC_RIGHT_SIDEBAR_TABS
grep_marker src/shared/rpc-contract/client-ui/client-ui-params.ts STATIC_RIGHT_SIDEBAR_TABS
grep_marker src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts "'issues'"
grep_marker src/renderer/src/components/right-sidebar/activity-bar/use-right-sidebar-activity-items.ts getCustomActivityItems
grep_marker src/renderer/src/components/right-sidebar/right-sidebar-panel-content.tsx CustomPanelContent

echo "── issues"
grep_marker src/renderer/src/components/editor/EditorContent.tsx IssueDetailsSurface
require_file src/shared/types.ts

echo "── snippets (gitlab)"
grep_marker src/main/ipc/source-control/gitlab.ts registerGitLabSnippetHandlers
grep_marker src/preload/api/gitlab/gitlab-api.ts custom-modules/snippets
grep_marker src/custom-modules/snippets/renderer/components/SnippetsBlocks.tsx SnippetBlock
grep_marker src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorer.tsx SnippetsBlocks

echo "── snippets (turso)"
require_file src/shared/turso/turso-snippet-types.ts
require_file src/shared/turso/turso-settings.ts
require_file src/main/ipc/turso/turso-snippet-handlers.ts
require_file src/preload/api/turso-bridge.ts
require_file src/renderer/src/components/integrations/turso-integration-card.tsx
grep_marker src/shared/settings/global-settings-base.ts TursoSettings
grep_marker src/shared/turso/turso-settings.ts tursoDatabaseUrl
grep_marker src/custom-modules/snippets/renderer/components/SnippetsBlocks.tsx TursoSnippetBlock
grep_marker src/renderer/src/components/right-sidebar/file-explorer/panel/FileExplorerBackgroundMenu.tsx Sync to Turso
grep_marker src/renderer/src/components/right-sidebar/file-explorer/panel/file-explorer-row-context-menu.tsx Sync to Turso
grep_marker src/main/ipc/register-core-handlers/register-core-handlers.ts registerTursoSnippetHandlers
grep_marker src/preload/api-types.ts turso
grep_marker src/preload/index.ts tursoApi
grep_marker src/renderer/src/components/settings/integrations/IntegrationsPane.tsx TursoIntegrationCard

echo "── voice (disabled — must stay commented out)"
require_file src/shared/voice-call-types.ts
grep_marker src/main/ipc/speech.ts voice

echo "── live call (voice)"
require_file src/custom-modules/voice/renderer/src/components/live-call/live-call-composer-controls.tsx
require_file src/custom-modules/voice/renderer/src/components/live-call/voice-chat-relay-context.ts
require_file src/custom-modules/voice/renderer/src/components/live-call/use-voice-chat-relay.ts
require_file src/custom-modules/voice/renderer/src/components/settings/gemini-api-key-row.tsx
grep_marker src/main/ipc/lazy-speech-handlers.ts registerVoiceCallHandlers
grep_marker src/preload/api-types.ts 'voiceCall?: VoiceCallApi'
grep_marker src/preload/index.ts 'voiceCall: voiceCallBridge'
grep_marker src/renderer/src/components/native-chat/composer/controls/NativeChatComposerActions.tsx LiveCallToggleButton
grep_marker src/renderer/src/components/bots/items/BotItemCommentBox.tsx LiveCallToggleButton
grep_marker src/renderer/src/components/native-chat/NativeChatStructuredSession.tsx VoiceChatRelayContext
grep_marker src/renderer/src/components/settings/accounts/providers/accounts-pane-gemini-section.tsx GeminiApiKeyRow
grep_marker src/renderer/src/i18n/locales/en.json '"voiceCall"'

echo "── bots floating panel"
require_file src/custom-modules/bots-floating/BotMenu.tsx
require_file src/custom-modules/bots-floating/open-bot-in-floating-panel.ts
grep_marker src/renderer/src/components/tab-bar/create-menu/TabBarNewTabMenuContent.tsx custom-modules/bots-floating
grep_marker src/renderer/src/store/slices/right-sidebar/right-sidebar-route.ts "tab === 'bots'"

echo "── localization"
grep_marker config/scripts/localization/catalog-validation/localization-surfaces.mjs "path.join('src', 'custom-modules')"

# A key reused with different fallback text fails --fix, so the sync cannot run.
if grep -qF '"CloudflareRelaySection"' src/renderer/src/i18n/locales/en.json; then
  printf '✓ %-41s %s\n' 'custom-modules keys in en.json' 'src/renderer/src/i18n/locales/en.json'
else
  printf '✗ no %-38s %s\n' 'custom-modules keys' 'src/renderer/src/i18n/locales/en.json'
  FAIL=1
fi

echo
if [ "$FAIL" -ne 0 ]; then
  echo "✗ some injections are missing — run ./src/custom-modules/inject-custom-modules.sh"
  exit 1
fi
echo "✅ all custom-module injections present"
