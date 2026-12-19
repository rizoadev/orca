/**
 * Electron IPC handlers for GitLab Snippets.
 */
import type { IpcHandleRegistrar } from '../../../main/ipc/lazy-ipc-handle-group'
import type { Store } from '../../../main/persistence/loading-store/store'
import {
  listProjectSnippets,
  getProjectSnippet,
  createProjectSnippet,
  updateProjectSnippet,
  deleteProjectSnippet
} from './gitlab/snippets'
import {
  assertRegisteredRepo,
  localGitOptionArgs,
  repoConnectionId,
  type GitLabRepoSelectorArgs
} from '../../../main/ipc/source-control/gitlab-repo-access'
import type { GitLabSnippetCreateInput, GitLabSnippetUpdateInput } from '../shared/types'

export function registerGitLabSnippetHandlers(store: Store, ipc: IpcHandleRegistrar): void {
  ipc.handle(
    'gl:listProjectSnippets',
    async (_event, args: GitLabRepoSelectorArgs & { limit?: number }) => {
      const repo = assertRegisteredRepo(args, store)
      return listProjectSnippets(
        repo.path,
        args.limit,
        repo.issueSourcePreference,
        repoConnectionId(repo),
        ...localGitOptionArgs(store, repo)
      )
    }
  )

  ipc.handle(
    'gl:getProjectSnippet',
    async (_event, args: GitLabRepoSelectorArgs & { snippetId: number }) => {
      const repo = assertRegisteredRepo(args, store)
      return getProjectSnippet(
        repo.path,
        args.snippetId,
        repo.issueSourcePreference,
        repoConnectionId(repo),
        ...localGitOptionArgs(store, repo)
      )
    }
  )

  ipc.handle(
    'gl:createProjectSnippet',
    async (_event, args: GitLabRepoSelectorArgs & GitLabSnippetCreateInput) => {
      const repo = assertRegisteredRepo(args, store)
      return createProjectSnippet(
        repo.path,
        args,
        repo.issueSourcePreference,
        repoConnectionId(repo),
        ...localGitOptionArgs(store, repo)
      )
    }
  )

  ipc.handle(
    'gl:updateProjectSnippet',
    async (
      _event,
      args: GitLabRepoSelectorArgs & { snippetId: number; updates: GitLabSnippetUpdateInput }
    ) => {
      const repo = assertRegisteredRepo(args, store)
      return updateProjectSnippet(
        repo.path,
        args.snippetId,
        args.updates,
        repo.issueSourcePreference,
        repoConnectionId(repo),
        ...localGitOptionArgs(store, repo)
      )
    }
  )

  ipc.handle(
    'gl:deleteProjectSnippet',
    async (_event, args: GitLabRepoSelectorArgs & { snippetId: number }) => {
      const repo = assertRegisteredRepo(args, store)
      return deleteProjectSnippet(
        repo.path,
        args.snippetId,
        repo.issueSourcePreference,
        repoConnectionId(repo),
        ...localGitOptionArgs(store, repo)
      )
    }
  )
}
