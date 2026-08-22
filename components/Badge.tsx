type BadgeProps = {
  children: React.ReactNode;
  tone?: "mint" | "blue" | "amber" | "rose" | "neutral" | "slate";
};

const tones = {
  mint: "border-clinical-teal/30 bg-clinical-teal/10 text-clinical-teal",
  blue: "border-clinical-blue/30 bg-clinical-blue/10 text-clinical-blue",
  amber: "border-clinical-warning/30 bg-clinical-warning/10 text-clinical-warning",
  rose: "border-clinical-critical/30 bg-clinical-critical/10 text-clinical-critical",
  neutral: "border-clinical-border bg-clinical-frost text-clinical-muted",
  slate: "border-clinical-border bg-clinical-frost text-clinical-muted",
};

export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return (
    <span
      className={`inline-flex min-h-7 max-w-full items-center rounded-[9px] border px-2.5 py-1 text-[12px] font-medium leading-5 break-words ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
