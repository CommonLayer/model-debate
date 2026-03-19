"use client";

import { useEffect, useRef, useState } from "react";
import {
  FileUp,
  FileText,
  FolderOpen,
  Github,
  GitBranch,
  LoaderCircle,
  MessagesSquare,
  RefreshCcw
} from "lucide-react";

import { SYNTHESIS_FORMAT_OPTIONS } from "@/components/debate-workbench/constants";
import { ModelPickerField } from "@/components/debate-workbench/model-picker-field";
import type { ModelFieldKey, UploadSelection } from "@/components/debate-workbench/types";
import { getCatalogSourceLabel, getModelFieldHint, textareaClassName } from "@/components/debate-workbench/utils";
import { SourcePackPreview } from "@/components/source-pack-preview";
import { SourceTreeBrowser } from "@/components/source-tree-browser";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { PublicDebateDefaults } from "@/lib/server/env";
import type {
  DebateSynthesisFormat,
  GitHubSourceTreeResponse,
  ModelCatalogEntry,
  ModelCatalogResponse,
  SourcePack,
  SourceTreeNode
} from "@/lib/types";

type DebateConfigPanelProps = {
  defaults: PublicDebateDefaults;
  routingBadge: string;
  form: {
    topic: string;
    objective: string;
    notes: string;
    synthesisFormat: DebateSynthesisFormat;
    rounds: number;
    openrouterApiKey: string;
    participantAModel: string;
    participantBModel: string;
    synthesisModel: string;
    setTopic: (value: string) => void;
    setObjective: (value: string) => void;
    setNotes: (value: string) => void;
    setSynthesisFormat: (value: DebateSynthesisFormat) => void;
    setRounds: (value: number) => void;
    setOpenrouterApiKey: (value: string) => void;
    setParticipantAModel: (value: string) => void;
    setParticipantBModel: (value: string) => void;
    setSynthesisModel: (value: string) => void;
  };
  modelCatalog: {
    modelCatalog: ModelCatalogResponse | null;
    modelCatalogBusy: boolean;
    modelCatalogError: string | null;
    fallbackModelEntries: ModelCatalogEntry[];
    availableModelsById: Map<string, ModelCatalogEntry>;
    suggestedModels: ModelCatalogEntry[];
    criticSuggestedModels: ModelCatalogEntry[];
    builderSuggestedModels: ModelCatalogEntry[];
    synthesisSuggestedModels: ModelCatalogEntry[];
    shouldRefreshWithUiKey: boolean;
    loadModelCatalog: (useUiKey?: boolean) => Promise<void>;
  };
  sources: {
    uploadFiles: UploadSelection[];
    importedRepoTree: { rootLabel: string; nodes: SourceTreeNode[] } | null;
    importedRepoSelectedPaths: string[];
    importedRepoBusy: boolean;
    importedRepoSearch: string;
    githubRepoUrl: string;
    githubRef: string;
    githubToken: string;
    githubTree: GitHubSourceTreeResponse | null;
    githubBusy: boolean;
    githubError: string | null;
    githubSearch: string;
    githubSelectedPaths: string[];
    sourcePack: SourcePack | null;
    sourcePackBusy: boolean;
    sourcePackError: string | null;
    hasSelectedSources: boolean;
    sourcePackStale: boolean;
    preparedSourceLabelsByFileId: Record<string, string>;
    handlePrepareSources: () => Promise<void>;
    handleUploadSelection: (files: FileList | null) => void;
    handlePickLocalRepoFolder: () => Promise<void>;
    removeUploadFile: (file: UploadSelection) => void;
    setImportedRepoSearch: (value: string) => void;
    toggleImportedRepoPath: (filepath: string) => void;
    loadGitHubTree: () => Promise<void>;
    updateGithubRepoUrl: (value: string) => void;
    updateGithubRef: (value: string) => void;
    setGithubToken: (value: string) => void;
    setGithubSearch: (value: string) => void;
    toggleGithubPath: (filepath: string) => void;
  };
  run: {
    busy: boolean;
    error: string | null;
    showRunProgress: boolean;
    activeRunStep: { label: string; detail: string } | null;
    activeRunStepIndex: number;
    runProgressSteps: Array<{ id: string }>;
    runProgressPercent: number;
    handleRun: () => Promise<void>;
  };
};

export function DebateConfigPanel({
  defaults,
  routingBadge,
  form,
  modelCatalog,
  sources,
  run
}: DebateConfigPanelProps) {
  const [openModelMenu, setOpenModelMenu] = useState<ModelFieldKey | null>(null);
  const modelMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function handlePointerDown(event: PointerEvent): void {
      if (!modelMenuRef.current?.contains(event.target as Node)) {
        setOpenModelMenu(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  return (
    <Card className="overflow-hidden border-sky-500/20 bg-card/95">
      <CardHeader className="space-y-3 border-b border-border/70 bg-gradient-to-br from-sky-500/10 via-transparent to-emerald-500/10">
        <div className="flex items-center justify-between gap-3">
          <div className="space-y-1">
            <Badge variant="outline" className="border-sky-500/30 bg-sky-500/10 text-sky-100">
              Model Debate
            </Badge>
            <CardTitle className="text-lg">2-model debate</CardTitle>
          </div>
          <div className="rounded-full border border-border/80 bg-background/50 p-2 text-sky-100">
            <MessagesSquare className="h-4 w-4" />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Local workbench for structured model-vs-model runs, with a transcript, a working
          synthesis, and exportable outputs.
        </p>
      </CardHeader>

      <CardContent className="space-y-4 p-4">
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100/90">
          The UI key is never persisted. It is sent only to this local route for the current run
          and overrides the environment OpenRouter key for this session.
        </div>

        <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Mode</p>
              <p className="text-sm text-foreground">
                Public v1 runs exactly two participants and one synthesis pass.
              </p>
            </div>
            <Badge variant="outline">debate</Badge>
          </div>

          <div className="grid gap-2">
            <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-3 text-left">
              <div className="text-sm font-medium text-foreground">2-model debate</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Each round starts with the builder, then the critic replies before the synthesis
                model writes the final working doc.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Routing</p>
              <p className="text-sm text-foreground">
                OpenRouter stays first; direct provider env keys are the fallback path.
              </p>
            </div>
            <Badge variant="outline">{routingBadge}</Badge>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div
              className={
                routingBadge === "openrouter"
                  ? "rounded-lg border border-sky-500/40 bg-sky-500/10 p-3 text-left"
                  : "rounded-lg border border-border/80 bg-background/50 p-3 text-left"
              }
            >
              <div className="text-sm font-medium text-foreground">OpenRouter first</div>
              <p className="mt-1 text-xs text-muted-foreground">
                Paste a key here or use <span className="font-mono">OPENROUTER_API_KEY</span>. The
                UI key works even when OpenRouter is not set in env.
              </p>
            </div>

            <div
              className={
                routingBadge === "direct"
                  ? "rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-left"
                  : "rounded-lg border border-border/80 bg-background/50 p-3 text-left"
              }
            >
              <div className="text-sm font-medium text-foreground">Direct env fallback</div>
              <p className="mt-1 text-xs text-muted-foreground">
                If no OpenRouter key is provided in the UI or env, the app falls back to
                <span className="font-mono"> OPENAI_API_KEY</span> and
                <span className="font-mono"> ANTHROPIC_API_KEY</span>.
              </p>
            </div>
          </div>
        </div>

        <div className="grid gap-3">
          <label className="space-y-1 text-xs text-muted-foreground">
            OpenRouter key
            <Input
              autoComplete="off"
              type="password"
              value={form.openrouterApiKey}
              onChange={(event) => form.setOpenrouterApiKey(event.target.value)}
              placeholder="sk-or-v1-..."
            />
          </label>

          <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">
                  Model catalog
                </p>
                <p className="text-sm text-foreground">
                  {modelCatalog.modelCatalogBusy
                    ? "Refreshing models for the current keys."
                    : `${modelCatalog.suggestedModels.length} suggested models loaded from ${getCatalogSourceLabel(
                        modelCatalog.modelCatalog
                      )}.`}
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={modelCatalog.modelCatalogBusy}
                onClick={() => void modelCatalog.loadModelCatalog(true)}
              >
                {modelCatalog.modelCatalogBusy ? (
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Refresh models
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Pick from a short suggestion list or type a custom model ID in the same field.
            </p>

            {modelCatalog.shouldRefreshWithUiKey ? (
              <p className="text-xs text-sky-200">
                An OpenRouter key is present in the UI. Click refresh to load the catalog for that
                session key.
              </p>
            ) : null}

            {modelCatalog.modelCatalogError ? (
              <p className="text-xs text-rose-300">{modelCatalog.modelCatalogError}</p>
            ) : null}

            {modelCatalog.modelCatalog?.warnings.map((warning) => (
              <p key={warning} className="text-xs text-amber-100/90">
                {warning}
              </p>
            ))}

            <div className="rounded-lg border border-border/70 bg-background/50 p-3 text-xs">
              <div className="font-medium text-foreground">Recommended defaults</div>
              <div className="mt-2 flex flex-wrap gap-2 text-muted-foreground">
                {modelCatalog.fallbackModelEntries.map((entry) => (
                  <span
                    key={entry.id}
                    className="rounded-full border border-border/70 bg-background/70 px-2 py-1 font-mono"
                  >
                    {entry.id}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div ref={modelMenuRef} className="grid gap-3">
            <ModelPickerField
              label="Critic model"
              value={form.participantAModel}
              hint={getModelFieldHint(form.participantAModel, modelCatalog.availableModelsById)}
              ariaLabel="Toggle critic model suggestions"
              menuKey="participantA"
              isOpen={openModelMenu === "participantA"}
              options={modelCatalog.criticSuggestedModels}
              onChange={form.setParticipantAModel}
              onOpen={() => setOpenModelMenu("participantA")}
              onToggle={() =>
                setOpenModelMenu((current) => (current === "participantA" ? null : "participantA"))
              }
              onSelect={(value) => {
                form.setParticipantAModel(value);
                setOpenModelMenu(null);
              }}
            />

            <ModelPickerField
              label="Builder model"
              value={form.participantBModel}
              hint={getModelFieldHint(form.participantBModel, modelCatalog.availableModelsById)}
              ariaLabel="Toggle builder model suggestions"
              menuKey="participantB"
              isOpen={openModelMenu === "participantB"}
              options={modelCatalog.builderSuggestedModels}
              onChange={form.setParticipantBModel}
              onOpen={() => setOpenModelMenu("participantB")}
              onToggle={() =>
                setOpenModelMenu((current) => (current === "participantB" ? null : "participantB"))
              }
              onSelect={(value) => {
                form.setParticipantBModel(value);
                setOpenModelMenu(null);
              }}
            />

            <ModelPickerField
              label="Synthesis model"
              value={form.synthesisModel}
              hint={getModelFieldHint(form.synthesisModel, modelCatalog.availableModelsById)}
              ariaLabel="Toggle synthesis model suggestions"
              menuKey="synthesis"
              isOpen={openModelMenu === "synthesis"}
              options={modelCatalog.synthesisSuggestedModels}
              onChange={form.setSynthesisModel}
              onOpen={() => setOpenModelMenu("synthesis")}
              onToggle={() =>
                setOpenModelMenu((current) => (current === "synthesis" ? null : "synthesis"))
              }
              onSelect={(value) => {
                form.setSynthesisModel(value);
                setOpenModelMenu(null);
              }}
            />
          </div>
        </div>

        <label className="space-y-1 text-xs text-muted-foreground">
          Topic
          <textarea
            className={textareaClassName()}
            value={form.topic}
            onChange={(event) => form.setTopic(event.target.value)}
            placeholder="What should the two models debate?"
          />
        </label>

        <label className="space-y-1 text-xs text-muted-foreground">
          Objective
          <textarea
            className={textareaClassName()}
            value={form.objective}
            onChange={(event) => form.setObjective(event.target.value)}
            placeholder="What should the synthesis resolve or recommend?"
          />
        </label>

        <label className="space-y-1 text-xs text-muted-foreground">
          Notes / context
          <textarea
            className={textareaClassName()}
            value={form.notes}
            onChange={(event) => form.setNotes(event.target.value)}
            placeholder="Optional context, constraints, or extra pressure for both roles."
          />
        </label>

        <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Synthesis format
            </p>
            <p className="mt-1 text-sm text-foreground">
              Choose the final writing structure. `Auto` is the default.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SYNTHESIS_FORMAT_OPTIONS.map((option) => {
              const selected = form.synthesisFormat === option.id;

              return (
                <button
                  key={option.id}
                  type="button"
                  className={
                    selected
                      ? "rounded-full border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs text-sky-100 transition-colors"
                      : "rounded-full border border-border/70 bg-background/60 px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
                  }
                  onClick={() => form.setSynthesisFormat(option.id)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            {SYNTHESIS_FORMAT_OPTIONS.find((option) => option.id === form.synthesisFormat)
              ?.description || "Pick a format for the final synthesis."}
          </p>
        </div>

        <div className="space-y-3 rounded-lg border border-border/80 bg-background/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-wide text-muted-foreground">Documents</p>
              <p className="text-sm text-foreground">
                Add uploads, a local repo, or a GitHub repo to ground the debate with cited
                excerpts.
              </p>
            </div>
            <Badge variant="outline">
              {sources.hasSelectedSources
                ? `${sources.uploadFiles.length + sources.importedRepoSelectedPaths.length + sources.githubSelectedPaths.length} selected`
                : "optional"}
            </Badge>
          </div>

          <div className="space-y-3 rounded-lg border border-border/70 bg-background/50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                <FileUp className="h-4 w-4 text-muted-foreground" />
                Uploads
              </div>
              <label className="inline-flex">
                <input
                  type="file"
                  multiple
                  accept=".c,.cc,.conf,.cpp,.cs,.css,.go,.graphql,.h,.hpp,.html,.ini,.java,.js,.json,.jsx,.kt,.kts,.less,.log,.lua,.m,.md,.mdx,.mjs,.pdf,.php,.pl,.py,.rb,.rs,.scss,.sh,.sql,.svg,.swift,.toml,.ts,.tsx,.txt,.vue,.xml,.yaml,.yml"
                  className="sr-only"
                  onChange={(event) => {
                    sources.handleUploadSelection(event.target.files);
                    event.currentTarget.value = "";
                  }}
                />
                <span className="inline-flex cursor-pointer items-center rounded-full border border-border/70 bg-background/70 px-3 py-1 text-xs text-foreground transition-colors hover:bg-background">
                  Add files
                </span>
              </label>
            </div>

            {sources.uploadFiles.length > 0 ? (
              <div className="space-y-2">
                {sources.uploadFiles.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-foreground">{item.label}</div>
                      <div className="text-muted-foreground">
                        {Math.max(1, Math.round(item.file.size / 1024))} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      className="text-muted-foreground transition-colors hover:text-foreground"
                      onClick={() => sources.removeUploadFile(item)}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border/70 bg-background/40 p-3 text-xs text-muted-foreground">
                Upload Markdown, text, code, or PDF files directly when you only need a small
                hand-picked set.
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-border/70 bg-background/50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                <FolderOpen className="h-4 w-4 text-muted-foreground" />
                Imported repo
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={sources.importedRepoBusy}
                onClick={() => void sources.handlePickLocalRepoFolder()}
              >
                {sources.importedRepoBusy ? (
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <FolderOpen className="mr-2 h-4 w-4" />
                )}
                Load repo
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              Import a local repo from your computer, then select only the files you want to send
              to the evidence pack.
            </p>

            {sources.importedRepoTree ? (
              <>
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    {sources.importedRepoTree.rootLabel}
                  </span>
                  <span>{sources.importedRepoSelectedPaths.length} selected</span>
                </div>

                <SourceTreeBrowser
                  nodes={sources.importedRepoTree.nodes}
                  rootLabel={sources.importedRepoTree.rootLabel}
                  selectedPaths={sources.importedRepoSelectedPaths}
                  searchValue={sources.importedRepoSearch}
                  onSearchChange={sources.setImportedRepoSearch}
                  onTogglePath={sources.toggleImportedRepoPath}
                  emptyLabel="No matching imported repo files."
                />
              </>
            ) : (
              <div className="rounded-lg border border-dashed border-border/70 bg-background/40 p-3 text-xs text-muted-foreground">
                Load a local repo folder to browse and select files.
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-border/70 bg-background/50 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                <Github className="h-4 w-4 text-muted-foreground" />
                GitHub
              </div>
              <Button
                variant="outline"
                size="sm"
                disabled={sources.githubBusy}
                onClick={() => void sources.loadGitHubTree()}
              >
                {sources.githubBusy ? (
                  <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RefreshCcw className="mr-2 h-4 w-4" />
                )}
                Load repo
              </Button>
            </div>

            <div className="grid gap-3">
              <label className="space-y-1 text-xs text-muted-foreground">
                Repo URL
                <Input
                  value={sources.githubRepoUrl}
                  onChange={(event) => sources.updateGithubRepoUrl(event.target.value)}
                  placeholder="https://github.com/owner/repo"
                />
              </label>

              <label className="space-y-1 text-xs text-muted-foreground">
                Ref / branch
                <Input
                  value={sources.githubRef}
                  onChange={(event) => sources.updateGithubRef(event.target.value)}
                  placeholder="main"
                />
              </label>

              <label className="space-y-1 text-xs text-muted-foreground">
                GitHub token
                <Input
                  autoComplete="off"
                  type="password"
                  value={sources.githubToken}
                  onChange={(event) => sources.setGithubToken(event.target.value)}
                  placeholder="ghp_..."
                />
              </label>
            </div>

            <p className="text-xs text-muted-foreground">
              The UI GitHub token stays in memory only and overrides{" "}
              <span className="font-mono">GITHUB_TOKEN</span> for this session.
            </p>

            {sources.githubError ? (
              <p className="text-xs text-rose-300">{sources.githubError}</p>
            ) : null}
            {sources.githubTree?.warnings.map((warning) => (
              <p key={warning} className="text-xs text-amber-100/90">
                {warning}
              </p>
            ))}

            {sources.githubTree ? (
              <SourceTreeBrowser
                nodes={sources.githubTree.nodes}
                rootLabel={`${sources.githubTree.repo.owner}/${sources.githubTree.repo.name}@${sources.githubTree.repo.ref}`}
                selectedPaths={sources.githubSelectedPaths}
                searchValue={sources.githubSearch}
                onSearchChange={sources.setGithubSearch}
                onTogglePath={sources.toggleGithubPath}
                emptyLabel="No matching GitHub files."
              />
            ) : (
              <div className="rounded-lg border border-dashed border-border/70 bg-background/40 p-3 text-xs text-muted-foreground">
                Load a public or private GitHub repo to browse and select files.
              </div>
            )}
          </div>

          <div className="space-y-3">
            <Button
              variant="outline"
              onClick={() => void sources.handlePrepareSources()}
              disabled={!sources.hasSelectedSources || sources.sourcePackBusy}
              className="w-full gap-2"
            >
              {sources.sourcePackBusy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
              Prepare sources
            </Button>

            {!sources.hasSelectedSources ? (
              <p className="text-xs text-muted-foreground">
                No sources selected. The debate will run on the topic and objective only.
              </p>
            ) : null}

            {sources.sourcePackError ? (
              <p className="text-xs text-rose-300">{sources.sourcePackError}</p>
            ) : null}

            {sources.sourcePack ? (
              <SourcePackPreview
                sourcePack={sources.sourcePack}
                stale={sources.sourcePackStale}
                sourceLabelsByFileId={sources.preparedSourceLabelsByFileId}
              />
            ) : null}

            {sources.sourcePackStale ? (
              <p className="text-xs text-amber-100/90">
                Topic, objective, or source selection changed. Prepare sources again before the
                next run.
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            Rounds
            <Input
              type="number"
              min={1}
              max={5}
              value={form.rounds}
              onChange={(event) => form.setRounds(Number(event.target.value) || defaults.rounds)}
            />
          </label>

          <div className="space-y-2 pt-5 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-sky-400" />
              UI key overrides env only for the current session
            </div>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-400" />
              Markdown and JSON exports never include API keys
            </div>
          </div>
        </div>

        {run.showRunProgress && run.activeRunStep ? (
          <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="text-sm font-medium text-foreground">Debate in progress</div>
              <div className="text-xs text-sky-100/90">
                {Math.min(run.activeRunStepIndex + 1, run.runProgressSteps.length)}/
                {run.runProgressSteps.length}
              </div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-background/70">
              <div
                className="run-progress-bar h-full rounded-full"
                style={{ width: `${run.runProgressPercent}%` }}
              />
            </div>
            <div className="mt-3 text-sm text-foreground">{run.activeRunStep.label}</div>
            <p className="mt-1 text-xs text-muted-foreground">{run.activeRunStep.detail}</p>
          </div>
        ) : null}

        <Button
          onClick={() => void run.handleRun()}
          disabled={
            run.busy ||
            sources.sourcePackBusy ||
            (sources.hasSelectedSources && (!sources.sourcePack || sources.sourcePackStale))
          }
          className="w-full gap-2"
        >
          {run.busy ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <GitBranch className="h-4 w-4" />
          )}
          Run debate
        </Button>

        {run.error ? <p className="text-sm text-rose-300">{run.error}</p> : null}
      </CardContent>
    </Card>
  );
}
