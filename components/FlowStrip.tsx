import { Badge } from "@/components/Badge";

export function FlowStrip({
  steps,
  tone = "mint"
}: {
  steps: [string, string, string];
  tone?: "mint" | "blue" | "amber";
}) {
  const badgeTone = tone === "blue" ? "blue" : tone === "amber" ? "amber" : "mint";

  return (
    <div className="mt-5 grid gap-3 rounded-lg border border-white/10 bg-white/[0.035] p-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-center">
      {steps.map((step, index) => (
        <div key={step} className="contents">
          <div className="rounded-lg border border-white/10 bg-night/35 p-3">
            <Badge tone={badgeTone}>{index === 0 ? "Input" : index === 1 ? "Processing" : "Output"}</Badge>
            <p className="mt-2 text-sm font-black text-white">{step}</p>
          </div>
          {index < steps.length - 1 && <div className="hidden text-center text-white/35 sm:block">→</div>}
        </div>
      ))}
    </div>
  );
}
