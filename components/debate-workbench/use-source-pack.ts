"use client";

import { startTransition, useEffect, useMemo, useState } from "react";

import { collectDirectoryTree, buildSourceSignature, toErrorMessage, toUploadKey, togglePathSelection } from "@/components/debate-workbench/utils";
import type {
  ImportedRepoTree,
  UploadSelection,
  WindowWithDirectoryPicker
} from "@/components/debate-workbench/types";
import type { GitHubSourceTreeResponse, SourcePack } from "@/lib/types";

type UseSourcePackInput = {
  topic: string;
  objective: string;
};

export function useSourcePack({ topic, objective }: UseSourcePackInput) {
  const [uploadFiles, setUploadFiles] = useState<UploadSelection[]>([]);
  const [importedRepoTree, setImportedRepoTree] = useState<ImportedRepoTree | null>(null);
  const [importedRepoSelectedPaths, setImportedRepoSelectedPaths] = useState<string[]>([]);
  const [importedRepoBusy, setImportedRepoBusy] = useState(false);
  const [importedRepoSearch, setImportedRepoSearch] = useState("");
  const [githubRepoUrl, setGithubRepoUrlState] = useState("");
  const [githubRef, setGithubRefState] = useState("");
  const [githubToken, setGithubToken] = useState("");
  const [githubTree, setGithubTree] = useState<GitHubSourceTreeResponse | null>(null);
  const [githubBusy, setGithubBusy] = useState(false);
  const [githubError, setGithubError] = useState<string | null>(null);
  const [githubSearch, setGithubSearch] = useState("");
  const [githubSelectedPaths, setGithubSelectedPaths] = useState<string[]>([]);
  const [sourcePack, setSourcePack] = useState<SourcePack | null>(null);
  const [sourcePackBusy, setSourcePackBusy] = useState(false);
  const [sourcePackError, setSourcePackError] = useState<string | null>(null);
  const [preparedSourceSignature, setPreparedSourceSignature] = useState<string | null>(null);

  const hasSelectedSources =
    uploadFiles.length > 0 || importedRepoSelectedPaths.length > 0 || githubSelectedPaths.length > 0;
  const currentSourceSignature = useMemo(
    () =>
      buildSourceSignature({
        topic,
        objective,
        uploadFiles,
        importedRepoSelectedPaths,
        workspacePaths: [],
        githubRepoUrl,
        githubRef,
        githubPaths: githubSelectedPaths
      }),
    [
      githubRef,
      githubRepoUrl,
      githubSelectedPaths,
      importedRepoSelectedPaths,
      objective,
      topic,
      uploadFiles
    ]
  );
  const sourcePackStale =
    hasSelectedSources &&
    !!sourcePack &&
    !!preparedSourceSignature &&
    preparedSourceSignature !== currentSourceSignature;
  const preparedSourceLabelsByFileId = useMemo(() => {
    if (!sourcePack) {
      return {};
    }

    const labels: Record<string, string> = {};
    const uploadLabelSet = new Set(uploadFiles.map((item) => item.label));
    const importedRepoLabelSet = new Set(importedRepoSelectedPaths);

    for (const file of sourcePack.files) {
      if (importedRepoLabelSet.has(file.label)) {
        labels[file.id] = "imported repo";
        continue;
      }

      if (uploadLabelSet.has(file.label)) {
        labels[file.id] = "upload";
      }
    }

    return labels;
  }, [importedRepoSelectedPaths, sourcePack, uploadFiles]);

  useEffect(() => {
    if (!hasSelectedSources) {
      setSourcePack(null);
      setPreparedSourceSignature(null);
      setSourcePackError(null);
    }
  }, [hasSelectedSources]);

  async function loadGitHubTree(): Promise<void> {
    setGithubBusy(true);
    setGithubError(null);

    try {
      const response = await fetch("/api/sources/github/tree", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          repoUrl: githubRepoUrl.trim(),
          ref: githubRef.trim() || undefined,
          githubToken: githubToken.trim() || undefined
        })
      });
      const payload = (await response.json().catch(() => null)) as
        | (GitHubSourceTreeResponse & { error?: string; details?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.details || payload?.error || `HTTP ${response.status}`);
      }

      if (!payload || !Array.isArray(payload.nodes)) {
        throw new Error("Invalid GitHub tree response");
      }

      startTransition(() => {
        setGithubTree(payload);
      });
    } catch (githubLoadError) {
      setGithubError(toErrorMessage(githubLoadError));
    } finally {
      setGithubBusy(false);
    }
  }

  async function handlePrepareSources(): Promise<void> {
    setSourcePackBusy(true);
    setSourcePackError(null);

    try {
      const formData = new FormData();

      formData.append(
        "manifest",
        JSON.stringify({
          topic: topic.trim(),
          objective: objective.trim(),
          uploadLabels: [...uploadFiles.map((item) => item.label), ...importedRepoSelectedPaths],
          workspacePaths: [],
          githubSelection: githubSelectedPaths.length
            ? {
                repoUrl: githubRepoUrl.trim(),
                ref: githubRef.trim() || undefined,
                paths: githubSelectedPaths
              }
            : null
        })
      );

      if (githubToken.trim()) {
        formData.append("githubToken", githubToken.trim());
      }

      for (const item of uploadFiles) {
        formData.append("files", item.file);
      }

      if (importedRepoTree && importedRepoSelectedPaths.length > 0) {
        for (const filepath of importedRepoSelectedPaths) {
          const handle = importedRepoTree.fileHandlesByPath[filepath];

          if (!handle) {
            throw new Error(`Imported repo file '${filepath}' is no longer available.`);
          }

          formData.append("files", await handle.getFile());
        }
      }

      const response = await fetch("/api/sources/resolve", {
        method: "POST",
        body: formData
      });
      const payload = (await response.json().catch(() => null)) as
        | (SourcePack & { error?: string; details?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.details || payload?.error || `HTTP ${response.status}`);
      }

      if (!payload || !Array.isArray(payload.excerpts) || !Array.isArray(payload.files)) {
        throw new Error("Invalid source pack response");
      }

      startTransition(() => {
        setSourcePack(payload);
        setPreparedSourceSignature(currentSourceSignature);
      });
    } catch (prepareError) {
      setSourcePackError(toErrorMessage(prepareError));
    } finally {
      setSourcePackBusy(false);
    }
  }

  function handleUploadSelection(nextFiles: FileList | null): void {
    if (!nextFiles?.length) {
      return;
    }

    setUploadFiles((current) => {
      const seen = new Set(current.map((item) => item.key));
      const additions = [...nextFiles]
        .map((file) => {
          const label =
            typeof file.webkitRelativePath === "string" && file.webkitRelativePath
              ? file.webkitRelativePath
              : file.name;
          const key = toUploadKey(file, label);

          return {
            file,
            label,
            key
          };
        })
        .filter((item) => {
          if (seen.has(item.key)) {
            return false;
          }

          seen.add(item.key);
          return true;
        });

      return [...current, ...additions];
    });
  }

  async function handlePickLocalRepoFolder(): Promise<void> {
    const pickerWindow = typeof window === "undefined" ? null : (window as WindowWithDirectoryPicker);

    if (!pickerWindow || typeof pickerWindow.showDirectoryPicker !== "function") {
      setSourcePackError("This browser does not support folder picking. Use Add files instead.");
      return;
    }

    try {
      const directoryHandle = await pickerWindow.showDirectoryPicker();
      setImportedRepoBusy(true);
      const nextImportedRepoTree = await collectDirectoryTree(directoryHandle);

      if (Object.keys(nextImportedRepoTree.fileHandlesByPath).length === 0) {
        setSourcePackError("The selected folder did not contain readable files.");
        setImportedRepoBusy(false);
        return;
      }

      setImportedRepoTree(nextImportedRepoTree);
      setImportedRepoSelectedPaths([]);
      setImportedRepoSearch("");
      setSourcePackError(null);
    } catch (folderError) {
      if (folderError instanceof DOMException && folderError.name === "AbortError") {
        return;
      }

      setSourcePackError(toErrorMessage(folderError));
    } finally {
      setImportedRepoBusy(false);
    }
  }

  function removeUploadFile(targetFile: UploadSelection): void {
    setUploadFiles((current) => current.filter((file) => file.key !== targetFile.key));
  }

  function updateGithubRepoUrl(value: string): void {
    setGithubRepoUrlState(value);
    setGithubTree(null);
    setGithubSelectedPaths([]);
  }

  function updateGithubRef(value: string): void {
    setGithubRefState(value);
    setGithubTree(null);
    setGithubSelectedPaths([]);
  }

  return {
    uploadFiles,
    importedRepoTree,
    importedRepoSelectedPaths,
    importedRepoBusy,
    importedRepoSearch,
    githubRepoUrl,
    githubRef,
    githubToken,
    githubTree,
    githubBusy,
    githubError,
    githubSearch,
    githubSelectedPaths,
    sourcePack,
    sourcePackBusy,
    sourcePackError,
    hasSelectedSources,
    sourcePackStale,
    preparedSourceLabelsByFileId,
    handlePrepareSources,
    handleUploadSelection,
    handlePickLocalRepoFolder,
    removeUploadFile,
    setImportedRepoSearch,
    toggleImportedRepoPath: (filepath: string) =>
      setImportedRepoSelectedPaths((current) => togglePathSelection(current, filepath)),
    loadGitHubTree,
    updateGithubRepoUrl,
    updateGithubRef,
    setGithubToken,
    setGithubSearch,
    toggleGithubPath: (filepath: string) =>
      setGithubSelectedPaths((current) => togglePathSelection(current, filepath))
  };
}
