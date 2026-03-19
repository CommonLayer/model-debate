"use client";

import { Copy } from "lucide-react";

import type { RunTurnProgressStep } from "@/components/debate-workbench/types";
import {
  getParticipantRoleLabel,
  getRolePresetLabel,
  getRunStepState,
  getTranscriptSpeakerLabel,
  sanitizeTranscriptText
} from "@/components/debate-workbench/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DebateRunResult, DebateSettings, DebateTurn } from "@/lib/types";

type TranscriptCardProps = {
  result: DebateRunResult | null;
  showRunProgress: boolean;
  activeRunSettings: DebateSettings | null;
  activeRunTurnSteps: RunTurnProgressStep[];
  runProgressSteps: Array<{ id: string }>;
  activeRunStepIndex: number;
  liveTranscript: DebateTurn[];
  transcriptSummaryPrimary: string;
  transcriptSummarySecondary: string;
  handleCopyTranscript: () => Promise<void>;
};

export function TranscriptCard({
  result,
  showRunProgress,
  activeRunSettings,
  activeRunTurnSteps,
  runProgressSteps,
  activeRunStepIndex,
  liveTranscript,
  transcriptSummaryPrimary,
  transcriptSummarySecondary,
  handleCopyTranscript
}: TranscriptCardProps) {
  return (
    <Card className="border-border/80 bg-card/95">
      <CardHeader className="border-b border-border/70">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Badge variant="outline">Transcript</Badge>
            <CardTitle className="mt-2 text-lg">Debate</CardTitle>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right text-xs text-muted-foreground">
              <div>{transcriptSummaryPrimary}</div>
              <div>{transcriptSummarySecondary}</div>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={!result || showRunProgress}
              onClick={() => void handleCopyTranscript()}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="scroll-soft max-h-[42vh] space-y-3 overflow-auto p-4">
        {showRunProgress && activeRunSettings ? (
          <>
            {activeRunTurnSteps.map((step) => {
              const stepIndex = runProgressSteps.findIndex((candidate) => candidate.id === step.id);
              const state = getRunStepState(stepIndex, activeRunStepIndex);
              const speakerLabel = getTranscriptSpeakerLabel(step.model);
              const completedTurn = liveTranscript.find(
                (turn) => turn.round === step.round && turn.participant === step.participant
              );

              if (completedTurn) {
                return (
                  <article
                    key={step.id}
                    className={
                      completedTurn.rolePreset === "critic"
                        ? "rounded-lg border border-sky-500/30 bg-sky-500/10 p-3"
                        : "rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3"
                    }
                  >
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-foreground">
                          {completedTurn.model}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Round {completedTurn.round}</span>
                          <span>•</span>
                          <span>{getRolePresetLabel(completedTurn.rolePreset)}</span>
                        </div>
                      </div>
                      <Badge variant="outline">{getRolePresetLabel(completedTurn.rolePreset)}</Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-6">
                      {sanitizeTranscriptText(completedTurn.text)}
                    </p>
                  </article>
                );
              }

              return (
                <article
                  key={step.id}
                  className={
                    step.participant === "A"
                      ? "rounded-lg border border-sky-500/30 bg-sky-500/10 p-3"
                      : "rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3"
                  }
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{step.model}</div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>Round {step.round}</span>
                        <span>•</span>
                        <span>{getParticipantRoleLabel(step.participant)}</span>
                      </div>
                    </div>
                    <Badge variant="outline">
                      {state === "active"
                        ? getParticipantRoleLabel(step.participant)
                        : speakerLabel}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      {state === "active"
                        ? step.detail
                        : state === "queued"
                          ? "This turn is in the completed part of the run sequence. The full text will appear when the run returns."
                          : "Waiting for the previous turn before this model can answer."}
                    </p>
                    <div className="space-y-2">
                      <div
                        className={
                          state === "active" ? "run-skeleton-line w-full" : "run-skeleton-line-muted w-5/6"
                        }
                      />
                      <div
                        className={
                          state === "active" ? "run-skeleton-line w-11/12" : "run-skeleton-line-muted w-4/5"
                        }
                      />
                      <div
                        className={
                          state === "active" ? "run-skeleton-line w-4/5" : "run-skeleton-line-muted w-3/5"
                        }
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </>
        ) : result ? (
          result.transcript.map((turn) => (
            <article
              key={`${turn.participant}-${turn.round}-${turn.model}`}
              className={
                turn.rolePreset === "critic"
                  ? "rounded-lg border border-sky-500/30 bg-sky-500/10 p-3"
                  : "rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3"
              }
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{turn.model}</div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>Round {turn.round}</span>
                    <span>•</span>
                    <span>{getRolePresetLabel(turn.rolePreset)}</span>
                  </div>
                </div>
                <Badge variant="outline">{getRolePresetLabel(turn.rolePreset)}</Badge>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6">
                {sanitizeTranscriptText(turn.text)}
              </p>
            </article>
          ))
        ) : (
          <div className="rounded-lg border border-dashed border-border/80 bg-background/40 p-6 text-sm text-muted-foreground">
            The transcript appears here turn by turn, with the selected models responding against
            the full transcript so far.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
