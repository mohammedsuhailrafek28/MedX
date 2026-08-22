/**
 * Reusable progressive-disclosure control for technical/implementation detail
 * (run IDs, hashes, raw findings, lineage metadata, aggregation weights, raw
 * API payloads). See CLAUDE.md section 12 and the Stitch DESIGN.md
 * "Technical Proof Toggles" component spec.
 *
 * Nothing shown here is fabricated or summarized away elsewhere — this is
 * purely a disclosure boundary between the human-meaning-first primary UI
 * and the exact underlying evidence, never a place data goes to be hidden.
 */
export function TechnicalProofDisclosure({
  label = "View technical proof",
  data,
  children,
}: {
  label?: string;
  /** Raw value to render as formatted JSON inside the proof well. */
  data?: unknown;
  /** Custom technical content; takes precedence over `data` when provided. */
  children?: React.ReactNode;
}) {
  return (
    <details className="group mt-4">
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-clinical-blue marker:content-none transition hover:text-[#1557C9] [&::-webkit-details-marker]:hidden">
        {label}
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          &#8250;
        </span>
      </summary>
      <div className="clinical-proof-well mt-2 max-h-[420px] overflow-auto p-4 text-xs leading-5">
        {children ?? <pre className="whitespace-pre-wrap break-words">{JSON.stringify(data, null, 2)}</pre>}
      </div>
    </details>
  );
}
