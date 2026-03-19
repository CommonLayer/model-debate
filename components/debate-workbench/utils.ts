import { CLIENT_ALLOWED_FILE_EXTENSIONS, CLIENT_IGNORED_DIRECTORY_NAMES, CLIENT_SPECIAL_TEXT_FILENAMES, SUGGESTED_MODEL_SHORTLIST, SYNTHESIS_FORMAT_OPTIONS } from "@/components/debate-workbench/constants";
import type {
  FileSystemHandleWithEntries,
  ImportedRepoTree,
  RunProgressStep,
  RunTurnProgressStep,
  UploadSelection
} from "@/components/debate-workbench/types";
import {
  DEFAULT_BUILDER_DISPLAY_NAME,
  DEFAULT_CRITIC_DISPLAY_NAME
} from "@/lib/prompts";
import type {
  DebateRunResult,
  DebateSettings,
  DebateSynthesisFormat,
  DebateStreamStatusEvent,
  ModelCatalogEntry,
  ModelCatalogResponse,
  SourceTreeNode
} from "@/lib/types";
import type { PublicDebateDefaults } from "@/lib/server/env";

export function textareaClassName(): string {
  return [
    "min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm",
    "placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
  ].join(" ");
}

export function togglePathSelection(paths: string[], nextPath: string): string[] {
  return paths.includes(nextPath)
    ? paths.filter((path) => path !== nextPath)
    : [...paths, nextPath].sort((left, right) =>
        left.localeCompare(right, "en", { sensitivity: "base" })
      );
}

export function buildSourceSignature(input: {
  topic: string;
  objective: string;
  uploadFiles: UploadSelection[];
  importedRepoSelectedPaths: string[];
  workspacePaths: string[];
  githubRepoUrl: string;
  githubRef: string;
  githubPaths: string[];
}): string {
  return JSON.stringify({
    topic: input.topic.trim(),
    objective: input.objective.trim(),
    uploads: input.uploadFiles.map((item) => ({
      name: item.label,
      size: item.file.size,
      lastModified: item.file.lastModified
    })),
    importedRepoSelectedPaths: [...input.importedRepoSelectedPaths].sort(),
    workspacePaths: [...input.workspacePaths].sort(),
    githubRepoUrl: input.githubRepoUrl.trim(),
    githubRef: input.githubRef.trim(),
    githubPaths: [...input.githubPaths].sort()
  });
}

export function toUploadKey(file: File, label: string): string {
  return `${label}:${file.size}:${file.lastModified}`;
}

export function normalizeClientSourcePath(value: string): string {
  return value.replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
}

export function getTranscriptSpeakerLabel(modelId: string): string {
  const trimmed = modelId.trim();

  return trimmed || "Unknown model";
}

export function getParticipantRoleLabel(participant: "A" | "B"): string {
  return participant === "A" ? "Critic role" : "Builder role";
}

export function getRolePresetLabel(rolePreset: "critic" | "builder"): string {
  return rolePreset === "critic" ? "Critic role" : "Builder role";
}

export function getSynthesisFormatLabel(format: DebateSynthesisFormat): string {
  return SYNTHESIS_FORMAT_OPTIONS.find((option) => option.id === format)?.label || "Auto";
}

export function buildRunProgressSteps(settings: DebateSettings): RunProgressStep[] {
  const steps: RunProgressStep[] = [
    {
      id: "prepare",
      kind: "setup",
      label: "Preparing debate",
      detail: settings.notes.trim()
        ? "Locking the brief, notes, and source pack before the first turn."
        : "Locking the topic, objective, and source pack before the first turn."
    }
  ];

  for (let round = 1; round <= settings.rounds; round += 1) {
    const roundSteps = [
      {
        id: `round-${round}-builder`,
        kind: "turn" as const,
        label: `Round ${round}: ${getTranscriptSpeakerLabel(settings.participantB.modelId)}`,
        detail:
          round === 1
            ? "Opening the debate with executable architecture, delivery sequencing, and safeguards."
            : "Opening the round by refining the proposal, delivery sequencing, and safeguards.",
        round,
        participant: "B" as const,
        model: settings.participantB.modelId
      },
      {
        id: `round-${round}-critic`,
        kind: "turn" as const,
        label: `Round ${round}: ${getTranscriptSpeakerLabel(settings.participantA.modelId)}`,
        detail:
          "Pressure-testing the current proposal for fragilities, blind spots, and invariants.",
        round,
        participant: "A" as const,
        model: settings.participantA.modelId
      }
    ];

    steps.push(...roundSteps);
  }

  steps.push({
    id: "synthesis",
    kind: "synthesis",
    label: "Writing synthesis",
    detail: `Drafting the working doc with ${getTranscriptSpeakerLabel(settings.synthesisModel)} from the full debate transcript.`
  });
  steps.push({
    id: "finalize",
    kind: "finalize",
    label: "Finalizing run",
    detail: "Sanitizing the final payload so transcript, synthesis, and exports can render together."
  });

  return steps;
}

export function getRunStepState(
  stepIndex: number,
  activeStepIndex: number
): "active" | "queued" | "up-next" {
  if (stepIndex === activeStepIndex) {
    return "active";
  }

  if (stepIndex < activeStepIndex) {
    return "queued";
  }

  return "up-next";
}

export function getStepIdForStatusEvent(event: DebateStreamStatusEvent): string {
  if (event.stage === "prepare") {
    return "prepare";
  }

  if (event.stage === "turn_start" || event.stage === "turn_complete") {
    if (typeof event.round === "number" && (event.participant === "A" || event.participant === "B")) {
      return `round-${event.round}-${event.participant === "A" ? "critic" : "builder"}`;
    }
  }

  if (event.stage === "synthesis_start") {
    return "synthesis";
  }

  return "finalize";
}

export function sanitizeTranscriptText(value: string): string {
  return value
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/__(.*?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

export function isSupportedImportedRepoPath(filepath: string): boolean {
  const normalized = normalizeClientSourcePath(filepath);

  if (!normalized) {
    return false;
  }

  const segments = normalized.split("/");
  const basename = segments[segments.length - 1] || "";
  const extension = basename.includes(".") ? basename.slice(basename.lastIndexOf(".")).toLowerCase() : "";

  if (segments.some((segment) => CLIENT_IGNORED_DIRECTORY_NAMES.has(segment))) {
    return false;
  }

  if (/\.min\.(js|css)$/i.test(normalized)) {
    return false;
  }

  return CLIENT_ALLOWED_FILE_EXTENSIONS.has(extension) || CLIENT_SPECIAL_TEXT_FILENAMES.has(basename);
}

function sortTreeNodes(nodes: SourceTreeNode[]): void {
  nodes.sort((left, right) => {
    if (left.kind !== right.kind) {
      return left.kind === "directory" ? -1 : 1;
    }

    return left.name.localeCompare(right.name, "en", { sensitivity: "base" });
  });

  for (const node of nodes) {
    if (node.kind === "directory" && node.children) {
      sortTreeNodes(node.children);
    }
  }
}

export function buildClientSourceTree(paths: string[], rootLabel: string): SourceTreeNode[] {
  const root: SourceTreeNode[] = [];

  for (const filepath of paths) {
    const segments = normalizeClientSourcePath(filepath).split("/");
    let currentLevel = root;
    let currentPath = "";

    for (const [index, segment] of segments.entries()) {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isLeaf = index === segments.length - 1;

      if (isLeaf) {
        currentLevel.push({
          id: `${rootLabel}:${currentPath}`,
          name: segment,
          path: normalizeClientSourcePath(filepath),
          kind: "file"
        });
        continue;
      }

      let directory = currentLevel.find(
        (node) => node.kind === "directory" && node.path === currentPath
      );

      if (!directory) {
        directory = {
          id: `${rootLabel}:dir:${currentPath}`,
          name: segment,
          path: currentPath,
          kind: "directory",
          children: []
        };
        currentLevel.push(directory);
      }

      currentLevel = directory.children || [];
      directory.children = currentLevel;
    }
  }

  sortTreeNodes(root);

  return root;
}

export async function collectDirectoryTree(
  handle: FileSystemDirectoryHandle,
  prefix = handle.name
): Promise<ImportedRepoTree> {
  const fileHandlesByPath: Record<string, FileSystemFileHandle> = {};
  const iterableHandle = handle as FileSystemHandleWithEntries;

  for await (const [entryName, entry] of iterableHandle.entries()) {
    const relativePath = normalizeClientSourcePath(`${prefix}/${entryName}`);

    if (entry.kind === "file") {
      if (!isSupportedImportedRepoPath(relativePath)) {
        continue;
      }

      fileHandlesByPath[relativePath] = entry as FileSystemFileHandle;
      continue;
    }

    if (CLIENT_IGNORED_DIRECTORY_NAMES.has(entryName)) {
      continue;
    }

    const nested = await collectDirectoryTree(
      entry as FileSystemDirectoryHandle,
      `${prefix}/${entryName}`
    );

    Object.assign(fileHandlesByPath, nested.fileHandlesByPath);
  }

  const paths = Object.keys(fileHandlesByPath).sort((left, right) =>
    left.localeCompare(right, "en", { sensitivity: "base" })
  );

  return {
    rootLabel: handle.name,
    nodes: buildClientSourceTree(paths, handle.name),
    fileHandlesByPath
  };
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  return String(error);
}

export async function copyText(text: string): Promise<void> {
  await navigator.clipboard.writeText(text);
}

export function buildFallbackModelEntries(defaults: PublicDebateDefaults): ModelCatalogEntry[] {
  const seen = new Set<string>();

  return [
    {
      id: defaults.participantAModel,
      label: defaults.participantAModel,
      source: "recommended" as const,
      description: "Default model for the critic role."
    },
    {
      id: defaults.participantBModel,
      label: defaults.participantBModel,
      source: "recommended" as const,
      description: "Default model for the builder role."
    },
    {
      id: defaults.synthesisModel,
      label: defaults.synthesisModel,
      source: "recommended" as const,
      description: "Default model for the final synthesis."
    }
  ].filter((entry) => {
    if (seen.has(entry.id)) {
      return false;
    }

    seen.add(entry.id);
    return true;
  });
}

export function getCatalogSourceLabel(response: ModelCatalogResponse | null): string {
  if (!response || response.loadedFrom.length === 0) {
    return "recommended defaults";
  }

  return response.loadedFrom.join(" + ");
}

export function getModelFieldHint(
  value: string,
  modelsById: Map<string, ModelCatalogEntry>
): string {
  const candidate = value.trim();

  if (!candidate) {
    return "Choose a listed model or enter a custom model ID.";
  }

  const entry = modelsById.get(candidate);

  if (!entry) {
    return "Custom model ID.";
  }

  if (entry.source === "recommended") {
    return "Recommended default.";
  }

  return `Listed from ${entry.source}.`;
}

export function buildSuggestedModels(input: {
  availableModelsById: Map<string, ModelCatalogEntry>;
  fallbackModelEntries: ModelCatalogEntry[];
  currentValues: string[];
}): ModelCatalogEntry[] {
  const seen = new Set<string>();
  const entries: ModelCatalogEntry[] = [];

  for (const id of SUGGESTED_MODEL_SHORTLIST) {
    const entry = input.availableModelsById.get(id);

    if (!entry || seen.has(entry.id)) {
      continue;
    }

    seen.add(entry.id);
    entries.push(entry);
  }

  for (const entry of input.fallbackModelEntries) {
    if (seen.has(entry.id)) {
      continue;
    }

    seen.add(entry.id);
    entries.push(entry);
  }

  for (const currentValue of input.currentValues) {
    const candidate = currentValue.trim();

    if (!candidate || seen.has(candidate)) {
      continue;
    }

    const entry = input.availableModelsById.get(candidate);

    if (entry) {
      seen.add(entry.id);
      entries.push(entry);
      continue;
    }

    seen.add(candidate);
    entries.push({
      id: candidate,
      label: candidate,
      source: "recommended",
      description: "Custom model ID."
    });
  }

  return entries;
}

export function buildScopedSuggestedModels(
  models: ModelCatalogEntry[],
  currentValue: string
): ModelCatalogEntry[] {
  const candidate = currentValue.trim();

  if (!candidate || models.some((entry) => entry.id === candidate)) {
    return models;
  }

  return [
    {
      id: candidate,
      label: candidate,
      source: "recommended",
      description: "Custom model ID."
    },
    ...models
  ];
}

export function getDisplayedTranscript(result: DebateRunResult | null, liveTranscript: DebateRunResult["transcript"]) {
  return result?.transcript ?? liveTranscript;
}

export function getTranscriptWordCount(transcript: DebateRunResult["transcript"]): number {
  if (transcript.length === 0) {
    return 0;
  }

  return transcript
    .map((turn) => turn.text.split(/\s+/).filter(Boolean).length)
    .reduce((sum, count) => sum + count, 0);
}

export function getDefaultCurrentModels(input: {
  result: DebateRunResult | null;
  participantAModel: string;
  participantBModel: string;
  synthesisModel: string;
  defaults: PublicDebateDefaults;
}) {
  return (
    input.result?.meta.effectiveModels ?? {
      participantA: input.participantAModel.trim() || input.defaults.participantAModel,
      participantB: input.participantBModel.trim() || input.defaults.participantBModel,
      synthesis: input.synthesisModel.trim() || input.defaults.synthesisModel
    }
  );
}

export function getDefaultParticipants(result: DebateRunResult | null) {
  return (
    result?.meta.participants ?? {
      participantA: {
        displayName: DEFAULT_CRITIC_DISPLAY_NAME,
        rolePreset: "critic" as const
      },
      participantB: {
        displayName: DEFAULT_BUILDER_DISPLAY_NAME,
        rolePreset: "builder" as const
      }
    }
  );
}

export function getTurnProgressSteps(steps: RunProgressStep[]): RunTurnProgressStep[] {
  return steps.filter(
    (step): step is RunTurnProgressStep =>
      step.kind === "turn" &&
      typeof step.round === "number" &&
      (step.participant === "A" || step.participant === "B") &&
      typeof step.model === "string"
  );
}
