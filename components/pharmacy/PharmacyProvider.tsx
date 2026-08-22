"use client";

import { createContext, startTransition, useContext, useEffect, useMemo, useState } from "react";
import {
  bootstrapClinicalPharmacist,
  ClinicalApiError,
  createClinicalApi,
  type PharmacistIdentity,
  type PharmacyPrototypeContextResponse,
  type PharmacyQueueResponse,
} from "@/lib/clinical-api";

type PharmacySessionState = {
  api: ReturnType<typeof createClinicalApi>;
  pharmacistId: number | null;
  pharmacist: PharmacistIdentity | null;
  queue: PharmacyQueueResponse | null;
  prototypeContext: PharmacyPrototypeContextResponse | null;
  source: "env" | "prototype-context" | null;
  connectionLabel: string;
  loading: boolean;
  error: string | null;
  refreshQueue: () => Promise<void>;
};

const PharmacySessionContext = createContext<PharmacySessionState | null>(null);

export function PharmacyProvider({ children }: { children: React.ReactNode }) {
  const api = useMemo(() => createClinicalApi(), []);
  const [pharmacistId, setPharmacistId] = useState<number | null>(null);
  const [pharmacist, setPharmacist] = useState<PharmacistIdentity | null>(null);
  const [queue, setQueue] = useState<PharmacyQueueResponse | null>(null);
  const [prototypeContext, setPrototypeContext] = useState<PharmacyPrototypeContextResponse | null>(null);
  const [source, setSource] = useState<"env" | "prototype-context" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadBootstrap() {
    setLoading(true);
    setError(null);
    try {
      const session = await bootstrapClinicalPharmacist();
      startTransition(() => {
        setPharmacistId(session.pharmacistId);
        setPharmacist(session.pharmacist);
        setQueue(session.queue);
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
            : "Unable to bootstrap the prototype pharmacist session.";
      startTransition(() => {
        setError(detail);
        setLoading(false);
      });
    }
  }

  useEffect(() => {
    void loadBootstrap();
  }, []);

  async function refreshQueue() {
    if (!pharmacistId) {
      await loadBootstrap();
      return;
    }
    try {
      const nextQueue = await api.getPharmacyQueue(pharmacistId);
      startTransition(() => {
        setQueue(nextQueue);
        setPharmacist(nextQueue.pharmacist);
        setError(null);
      });
    } catch (fetchError) {
      startTransition(() => {
        setError(fetchError instanceof Error ? fetchError.message : "Unable to refresh pharmacist queue.");
      });
    }
  }

  const connectionLabel = error
    ? "API unavailable"
    : loading
      ? "Connecting"
      : queue
        ? "Connected"
        : "Awaiting bootstrap";

  return (
    <PharmacySessionContext.Provider
      value={{
        api,
        pharmacistId,
        pharmacist,
        queue,
        prototypeContext,
        source,
        connectionLabel,
        loading,
        error,
        refreshQueue,
      }}
    >
      {children}
    </PharmacySessionContext.Provider>
  );
}

export function usePharmacySession() {
  const context = useContext(PharmacySessionContext);
  if (!context) {
    throw new Error("usePharmacySession must be used inside PharmacyProvider");
  }
  return context;
}
