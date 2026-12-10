import { ALGORITHM } from "@swissvote/protocol";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import type { Election } from "@/lib/election";

export function ElectionCard({ election, status }: { election: Election | null; status?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 sm:flex-row sm:items-center">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg border bg-background">
        <KeyRound className="size-4.5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {election ? (
            <h2 className="font-medium tracking-tight">{election.title}</h2>
          ) : (
            <Skeleton className="h-5 w-56" />
          )}
          {status}
        </div>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>Election key fingerprint</span>
          {election ? (
            <code className="font-mono tracking-wide text-foreground/80">{election.fingerprint}</code>
          ) : (
            <Skeleton className="h-3.5 w-72" />
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <Badge variant="outline" className="gap-1.5 font-mono text-[11px] font-normal">
          <ShieldCheck className="size-3 text-success" />
          {ALGORITHM}
        </Badge>
      </div>
    </div>
  );
}
