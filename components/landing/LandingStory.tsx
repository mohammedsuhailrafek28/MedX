"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { LandingIcon, type LandingIconKind } from "@/components/landing/LandingIcon";
import { fadeUpVariants, motionTransition, staggerContainer, useReducedMotionSafe } from "@/lib/motion";

const HOW_IT_WORKS: Array<{ step: string; title: string; detail: string; icon: LandingIconKind }> = [
  {
    step: "01",
    title: "Detect",
    detail: "MedX agents inspect prescription context and surface medication-safety findings for the treating doctor.",
    icon: "detect",
  },
  {
    step: "02",
    title: "Review",
    detail: "Doctors and pharmacists remain in control of every clinically meaningful action, including every override.",
    icon: "review",
  },
  {
    step: "03",
    title: "Learn Locally",
    detail: "Each hospital turns its own reviews, holds, and near misses into structured local learning evidence.",
    icon: "learn",
  },
  {
    step: "04",
    title: "Verify",
    detail: "Sentinel evaluates every model update for trust and safety signals before it can influence the network.",
    icon: "verify",
  },
  {
    step: "05",
    title: "Federate",
    detail: "Trusted updates are aggregated through Flower — only the model update leaves the hospital boundary.",
    icon: "federate",
  },
  {
    step: "06",
    title: "Improve",
    detail: "Other hospitals benefit from the shared model update, never from another hospital's patient records.",
    icon: "improve",
  },
];

const SENTINEL_ACTIONS = [
  {
    label: "Accept",
    status: "Trusted",
    tone: "verified" as const,
    metric: "Full contribution",
    detail: "High-trust updates are aggregated in full for this round.",
  },
  {
    label: "Downweight",
    status: "Reduced influence",
    tone: "warning" as const,
    metric: "Guarded merge",
    detail: "Suspicious but usable updates contribute with a reduced effective weight.",
  },
  {
    label: "Quarantine",
    status: "Excluded",
    tone: "critical" as const,
    metric: "No propagation",
    detail: "Unsafe or anomalous updates are excluded before aggregation proceeds.",
  },
];

const PROOF_ITEMS: Array<{ title: string; detail: string; icon: LandingIconKind; href?: string }> = [
  { title: "Agent Trace", detail: "See the deterministic, event-by-event reasoning behind every review.", icon: "trace", href: "/agent-trace" },
  { title: "Human Override", detail: "Every clinical decision stays with a clinician, with a recorded reason.", icon: "override" },
  { title: "Evidence Lineage", detail: "Trace where local learning evidence came from, inside its hospital boundary.", icon: "lineage" },
  { title: "Federation Proof", detail: "Inspect real Flower rounds, participant accounting, and model versions.", icon: "federate", href: "/federation" },
  { title: "Sentinel Decisions", detail: "Understand why a contribution was accepted, downweighted, or quarantined.", icon: "sentinel", href: "/sentinel" },
  { title: "Replay", detail: "Saved, verified proof runs can be replayed and inspected on demand.", icon: "replay" },
];

function Beat({
  id,
  kicker,
  heading,
  lede,
  children,
}: {
  id?: string;
  kicker: string;
  heading: ReactNode;
  lede?: ReactNode;
  children?: ReactNode;
}) {
  const reduced = useReducedMotionSafe();

  return (
    <motion.section
      id={id}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-15%" }}
      variants={staggerContainer(reduced, 0.1)}
      className="mx-auto max-w-[1200px] scroll-mt-16 px-5 py-16 sm:px-10 sm:py-20"
    >
      <div className="mx-auto max-w-2xl text-center">
        <motion.p
          variants={fadeUpVariants(false)}
          transition={motionTransition(reduced, "base")}
          className="text-[13px] font-semibold uppercase tracking-[0.18em] text-clinical-teal"
        >
          {kicker}
        </motion.p>
        <motion.h2
          variants={fadeUpVariants(false)}
          transition={motionTransition(reduced, "slow")}
          className="mt-3 font-clinical text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-clinical-ink sm:text-[42px]"
        >
          {heading}
        </motion.h2>
        {lede && (
          <motion.p
            variants={fadeUpVariants(false)}
            transition={motionTransition(reduced, "slow")}
            className="mx-auto mt-4 max-w-xl text-base leading-7 text-clinical-muted"
          >
            {lede}
          </motion.p>
        )}
      </div>
      {children && (
        <motion.div variants={fadeUpVariants(false)} transition={motionTransition(reduced, "slow")} className="mt-10">
          {children}
        </motion.div>
      )}
    </motion.section>
  );
}

function NetworkStage({ title, subtitle, highlighted = false }: { title: string; subtitle: string; highlighted?: boolean }) {
  return (
    <div
      className={`rounded-[20px] border px-5 py-4 ${
        highlighted ? "border-white/25 bg-white/[0.12] shadow-[0_16px_40px_rgba(0,0,0,0.22)]" : "border-white/12 bg-white/[0.05]"
      }`}
    >
      <p className="font-clinical text-base font-semibold text-white">{title}</p>
      <p className="mt-1 text-sm text-white/62">{subtitle}</p>
    </div>
  );
}

function NetworkArrow() {
  return (
    <div aria-hidden="true" className="flex items-center justify-center py-0.5 text-white/45">
      &darr;
    </div>
  );
}

/**
 * Narrative body of the landing page, visually restyled to the teammate
 * reference landing's section rhythm (problem &rarr; how it works &rarr;
 * Sentinel &rarr; federation &rarr; proof &rarr; final CTA) per explicit
 * request. Content stays accurate to what MedX actually does &mdash; see
 * CLAUDE.md sections 5-11, 26.
 */
export function LandingStory() {
  const reduced = useReducedMotionSafe();

  return (
    <div className="bg-clinical-canvas">
      <Beat
        kicker="The problem"
        heading="Medication-safety knowledge stays inside hospital walls."
        lede="Each hospital sees different patients, risks, and near misses. MedX turns those isolated experiences into shared intelligence &mdash; while every patient record stays exactly where it is."
      />

      <section id="how-it-works" className="border-y border-clinical-border/70 bg-clinical-surface/70">
        <Beat kicker="How MedX Works" heading="From local care to shared intelligence.">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-10%" }}
            variants={staggerContainer(reduced, 0.1)}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {HOW_IT_WORKS.map((item) => (
              <motion.article
                key={item.step}
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "base")}
                className="landing-card-hover rounded-[22px] border border-clinical-border bg-clinical-surface p-6 shadow-clinicalCard"
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-clinicalMono text-xs font-semibold uppercase tracking-[0.2em] text-clinical-teal">
                    {item.step}
                  </span>
                  <span className="grid size-9 place-items-center rounded-[12px] bg-clinical-blue/10 text-clinical-blue">
                    <LandingIcon kind={item.icon} />
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-semibold tracking-[-0.02em] text-clinical-ink">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-clinical-muted">{item.detail}</p>
              </motion.article>
            ))}
          </motion.div>
        </Beat>
      </section>

      <section id="sentinel" className="mx-auto max-w-[1200px] px-5 py-16 sm:px-10 sm:py-20">
        <div className="rounded-[28px] border border-clinical-border bg-gradient-to-b from-clinical-surface to-clinical-frost p-6 shadow-clinicalRaised lg:p-9">
          <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <div className="space-y-5">
              <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-clinical-teal">Sentinel</p>
              <h2 className="font-clinical text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-clinical-ink sm:text-[38px]">
                Trust nothing blindly.
              </h2>
              <p className="max-w-md text-[15px] leading-7 text-clinical-muted">
                Every federated update passes through Sentinel&rsquo;s trust and safety evaluation before it can
                influence the shared model.
              </p>
              <div className="rounded-[16px] border border-clinical-border bg-clinical-surface p-5">
                <p className="text-sm font-semibold text-clinical-ink">Privacy protects the data.</p>
                <p className="mt-1 text-sm font-semibold text-clinical-blue">Sentinel protects the learning.</p>
              </div>
              <Link
                href="/sentinel"
                className="landing-secondary-cta inline-flex min-h-10 items-center gap-2 rounded-full border border-clinical-border bg-clinical-surface px-5 py-2 text-sm font-semibold text-clinical-ink transition hover:border-clinical-blue hover:text-clinical-blue"
              >
                Explore Sentinel
                <span aria-hidden="true" className="landing-cta-arrow">
                  &rarr;
                </span>
              </Link>
            </div>

            <div className="grid gap-3">
              {SENTINEL_ACTIONS.map((item) => {
                const toneClass =
                  item.tone === "verified"
                    ? { border: "border-clinical-verified/25", chip: "bg-clinical-verified/10 text-clinical-verified" }
                    : item.tone === "warning"
                      ? { border: "border-clinical-warning/25", chip: "bg-clinical-warning/10 text-clinical-warning" }
                      : { border: "border-clinical-critical/25", chip: "bg-clinical-critical/10 text-clinical-critical" };
                return (
                  <article
                    key={item.label}
                    className={`landing-card-hover rounded-[18px] border bg-clinical-surface p-5 shadow-clinicalCard ${toneClass.border}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-clinicalMono text-[11px] font-semibold uppercase tracking-[0.2em] text-clinical-muted">
                          {item.label}
                        </p>
                        <p className="mt-1.5 text-lg font-semibold text-clinical-ink">{item.status}</p>
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${toneClass.chip}`}>{item.metric}</span>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-clinical-muted">{item.detail}</p>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section id="federation" className="relative overflow-hidden bg-[linear-gradient(160deg,#0a1730_0%,#0c2244_100%)] text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 18% 15%, rgba(255,255,255,0.08), transparent 30%), radial-gradient(circle at 82% 25%, rgba(103,232,249,0.14), transparent 32%)",
          }}
        />
        <div className="relative mx-auto grid max-w-[1200px] gap-10 px-5 py-16 sm:px-10 sm:py-20 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.18em] text-white/60">Network</p>
            <h2 className="mt-3 font-clinical text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-white sm:text-[42px]">
              One hospital learns.
              <span className="block text-white/75">The network benefits.</span>
            </h2>
            <p className="mt-5 max-w-md text-[15px] leading-7 text-white/70">
              MedX coordinates local review, Sentinel verification, and Flower-based federated aggregation &mdash;
              patient records never leave the hospital that holds them.
            </p>
            <p className="mt-6 text-base font-semibold text-white">Zero patient records exchanged.</p>
          </div>

          <div className="landing-card-hover rounded-[24px] border border-white/12 bg-white/[0.06] p-6 backdrop-blur">
            <div className="grid gap-3">
              <NetworkStage title="Hospital A" subtitle="Local doctor &amp; pharmacist review" />
              <NetworkArrow />
              <NetworkStage title="Sentinel" subtitle="Trust and safety verification" highlighted />
              <NetworkArrow />
              <NetworkStage title="Federated Intelligence" subtitle="Flower-aggregated model update" />
              <NetworkArrow />
              <NetworkStage title="Hospital B" subtitle="Improved local model, same isolation" />
            </div>
            <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.1em] text-white/40">
              Illustrative overview &middot; see the live Federation Command Center for real experiment data
            </p>
          </div>
        </div>
      </section>

      <section id="proof" className="bg-clinical-surface/70">
        <Beat kicker="Proof" heading="Built to be inspected.">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-10%" }}
            variants={staggerContainer(reduced, 0.1)}
            className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {PROOF_ITEMS.map((item) => {
              const card = (
                <>
                  <span className="grid size-10 place-items-center rounded-[12px] bg-clinical-teal/10 text-clinical-teal">
                    <LandingIcon kind={item.icon} />
                  </span>
                  <h3 className="mt-6 text-lg font-semibold tracking-[-0.02em] text-clinical-ink">{item.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-clinical-muted">{item.detail}</p>
                </>
              );
              const cardClass =
                "landing-card-hover block rounded-[22px] border border-clinical-border bg-clinical-surface p-6 shadow-clinicalCard";
              return (
                <motion.div key={item.title} variants={fadeUpVariants(false)} transition={motionTransition(reduced, "base")}>
                  {item.href ? (
                    <Link href={item.href} className={cardClass}>
                      {card}
                    </Link>
                  ) : (
                    <div className={cardClass}>{card}</div>
                  )}
                </motion.div>
              );
            })}
          </motion.div>
        </Beat>
      </section>

      <section className="mx-auto max-w-4xl px-5 pb-16 pt-4 text-center sm:px-10 sm:pb-24">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-10%" }}
          variants={fadeUpVariants(false)}
          transition={motionTransition(reduced, "slow")}
        >
          <p className="text-[13px] font-semibold text-clinical-teal">Enter the prototype</p>
          <h2 className="mt-3 font-clinical text-[32px] font-semibold tracking-[-0.035em] text-clinical-ink sm:text-[40px]">
            See the network learn.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-7 text-clinical-muted">
            Enter as a seeded research identity and follow one prescription through doctor review, pharmacist safety,
            local learning, and cross-hospital evidence.
          </p>
          <div className="mt-8 flex flex-col items-center gap-3">
            <Link href="/access" className="landing-primary-cta clinical-button-primary px-7 py-3.5">
              Enter Secure Workspace Access
            </Link>
            <p className="text-[12px] font-medium text-clinical-muted">
              Seeded research access &middot; not production authentication
            </p>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
