import { bytesToBase64, friendlyId, sha256, truncateMiddle } from "@swissvote/protocol";
import { Check, Dices, Loader2, Lock } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { type Ballot as BallotT, type Election, OPTIONS, sealBallot } from "@/lib/election";
import { cn } from "@/lib/utils";

export type BallotProgress = 0 | 1 | 2;

export function Ballot({
  election,
  onCast,
  onProgress,
}: {
  election: Election | null;
  /** Return false to reject (e.g. double vote); the receipt is then not shown. */
  onCast: (ballot: BallotT) => Promise<boolean> | boolean;
  onProgress?: (step: BallotProgress) => void;
}) {
  const ids = useId();
  const [voterId, setVoterId] = useState("");
  const [choice, setChoice] = useState<string | null>(null);
  const [digest, setDigest] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<BallotT | null>(null);

  useEffect(() => {
    let live = true;
    if (!voterId.trim()) setDigest("");
    else sha256(voterId.trim()).then((d) => live && setDigest(d));
    return () => {
      live = false;
    };
  }, [voterId]);

  useEffect(() => {
    onProgress?.(!voterId.trim() ? 0 : choice ? 2 : 1);
  }, [voterId, choice, onProgress]);

  const canCast = !!election && !!voterId.trim() && !!choice && !busy;

  async function cast(e: React.FormEvent) {
    e.preventDefault();
    if (!canCast) return;
    setBusy(true);
    try {
      const ballot = await sealBallot(election, voterId, choice);
      if (await onCast(ballot)) {
        setReceipt(ballot);
        setVoterId("");
        setChoice(null);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={cast} className="border-t-2 border-foreground pt-4">
      <h3 className="text-xl font-bold tracking-tight">Your ballot</h3>
      <p className="mt-1 text-sm text-muted-foreground">Encrypted on this device before anything is sent.</p>

      <div className="mt-8 space-y-2">
        <Label htmlFor={`${ids}-voter`} className="text-xs font-bold tracking-wide uppercase">
          Voter ID
        </Label>
        <div className="flex">
          <Input
            id={`${ids}-voter`}
            value={voterId}
            onChange={(e) => setVoterId(e.target.value)}
            placeholder="e.g. your AHV number"
            autoComplete="off"
            spellCheck={false}
            className="h-11 border-foreground font-mono"
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => setVoterId(friendlyId())}
                aria-label="Generate a random voter ID"
                className="size-11 border-foreground border-l-0"
              >
                <Dices />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Random voter ID</TooltipContent>
          </Tooltip>
        </div>
        <p className="flex h-4 items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
          <span className="text-brand">sha256</span>
          <span className="truncate">{digest ? truncateMiddle(digest, 12) : "—"}</span>
        </p>
      </div>

      <fieldset className="mt-8">
        <legend className="mb-2 text-xs font-bold tracking-wide uppercase">Choice</legend>
        <div role="radiogroup" className="border-t border-foreground">
          {OPTIONS.map((opt) => {
            const selected = choice === opt.id;
            return (
              <label
                key={opt.id}
                className={cn(
                  "group flex cursor-pointer items-center gap-5 border-b border-foreground px-1 py-3 transition-colors",
                  "hover:bg-accent has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring",
                  selected && "bg-foreground text-background hover:bg-foreground",
                )}
              >
                <input
                  type="radio"
                  name={`${ids}-choice`}
                  value={opt.id}
                  checked={selected}
                  onChange={() => setChoice(opt.id)}
                  className="sr-only"
                />
                <span
                  className={cn("w-10 text-4xl leading-none font-bold tracking-tighter", !selected && "text-brand")}
                >
                  {opt.id}
                </span>
                <span className="flex-1">
                  <span className="block font-bold">{opt.label}</span>
                  <span className={cn("block text-sm", selected ? "text-background/70" : "text-muted-foreground")}>
                    {opt.hint}
                  </span>
                </span>
                <Check className={cn("mr-2 size-5 opacity-0 transition-opacity", selected && "opacity-100")} />
              </label>
            );
          })}
        </div>
      </fieldset>

      <Button
        type="submit"
        size="lg"
        disabled={!canCast}
        className="mt-8 h-12 w-full bg-brand text-base font-bold text-brand-foreground hover:bg-brand/90"
      >
        {busy ? <Loader2 className="animate-spin" /> : <Lock />}
        Seal and cast ballot
      </Button>

      <AnimatePresence initial={false}>
        {receipt && (
          <motion.div
            key={receipt.castAt}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden"
          >
            <div className="mt-4 border-l-2 border-brand py-1 pl-3 font-mono text-[11px] leading-relaxed">
              <div className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-bold tracking-wide uppercase">
                <Check className="size-3.5 text-brand" /> Receipt
              </div>
              <Row k="digest" v={truncateMiddle(receipt.voterHash, 14)} />
              <Row k="ballot" v={truncateMiddle(bytesToBase64(receipt.ciphertext), 14)} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex gap-3">
    <span className="w-12 text-muted-foreground">{k}</span>
    <span className="truncate">{v}</span>
  </div>
);
