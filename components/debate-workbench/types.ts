import type { DebateSettings, DebateSynthesisFormat, ModelCatalogEntry, SourceTreeNode } from "@/lib/types";

export type ModelFieldKey = "participantA" | "participantB" | "synthesis";

export type SynthesisFormatOption = {
  id: DebateSynthesisFormat;
  label: string;
  description: string;
};

export type RunProgressStep = {
  id: string;
  kind: "setup" | "turn" | "synthesis" | "finalize";
  label: string;
  detail: string;
  round?: number;
  participant?: "A" | "B";
  model?: string;
};

export type RunTurnProgressStep = RunProgressStep & {
  kind: "turn";
  round: number;
  participant: "A" | "B";
  model: string;
};

export type UploadSelection = {
  file: File;
  label: string;
  key: string;
};

export type WindowWithDirectoryPicker = Window & {
  showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
};

export type FileSystemHandleWithEntries = FileSystemDirectoryHandle & {
  entries(): AsyncIterable<[string, FileSystemHandle]>;
};

export type ImportedRepoTree = {
  rootLabel: string;
  nodes: SourceTreeNode[];
  fileHandlesByPath: Record<string, FileSystemFileHandle>;
};

export type ModelOptionGroup = {
  currentValue: string;
  hint: string;
  entries: ModelCatalogEntry[];
};

export type DebateFormState = {
  topic: string;
  objective: string;
  notes: string;
  rounds: number;
  synthesisFormat: DebateSettings["synthesisFormat"];
  openrouterApiKey: string;
  participantAModel: string;
  participantBModel: string;
  synthesisModel: string;
};
