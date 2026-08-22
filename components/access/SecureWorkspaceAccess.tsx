"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  createClinicalApi,
  type PrototypeAccessHospital,
  type PrototypeAccessResponse,
  type PrototypeAccessUser,
} from "@/lib/clinical-api";
import {
  STAGE8_PROGRESS_KEY,
  STAGE8_SESSION_KEY,
  destinationForUser,
  formatRole,
  roleDestinationLabel,
  workspaceHrefForDestination,
  type PrototypeAccessSession,
} from "@/lib/stage8-demo";
import { fadeUpVariants, motionTransition, staggerContainer, useReducedMotionSafe } from "@/lib/motion";

const ROLE_BADGE: Record<PrototypeAccessUser["role"], { letter: string; className: string }> = {
  DOCTOR: { letter: "D", className: "bg-clinical-blue/10 text-clinical-blue border-clinical-blue/30" },
  PHARMACIST: { letter: "P", className: "bg-clinical-teal/10 text-clinical-teal border-clinical-teal/30" },
  HOSPITAL_ADMIN: { letter: "H", className: "bg-clinical-navy/10 text-clinical-navy border-clinical-navy/30" },
  FEDERATION_ADMIN: { letter: "F", className: "bg-clinical-navy/10 text-clinical-navy border-clinical-navy/30" },
};

/**
 * Hospital -> seeded research identity -> workspace access flow. Replaces
 * the marketing landing page's role-selection feel with a believable,
 * clearly-labeled seeded-access product surface (CLAUDE.md section 8),
 * while reusing the exact prototype-access session mechanism the guided
 * demo (`components/demo/GuidedCrossHospitalDemo.tsx`) already reads from
 * `sessionStorage`. This does not implement or replace real authentication.
 */
export function SecureWorkspaceAccess() {
  const router = useRouter();
  const reduced = useReducedMotionSafe();
  const clinicalApi = useMemo(() => createClinicalApi(), []);

  const [access, setAccess] = useState<PrototypeAccessResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedHospitalCode, setSelectedHospitalCode] = useState<string | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

  async function loadAccess() {
    setLoading(true);
    setError(null);
    try {
      const response = await clinicalApi.prototypeAccess();
      setAccess(response);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Prototype access failed to load.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAccess();
    // Bootstrap is intentionally explicit on entry to this page only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedHospital = access?.hospitals.find((hospital) => hospital.code === selectedHospitalCode) ?? null;
  const selectedUser = selectedHospital?.users.find((user) => user.id === selectedUserId) ?? null;
  const selectedDestination = selectedUser ? destinationForUser(selectedUser) : null;

  function selectHospital(hospital: PrototypeAccessHospital) {
    setSelectedHospitalCode(hospital.code);
    setSelectedUserId(null);
  }

  function selectIdentity(user: PrototypeAccessUser) {
    setSelectedUserId(user.id);
  }

  function enterWorkspace() {
    if (!selectedHospital || !selectedUser || !selectedDestination) return;
    const session: PrototypeAccessSession = {
      hospitalId: selectedHospital.id,
      hospitalCode: selectedHospital.code,
      hospitalName: selectedHospital.name,
      userId: selectedUser.id,
      userName: selectedUser.name,
      userEmail: selectedUser.email,
      role: selectedUser.role,
      destination: selectedDestination,
    };
    window.sessionStorage.setItem(STAGE8_SESSION_KEY, JSON.stringify(session));
    window.sessionStorage.removeItem(STAGE8_PROGRESS_KEY);
    router.push(workspaceHrefForDestination(selectedDestination));
  }

  return (
    <main className="min-h-screen bg-clinical-canvas font-clinical text-clinical-ink">
      <div className="mx-auto max-w-[1040px] px-5 py-12 sm:px-10 sm:py-16">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-clinical-muted transition hover:text-clinical-ink">
            <span aria-hidden="true">&larr;</span> MedX Clinical Intelligence
          </Link>
          <span className="font-clinicalMono text-[11px] uppercase tracking-[0.14em] text-clinical-muted">
            Seeded research access
          </span>
        </div>

        <div className="mx-auto mt-10 max-w-2xl text-center">
          <h1 className="type-page-title">
            Secure Workspace Access
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-[16px] leading-7 text-clinical-muted">
            Select a hospital, then a seeded research identity, to enter its isolated MedX workspace. This is a
            prototype access mechanism &mdash; production authentication is not implemented.
          </p>
        </div>

        {loading && (
          <div className="clinical-surface mt-10 p-8 text-center text-sm text-clinical-muted">Loading hospitals&hellip;</div>
        )}

        {!loading && error && (
          <div className="clinical-surface clinical-risk-bar border-clinical-critical mt-10 p-6 text-center">
            <p className="font-semibold text-clinical-ink">Prototype access failed to load</p>
            <p className="mt-2 text-sm text-clinical-muted">{error}</p>
            <button
              type="button"
              onClick={() => void loadAccess()}
              className="mt-5 rounded border border-clinical-navy bg-clinical-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-clinical-blue"
            >
              Retry
            </button>
          </div>
        )}

        {!loading && !error && access && (
          <>
            <section className="mt-10">
              <h2 className="text-[13px] font-semibold text-clinical-muted">
                Step 1 &middot; Select hospital
              </h2>
              <motion.div
                initial="hidden"
                animate="visible"
                variants={staggerContainer(reduced, 0.08)}
                role="radiogroup"
                aria-label="Select hospital"
                className="mt-3 grid gap-3 sm:grid-cols-3"
              >
                {access.hospitals.map((hospital) => {
                  const selected = hospital.code === selectedHospitalCode;
                  return (
                    <motion.button
                      key={hospital.code}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => selectHospital(hospital)}
                      variants={fadeUpVariants(false)}
                      transition={motionTransition(reduced, "fast")}
                    className={`rounded-[18px] p-5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue ${
                        selected ? "border border-clinical-blue bg-clinical-blue/5 shadow-clinicalCard" : "border border-clinical-border bg-clinical-surface hover:border-clinical-blue/40"
                      }`}
                    >
                      <p className="font-clinicalMono text-xs text-clinical-teal">{hospital.code}</p>
                      <p className="mt-1.5 text-sm font-semibold leading-5 text-clinical-ink">{hospital.name}</p>
                      <p className="mt-1 text-xs text-clinical-muted">
                        {hospital.region} &middot; {hospital.users.length} seeded identities
                      </p>
                    </motion.button>
                  );
                })}
              </motion.div>
            </section>

            {selectedHospital && (
              <motion.section
                initial="hidden"
                animate="visible"
                variants={fadeUpVariants(false)}
                transition={motionTransition(reduced, "base")}
                className="mt-10"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[13px] font-semibold text-clinical-muted">
                    Step 2 &middot; Select seeded research identity
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedHospitalCode(null);
                      setSelectedUserId(null);
                    }}
                    className="text-xs font-semibold text-clinical-blue hover:underline"
                  >
                    Change hospital
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-clinical-muted">
                  Workspace boundary: <span className="font-clinicalMono">{selectedHospital.code}</span> &middot;{" "}
                  {selectedHospital.name}
                </p>
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={staggerContainer(reduced, 0.08)}
                  role="radiogroup"
                  aria-label="Select seeded research identity"
                  className="mt-3 grid gap-3 sm:grid-cols-3"
                >
                  {selectedHospital.users.map((user) => {
                    const selected = user.id === selectedUserId;
                    const badge = ROLE_BADGE[user.role];
                    return (
                      <motion.button
                        key={user.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => selectIdentity(user)}
                        variants={fadeUpVariants(false)}
                        transition={motionTransition(reduced, "fast")}
                        className={`rounded-[18px] p-5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-clinical-blue ${
                          selected ? "border border-clinical-blue bg-clinical-blue/5 shadow-clinicalCard" : "border border-clinical-border bg-clinical-surface hover:border-clinical-blue/40"
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <span className={`grid size-8 place-items-center rounded border font-clinicalMono text-xs font-bold ${badge.className}`}>
                            {badge.letter}
                          </span>
                          {selected && <span className="text-clinical-blue" aria-hidden="true">&#10003;</span>}
                        </div>
                        <p className="mt-3 text-[12px] font-semibold text-clinical-muted">
                          {formatRole(user.role)}
                        </p>
                        <p className="mt-1 text-base font-semibold text-clinical-ink">{user.name}</p>
                        <p className="mt-2 text-xs leading-4 text-clinical-muted">{roleDestinationLabel(user)}</p>
                      </motion.button>
                    );
                  })}
                </motion.div>
              </motion.section>
            )}

            <div className="clinical-surface mt-10 p-5">
              <p className="text-sm text-clinical-muted">
                {selectedHospital && selectedUser
                  ? `${selectedHospital.code} · ${selectedUser.name} · ${formatRole(selectedUser.role)}`
                  : "Choose a hospital and a seeded identity to continue."}
              </p>
              <button
                type="button"
                disabled={!selectedHospital || !selectedUser}
                onClick={enterWorkspace}
                className="mt-4 rounded border border-clinical-navy bg-clinical-navy px-6 py-3 font-clinical text-sm font-semibold text-white transition hover:bg-clinical-blue disabled:cursor-not-allowed disabled:opacity-40"
              >
                {selectedUser ? `Enter Workspace as ${selectedUser.name}` : "Enter Workspace"}
              </button>
            </div>
          </>
        )}

        <p className="mt-10 text-center text-[12px] font-medium text-clinical-muted">
          Research prototype &middot; not for clinical use &middot; seeded data isolated per hospital
        </p>
      </div>
    </main>
  );
}
