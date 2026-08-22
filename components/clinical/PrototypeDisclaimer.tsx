/**
 * Persistent, non-dismissible research-prototype indicator required on every
 * MedX clinical surface. See CLAUDE.md section 10 ("Product Safety Boundary")
 * and the Stitch DESIGN.md "Research Prototype Disclaimer" component spec.
 *
 * Deliberately a plain <details>/<summary> element: it renders and is fully
 * keyboard/screen-reader operable without client-side JavaScript, so it can
 * sit in the root server layout and never itself be a source of hydration
 * failure or motion the "reduce motion" gate needs to suppress.
 */
export function PrototypeDisclaimer() {
  return (
    <details className="group relative z-50 border-b border-clinical-border bg-clinical-frost font-clinical text-clinical-muted">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 px-4 py-1.5 text-center text-[12px] font-medium marker:content-none [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true">&#9432;</span>
        Research prototype &middot; not for clinical use
        <span aria-hidden="true" className="transition-transform group-open:rotate-180">
          &#9662;
        </span>
      </summary>
      <div className="border-t border-clinical-border bg-clinical-surface px-4 py-3 text-sm leading-6 text-clinical-muted sm:px-6">
        <p className="mx-auto max-w-3xl">
          MedX is a research and demonstration prototype. It is not a certified medical device. It has not been
          clinically validated for patient care. It must not be used for diagnosis, treatment, prescribing, or other
          real-world clinical decisions.
        </p>
      </div>
    </details>
  );
}
