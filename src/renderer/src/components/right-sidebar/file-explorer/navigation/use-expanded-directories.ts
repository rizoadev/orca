import { useMemo } from 'react'
import { getExplorerEffectiveExpanded } from './file-explorer-display-root'

/** Coordinates scoped navigation while retaining the actual worktree root for file operations and runtime routing. */
export function useExpandedDirectories(expanded: Set<string>, root: string | null): Set<string> {
  return useMemo(() => getExplorerEffectiveExpanded(expanded, root), [expanded, root])
}
