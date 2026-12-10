import { bytesToBase64, friendlyId, sha256, truncateMiddle } from "@swissvote/protocol";
import { Check, Dices, Loader2, Lock } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card className="gap-0 py-0">
      <form onSubmit={cast}>
        <CardHeader className="border-b py-5">
          <CardTitle className="text-base">Your ballot</CardTitle>
          <CardDescription>Encrypted on this device before anything is sent.</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6 py-6">
          <div className="space-y-2">
            <Label htmlFor={`${ids}-voter`}>Voter ID</Label>
            <div className="flex gap-2">
              <Input
                id={`${ids}-voter`}
                value={voterId}
                onChange={(e) => setVoterId(e.target.value)}
                placeholder="e.g. your AHV number"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setVoterId(friendlyId())}
                    aria-label="Generate a random voter ID"
                  >
                    <Dices />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Random voter ID</TooltipContent>
              </Tooltip>
            </div>
            <p className="flex h-4 items-center gap-1.5 font-mono text-[11px] text-muted-foreground">
              <span className="text-muted-foreground/70">sha256</span>
              <span className="truncate">{digest ? truncateMiddle(digest, 12) : "—"}</span>
            </p>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Choice</legend>
            <div role="radiogroup" className="grid gap-2">
              {OPTIONS.map((opt) => {
                const selected = choice === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={cn(
                      "group relative flex cursor-pointer items-center gap-4 rounded-lg border bg-background px-4 py-3 transition-all",
                      "hover:border-foreground/25 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
                      selected && "border-foreground/80 bg-accent/60 shadow-xs",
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
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-md border font-mono text-sm transition-colors",
                        selected ? "border-transparent bg-foreground text-background" : "text-muted-foreground",
                      )}
                    >
                      {opt.id}
                    </span>
                    <span className="flex-1">
                      <span className="block text-sm font-medium">{opt.label}</span>
                      <span className="block text-xs text-muted-foreground">{opt.hint}</span>
                    </span>
                    <Check
                      className={cn("size-4 text-foreground opacity-0 transition-opacity", selected && "opacity-100")}
                    />
                  </label>
                );
              })}
            </div>
          </fieldset>
        </CardContent>

        <CardFooter className="flex-col items-stretch gap-4 border-t py-5">
          <Button type="submit" size="lg" disabled={!canCast} className="w-full">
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
                <div className="rounded-lg border border-dashed bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
                  <div className="mb-1.5 flex items-center gap-1.5 font-sans text-xs font-medium text-success">
                    <Check className="size-3.5" /> Receipt
                  </div>
                  <Row k="digest" v={truncateMiddle(receipt.voterHash, 14)} />
                  <Row k="ballot" v={truncateMiddle(bytesToBase64(receipt.ciphertext), 14)} />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </CardFooter>
      </form>
    </Card>
  );
}

const Row = ({ k, v }: { k: string; v: string }) => (
  <div className="flex gap-3">
    <span className="w-12 text-muted-foreground">{k}</span>
    <span className="truncate">{v}</span>
  </div>
);
