import {
  buildDebateBrief,
  buildParticipantSystemPrompt,
  buildSynthesisPrompt,
  buildSynthesisSystemPrompt,
  buildTurnPrompt,
  detectDebateLanguage,
  resolveSynthesisFormat
} from "@/lib/prompts";
import {
  resolveModelTarget,
  resolveProviderMode,
  type DebateCredentials
} from "@/lib/server/provider-resolution";
import type {
  DebateRunResult,
  DebateSettings,
  DebateStreamStatusEvent,
  DebateTurn,
  ParticipantSlot,
  ProviderId,
  SourcePack,
  SourceOrigin
} from "@/lib/types";

type RunDebateInput = {
  credentials: DebateCredentials;
  settings: DebateSettings;
  sourcePack?: SourcePack | null;
  onStatus?: (event: DebateStreamStatusEvent) => void;
};

type TurnExecutionPlan = {
  participant: ParticipantSlot;
  config: DebateSettings["participantA"] | DebateSettings["participantB"];
  target: ReturnType<typeof resolveModelTarget>;
};

function createTurn(turn: {
  round: number;
  participant: ParticipantSlot;
  displayName: string;
  rolePreset: "critic" | "builder";
  model: string;
  text: string;
}): DebateTurn {
  return {
    id: `round-${turn.round}-${turn.participant}`,
    round: turn.round,
    participant: turn.participant,
    displayName: turn.displayName,
    rolePreset: turn.rolePreset,
    model: turn.model,
    text: turn.text.trim()
  };
}

function getTurnSequence(
  input: RunDebateInput,
  targets: {
    participantA: ReturnType<typeof resolveModelTarget>;
    participantB: ReturnType<typeof resolveModelTarget>;
  }
): TurnExecutionPlan[] {
  return [
    {
      participant: "B",
      config: input.settings.participantB,
      target: targets.participantB
    },
    {
      participant: "A",
      config: input.settings.participantA,
      target: targets.participantA
    }
  ];
}

function getTurnStartMessage(
  language: "fr" | "en",
  model: string,
  round: number,
  stepIndex: number
): string {
  if (stepIndex === 0) {
    return language === "fr"
      ? `${model} ouvre le tour ${round}.`
      : `${model} is opening round ${round}.`;
  }

  return language === "fr"
    ? `${model} repond au tour ${round}.`
    : `${model} is responding in round ${round}.`;
}

export async function runDebate(input: RunDebateInput): Promise<DebateRunResult> {
  const providerMode = resolveProviderMode(input.credentials);
  const providersUsed = new Set<ProviderId>();
  const transcript: DebateTurn[] = [];
  const language = detectDebateLanguage(input.settings);
  const synthesisFormat = resolveSynthesisFormat(input.settings);
  const brief = buildDebateBrief(input.settings);
  const participantATarget = resolveModelTarget(input.settings.participantA.modelId, {
    mode: providerMode,
    credentials: input.credentials
  });
  const participantBTarget = resolveModelTarget(input.settings.participantB.modelId, {
    mode: providerMode,
    credentials: input.credentials
  });
  const synthesisTarget = resolveModelTarget(input.settings.synthesisModel, {
    mode: providerMode,
    credentials: input.credentials
  });

  input.onStatus?.({
    type: "status",
    stage: "prepare",
    message:
      language === "fr"
        ? "Preparation du debat, du brief et des sources."
        : "Preparing the debate brief and source pack."
  });

  for (let round = 1; round <= input.settings.rounds; round += 1) {
    const turnSequence = getTurnSequence(input, {
      participantA: participantATarget,
      participantB: participantBTarget
    });

    for (const [stepIndex, turnPlan] of turnSequence.entries()) {
      input.onStatus?.({
        type: "status",
        stage: "turn_start",
        round,
        participant: turnPlan.participant,
        displayName: turnPlan.config.displayName,
        model: turnPlan.target.displayModel,
        message: getTurnStartMessage(language, turnPlan.target.displayModel, round, stepIndex)
      });

      const text = await turnPlan.target.adapter.generate({
        apiKey: turnPlan.target.apiKey,
        model: turnPlan.target.providerModel,
        systemPrompt: buildParticipantSystemPrompt(turnPlan.config, language),
        userPrompt: buildTurnPrompt({
          participant: turnPlan.config,
          round,
          totalRounds: input.settings.rounds,
          brief,
          transcript,
          sourcePack: input.sourcePack,
          language
        }),
        maxOutputTokens: 900
      });
      providersUsed.add(turnPlan.target.provider);

      const turn = createTurn({
        round,
        participant: turnPlan.participant,
        displayName: turnPlan.config.displayName,
        rolePreset: turnPlan.config.rolePreset,
        model: turnPlan.target.displayModel,
        text
      });

      transcript.push(turn);

      input.onStatus?.({
        type: "status",
        stage: "turn_complete",
        round,
        participant: turnPlan.participant,
        displayName: turnPlan.config.displayName,
        model: turnPlan.target.displayModel,
        turn,
        message:
          language === "fr"
            ? `${turnPlan.target.displayModel} a termine le tour ${round}.`
            : `${turnPlan.target.displayModel} completed round ${round}.`
      });
    }
  }

  input.onStatus?.({
    type: "status",
    stage: "synthesis_start",
    model: synthesisTarget.displayModel,
    message:
      language === "fr"
        ? "La synthese demarre sur le transcript complet."
        : "Starting the synthesis from the full transcript."
  });

  const synthesis = await synthesisTarget.adapter.generate({
    apiKey: synthesisTarget.apiKey,
    model: synthesisTarget.providerModel,
    systemPrompt: buildSynthesisSystemPrompt(language),
    userPrompt: buildSynthesisPrompt({
      settings: input.settings,
      brief,
      transcript,
      sourcePack: input.sourcePack,
      language,
      format: synthesisFormat
    }),
    maxOutputTokens: 2400
  });
  providersUsed.add(synthesisTarget.provider);

  input.onStatus?.({
    type: "status",
    stage: "finalize",
    message:
      language === "fr"
        ? "Finalisation du payload de run."
        : "Finalizing the run payload."
  });

  return {
    transcript,
    synthesis: {
      model: synthesisTarget.displayModel,
      markdown: synthesis.trim()
    },
    meta: {
      provider: providerMode,
      providersUsed: [...providersUsed],
      language,
      synthesisFormat,
      generatedAt: new Date().toISOString(),
      rounds: input.settings.rounds,
      sourceSummary: input.sourcePack
        ? {
            totalFiles: input.sourcePack.files.length,
            totalExcerpts: input.sourcePack.excerpts.length,
            origins: [...new Set(input.sourcePack.files.map((file) => file.origin))] as SourceOrigin[]
          }
        : null,
      effectiveModels: {
        participantA: participantATarget.displayModel,
        participantB: participantBTarget.displayModel,
        synthesis: synthesisTarget.displayModel
      },
      participants: {
        participantA: {
          displayName: input.settings.participantA.displayName,
          rolePreset: input.settings.participantA.rolePreset
        },
        participantB: {
          displayName: input.settings.participantB.displayName,
          rolePreset: input.settings.participantB.rolePreset
        }
      }
    }
  };
}
