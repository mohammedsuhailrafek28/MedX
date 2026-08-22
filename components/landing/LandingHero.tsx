"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "framer-motion";
import { fadeUpVariants, motionTransition, staggerContainer, useReducedMotionSafe } from "@/lib/motion";

const NAV_LINKS = [
  { label: "How it works", href: "#how-it-works" },
  { label: "Sentinel", href: "#sentinel" },
  { label: "Federation", href: "#federation" },
  { label: "Proof", href: "#proof" },
];

/**
 * Cinematic dark hero: the landing page's opening beat ("Medicine learns.
 * Patients stay private."). Visual direction adapted from the teammate
 * reference landing (vasunthra-07/medxmedx) per explicit request — dark
 * navy/blue/cyan hero band, restrained motion, our real ASCII-cross asset
 * and product copy. See CLAUDE.md sections 5-6, 14-15. Feeds into
 * `LandingStory`, which carries the rest of the narrative (also restyled
 * to the same visual family) into the Secure Workspace Access CTA.
 */
export function LandingHero() {
  const reduced = useReducedMotionSafe();
  // `reduced` is unknown during SSR (always resolves false there) and can
  // resolve true on the client's first paint, so `initial`/`variants` must
  // stay constant across both — only `transition` (duration/stagger) may
  // branch on it — or hydration mismatches. See HandNetworkVisual.tsx.

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060f20]/85 backdrop-blur-xl">
        <nav
          aria-label="MedX"
          className="mx-auto flex h-[70px] max-w-[1400px] flex-wrap items-center justify-between gap-4 px-5 sm:px-10 lg:px-14"
        >
          <Link href="/" className="inline-flex items-center gap-2.5 font-clinical text-[15px] font-semibold tracking-[-0.015em] text-white">
            <span className="grid size-8 place-items-center rounded-[10px] border border-white/15 bg-white/[0.06] text-sm text-clinicalDark-teal">
              M
            </span>
            MedX Clinical Intelligence
          </Link>
          <div className="hidden items-center gap-7 font-clinical text-sm text-white/65 md:flex">
            {NAV_LINKS.map((link) => (
              <a key={link.href} href={link.href} className="transition hover:text-white">
                {link.label}
              </a>
            ))}
          </div>
          <Link
            href="/access"
            className="landing-primary-cta rounded-[12px] border border-clinicalDark-blue bg-clinicalDark-blue px-3.5 py-1.5 font-semibold text-white transition hover:bg-[#3b76f0]"
          >
            Enter Environment
          </Link>
        </nav>
      </header>

      <section id="overview" className="relative overflow-hidden bg-[linear-gradient(135deg,#060c1c_0%,#0a1730_46%,#071f24_100%)] text-white">
        <div aria-hidden="true" className="landing-grid-dark pointer-events-none absolute inset-0 opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 16% 8%, rgba(37,99,235,0.20), transparent 42rem), radial-gradient(circle at 84% 12%, rgba(13,148,136,0.20), transparent 40rem)",
          }}
        />

        <div className="relative mx-auto flex max-w-[1400px] flex-col px-5 sm:px-10 lg:px-14">
          <div className="grid flex-1 items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-28">
            <motion.div initial="hidden" animate="visible" variants={staggerContainer(reduced, 0.1)}>
              <motion.p
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "base")}
                className="text-[13px] font-semibold leading-5 text-clinicalDark-teal"
                style={{ letterSpacing: "-0.01em" }}
              >
                Research prototype &middot; federated medication safety
              </motion.p>
              <motion.h1
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "slow")}
                className="mt-5 font-clinical text-[44px] font-semibold leading-[0.98] tracking-[-0.05em] text-white sm:text-[64px] xl:text-[80px]"
              >
                Medicine learns.
                <br />
                Patients stay private.
              </motion.h1>
              <motion.p
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "slow")}
                className="mt-7 max-w-[36rem] font-clinical text-[17px] leading-8 text-white/72"
              >
                MedX lets hospitals learn from each other&rsquo;s medication-safety experience without moving a single
                patient record. Clinicians stay in control at every step.
              </motion.p>
              <motion.div
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "slow")}
                className="mt-9 flex flex-wrap items-center gap-4"
              >
                <Link
                  href="/access"
                  className="landing-primary-cta group inline-flex min-h-11 items-center gap-2 rounded-[13px] border border-clinicalDark-blue bg-clinicalDark-blue px-6 py-3 text-[14px] font-semibold text-white shadow-[0_18px_36px_rgba(37,99,235,0.28)] transition hover:bg-[#3b76f0]"
                >
                  Experience the MedX Network
                  <span aria-hidden="true" className="landing-cta-arrow">
                    &rarr;
                  </span>
                </Link>
                <a
                  href="#how-it-works"
                  className="landing-secondary-cta inline-flex min-h-11 items-center gap-2 rounded-[13px] border border-white/15 bg-white/[0.03] px-5 py-3 text-[14px] font-semibold text-white/85 transition hover:border-white/30 hover:bg-white/[0.06]"
                >
                  Explore how it works
                  <span aria-hidden="true" className="landing-cta-arrow">
                    &rarr;
                  </span>
                </a>
              </motion.div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.92, rotateY: 10 }}
              animate={{ opacity: 1, scale: 1, rotateY: 0 }}
              transition={motionTransition(reduced, "slow")}
              style={{ perspective: 1200 }}
              className="relative flex flex-col items-center justify-center gap-5 py-6 lg:py-0"
            >
              <div className="relative flex items-center justify-center">
                <div aria-hidden="true" className="landing-hero-glow pointer-events-none absolute inset-[6%] -z-10 rounded-full" />
                <Image
                  src="/medx-ascii-cross-dark.png"
                  alt="Abstract pixel-mosaic medical cross with an embedded circuit pattern, representing MedX's federated clinical intelligence network"
                  width={1074}
                  height={1123}
                  priority
                  sizes="(min-width: 1024px) 44vw, (min-width: 640px) 60vw, 82vw"
                  className="h-auto w-[82%] max-w-[27rem] drop-shadow-[0_28px_80px_rgba(6,15,32,0.55)] sm:max-w-[32rem] lg:w-full lg:max-w-[36rem]"
                />
              </div>
              <p className="whitespace-nowrap text-[12px] font-medium text-white/50">
                Federated &middot; clinical &middot; compute
              </p>
            </motion.div>
          </div>
        </div>
      </section>
    </>
  );
}
