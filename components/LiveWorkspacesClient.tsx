"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";
import { LiveDataBadge } from "@/components/LiveDataBadge";
import { MotionCard } from "@/components/MotionCard";
import {
  MEDX_API_BASE,
  buildWorkspacePayload,
  fetchPlatformData,
  mapApiWorkspace,
  mergeLiveWorkspaces,
  type ApiWorkspace,
  type DataStatus,
} from "@/lib/platform-api";
import type { Workspace } from "@/lib/product-platform";

export function LiveWorkspacesClient({ fallbackWorkspaces }: { fallbackWorkspaces: Workspace[] }) {
  const [workspaces, setWorkspaces] = useState(fallbackWorkspaces);
  const [status, setStatus] = useState<DataStatus>("Local fallback");
  const [form, setForm] = useState({
    name: "",
    organizationType: "Hospital Network",
    description: "",
    privacyStatus: "Patient data remains local",
  });
  const [createStatus, setCreateStatus] = useState("");

  useEffect(() => {
    let mounted = true;

    async function load() {
      const result = await fetchPlatformData<ApiWorkspace[]>("/api/workspaces", []);
      if (!mounted) return;
      setStatus(result.status);
      setWorkspaces(result.status === "Live backend" ? mergeLiveWorkspaces(result.data, fallbackWorkspaces) : fallbackWorkspaces);
    }

    void load();
    return () => {
      mounted = false;
    };
  }, [fallbackWorkspaces]);

  async function createWorkspace() {
    if (!form.name.trim() || !form.description.trim()) {
      setCreateStatus("Workspace name and description are required.");
      return;
    }

    const payload = buildWorkspacePayload(form);
    setCreateStatus("Creating workspace...");

    try {
      const response = await fetch(`${MEDX_API_BASE}/api/workspaces`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`API returned ${response.status}`);
      }

      const workspace = (await response.json()) as ApiWorkspace;
      const mapped = mapApiWorkspace(workspace);
      setStatus("Live backend");
      setWorkspaces((current) => [mapped, ...current.filter((item) => item.slug !== mapped.slug)]);
      setForm({
        name: "",
        organizationType: "Hospital Network",
        description: "",
        privacyStatus: "Patient data remains local",
      });
      setCreateStatus("Workspace created and persisted.");
    } catch {
      setCreateStatus("Backend unavailable. Local fallback data is still shown.");
    }
  }

  return (
    <section className="mt-10">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Badge tone="blue">Workspace persistence</Badge>
        <LiveDataBadge status={status} />
      </div>
      <div className="mb-8 rounded-lg border border-med-mint/25 bg-med-mint/10 p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Badge tone="mint">Create Workspace</Badge>
            <h2 className="mt-3 text-2xl font-black text-white">Register a demo collaboration workspace.</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-white/65">
              This creates a PostgreSQL workspace record and audit event when FastAPI is running. No auth or real
              hospital integration is added.
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <label className="grid gap-2 text-sm font-bold text-white/70">
            Workspace name
            <input
              value={form.name}
              onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
              className="min-h-11 rounded-lg border border-white/10 bg-night/60 px-3 text-white outline-none focus:border-med-mint"
              placeholder="Regional Imaging Review Workspace"
            />
          </label>
          <label className="grid gap-2 text-sm font-bold text-white/70">
            Organization type
            <select
              value={form.organizationType}
              onChange={(event) => setForm((current) => ({ ...current, organizationType: event.target.value }))}
              className="min-h-11 rounded-lg border border-white/10 bg-night/60 px-3 text-white outline-none focus:border-med-mint"
            >
              <option>Hospital Network</option>
              <option>Academic Research Lab</option>
              <option>Healthcare Startup</option>
              <option>Clinical Review Group</option>
            </select>
          </label>
          <label className="grid gap-2 text-sm font-bold text-white/70 lg:col-span-2">
            Description
            <textarea
              value={form.description}
              onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
              className="min-h-24 rounded-lg border border-white/10 bg-night/60 px-3 py-3 text-white outline-none focus:border-med-mint"
              placeholder="Describe the collaboration boundary, evidence goals, and review intent."
            />
          </label>
          <label className="grid gap-2 text-sm font-bold text-white/70">
            Privacy status
            <select
              value={form.privacyStatus}
              onChange={(event) => setForm((current) => ({ ...current, privacyStatus: event.target.value }))}
              className="min-h-11 rounded-lg border border-white/10 bg-night/60 px-3 text-white outline-none focus:border-med-mint"
            >
              <option>Patient data remains local</option>
              <option>Privacy-preserving collaboration</option>
              <option>Gap-tracked, not certified</option>
            </select>
          </label>
          <div className="flex flex-col justify-end gap-2">
            <button
              type="button"
              onClick={createWorkspace}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-med-mint px-5 text-sm font-black text-night"
            >
              Create Workspace
            </button>
            {createStatus && <p className="text-sm font-bold text-white/60">{createStatus}</p>}
          </div>
        </div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {workspaces.map((workspace) => (
          <MotionCard key={workspace.slug}>
            <div className="flex flex-wrap gap-2">
              <Badge tone={workspace.status === "Healthy" ? "mint" : workspace.status === "Experimental" ? "amber" : "blue"}>
                {workspace.status}
              </Badge>
              <Badge>{workspace.privacyStatus}</Badge>
            </div>
            <h2 className="mt-4 text-2xl font-black">{workspace.name}</h2>
            <p className="mt-3 leading-7 text-white/68">{workspace.description}</p>
            <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-white/[0.035]">
              <WorkspaceRow label="Members" value={String(workspace.members.length)} />
              <WorkspaceRow label="Models" value={String(workspace.models.length)} />
              <WorkspaceRow label="Collaborations" value={String(workspace.collaborations.length)} />
              <WorkspaceRow label="Evidence Reports" value={String(workspace.evidenceReports)} />
              <WorkspaceRow label="Timeline" value="Active" />
              <WorkspaceRow label="Readiness" value={workspace.readiness} />
            </div>
            <Link
              href={`/workspaces/${workspace.slug}`}
              className="mt-6 inline-flex rounded-lg bg-med-mint px-4 py-2 text-sm font-black text-night"
            >
              Open workspace
            </Link>
          </MotionCard>
        ))}
      </div>
    </section>
  );
}

function WorkspaceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-white/10 px-4 py-3 last:border-b-0">
      <span className="text-sm text-white/50">{label}</span>
      <span className="text-right text-sm font-black text-white">{value}</span>
    </div>
  );
}
