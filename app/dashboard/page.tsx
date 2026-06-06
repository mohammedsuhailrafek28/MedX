import { Badge } from "@/components/Badge";
import { Card } from "@/components/Card";
import { MotionCard } from "@/components/MotionCard";
import { PageHeader } from "@/components/PageHeader";
import { roleViews } from "@/lib/data";
import { loadFedMedEvidence } from "@/lib/fedmed-artifacts";

export default function DashboardPage() {
  const evidence = loadFedMedEvidence();
  const summaryCards = [
    ["FedMed completion", evidence.executiveSummary.benchmarkCompletion, "Completed benchmark runs from imported CSV."],
    ["Tests passed", evidence.executiveSummary.testsPassed, "No failed benchmark rows in the imported run."],
    ["Dataset", evidence.executiveSummary.dataset, "ChestMNIST benchmark evidence; not synthetic."],
    ["DP epsilon", evidence.executiveSummary.dpEpsilon, "Available for FedProx + DP research run."],
    ["Strongest limitation", "Threshold/F1", evidence.executiveSummary.strongestLimitation],
    ["Readiness", "Research-only", evidence.executiveSummary.readinessStatus]
  ];

  return (
    <>
      <PageHeader
        eyebrow="Role-aware dashboard"
        title="Mission Control for the MedX product layer."
        description="A dark professional dashboard shell for admins, hospitals, and researchers working around FedMed research evidence."
        badge="Not clinical diagnostic software"
      />
      <div className="mb-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {summaryCards.map(([label, value, detail]) => (
          <MotionCard key={label}>
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-3 text-3xl font-black text-white">{value}</p>
            <p className="mt-3 text-sm leading-6 text-white/65">{detail}</p>
          </MotionCard>
        ))}
      </div>
      <div className="grid gap-5 xl:grid-cols-3">
        {Object.entries(roleViews).map(([role, items]) => (
          <MotionCard key={role}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-2xl font-black capitalize">{role}</h2>
              <Badge tone={role === "admin" ? "mint" : role === "hospital" ? "blue" : "amber"}>{role}</Badge>
            </div>
            <ul className="space-y-3 text-sm leading-6 text-white/70">
              {items.map((item) => (
                <li key={item} className="rounded-lg border border-white/10 bg-white/5 p-3">
                  {item}
                </li>
              ))}
            </ul>
          </MotionCard>
        ))}
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="text-2xl font-black">Evidence-first workflow</h2>
          <p className="mt-3 leading-7 text-white/70">
            MedX should make metrics, artifact sources, and limitations visible before any operational claim is made.
          </p>
        </Card>
        <Card>
          <h2 className="text-2xl font-black">FedMed remains separate</h2>
          <p className="mt-3 leading-7 text-white/70">
            Dashboard surfaces read exported research artifacts. Training and benchmark execution stay in FedMed.
          </p>
        </Card>
      </div>
    </>
  );
}
