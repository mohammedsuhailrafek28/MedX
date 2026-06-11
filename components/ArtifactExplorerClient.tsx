"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { filterArtifacts } from "@/lib/artifact-filters";
import type { ImportedReport } from "@/lib/fedmed-artifacts";

export function ArtifactExplorerClient({ artifacts }: { artifacts: ImportedReport[] }) {
  const [query, setQuery] = useState("");
  const [artifactType, setArtifactType] = useState("all");
  const [claimStatus, setClaimStatus] = useState("all");
  const [availability, setAvailability] = useState<"all" | "available" | "missing">("all");

  const artifactTypes = useMemo(() => ["all", ...Array.from(new Set(artifacts.map((artifact) => artifact.artifactType)))], [artifacts]);
  const filtered = filterArtifacts(artifacts, { query, artifactType, claimStatus, availability });

  return (
    <div>
      <div className="surface-soft mb-6 grid gap-4 p-4 sm:p-5 lg:grid-cols-[1fr_220px_220px_180px]">
        <label className="grid gap-2 text-sm font-bold text-white/70">
          Search evidence
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try: threshold, HIPAA, ROC-AUC"
            className="min-h-12 rounded-lg border border-white/10 bg-night/70 px-4 py-3 text-white outline-none transition focus:border-med-mint"
          />
        </label>
        <FilterSelect label="Artifact type" value={artifactType} onChange={setArtifactType} options={artifactTypes} />
        <FilterSelect label="Claim status" value={claimStatus} onChange={setClaimStatus} options={["all", "research", "unavailable"]} />
        <FilterSelect label="Availability" value={availability} onChange={(value) => setAvailability(value as "all" | "available" | "missing")} options={["all", "available", "missing"]} />
      </div>

      <div className="mb-6 rounded-lg border border-med-mint/25 bg-med-mint/10 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge tone="mint">Evidence processing</Badge>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-white/68">
              Turn imported or uploaded artifacts into deterministic evidence reviews and action plans.
            </p>
          </div>
          <Link href="/evidence/analyze" className="inline-flex min-h-11 items-center rounded-lg bg-med-mint px-4 text-sm font-black text-night">
            Analyze Evidence Artifact
          </Link>
        </div>
      </div>

      {filtered.length ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((artifact) => (
            <MotionCard key={artifact.key}>
              <div className="mb-4 flex flex-wrap gap-2">
                {chipsForArtifact(artifact).map((chip) => (
                  <Badge key={chip}>{chip}</Badge>
                ))}
              </div>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-black leading-tight">{artifact.title}</h2>
                  <p className="mt-2 text-sm text-white/50">{artifact.artifactType}</p>
                </div>
                <Badge tone={artifact.available ? "mint" : "rose"}>{artifact.available ? "Imported" : "Missing"}</Badge>
              </div>
              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <MetaRow label="Source" value="FedMed" />
                <MetaRow label="Availability" value={artifact.available ? "Imported" : "Missing"} />
                <MetaRow label="Claim status" value={artifact.available ? "Research only" : "Unavailable"} />
                <MetaRow label="File" value={artifact.filename} />
              </dl>
              <p className="mt-5 line-clamp-3 text-sm leading-6 text-white/68">{artifact.excerpt}</p>
              <Link
                href={`/dashboard/artifacts/${artifact.slug}`}
                className="mt-5 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
              >
                Open Artifact
              </Link>
            </MotionCard>
          ))}
        </div>
      ) : (
        <div className="surface-soft grid min-h-72 place-items-center p-8 text-center">
          <div>
            <Badge tone="amber">No matching evidence</Badge>
            <h2 className="mt-4 text-3xl font-black">No artifacts match those filters.</h2>
            <p className="mt-3 max-w-xl text-white/65">
              MedX does not fabricate missing evidence. Clear or broaden the filters to review imported FedMed artifacts.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

function chipsForArtifact(artifact: ImportedReport) {
  const text = `${artifact.title} ${artifact.artifactType}`.toLowerCase();
  const chips: string[] = [];

  if (text.includes("benchmark")) chips.push("Benchmark");
  if (text.includes("metric")) chips.push("Metric analysis");
  if (text.includes("calibration") || text.includes("threshold")) chips.push("Threshold analysis");
  if (text.includes("gap") || text.includes("readiness")) chips.push("Gap analysis");

  return chips.length ? chips : ["Evidence report"];
}

function MetaRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 p-3">
      <dt className="text-xs font-bold uppercase tracking-[0.16em] text-white/40">{label}</dt>
      <dd className="mt-1 truncate font-bold text-white/82">{value}</dd>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="grid gap-2 text-sm font-bold text-white/70">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 rounded-lg border border-white/10 bg-night/70 px-4 py-3 text-white outline-none transition focus:border-med-mint"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option === "all" ? "All" : option}
          </option>
        ))}
      </select>
    </label>
  );
}
