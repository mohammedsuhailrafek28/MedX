import { Badge } from "@/components/Badge";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";

const nodes = [
  {
    name: "Apollo Chennai",
    role: "Hospital",
    contribution: "Local metrics + evidence",
    privacy: "Data local",
    className: "left-[4%] top-[12%]",
    tone: "mint" as const
  },
  {
    name: "Fortis Mumbai",
    role: "Hospital",
    contribution: "Evidence reports",
    privacy: "Data local",
    className: "right-[4%] top-[14%]",
    tone: "blue" as const
  },
  {
    name: "AIIMS Delhi",
    role: "Research Lab",
    contribution: "Research review",
    privacy: "Data local",
    className: "left-[7%] bottom-[12%]",
    tone: "amber" as const
  },
  {
    name: "Mayo Collaborative Lab",
    role: "Research Lab",
    contribution: "Model quality review",
    privacy: "Data local",
    className: "right-[7%] bottom-[12%]",
    tone: "neutral" as const
  },
  {
    name: "HealthAI Startup",
    role: "Startup Partner",
    contribution: "Explainability review",
    privacy: "No patient data",
    className: "left-1/2 top-[2%] -translate-x-1/2",
    tone: "rose" as const
  }
];

const globalModelPath = [
  "Institution",
  "Local update",
  "Privacy layer",
  "Global model",
  "Evidence report",
  "Human review"
];

const contributionSummary = [
  ["Most active institution", "Fortis Mumbai"],
  ["Latest evidence report", "Evidence Report #6"],
  ["Current shared model", "Pneumonia Detection v1.4"],
  ["Review status", "Human review required"]
];

const activityTimeline = [
  "Apollo contributed local metrics",
  "Fortis added evidence report",
  "AIIMS completed research review",
  "HealthAI added explainability review",
  "Shared model status updated"
];

export default function HospitalNetworkPage() {
  return (
    <ProductPageShell>
      <section className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-end">
        <div>
          <p className="eyebrow">Hospital Network</p>
          <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
            A live map of institutional collaboration.
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
            Hospitals, research labs, and startup partners contribute to shared AI progress without moving patient data.
          </p>
        </div>
        <MotionCard className="border-med-mint/25">
          <Badge tone="mint">Network principle</Badge>
          <h2 className="mt-4 text-3xl font-black text-white">Institutions collaborate. Patient data stays local.</h2>
          <p className="mt-4 text-sm leading-6 text-white/68">
            The collaboration layer carries model updates and evidence signals. It does not move raw patient records.
          </p>
        </MotionCard>
      </section>

      <section className="mt-12">
        <div className="surface relative min-h-[760px] overflow-hidden p-5 sm:p-8 lg:min-h-[620px]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_48%,rgba(112,224,202,0.16),transparent_20rem)]" />
          <svg
            className="pointer-events-none absolute inset-0 hidden h-full w-full lg:block"
            viewBox="0 0 1100 620"
            role="img"
            aria-label="Institutions sending model updates and evidence signals into MedX Collaboration Layer"
          >
            <path d="M210 135 C360 165 450 245 550 310" stroke="rgba(112,224,202,0.48)" strokeWidth="2" fill="none" />
            <path d="M880 145 C735 172 650 245 550 310" stroke="rgba(128,183,255,0.44)" strokeWidth="2" fill="none" />
            <path d="M250 500 C370 445 455 375 550 310" stroke="rgba(240,185,104,0.42)" strokeWidth="2" fill="none" />
            <path d="M850 500 C730 445 648 375 550 310" stroke="rgba(255,255,255,0.28)" strokeWidth="2" fill="none" />
            <path d="M550 92 C550 155 550 230 550 310" stroke="rgba(244,112,132,0.36)" strokeWidth="2" fill="none" />
            <circle cx="550" cy="310" r="86" fill="rgba(112,224,202,0.05)" stroke="rgba(112,224,202,0.20)" />
          </svg>

          <div className="relative z-10 grid gap-4 lg:block">
            <div className="mx-auto w-full max-w-[320px] rounded-3xl border border-med-mint/35 bg-night/92 p-6 text-center shadow-glow lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2">
              <Badge tone="mint">MedX Layer</Badge>
              <h2 className="mt-4 text-3xl font-black text-white">MedX Collaboration Layer</h2>
              <p className="mt-4 text-sm leading-6 text-white/68">
                Model updates and evidence signals become shared progress.
              </p>
              <div className="mt-5 rounded-2xl border border-med-blue/25 bg-med-blue/10 p-4">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-med-blue">Not patient data</p>
              </div>
            </div>

            {nodes.map((node) => (
              <div
                key={node.name}
                className={`rounded-3xl border border-white/10 bg-panelSoft/95 p-5 shadow-card lg:absolute lg:w-[230px] ${node.className}`}
              >
                <div className="flex flex-wrap gap-2">
                  <Badge tone={node.tone}>{node.role}</Badge>
                  <Badge>{node.privacy}</Badge>
                </div>
                <h3 className="mt-4 text-2xl font-black text-white">{node.name}</h3>
                <p className="mt-3 text-sm leading-6 text-white/65">{node.contribution}</p>
                <p className="mt-4 rounded-2xl border border-med-mint/20 bg-med-mint/10 p-3 text-xs font-bold text-med-mint">
                  Sends model updates / evidence signals
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mt-14">
        <p className="eyebrow">Global Model Path</p>
        <div className="mt-6 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {globalModelPath.map((step, index) => (
            <MotionCard key={step} className="min-h-36">
              <Badge tone={index < 2 ? "blue" : index < 4 ? "mint" : "amber"}>Step {index + 1}</Badge>
              <p className="mt-4 text-xl font-black leading-7 text-white">{step}</p>
            </MotionCard>
          ))}
        </div>
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <MotionCard>
          <p className="eyebrow">Contribution Summary</p>
          <h2 className="mt-3 text-3xl font-black text-white">The network has a current state.</h2>
          <div className="mt-6 grid gap-3">
            {contributionSummary.map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-sm text-white/55">{label}</p>
                <p className="text-right text-sm font-black text-white">{value}</p>
              </div>
            ))}
          </div>
        </MotionCard>

        <MotionCard>
          <p className="eyebrow">Activity Timeline</p>
          <h2 className="mt-3 text-3xl font-black text-white">Collaboration is active, not static.</h2>
          <div className="mt-6 grid gap-4">
            {activityTimeline.map((event, index) => (
              <div key={event} className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-bold text-white">{event}</p>
              </div>
            ))}
          </div>
        </MotionCard>
      </section>
    </ProductPageShell>
  );
}
