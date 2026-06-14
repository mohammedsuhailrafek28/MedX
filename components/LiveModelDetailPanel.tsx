"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LiveDataBadge } from "@/components/LiveDataBadge";
import {
  fetchPlatformData,
  mapApiModel,
  type ApiHealthcareModel,
  type DataStatus,
} from "@/lib/platform-api";
import type { RegistryModel } from "@/lib/product-platform";

export function LiveModelDetailPanel({ slug, fallbackModel }: { slug: string; fallbackModel: RegistryModel }) {
  const [model, setModel] = useState(fallbackModel);
  const [status, setStatus] = useState<DataStatus>("Local fallback");

  useEffect(() => {
    let mounted = true;

    async function load() {
      const result = await fetchPlatformData<ApiHealthcareModel>(`/api/models/${slug}`, null as unknown as ApiHealthcareModel);
      if (!mounted) return;

      if (result.status === "Live backend" && result.data) {
        setModel(mapApiModel(result.data));
        setStatus("Live backend");
      } else {
        setModel(fallbackModel);
        setStatus("Local fallback");
      }
    }

    void load();
    return () => {
      mounted = false;
    };
  }, [fallbackModel, slug]);

  return (
    <section className="mt-8 rounded-lg border border-white/10 bg-white/[0.035] p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="blue">Registry source</Badge>
        <LiveDataBadge status={status} />
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <DetailCell label="Evidence" value={model.evidence} />
        <DetailCell label="Explainability" value={model.explainability} />
        <DetailCell label="Privacy" value={model.privacyStrength} />
        <DetailCell label="Monitoring" value={model.monitoringDemo.healthStatus} />
        <DetailCell label="Confidence" value={model.qualityScore} />
      </div>
    </section>
  );
}

function DetailCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-night/40 p-4">
      <p className="text-xs font-bold uppercase tracking-normal text-white/40">{label}</p>
      <p className="mt-2 text-sm font-black leading-5 text-white">{value}</p>
    </div>
  );
}
