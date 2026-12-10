import { ALGORITHM } from "@swissvote/protocol";
import { Skeleton } from "@/components/ui/skeleton";
import type { Election } from "@/lib/election";

export function ElectionCard({ election, status }: { election: Election | null; status?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-12 gap-x-6 gap-y-4 bg-foreground p-6 text-background">
      <div className="col-span-12 md:col-span-7">
        <p className="text-xs font-bold tracking-wide text-background/60 uppercase">Election</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {election ? (
            <h2 className="text-2xl leading-tight font-bold tracking-tight">{election.title}</h2>
          ) : (
            <Skeleton className="h-7 w-64 bg-background/15" />
          )}
          <span className="[&_[data-slot=badge]]:rounded-none [&_[data-slot=badge]]:border-background/30 [&_[data-slot=badge]]:text-background">
            {status}
          </span>
        </div>
      </div>
      <div className="col-span-12 md:col-span-5 md:border-l md:border-background/25 md:pl-6">
        <p className="text-xs font-bold tracking-wide text-background/60 uppercase">Key fingerprint</p>
        {election ? (
          <code className="mt-2 block font-mono text-sm leading-relaxed tracking-wide">{election.fingerprint}</code>
        ) : (
          <Skeleton className="mt-2 h-10 w-full bg-background/15" />
        )}
        <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-background/60">
          <span className="size-2 bg-brand" />
          {ALGORITHM}
        </p>
      </div>
    </div>
  );
}
