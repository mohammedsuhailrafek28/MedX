import type { ReactNode } from "react";

export type WorkflowStepStatus = "done" | "current" | "upcoming";

export type WorkflowStep = {
  label: string;
  status: WorkflowStepStatus;
};

const stepStatusStyles: Record<WorkflowStepStatus, string> = {
  done: "text-clinical-verified",
  current: "text-clinical-blue font-semibold",
  upcoming: "text-clinical-muted",
};

/**
 * Compact top product shell: hospital identity, role, user, and current
 * clinical task up front, with workflow position folded into a secondary
 * "Journey" disclosure rather than a full-height stage rail. See CLAUDE.md
 * section 14 ("Navigation + Visual Redesign") — this is the primitive that
 * later replaces the guided demo's left-hand 10-stage rail; it is not yet
 * wired into any route in this pass.
 */
export function ProductTopBar({
  hospitalCode,
  hospitalName,
  role,
  userName,
  currentTask,
  steps,
  onSwitchUser,
  actions,
}: {
  hospitalCode: string;
  hospitalName: string;
  role: string;
  userName: string;
  currentTask: string;
  steps: WorkflowStep[];
  onSwitchUser?: () => void;
  actions?: ReactNode;
}) {
  return (
    <header className="border-b border-clinical-border/70 bg-clinical-surface/95 px-5 py-4 font-clinical text-clinical-ink backdrop-blur sm:px-10 lg:px-14">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold tracking-[-0.018em] text-clinical-ink">
            {hospitalName} <span className="text-clinical-muted">&middot; {hospitalCode}</span>
          </p>
          <p className="truncate text-[13px] text-clinical-muted">
            {role} &middot; {userName}
          </p>
        </div>
        <div className="flex min-w-0 flex-1 items-center justify-end gap-3 sm:flex-none">
          <p className="truncate text-[14px] font-semibold text-clinical-ink" title={currentTask}>
            {currentTask}
          </p>
          {actions}
          {onSwitchUser && (
            <button
              type="button"
              onClick={onSwitchUser}
              className="clinical-button-secondary min-h-9 px-3 py-1.5 text-xs"
            >
              Switch Hospital or User
            </button>
          )}
        </div>
      </div>

      <details className="group mx-auto mt-3 max-w-[1440px]">
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1.5 text-xs font-semibold text-clinical-muted marker:content-none [&::-webkit-details-marker]:hidden">
          Journey
          <span aria-hidden="true" className="transition-transform group-open:rotate-180">
            &#8250;
          </span>
        </summary>
        <ol className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          {steps.map((step, index) => (
            <li key={step.label} className="flex items-center gap-2">
              {index > 0 && (
                <span aria-hidden="true" className="text-clinical-border">
                  &rarr;
                </span>
              )}
              <span className={stepStatusStyles[step.status]}>{step.label}</span>
            </li>
          ))}
        </ol>
      </details>
    </header>
  );
}
