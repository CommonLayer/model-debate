"use client";

import { Copy, FileDown, FileText } from "lucide-react";

import { copyText } from "@/components/debate-workbench/utils";
import { MarkdownRenderer } from "@/components/markdown-renderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DebateRunResult, DebateSettings } from "@/lib/types";

type SynthesisCardProps = {
  result: DebateRunResult | null;
  workingDoc: string;
  showRunProgress: boolean;
  activeRunSettings: DebateSettings | null;
  activeRunLanguage: "fr" | "en" | null;
  activeRunSynthesisSections: string[];
  activeRunStep: { kind: string } | null;
  handleSaveMarkdown: () => void;
  handleSaveJson: () => void;
};

export function SynthesisCard({
  result,
  workingDoc,
  showRunProgress,
  activeRunSettings,
  activeRunLanguage,
  activeRunSynthesisSections,
  activeRunStep,
  handleSaveMarkdown,
  handleSaveJson
}: SynthesisCardProps) {
  return (
    <Card className="border-emerald-500/20 bg-card/95">
      <CardHeader className="border-b border-border/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge
              variant="outline"
              className="border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
            >
              Working Doc
            </Badge>
            <CardTitle className="mt-2 text-lg">Debate synthesis</CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!workingDoc || showRunProgress}
              onClick={() => void copyText(workingDoc)}
            >
              <Copy className="mr-2 h-4 w-4" />
              Copy
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!result || showRunProgress}
              onClick={handleSaveMarkdown}
            >
              <FileDown className="mr-2 h-4 w-4" />
              Save .md
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!result || showRunProgress}
              onClick={handleSaveJson}
            >
              <FileText className="mr-2 h-4 w-4" />
              Save .json
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        {showRunProgress && activeRunSettings ? (
          <div className="rounded-lg border border-dashed border-border/80 bg-background/40 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-foreground">
                  {activeRunLanguage === "fr" ? "Synthese en cours" : "Working doc in progress"}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {activeRunLanguage === "fr"
                    ? "La synthese commence apres le dernier tour et se redige a partir du transcript complet."
                    : "The synthesis starts after the final round and is written from the full transcript."}
                </p>
              </div>
              <Badge variant="outline">
                {activeRunStep?.kind === "synthesis" || activeRunStep?.kind === "finalize"
                  ? activeRunLanguage === "fr"
                    ? "redaction"
                    : "drafting"
                  : activeRunLanguage === "fr"
                    ? "en attente"
                    : "waiting"}
              </Badge>
            </div>

            <div className="mt-4 space-y-3">
              {activeRunSynthesisSections.map((sectionTitle, index) => {
                const unlocked =
                  activeRunStep?.kind === "synthesis" || activeRunStep?.kind === "finalize";

                return (
                  <div
                    key={sectionTitle}
                    className="rounded-lg border border-border/70 bg-background/60 p-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {sectionTitle}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {unlocked
                          ? index === 0
                            ? activeRunLanguage === "fr"
                              ? "ouverture"
                              : "opening"
                            : activeRunLanguage === "fr"
                              ? "redaction"
                              : "drafting"
                          : activeRunLanguage === "fr"
                            ? "en attente"
                            : "pending"}
                      </div>
                    </div>
                    <div className="mt-3 space-y-2">
                      <div
                        className={
                          unlocked ? "run-skeleton-line w-full" : "run-skeleton-line-muted w-10/12"
                        }
                      />
                      <div
                        className={
                          unlocked ? "run-skeleton-line w-5/6" : "run-skeleton-line-muted w-2/3"
                        }
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : result ? (
          <div className="scroll-soft max-h-[70vh] overflow-auto rounded-lg border border-border/80 bg-background/60 p-4 text-sm text-foreground">
            <MarkdownRenderer content={workingDoc} />
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-border/80 bg-background/40 p-6 text-sm text-muted-foreground">
            Run a debate to generate a Markdown working doc that captures the strongest arguments,
            unresolved tensions, and next actions.
          </div>
        )}
      </CardContent>
    </Card>
  );
}
