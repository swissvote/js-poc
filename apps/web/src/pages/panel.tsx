import type { ReactNode } from "react";

/** A titled block under a heavy rule: the Swiss-style replacement for a card. */
export function Panel({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="border-t-2 border-foreground pt-4">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h3 className="text-xl font-bold tracking-tight">{title}</h3>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function SectionLabel({ n, title, aside }: { n: string; title: string; aside?: string }) {
  return (
    <div className="grid grid-cols-12 items-baseline gap-x-6 border-b-2 border-foreground pb-3">
      <span className="col-span-2 font-mono text-sm leading-none font-bold text-brand sm:col-span-1">{n}</span>
      <h2 className="col-span-10 text-4xl leading-none font-bold tracking-[-0.03em] sm:col-span-7">{title}</h2>
      {aside && (
        <span className="col-span-12 mt-2 text-sm text-muted-foreground sm:col-span-4 sm:mt-0 sm:text-right">
          {aside}
        </span>
      )}
    </div>
  );
}
