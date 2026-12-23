import { branchName } from '@/lib/source-control/branches/branch-name'
import type { RightSidebarExplorerView } from '../../../../../../shared/ui-chrome/ui-chrome-types'
import { useActiveWorktree } from '@/store/workspaces/selection/use-selected-worktree'
import { useRepoById } from '@/store/repos/use-repository-catalog'
import { SnippetBlock } from './SnippetBlock'
import { TursoSnippetBlock } from './TursoSnippetBlock'

type SnippetsBlocksProps = {
  treeView: RightSidebarExplorerView
  worktreePath: string
}

/** GitLab + Turso snippet blocks for the file explorer panel. */
export function SnippetsBlocks({
  treeView,
  worktreePath
}: SnippetsBlocksProps): React.JSX.Element | null {
  const activeWorktree = useActiveWorktree()
  const activeRepo = useRepoById(activeWorktree?.repoId ?? null)
  if (!activeRepo || treeView !== 'files') {
    return null
  }
  const isGitLabRepo =
    activeRepo.gitRemoteIdentity?.remoteUrl?.toLowerCase().includes('gitlab') ?? false
  const branch = branchName(activeWorktree?.branch ?? '')
  return (
    <>
      {/* GitLab Snippets Block - only for GitLab-hosted repos */}
      {isGitLabRepo ? (
        <SnippetBlock
          worktreePath={worktreePath}
          branch={branch}
          repoId={activeRepo.id}
          connectionId={activeRepo.connectionId ?? null}
        />
      ) : null}
      {/* Turso Snippets Block - shown whenever Turso credentials are configured */}
      <TursoSnippetBlock
        worktreePath={worktreePath}
        branch={branch}
        repoId={activeRepo.id}
        connectionId={activeRepo.connectionId ?? null}
      />
    </>
  )
}
