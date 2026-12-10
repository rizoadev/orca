import { SnippetBlock } from './SnippetBlock'
import { TursoSnippetBlock } from './TursoSnippetBlock'

type SnippetsBlocksProps = {
  repoId: string
  connectionId?: string | null
  isGitLabRepo: boolean
  worktreePath: string
  branch: string
}

/** GitLab + Turso snippet blocks for the file explorer panel. */
export function SnippetsBlocks({
  repoId,
  connectionId,
  isGitLabRepo,
  worktreePath,
  branch
}: SnippetsBlocksProps): React.JSX.Element {
  return (
    <>
      {/* GitLab Snippets Block - only for GitLab-hosted repos */}
      {isGitLabRepo ? (
        <SnippetBlock
          worktreePath={worktreePath}
          branch={branch}
          repoId={repoId}
          connectionId={connectionId ?? null}
        />
      ) : null}
      {/* Turso Snippets Block - shown whenever Turso credentials are configured */}
      <TursoSnippetBlock
        worktreePath={worktreePath}
        branch={branch}
        repoId={repoId}
        connectionId={connectionId ?? null}
      />
    </>
  )
}
