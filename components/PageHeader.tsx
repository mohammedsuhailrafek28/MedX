import { Badge } from "@/components/Badge";

type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
};

export function PageHeader({ eyebrow, title, description, badge }: PageHeaderProps) {
  return (
    <header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 max-w-4xl text-4xl font-black leading-tight tracking-normal text-white md:text-6xl">
          {title}
        </h1>
        <p className="mt-4 max-w-3xl text-lg leading-8 text-white/70">{description}</p>
      </div>
      {badge ? <Badge tone="amber">{badge}</Badge> : null}
    </header>
  );
}
