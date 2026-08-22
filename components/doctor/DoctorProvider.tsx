"use client";

import { createContext, startTransition, useContext, useEffect, useMemo, useState } from "react";
import {
  bootstrapClinicalDoctor,
  ClinicalApiError,
  createClinicalApi,
  type ClinicalDashboard,
  type DoctorIdentity,
  type PrototypeContextResponse,
} from "@/lib/clinical-api";

type DoctorSessionState = {
  api: ReturnType<typeof createClinicalApi>;
  doctorId: number | null;
  doctor: DoctorIdentity | null;
  dashboard: ClinicalDashboard | null;
  prototypeContext: PrototypeContextResponse | null;
  source: "env" | "prototype-context" | null;
  connectionLabel: string;
  loading: boolean;
  error: string | null;
  refreshDashboard: () => Promise<void>;
};

const DoctorSessionContext = createContext<DoctorSessionState | null>(null);

export function DoctorProvider({ children }: { children: React.ReactNode }) {
  const api = useMemo(() => createClinicalApi(), []);
  const [doctorId, setDoctorId] = useState<number | null>(null);
  const [doctor, setDoctor] = useState<DoctorIdentity | null>(null);
  const [dashboard, setDashboard] = useState<ClinicalDashboard | null>(null);
  const [prototypeContext, setPrototypeContext] = useState<PrototypeContextResponse | null>(null);
  const [source, setSource] = useState<"env" | "prototype-context" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadBootstrap() {
    setLoading(true);
    setError(null);
    try {
      const session = await bootstrapClinicalDoctor();
      startTransition(() => {
        setDoctorId(session.doctorId);
        setDoctor(session.doctor);
        setDashboard(session.dashboard);
        setPrototypeContext(session.context);
        setSource(session.source);
        setLoading(false);
      });
    } catch (fetchError) {
      const detail =
        fetchError instanceof ClinicalApiError
          ? fetchError.detail
          : fetchError instanceof Error
            ? fetchError.message
            : "Unable to bootstrap the prototype doctor session.";
      startTransition(() => {
        setError(detail);
        setLoading(false);
      });
    }
  }

  useEffect(() => {
    void loadBootstrap();
  }, []);

  async function refreshDashboard() {
    if (!doctorId) {
      await loadBootstrap();
      return;
    }
    try {
      const nextDashboard = await api.getDashboard(doctorId);
      startTransition(() => {
        setDashboard(nextDashboard);
        setDoctor(nextDashboard.doctor);
        setError(null);
      });
    } catch (fetchError) {
      startTransition(() => {
        setError(fetchError instanceof Error ? fetchError.message : "Unable to refresh doctor dashboard.");
      });
    }
  }

  const connectionLabel = error
    ? "API unavailable"
    : loading
      ? "Connecting"
      : dashboard
        ? "Connected"
        : "Awaiting bootstrap";

  return (
    <DoctorSessionContext.Provider
      value={{
        api,
        doctorId,
        doctor,
        dashboard,
        prototypeContext,
        source,
        connectionLabel,
        loading,
        error,
        refreshDashboard,
      }}
    >
      {children}
    </DoctorSessionContext.Provider>
  );
}

export function useDoctorSession() {
  const context = useContext(DoctorSessionContext);
  if (!context) {
    throw new Error("useDoctorSession must be used inside DoctorProvider");
  }
  return context;
}
