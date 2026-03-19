"use client";

import { FileText, Shield } from "lucide-react";

import { getSynthesisFormatLabel, getRolePresetLabel } from "@/components/debate-workbench/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DebateRunResult, DebateSynthesisFormat, SourcePack } from "@/lib/types";

type SidebarCardsProps = {
  showRunProgress: boolean;
  activeRunStep: { label: string; detail: string } | null;
  result: DebateRunResult | null;
  currentModels: {
    participantA: string;
    participantB: string;
    synthesis: string;
  };
  currentParticipants: {
    participantA: { rolePreset: "critic" | "builder" };
    participantB: { rolePreset: "critic" | "builder" };
  };
  currentSynthesisFormat: DebateSynthesisFormat;
  sourcePack: SourcePack | null;
  providersUsed: string[];
};

export function SidebarCards({
  showRunProgress,
  activeRunStep,
  result,
  currentModels,
  currentParticipants,
  currentSynthesisFormat,
  sourcePack,
  providersUsed
}: SidebarCardsProps) {
  return (
    <div className="space-y-6">
      <Card className="border-border/80 bg-card/95">
        <CardHeader className="border-b border-border/70">
          <div className="flex items-center justify-between gap-3">
            <div>
              <Badge variant="outline">Meta</Badge>
              <CardTitle className="mt-2 text-lg">Run context</CardTitle>
            </div>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </div>
        </CardHeader>

        <CardContent className="space-y-3 p-4 text-sm">
          <p className="text-muted-foreground">
            {showRunProgress && activeRunStep
              ? `Run in progress. ${activeRunStep.label}.`
              : result
                ? `Provider mode: ${result.meta.provider}. Exactly two participants, one synthesis, and sanitized exports.`
                : "No completed run yet. Defaults are loaded from the environment until you start a debate."}
          </p>

          {showRunProgress && activeRunStep ? (
            <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-foreground">
              <div className="font-medium">Current step</div>
              <div className="mt-1 text-muted-foreground">{activeRunStep.detail}</div>
            </div>
          ) : null}

          <div className="rounded-lg border border-border/80 bg-background/50 p-3 text-xs text-foreground">
            <div className="font-medium">Models in scope</div>
            <div className="mt-1 text-muted-foreground">
              {currentModels.participantA} ·{" "}
              {getRolePresetLabel(currentParticipants.participantA.rolePreset)}
              <br />
              {currentModels.participantB} ·{" "}
              {getRolePresetLabel(currentParticipants.participantB.rolePreset)}
              <br />
              Synthesis: {currentModels.synthesis}
              <br />
              Format: {getSynthesisFormatLabel(currentSynthesisFormat)}
            </div>
          </div>

          <div className="rounded-lg border border-border/80 bg-background/50 p-3 text-xs text-foreground">
            <div className="font-medium">Documents in scope</div>
            <div className="mt-1 text-muted-foreground">
              {result?.meta.sourceSummary
                ? `${result.meta.sourceSummary.totalFiles} files · ${result.meta.sourceSummary.totalExcerpts} selected passages · ${result.meta.sourceSummary.origins.join(", ")}`
                : sourcePack
                  ? `${sourcePack.files.length} files prepared · ${sourcePack.excerpts.length} selected passages`
                  : "No prepared document pack."}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(providersUsed.length > 0 ? providersUsed : ["openrouter-first"]).map((item) => (
              <Badge key={item} variant="outline">
                {item}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/80 bg-card/95">
        <CardHeader className="border-b border-border/70">
          <div className="flex items-center gap-3">
            <div className="rounded-full border border-border/80 bg-background/50 p-2 text-muted-foreground">
              <FileText className="h-4 w-4" />
            </div>
            <CardTitle className="text-lg">Suggested usage</CardTitle>
          </div>
        </CardHeader>

        <CardContent className="space-y-2 p-4 text-sm text-muted-foreground">
          <p>1. Start with 2 rounds for the first pass.</p>
          <p>2. Tighten the topic if the debate stays too broad after reading the working doc.</p>
          <p>3. Export Markdown once the synthesis becomes actionable enough to reuse.</p>
        </CardContent>
      </Card>
    </div>
  );
}
