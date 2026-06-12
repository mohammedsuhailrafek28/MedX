"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge } from "@/components/Badge";

const demoSteps = [
  { key: "model", label: "Create Research Model", href: "/models" },
  { key: "governance", label: "Governance Review", href: "/models/pneumonia-detection-v1-5" },
  { key: "plan", label: "Generate Action Plan", href: "/models/pneumonia-detection-v1-5" },
  { key: "workspace", label: "Inject Workspace Disruption", href: "/workspaces/apollo" },
  { key: "evidence", label: "Analyze Evidence Artifact", href: "/evidence/analyze" },
  { key: "history", label: "View Evidence History", href: "/evidence/history" }
];

export function QuickDemoPanel() {
  const [completed, setCompleted] = useState<string[]>([]);

  useEffect(() => {
    const stored = window.localStorage.getItem("medx-demo-completed");
    if (stored) setCompleted(JSON.parse(stored));
  }, []);

  function toggle(key: string) {
    const next = completed.includes(key) ? completed.filter((item) => item !== key) : [...completed, key];
    setCompleted(next);
    window.localStorage.setItem("medx-demo-completed", JSON.stringify(next));
  }

  return (
    <aside className="rounded-lg border border-med-mint/25 bg-med-mint/10 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Badge tone="mint">Quick Demo</Badge>
        <Badge tone="neutral">{completed.length}/{demoSteps.length}</Badge>
      </div>
      <p className="mt-4 text-2xl font-black text-white">Two-minute judge path</p>
      <div className="mt-5 grid gap-2">
        {demoSteps.map((step, index) => {
          const done = completed.includes(step.key);
          return (
            <div key={step.key} className="flex items-center gap-3 rounded-lg border border-white/10 bg-night/35 p-3">
              <button
                type="button"
                onClick={() => toggle(step.key)}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-md text-xs font-black ${
                  done ? "bg-med-mint text-night" : "border border-white/15 text-white/45"
                }`}
                aria-label={`Mark ${step.label}`}
              >
                {done ? "✓" : index + 1}
              </button>
              <Link href={step.href} className="text-sm font-black leading-5 text-white hover:text-med-mint">
                {step.label}
              </Link>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
