type BadgeProps = {
  children: React.ReactNode;
  tone?: "mint" | "blue" | "amber" | "rose" | "neutral";
};

const tones = {
  mint: "border-med-mint/35 bg-med-mint/10 text-med-mint",
  blue: "border-med-blue/35 bg-med-blue/10 text-med-blue",
  amber: "border-med-amber/35 bg-med-amber/10 text-med-amber",
  rose: "border-med-rose/35 bg-med-rose/10 text-med-rose",
  neutral: "border-white/15 bg-white/5 text-white/70"
};

export function Badge({ children, tone = "neutral" }: BadgeProps) {
  return (
    <span
      className={`inline-flex min-h-7 max-w-full items-center rounded-full border px-3 py-1 text-xs font-bold leading-5 break-words ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
