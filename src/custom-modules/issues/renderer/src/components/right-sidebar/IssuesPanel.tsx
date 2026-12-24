import type { JiraIssue } from '../../../../../../shared/jira/jira-types'
import React, { useEffect, useMemo, useState } from 'react'
import { FolderKanban, Plus, RefreshCw, ExternalLink } from 'lucide-react'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { useActiveWorktree } from '@/store/workspaces/selection/use-selected-worktree'
import { useRepoById } from '@/store/repos/use-repository-catalog'
import { useAppStore } from '@/store'
import { cn } from '@/lib/class-names'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { GitHubWorkItem, GitLabWorkItem, LinearIssue } from '../../../../../../shared/types'
import { translate } from '@/i18n/i18n'
import { IssuesPanelCreateDialog } from './issues-panel-create-dialog'
import { IssuesPanelDetailModals } from './issues-panel-detail-modals'
import { IssuesPanelEmpty } from './issues-panel-empty'
import { IssuesPanelList } from './issues-panel-list'
import JiraIssueWorkspace from '@/components/task-page/jira/issue-workspace/JiraIssueWorkspace'
import { JiraProjectPicker } from './jira-project-picker'
import { LinearProjectPicker } from './linear-project-picker'
import { detectRepoIssueProvider } from './repo-issue-provider'
import { useIssueRowActions } from './use-issue-row-actions'
import { IssuesProviderTabs, providerLabel } from './issues-provider-tabs'
// import { createOrchestrationTaskFromIssue } from '@/lib/issue-to-orchestration-task_DISABLED' // not available
import { useIssueRowsFetch, type IssuesProviderTab } from './use-issue-rows-fetch'
import { openHttpLink } from '@/lib/browser/navigation/http-link-routing'
import LinearIssueWorkspace from '@/components/task-page/linear/issue-workspace/LinearIssueWorkspace'

export default function IssuesPanel({ isVisible }: { isVisible: boolean }): React.JSX.Element {
  const activeWorktree = useActiveWorktree()
  const activeRepo = useRepoById(activeWorktree?.repoId ?? null)

  const provider = useMemo(() => detectRepoIssueProvider(activeRepo), [activeRepo])

  // Why: derive the repo's web URL — prefer canonicalKey (already normalized),
  // fall back to remoteUrl so the button still renders for repos without a
  // probed identity yet.
  const repoWebUrl = useMemo(() => {
    const identity = activeRepo?.gitRemoteIdentity
    if (!identity) {
      return null
    }
    const key = identity.canonicalKey
    if (key) {
      return `https://${key}`
    }
    // remoteUrl fallback: convert SCP git@github.com:owner/repo.git → https://
    const raw = identity.remoteUrl?.trim()
    if (!raw) {
      return null
    }
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      return raw.replace(/\.git$/i, '')
    }
    const scp = raw.match(/^(?:[^@]+@)?([^:]+):(.+?)(?:\.git)?$/)
    if (scp) {
      return `https://${scp[1]}/${scp[2]}`
    }
    return null
  }, [activeRepo])
  const jiraBinding = activeRepo?.defaultJiraProject ?? null
  const linearBinding = activeRepo?.linear ?? null

  // Why: use the cached project URL when available so the link goes directly
  // to the Linear project rather than the workspace root.
  const getCachedLinearProjects = useAppStore((s) => s.getCachedLinearProjects)
  const linearProjectUrl = useMemo(() => {
    if (!linearBinding) {
      return null
    }
    try {
      const cached = getCachedLinearProjects(undefined, undefined, linearBinding.workspaceId)
      const project = cached?.items?.find((p) => p.id === linearBinding.projectId)
      return project?.url ?? null
    } catch {
      return null
    }
  }, [linearBinding, getCachedLinearProjects])
  // Why: the header is a provider switch. Default to the merged view so every
  // source is visible; single-provider tabs stay one click away.
  const [providerTab, setProviderTab] = useState<IssuesProviderTab | null>(null)
  const availableTabs = useMemo<IssuesProviderTab[]>(() => {
    const tabs: IssuesProviderTab[] = ['all']
    if (provider === 'github' || provider === 'gitlab') {
      tabs.push(provider)
    }
    tabs.push('linear', 'jira')
    return tabs
  }, [provider])
  const activeTab: IssuesProviderTab =
    providerTab && availableTabs.includes(providerTab) ? providerTab : 'all'
  // Why: create/close flows need a concrete provider; the merged view falls
  // back to the repo's detected one.
  const providerForCreate: 'github' | 'gitlab' | 'linear' | 'jira' =
    activeTab === 'all' ? (provider ?? (jiraBinding ? 'jira' : 'linear')) : activeTab
  const confirm = useConfirmationDialog()
  const { rows, setRows, loading, error, bumpRefresh, linearSourceContext } = useIssueRowsFetch({
    isVisible,
    repo: activeRepo,
    provider,
    activeTab,
    linearBinding,
    jiraBinding
  })
  const [selectedGitHubItem, setSelectedGitHubItem] = useState<GitHubWorkItem | null>(null)
  const [selectedGitLabItem, setSelectedGitLabItem] = useState<GitLabWorkItem | null>(null)
  const [selectedJiraItem, setSelectedJiraItem] = useState<JiraIssue | null>(null)
  const [jiraPickerOpen, setJiraPickerOpen] = useState(false)
  const [selectedLinearItem, setSelectedLinearItem] = useState<LinearIssue | null>(null)

  // Why: Electron window controls (minimize/maximize) sit over the slide-over
  // header; close the sheet when the window state changes so it never returns
  // stuck behind the overlay.
  useEffect(() => {
    if (!selectedLinearItem) {
      return
    }
    const closeSheet = (): void => setSelectedLinearItem(null)
    const unsubscribe = window.api.ui.onMaximizeChanged(closeSheet)
    window.addEventListener('blur', closeSheet)
    return () => {
      unsubscribe()
      window.removeEventListener('blur', closeSheet)
    }
  }, [selectedLinearItem])
  const [createOpen, setCreateOpen] = useState(false)
  const [linearPickerOpen, setLinearPickerOpen] = useState(false)
  const [createSubmitting, setCreateSubmitting] = useState(false)
  const [aiPlanningIssueId, setAiPlanningIssueId] = useState<string | null>(null)
  const [aiWorkingIssueId, setAiWorkingIssueId] = useState<string | null>(null)
  const [closingIssueId, setClosingIssueId] = useState<string | null>(null)
  // const [convertingIssueId, setConvertingIssueId] = useState<string | null>(null)
  // // const openOrchestrationBoardPage = useAppStore((s) => s.openOrchestrationBoardPage) // not available
  // // const setRightSidebarTab = useAppStore((s) => s.setRightSidebarTab) // unused
  // Why: switching worktrees/repos must not keep a detail dialog for the old repo.
  useEffect(() => {
    setSelectedJiraItem(null)
    setJiraPickerOpen(false)
    setSelectedGitHubItem(null)
    setSelectedGitLabItem(null)
    setSelectedLinearItem(null)
    setCreateOpen(false)
    setAiPlanningIssueId(null)
    setAiWorkingIssueId(null)
    setClosingIssueId(null)
    setProviderTab(null)
  }, [activeRepo?.id])

  const actions = useIssueRowActions({
    repo: activeRepo ?? null,
    worktreeId: activeWorktree?.id ?? null,
    providerTab: providerForCreate,
    linearBinding,
    confirm,
    setSelectedJira: setSelectedJiraItem,
    selected: {
      githubId: selectedGitHubItem?.id ?? null,
      gitlabId: selectedGitLabItem?.id ?? null,
      linearId: selectedLinearItem?.id ?? null
    },
    setSelectedGitHub: setSelectedGitHubItem,
    setSelectedGitLab: setSelectedGitLabItem,
    setSelectedLinear: setSelectedLinearItem,
    setRows,
    setCreateOpen,
    setCreateSubmitting,
    setAiPlanningId: setAiPlanningIssueId,
    setAiWorkingId: setAiWorkingIssueId,
    setClosingId: setClosingIssueId,
    bumpRefresh
  })

  const {
    openIssue,
    askAiPlan,
    askAiWork,
    closeIssue,
    markIssueDone,
    createWorktree,
    useGitHubItem,
    useGitLabItem,
    useLinearItem,
    createIssue
  } = actions

  if (!activeRepo) {
    return (
      <IssuesPanelEmpty
        title={translate(
          'auto.components.right.sidebar.issuesPanel.noRepoTitle',
          'No repository selected'
        )}
        description={translate(
          'auto.components.right.sidebar.issuesPanel.noRepoBody',
          'Select a git worktree to browse its open issues.'
        )}
      />
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="flex flex-col gap-1.5 border-b border-border px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-semibold text-foreground">
            {translate('auto.components.right.sidebar.issuesPanel.title', 'Issues')}
          </div>
          <div className="truncate text-[11px] text-muted-foreground">
            {providerLabel(activeTab)}
            {activeTab === 'jira' && jiraBinding
              ? ` · ${jiraBinding.name}`
              : activeTab === 'linear' && linearBinding?.projectName
                ? ` · ${linearBinding.projectName}`
                : activeRepo.displayName
                  ? ` · ${activeRepo.displayName}`
                  : ''}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2">
          <IssuesProviderTabs
            tabs={availableTabs}
            activeTab={activeTab}
            onSelect={setProviderTab}
          />
          <div className="flex shrink-0 items-center gap-1.5">
            <TooltipProvider delayDuration={300}>
              {(() => {
                const linkUrl =
                  activeTab === 'linear' && linearBinding
                    ? (linearProjectUrl ?? `https://linear.app`)
                    : repoWebUrl
                return linkUrl ? (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() =>
                          void openHttpLink(linkUrl, { worktreeId: activeWorktree?.id ?? null })
                        }
                        aria-label={translate(
                          'auto.components.right.sidebar.issuesPanel.openRepo',
                          'Open repository'
                        )}
                      >
                        <ExternalLink className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      {translate(
                        'auto.components.right.sidebar.issuesPanel.openRepo',
                        'Open repository'
                      )}
                    </TooltipContent>
                  </Tooltip>
                ) : null
              })()}
              {activeTab === 'jira' && jiraBinding ? (
                <Button
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setJiraPickerOpen((value) => !value)}
                  aria-label={translate(
                    'auto.components.right.sidebar.issuesPanel.jiraChangeProject',
                    'Change Jira project'
                  )}
                >
                  <FolderKanban className="size-3.5" />
                </Button>
              ) : null}
              {activeTab !== 'linear' || linearBinding ? (
                <>
                  {activeTab === 'linear' && linearBinding ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setLinearPickerOpen((value) => !value)}
                          aria-label={translate(
                            'auto.components.right.sidebar.issuesPanel.linearChangeProject',
                            'Change Linear project'
                          )}
                        >
                          <FolderKanban className="size-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent side="bottom">
                        {translate(
                          'auto.components.right.sidebar.issuesPanel.linearChangeProject',
                          'Change Linear project'
                        )}
                      </TooltipContent>
                    </Tooltip>
                  ) : null}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setCreateOpen(true)}
                        aria-label={translate(
                          'auto.components.right.sidebar.issuesPanel.newIssue',
                          'New issue'
                        )}
                      >
                        <Plus className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      {translate('auto.components.right.sidebar.issuesPanel.newIssue', 'New issue')}
                    </TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        onClick={bumpRefresh}
                        disabled={loading}
                        aria-label={translate(
                          'auto.components.right.sidebar.issuesPanel.refresh',
                          'Refresh issues'
                        )}
                      >
                        <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="bottom">
                      {translate(
                        'auto.components.right.sidebar.issuesPanel.refresh',
                        'Refresh issues'
                      )}
                    </TooltipContent>
                  </Tooltip>
                </>
              ) : null}
            </TooltipProvider>
          </div>
        </div>
      </div>

      {error ? (
        <div className="border-b border-border px-3 py-2 text-xs text-destructive">{error}</div>
      ) : null}

      {activeTab === 'jira' && (!jiraBinding || jiraPickerOpen) ? (
        <JiraProjectPicker
          onAttached={() => {
            setJiraPickerOpen(false)
            bumpRefresh()
          }}
        />
      ) : null}
      {activeTab === 'linear' && (!linearBinding || linearPickerOpen) ? (
        <LinearProjectPicker
          onAttached={() => {
            setLinearPickerOpen(false)
            bumpRefresh()
          }}
        />
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto scrollbar-sleek">
        <IssuesPanelList
          loading={loading}
          rows={rows}
          worktreeId={activeWorktree?.id ?? null}
          connectionId={activeRepo.connectionId}
          aiPlanningIssueId={aiPlanningIssueId}
          aiWorkingIssueId={aiWorkingIssueId}
          closingIssueId={closingIssueId}
          convertingIssueId={null}
          onOpenIssue={openIssue}
          onAskAiPlan={(row, agent) => {
            void askAiPlan(row, agent)
          }}
          onAskAiWork={(row, agent, mode) => {
            void askAiWork(row, agent, mode)
          }}
          onCreateWorktree={createWorktree}
          onConvertToOrchestration={undefined}
          repoId={activeRepo.id}
          onMarkDone={(row) => {
            void markIssueDone(row)
          }}
          onCloseIssue={(row) => {
            void closeIssue(row)
          }}
        />
      </div>

      <IssuesPanelCreateDialog
        open={createOpen}
        provider={providerForCreate}
        jiraBinding={jiraBinding}
        repoLabel={activeRepo.displayName || activeRepo.path}
        repoPath={activeRepo.path}
        submitting={createSubmitting}
        onOpenChange={setCreateOpen}
        onSubmit={createIssue}
      />

      <IssuesPanelDetailModals
        activeRepo={activeRepo}
        selectedGitHubItem={selectedGitHubItem}
        selectedGitLabItem={selectedGitLabItem}
        onCloseGitHub={() => setSelectedGitHubItem(null)}
        onCloseGitLab={() => setSelectedGitLabItem(null)}
        onUseGitHub={useGitHubItem}
        onUseGitLab={useGitLabItem}
        onGitLabItemChanged={bumpRefresh}
      />

      <JiraIssueWorkspace
        issue={selectedJiraItem}
        onUse={actions.useJiraItem}
        onClose={() => setSelectedJiraItem(null)}
      />
      <LinearIssueWorkspace
        issue={selectedLinearItem}
        variant="sheet"
        onUse={useLinearItem}
        onOpenIssue={setSelectedLinearItem}
        onClose={() => setSelectedLinearItem(null)}
        sourceContext={linearSourceContext}
      />
    </div>
  )
}
