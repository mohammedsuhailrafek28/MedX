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

      {filtered.length ? (
        <div className="grid gap-5 lg:grid-cols-2">
          {filtered.map((artifact) => (
            <MotionCard key={artifact.key}>
              <div className="mb-4 flex flex-wrap items-center gap-3">
                <Badge tone={artifact.available ? "mint" : "rose"}>{artifact.available ? "Imported" : "Missing"}</Badge>
                <Badge>{artifact.filename}</Badge>
              </div>
              <h2 className="text-2xl font-black">{artifact.title}</h2>
              <p className="mt-4 leading-7 text-white/70">{artifact.excerpt}</p>
              <p className="mt-4 rounded-lg border border-med-amber/20 bg-med-amber/10 p-4 text-sm leading-6 text-med-amber">
                Research artifact only. Not clinical validation, diagnostic software, or compliance certification.
              </p>
              <Link
                href={`/dashboard/artifacts/${artifact.slug}`}
                className="mt-5 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
              >
                Open artifact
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
