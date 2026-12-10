import { truncateMiddle } from "@swissvote/protocol";
import { Inbox } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo } from "react";
import { cn } from "@/lib/utils";

const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export interface LedgerRow {
  seq: number;
  /** Voter digest (local) or HMAC voter tag (server) */
  voter: string;
  /** base64 */
  ciphertext: string;
  castAt: number;
}

export function Ledger({
  entries,
  highlight,
  voterLabel = "Voter digest",
  emptyHint = "Cast a ballot, or simulate a crowd of voters.",
}: {
  entries: LedgerRow[];
  highlight?: number;
  voterLabel?: string;
  emptyHint?: string;
}) {
  const rows = useMemo(() => [...entries].reverse(), [entries]); // newest first

  if (rows.length === 0) {
    return (
      <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center">
        <div className="flex size-10 items-center justify-center rounded-full border bg-background">
          <Inbox className="size-4 text-muted-foreground" />
        </div>
        <div>
          <p className="text-sm font-medium">The ledger is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">{emptyHint}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-72 overflow-auto rounded-lg border [scrollbar-width:thin]">
      <table className="w-full font-mono text-xs">
        <thead className="sticky top-0 z-10 bg-card/90 text-left text-[10px] uppercase tracking-wider text-muted-foreground backdrop-blur">
          <tr className="border-b">
            <th className="w-14 px-3 py-2 font-normal">#</th>
            <th className="px-3 py-2 font-normal">{voterLabel}</th>
            <th className="hidden px-3 py-2 font-normal sm:table-cell">Ciphertext</th>
            <th className="px-3 py-2 text-right font-normal">Time</th>
          </tr>
        </thead>
        <tbody>
          <AnimatePresence initial={false}>
            {rows.map((r) => (
              <motion.tr
                key={r.seq}
                layout="position"
                initial={{ opacity: 0, backgroundColor: "color-mix(in oklch, var(--brand) 12%, transparent)" }}
                animate={{
                  opacity: 1,
                  backgroundColor:
                    r.seq === highlight ? "color-mix(in oklch, var(--brand) 9%, transparent)" : "rgba(0,0,0,0)",
                }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                className={cn("border-b last:border-b-0", r.seq === highlight && "[&>td:first-child]:text-brand")}
              >
                <td className="px-3 py-2 tabular-nums text-muted-foreground">{String(r.seq).padStart(4, "0")}</td>
                <td className="px-3 py-2">{truncateMiddle(r.voter, 6)}</td>
                <td className="hidden px-3 py-2 text-muted-foreground sm:table-cell">
                  {truncateMiddle(r.ciphertext, 10)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{time.format(r.castAt)}</td>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>
    </div>
  );
}
