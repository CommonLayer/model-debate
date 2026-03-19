"use client";

import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { buildFallbackModelEntries, buildScopedSuggestedModels, buildSuggestedModels } from "@/components/debate-workbench/utils";
import type { PublicDebateDefaults } from "@/lib/server/env";
import type { ModelCatalogResponse } from "@/lib/types";

type UseModelCatalogInput = {
  defaults: PublicDebateDefaults;
  openrouterApiKey: string;
  participantAModel: string;
  participantBModel: string;
  synthesisModel: string;
};

export function useModelCatalog({
  defaults,
  openrouterApiKey,
  participantAModel,
  participantBModel,
  synthesisModel
}: UseModelCatalogInput) {
  const [modelCatalog, setModelCatalog] = useState<ModelCatalogResponse | null>(null);
  const [modelCatalogBusy, setModelCatalogBusy] = useState(false);
  const [modelCatalogError, setModelCatalogError] = useState<string | null>(null);
  const openrouterApiKeyRef = useRef(openrouterApiKey);

  const fallbackModelEntries = useMemo(() => buildFallbackModelEntries(defaults), [defaults]);
  const availableModels = modelCatalog?.models.length ? modelCatalog.models : fallbackModelEntries;
  const availableModelsById = useMemo(
    () => new Map(availableModels.map((entry) => [entry.id, entry])),
    [availableModels]
  );
  const suggestedModels = useMemo(
    () =>
      buildSuggestedModels({
        availableModelsById,
        fallbackModelEntries,
        currentValues: [participantAModel, participantBModel, synthesisModel]
      }),
    [availableModelsById, fallbackModelEntries, participantAModel, participantBModel, synthesisModel]
  );

  useEffect(() => {
    openrouterApiKeyRef.current = openrouterApiKey;
  }, [openrouterApiKey]);

  const loadModelCatalog = useCallback(async (useUiKey = false): Promise<void> => {
    setModelCatalogBusy(true);
    setModelCatalogError(null);

    try {
      const response = await fetch("/api/models", {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify({
          apiKey: useUiKey ? openrouterApiKeyRef.current.trim() || undefined : undefined
        })
      });
      const payload = (await response.json().catch(() => null)) as
        | (ModelCatalogResponse & { error?: string; details?: string })
        | null;

      if (!response.ok) {
        throw new Error(payload?.details || payload?.error || `HTTP ${response.status}`);
      }

      if (!payload || !Array.isArray(payload.models)) {
        throw new Error("Invalid model catalog response");
      }

      startTransition(() => {
        setModelCatalog(payload);
      });
    } catch (catalogError) {
      setModelCatalogError(catalogError instanceof Error ? catalogError.message : String(catalogError));
    } finally {
      setModelCatalogBusy(false);
    }
  }, []);

  useEffect(() => {
    void loadModelCatalog(false);
  }, [loadModelCatalog]);

  return {
    modelCatalog,
    modelCatalogBusy,
    modelCatalogError,
    fallbackModelEntries,
    availableModelsById,
    shouldRefreshWithUiKey:
      !!openrouterApiKey.trim() && modelCatalog?.credentialSource !== "ui",
    criticSuggestedModels: buildScopedSuggestedModels(suggestedModels, participantAModel),
    builderSuggestedModels: buildScopedSuggestedModels(suggestedModels, participantBModel),
    synthesisSuggestedModels: buildScopedSuggestedModels(suggestedModels, synthesisModel),
    suggestedModels,
    loadModelCatalog
  };
}
