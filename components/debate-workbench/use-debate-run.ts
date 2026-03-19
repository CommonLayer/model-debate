"use client";

import { startTransition, useMemo, useState } from "react";

import {
  buildRunProgressSteps,
  copyText,
  getDefaultCurrentModels,
  getDefaultParticipants,
  getDisplayedTranscript,
  getStepIdForStatusEvent,
  getTranscriptSpeakerLabel,
  getTranscriptWordCount,
  getTurnProgressSteps,
  sanitizeTranscriptText,
  toErrorMessage
} from "@/components/debate-workbench/utils";
import {
  buildDebateExport,
  buildDebateMarkdown,
  downloadTextFile,
  getExportBaseFilename
} from "@/lib/exports";
import {
  DEFAULT_BUILDER_DISPLAY_NAME,
  DEFAULT_CRITIC_DISPLAY_NAME,
  detectDebateLanguage,
  getSynthesisSectionTitles,
  resolveSynthesisFormat
} from "@/lib/prompts";
import type { PublicDebateDefaults } from "@/lib/server/env";
import type {
  DebateRunResult,
  DebateSettings,
  DebateStreamEvent,
  DebateTurn,
  SourcePack
} from "@/lib/types";

type UseDebateRunInput = {
  defaults: PublicDebateDefaults;
  topic: string;
  objective: string;
  notes: string;
  rounds: number;
  participantAModel: string;
  participantBModel: string;
  synthesisModel: string;
  synthesisFormat: DebateSettings["synthesisFormat"];
  openrouterApiKey: string;
  hasSelectedSources: boolean;
  sourcePack: SourcePack | null;
  sourcePackStale: boolean;
};

export function useDebateRun({
  defaults,
  topic,
  objective,
  notes,
  rounds,
  participantAModel,
  participantBModel,
  synthesisModel,
  synthesisFormat,
  openrouterApiKey,
  hasSelectedSources,
  sourcePack,
  sourcePackStale
}: UseDebateRunInput) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DebateRunResult | null>(null);
  const [activeRunSettings, setActiveRunSettings] = useState<DebateSettings | null>(null);
  const [activeRunStepIndex, setActiveRunStepIndex] = useState(0);
  const [activeRunMessage, setActiveRunMessage] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState<DebateTurn[]>([]);
  const [lastRunSettings, setLastRunSettings] = useState<DebateSettings | null>(null);
  const [lastRunSourcePack, setLastRunSourcePack] = useState<SourcePack | null>(null);

  const displayedTranscript = useMemo(
    () => getDisplayedTranscript(result, liveTranscript),
    [liveTranscript, result]
  );
  const transcriptWordCount = useMemo(
    () => getTranscriptWordCount(displayedTranscript),
    [displayedTranscript]
  );
  const workingDoc = result?.synthesis.markdown ?? "";
  const currentModels = useMemo(
    () =>
      getDefaultCurrentModels({
        result,
        participantAModel,
        participantBModel,
        synthesisModel,
        defaults
      }),
    [defaults, participantAModel, participantBModel, result, synthesisModel]
  );
  const currentParticipants = useMemo(() => getDefaultParticipants(result), [result]);
  const currentSynthesisFormat = result?.meta.synthesisFormat ?? synthesisFormat;
  const activeRunLanguage = activeRunSettings ? detectDebateLanguage(activeRunSettings) : null;
  const activeRunResolvedFormat = activeRunSettings
    ? resolveSynthesisFormat(activeRunSettings)
    : null;
  const activeRunSynthesisSections =
    activeRunLanguage && activeRunResolvedFormat
      ? getSynthesisSectionTitles(activeRunLanguage, activeRunResolvedFormat)
      : [];
  const runProgressSteps = useMemo(
    () => (activeRunSettings ? buildRunProgressSteps(activeRunSettings) : []),
    [activeRunSettings]
  );
  const activeRunStep =
    runProgressSteps[Math.min(activeRunStepIndex, Math.max(0, runProgressSteps.length - 1))] || null;
  const activeRunTurnSteps = useMemo(
    () => getTurnProgressSteps(runProgressSteps),
    [runProgressSteps]
  );
  const showRunProgress = busy && !!activeRunSettings;
  const transcriptSummaryPrimary = showRunProgress
    ? `${liveTranscript.length}/${activeRunTurnSteps.length} turns`
    : `${displayedTranscript.length} turns`;
  const transcriptSummarySecondary = showRunProgress
    ? activeRunMessage || activeRunStep?.label || "Starting run"
    : `${transcriptWordCount} words`;
  const runProgressCompletedSteps = activeRunStep
    ? activeRunStep.kind === "finalize"
      ? runProgressSteps.length
      : activeRunStepIndex + 1
    : 0;
  const runProgressPercent =
    runProgressSteps.length > 0
      ? (runProgressCompletedSteps / runProgressSteps.length) * 100
      : 0;

  async function handleRun(): Promise<void> {
    if (hasSelectedSources && (!sourcePack || sourcePackStale)) {
      setError("Prepare sources before starting the debate so the evidence pack matches the current selection.");
      return;
    }

    setBusy(true);
    setError(null);
    setResult(null);
    setLiveTranscript([]);
    setActiveRunMessage(null);

    const requestSettings: DebateSettings = {
      topic: topic.trim(),
      objective: objective.trim(),
      notes: notes.trim(),
      rounds: Math.max(1, Math.min(5, Math.trunc(rounds || defaults.rounds))),
      participantA: {
        slot: "A",
        displayName: DEFAULT_CRITIC_DISPLAY_NAME,
        modelId: participantAModel.trim(),
        rolePreset: "critic"
      },
      participantB: {
        slot: "B",
        displayName: DEFAULT_BUILDER_DISPLAY_NAME,
        modelId: participantBModel.trim(),
        rolePreset: "builder"
      },
      synthesisModel: synthesisModel.trim(),
      synthesisFormat
    };
    const activeSourcePack = hasSelectedSources ? sourcePack : null;
    const plannedRunSteps = buildRunProgressSteps(requestSettings);

    setActiveRunSettings(requestSettings);
    setActiveRunStepIndex(0);

    try {
      const response = await fetch("/api/debate", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          stream: true,
          topic: requestSettings.topic,
          objective: requestSettings.objective,
          notes: requestSettings.notes,
          rounds: requestSettings.rounds,
          participantA: {
            displayName: requestSettings.participantA.displayName,
            modelId: requestSettings.participantA.modelId,
            rolePreset: requestSettings.participantA.rolePreset
          },
          participantB: {
            displayName: requestSettings.participantB.displayName,
            modelId: requestSettings.participantB.modelId,
            rolePreset: requestSettings.participantB.rolePreset
          },
          synthesisModel: requestSettings.synthesisModel,
          synthesisFormat: requestSettings.synthesisFormat,
          apiKey: openrouterApiKey.trim() || undefined,
          sourcePack: activeSourcePack || undefined
        })
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string; details?: string }
          | null;

        throw new Error(payload?.details || payload?.error || `HTTP ${response.status}`);
      }

      if (!response.body) {
        throw new Error("Streaming debate response was unavailable.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let payload: DebateRunResult | null = null;

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();

          if (!trimmed) {
            continue;
          }

          const event = JSON.parse(trimmed) as DebateStreamEvent;

          if (event.type === "status") {
            const nextStepId = getStepIdForStatusEvent(event);
            const nextStepIndex = plannedRunSteps.findIndex((step) => step.id === nextStepId);

            if (nextStepIndex >= 0) {
              setActiveRunStepIndex(nextStepIndex);
            }

            setActiveRunMessage(event.message);

            if (event.stage === "turn_complete" && event.turn) {
              setLiveTranscript((current) => [...current, event.turn as DebateTurn]);
            }

            continue;
          }

          if (event.type === "error") {
            throw new Error(event.details || event.error);
          }

          payload = event.result;
        }

        if (done) {
          if (buffer.trim()) {
            const event = JSON.parse(buffer.trim()) as DebateStreamEvent;

            if (event.type === "error") {
              throw new Error(event.details || event.error);
            }

            if (event.type === "result") {
              payload = event.result;
            }
          }

          break;
        }
      }

      if (!payload?.synthesis || !Array.isArray(payload.transcript)) {
        throw new Error("Invalid debate response");
      }

      const effectiveSettings: DebateSettings = {
        topic: requestSettings.topic,
        objective: requestSettings.objective,
        notes: requestSettings.notes,
        rounds: payload.meta.rounds,
        participantA: {
          slot: "A",
          displayName: payload.meta.participants.participantA.displayName,
          modelId: payload.meta.effectiveModels.participantA,
          rolePreset: payload.meta.participants.participantA.rolePreset
        },
        participantB: {
          slot: "B",
          displayName: payload.meta.participants.participantB.displayName,
          modelId: payload.meta.effectiveModels.participantB,
          rolePreset: payload.meta.participants.participantB.rolePreset
        },
        synthesisModel: payload.meta.effectiveModels.synthesis,
        synthesisFormat: payload.meta.synthesisFormat
      };

      startTransition(() => {
        setLastRunSettings(effectiveSettings);
        setLastRunSourcePack(activeSourcePack);
        setResult(payload);
        setLiveTranscript(payload.transcript);
      });
    } catch (runError) {
      setError(toErrorMessage(runError));
    } finally {
      setBusy(false);
      setActiveRunSettings(null);
      setActiveRunStepIndex(0);
    }
  }

  function handleSaveMarkdown(): void {
    if (!lastRunSettings || !result) {
      return;
    }

    const exportPayload = buildDebateExport({
      settings: lastRunSettings,
      result,
      sourcePack: lastRunSourcePack
    });
    const filename = `${getExportBaseFilename(lastRunSettings.topic, result.meta.generatedAt)}.md`;

    downloadTextFile(filename, buildDebateMarkdown(exportPayload), "text/markdown");
  }

  function handleSaveJson(): void {
    if (!lastRunSettings || !result) {
      return;
    }

    const exportPayload = buildDebateExport({
      settings: lastRunSettings,
      result,
      sourcePack: lastRunSourcePack
    });
    const filename = `${getExportBaseFilename(lastRunSettings.topic, result.meta.generatedAt)}.json`;

    downloadTextFile(filename, JSON.stringify(exportPayload, null, 2), "application/json");
  }

  async function handleCopyTranscript(): Promise<void> {
    if (!result) {
      return;
    }

    await copyText(
      result.transcript
        .map(
          (turn) =>
            `${getTranscriptSpeakerLabel(turn.model)} · ${turn.model} · ROUND ${turn.round}\n${sanitizeTranscriptText(turn.text)}`
        )
        .join("\n\n")
    );
  }

  return {
    busy,
    error,
    result,
    displayedTranscript,
    transcriptWordCount,
    workingDoc,
    currentModels,
    currentParticipants,
    currentSynthesisFormat,
    activeRunSettings,
    activeRunStepIndex,
    activeRunMessage,
    liveTranscript,
    activeRunLanguage,
    activeRunSynthesisSections,
    runProgressSteps,
    activeRunStep,
    activeRunTurnSteps,
    showRunProgress,
    transcriptSummaryPrimary,
    transcriptSummarySecondary,
    runProgressPercent,
    providersUsed: result?.meta.providersUsed ?? [],
    handleRun,
    handleSaveMarkdown,
    handleSaveJson,
    handleCopyTranscript
  };
}
