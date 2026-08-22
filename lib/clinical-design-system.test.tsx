import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { PrototypeDisclaimer } from "@/components/clinical/PrototypeDisclaimer";
import { TechnicalProofDisclosure } from "@/components/clinical/TechnicalProofDisclosure";
import { ClinicalSummaryCard } from "@/components/clinical/ClinicalSummaryCard";
import { ProductTopBar } from "@/components/clinical/ProductTopBar";

test("PrototypeDisclaimer states the required boundary copy and has no dismiss control", () => {
  const markup = renderToStaticMarkup(<PrototypeDisclaimer />);
  assert.match(markup, /Research Prototype/i);
  assert.match(markup, /Not for Clinical Use/i);
  assert.match(markup, /not a certified medical device/i);
  assert.match(markup, /must not be used for diagnosis, treatment, prescribing/i);
  assert.doesNotMatch(markup, /dismiss|close|aria-label="Close"/i);
});

test("TechnicalProofDisclosure hides raw data behind a closed <details> by default", () => {
  const markup = renderToStaticMarkup(
    <TechnicalProofDisclosure label="View technical proof" data={{ run_id: "run_rx_12_abc", alert_type: "warfarin_nsaid_bleeding_risk" }} />
  );
  assert.match(markup, /View technical proof/);
  assert.match(markup, /run_rx_12_abc/);
  assert.doesNotMatch(markup, /<details[^>]*\sopen(\s|>)/);
});

test("ClinicalSummaryCard pairs severity color with a readable text label, never color alone", () => {
  const markup = renderToStaticMarkup(
    <ClinicalSummaryCard
      severity="critical"
      heading="Meera Krishnan, 68"
      whatHappened={<p>Proposed medication: Ibuprofen</p>}
      whyItMatters={<p>Ibuprofen may increase bleeding risk while taking warfarin.</p>}
    />
  );
  assert.match(markup, /HIGH PRIORITY/);
  assert.match(markup, /border-clinical-critical/);
  assert.match(markup, /Why MedX flagged this/i);
});

test("ProductTopBar surfaces hospital, role, user, and current task without the full stage rail", () => {
  const markup = renderToStaticMarkup(
    <ProductTopBar
      hospitalCode="MEDX-CHN-001"
      hospitalName="MedX Apollo Clinical Sandbox"
      role="Doctor"
      userName="Dr. Anika Rao"
      currentTask="Reviewing medication safety findings"
      steps={[
        { label: "Doctor Review", status: "current" },
        { label: "Pharmacy", status: "upcoming" },
      ]}
    />
  );
  assert.match(markup, /MEDX-CHN-001/);
  assert.match(markup, /Dr\. Anika Rao/);
  assert.match(markup, /Reviewing medication safety findings/);
  assert.match(markup, /Doctor Review/);
});
