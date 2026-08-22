import { Badge } from "@/components/Badge";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
};

export function PageHeader({ eyebrow, title, description, badge }: PageHeaderProps) {
  return (
    <header className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 max-w-4xl font-clinical text-[40px] font-semibold leading-[1.04] tracking-[-0.05em] text-clinical-ink md:text-[68px]">
          {title}
        </h1>
        <p className="mt-5 max-w-2xl text-[16px] leading-7 text-clinical-muted">{description}</p>
      </div>
      {badge ? <Badge tone="amber">{badge}</Badge> : null}
    </header>
  );
}
