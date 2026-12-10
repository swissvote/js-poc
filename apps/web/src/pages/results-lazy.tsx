import { lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { TallyResult } from "@/lib/election";

// recharts is the heaviest dependency: load it only once there is something to chart
const LazyResults = lazy(() => import("@/components/vote/results").then((m) => ({ default: m.Results })));

export function Results(props: { result: TallyResult; caption?: string }) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" />}>
      <LazyResults {...props} />
    </Suspense>
  );
}
