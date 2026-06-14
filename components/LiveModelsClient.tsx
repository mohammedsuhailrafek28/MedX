"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LiveDataBadge } from "@/components/LiveDataBadge";
import { MotionCard } from "@/components/MotionCard";
import { ResearchModelWizard } from "@/components/ResearchModelWizard";
import {
  fetchPlatformData,
  mapApiModel,
  mergeLiveModels,
  type ApiHealthcareModel,
  type DataStatus,
} from "@/lib/platform-api";
import type { ModelHealth, RegistryModel } from "@/lib/product-platform";

export function LiveModelsClient({
  fallbackModels,
  metrics,
}: {
  fallbackModels: RegistryModel[];
  metrics: string[][];
}) {
  const [models, setModels] = useState(fallbackModels);
  const [status, setStatus] = useState<DataStatus>("Local fallback");

  const loadModels = useCallback(async () => {
    const result = await fetchPlatformData<ApiHealthcareModel[]>("/api/models", []);
    setStatus(result.status);
    setModels(result.status === "Live backend" ? mergeLiveModels(result.data, fallbackModels) : fallbackModels);
  }, [fallbackModels]);

  useEffect(() => {
    void loadModels();
  }, [loadModels]);

  function handleCreated(model: ApiHealthcareModel) {
    setStatus("Live backend");
    setModels((current) => {
      const mapped = mapApiModel(model);
      return [mapped, ...current.filter((item) => item.slug !== mapped.slug)];
    });
  }

  return (
    <>
      <ResearchModelWizard onModelCreated={handleCreated} />

      <div className="mt-10 flex flex-wrap items-center gap-2">
        <Badge tone="blue">Model registry persistence</Badge>
        <LiveDataBadge status={status} />
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
        <div className="grid divide-y divide-white/10 md:grid-cols-2 md:divide-x md:divide-y-0 xl:grid-cols-6">
          {metrics.map(([label, value]) => (
            <div key={label} className="p-5">
              <p className="text-sm text-white/55">{label}</p>
              <p className="mt-3 text-3xl font-black">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-10 grid gap-5 lg:grid-cols-2">
        {models.map((model) => (
          <MotionCard key={model.slug}>
            <div className="flex flex-wrap gap-2">
              <Badge tone={toneForHealth(model.status)}>{model.status}</Badge>
              <Badge>{model.version}</Badge>
            </div>
            <h2 className="mt-4 text-3xl font-black">{model.name}</h2>
            <p className="mt-3 leading-7 text-white/68">{model.overview}</p>
            <dl className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035] text-sm text-white/70">
              <Row label="Evidence" value={model.evidence} />
              <Row label="Explainability" value={model.explainability} />
              <Row label="Privacy Strength" value={model.privacyStrength} />
              <Row label="Research Status" value={model.researchStatus} />
              <Row label="Quality Score" value={model.qualityScore} />
              <Row label="Last Updated" value={model.lastUpdated} />
            </dl>
            <Link
              href={`/models/${model.slug}`}
              className="mt-6 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
            >
              Open model
            </Link>
          </MotionCard>
        ))}
      </div>
    </>
  );
}

function toneForHealth(status: ModelHealth) {
  if (status === "Healthy") return "mint";
  if (status === "Monitoring") return "blue";
  if (status === "Experimental") return "amber";
  return "rose";
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 p-3 last:border-b-0">
      <dt className="text-white/50">{label}</dt>
      <dd className="text-right font-bold text-white">{value}</dd>
    </div>
  );
}
