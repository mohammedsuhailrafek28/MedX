import { ApiStatusIndicator } from "@/components/ApiStatusIndicator";
import { Badge } from "@/components/Badge";
import { HospitalNetworkMap } from "@/components/HospitalNetworkMap";
import { MotionCard } from "@/components/MotionCard";
import { ProductPageShell } from "@/components/ProductPageShell";
import { medxApi, withApiFallback, type ApiNetworkSurface } from "@/lib/api";
import { networkMetrics, networkTimeline } from "@/lib/product-platform";

const fallbackNetwork: ApiNetworkSurface = {
  metrics: networkMetrics.map(([label, value]) => ({ label, value })),
  timeline: networkTimeline,
  globalModel: {
    status: "Healthy",
    evidence: "Available",
    privacy: "High",
    explainability: "Enabled",
    readiness: "Research Foundation"
  }
};

export default async function HospitalNetworkPage() {
  const networkResult = await withApiFallback(() => medxApi.collaborationsNetwork(), fallbackNetwork);
  const network = networkResult.data;

  return (
    <ProductPageShell>
      <p className="eyebrow">Hospital Network</p>
      <h1 className="mt-3 max-w-5xl text-5xl font-black leading-tight tracking-normal text-white">
        Hospitals collaborating on AI without sharing patient data.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        A visual model of how MedX turns separate institutions into shared progress: partner hospitals, privacy-aware
        collaboration, evidence reports, and a research-ready global model.
      </p>
      <div className="mt-5">
        <ApiStatusIndicator status={networkResult.status} error={networkResult.error?.message ?? null} />
      </div>

      <div className="mt-10">
        <HospitalNetworkMap />
      </div>

      <section className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-6">
        {network.metrics.map(({ label, value }) => (
          <MotionCard key={label}>
            <p className="text-sm text-white/55">{label}</p>
            <p className="mt-3 text-3xl font-black">{value}</p>
          </MotionCard>
        ))}
      </section>

      <section className="mt-14 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <MotionCard>
          <Badge tone="mint">Global Model Card</Badge>
          <h2 className="mt-4 text-4xl font-black">Global Healthcare Model</h2>
          <dl className="mt-6 grid gap-3 text-sm text-white/72">
            <Row label="Status" value={network.globalModel.status} />
            <Row label="Evidence" value={network.globalModel.evidence} />
            <Row label="Privacy" value={network.globalModel.privacy} />
            <Row label="Explainability" value={network.globalModel.explainability} />
            <Row label="Readiness" value={network.globalModel.readiness} />
          </dl>
        </MotionCard>
        <div>
          <p className="eyebrow">Timeline</p>
          <div className="mt-5 grid gap-4">
            {network.timeline.map((event, index) => (
              <div key={event} className="surface-soft flex items-center gap-4 p-5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-med-mint text-sm font-black text-night">
                  {index + 1}
                </span>
                <p className="font-bold text-white">{event}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </ProductPageShell>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-lg border border-white/10 bg-white/5 p-3">
      <dt className="text-white/50">{label}</dt>
      <dd className="text-right font-bold text-white">{value}</dd>
    </div>
  );
}
