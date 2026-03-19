"use client";

import { useState } from "react";

import { DebateConfigPanel } from "@/components/debate-workbench/config-panel";
import { SidebarCards } from "@/components/debate-workbench/sidebar-cards";
import { SynthesisCard } from "@/components/debate-workbench/synthesis-card";
import { TranscriptCard } from "@/components/debate-workbench/transcript-card";
import { useDebateRun } from "@/components/debate-workbench/use-debate-run";
import { useModelCatalog } from "@/components/debate-workbench/use-model-catalog";
import { useSourcePack } from "@/components/debate-workbench/use-source-pack";
import type { PublicDebateDefaults } from "@/lib/server/env";
import type { DebateSynthesisFormat } from "@/lib/types";

type DebateWorkbenchProps = {
  defaults: PublicDebateDefaults;
};

export function DebateWorkbench({ defaults }: DebateWorkbenchProps) {
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("");
  const [notes, setNotes] = useState("");
  const [synthesisFormat, setSynthesisFormat] = useState<DebateSynthesisFormat>("auto");
  const [rounds, setRounds] = useState(defaults.rounds);
  const [openrouterApiKey, setOpenrouterApiKey] = useState("");
  const [participantAModel, setParticipantAModel] = useState(defaults.participantAModel);
  const [participantBModel, setParticipantBModel] = useState(defaults.participantBModel);
  const [synthesisModel, setSynthesisModel] = useState(defaults.synthesisModel);

  const modelCatalog = useModelCatalog({
    defaults,
    openrouterApiKey,
    participantAModel,
    participantBModel,
    synthesisModel
  });
  const sources = useSourcePack({ topic, objective });
  const run = useDebateRun({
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
    hasSelectedSources: sources.hasSelectedSources,
    sourcePack: sources.sourcePack,
    sourcePackStale: sources.sourcePackStale
  });

  const routingBadge =
    run.result?.meta.provider ??
    modelCatalog.modelCatalog?.mode ??
    (openrouterApiKey.trim() ? "openrouter" : "auto");

  return (
    <main className="min-h-screen px-4 py-8 md:px-8">
      <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className="space-y-6">
          <DebateConfigPanel
            defaults={defaults}
            routingBadge={routingBadge}
            form={{
              topic,
              objective,
              notes,
              synthesisFormat,
              rounds,
              openrouterApiKey,
              participantAModel,
              participantBModel,
              synthesisModel,
              setTopic: (value) => setTopic(value),
              setObjective: (value) => setObjective(value),
              setNotes: (value) => setNotes(value),
              setSynthesisFormat: (value) => setSynthesisFormat(value),
              setRounds: (value) => setRounds(value),
              setOpenrouterApiKey: (value) => setOpenrouterApiKey(value),
              setParticipantAModel: (value) => setParticipantAModel(value),
              setParticipantBModel: (value) => setParticipantBModel(value),
              setSynthesisModel: (value) => setSynthesisModel(value)
            }}
            modelCatalog={modelCatalog}
            sources={sources}
            run={{
              busy: run.busy,
              error: run.error,
              showRunProgress: run.showRunProgress,
              activeRunStep: run.activeRunStep,
              activeRunStepIndex: run.activeRunStepIndex,
              runProgressSteps: run.runProgressSteps,
              runProgressPercent: run.runProgressPercent,
              handleRun: run.handleRun
            }}
          />
        </section>

        <section className="space-y-6 lg:sticky lg:top-8 lg:self-start">
          <TranscriptCard
            result={run.result}
            showRunProgress={run.showRunProgress}
            activeRunSettings={run.activeRunSettings}
            activeRunTurnSteps={run.activeRunTurnSteps}
            runProgressSteps={run.runProgressSteps}
            activeRunStepIndex={run.activeRunStepIndex}
            liveTranscript={run.liveTranscript}
            transcriptSummaryPrimary={run.transcriptSummaryPrimary}
            transcriptSummarySecondary={run.transcriptSummarySecondary}
            handleCopyTranscript={run.handleCopyTranscript}
          />

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <SynthesisCard
              result={run.result}
              workingDoc={run.workingDoc}
              showRunProgress={run.showRunProgress}
              activeRunSettings={run.activeRunSettings}
              activeRunLanguage={run.activeRunLanguage}
              activeRunSynthesisSections={run.activeRunSynthesisSections}
              activeRunStep={run.activeRunStep}
              handleSaveMarkdown={run.handleSaveMarkdown}
              handleSaveJson={run.handleSaveJson}
            />

            <SidebarCards
              showRunProgress={run.showRunProgress}
              activeRunStep={run.activeRunStep}
              result={run.result}
              currentModels={run.currentModels}
              currentParticipants={run.currentParticipants}
              currentSynthesisFormat={run.currentSynthesisFormat}
              sourcePack={sources.sourcePack}
              providersUsed={run.providersUsed}
            />
          </div>
        </section>
      </div>
    </main>
  );
}
