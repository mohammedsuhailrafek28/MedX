import { LiveModelsClient } from "@/components/LiveModelsClient";
import { ProductPageShell } from "@/components/ProductPageShell";
import { modelRegistryMetrics, models } from "@/lib/product-platform";

export default function ModelsPage() {
  return (
    <ProductPageShell>
      <p className="eyebrow">Model Registry</p>
      <h1 className="mt-3 max-w-4xl text-5xl font-black leading-tight tracking-normal text-white">
        A registry for healthcare AI models, evidence, privacy, and progress.
      </h1>
      <p className="mt-5 max-w-3xl text-lg leading-8 text-white/68">
        MedX presents models the way healthcare teams need to review them: quality, evidence, explainability,
        privacy strength, readiness, version, and progress.
      </p>

      <LiveModelsClient fallbackModels={models} metrics={modelRegistryMetrics} />
    </ProductPageShell>
  );
}
