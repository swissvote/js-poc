import { truncateMiddle } from "@swissvote/protocol";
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
      <div className="flex h-72 flex-col items-start justify-end gap-3 border-y border-foreground pb-6">
        <span className="text-8xl leading-none font-bold tracking-tighter text-foreground/10">0</span>
        <div>
          <p className="font-bold">The ledger is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">{emptyHint}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-72 overflow-auto border-b border-foreground [scrollbar-width:thin]">
      <table className="w-full font-mono text-xs">
        <thead className="sticky top-0 z-10 bg-background text-left text-[10px] font-bold tracking-wider uppercase">
          <tr className="border-b border-foreground">
            <th className="w-14 py-2 pr-3 font-bold">#</th>
            <th className="px-3 py-2 font-bold">{voterLabel}</th>
            <th className="hidden px-3 py-2 font-bold sm:table-cell">Ciphertext</th>
            <th className="px-3 py-2 text-right font-bold">Time</th>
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
                <td className="py-2 pr-3 tabular-nums text-muted-foreground">{String(r.seq).padStart(4, "0")}</td>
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
