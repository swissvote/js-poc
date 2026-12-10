import { bytesToBase64, friendlyId } from "@swissvote/protocol";
import { Loader2, Sigma, Users } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Hero } from "@/components/hero";
import { Button } from "@/components/ui/button";
import { Ballot, type BallotProgress } from "@/components/vote/ballot";
import { ElectionCard } from "@/components/vote/election-card";
import { Ledger } from "@/components/vote/ledger";
import { Protocol } from "@/components/vote/protocol";
import {
  type Ballot as BallotT,
  type Election,
  loadLocalElection,
  localTally,
  sealBallot,
  type TallyResult,
} from "@/lib/election";
import { Panel } from "./panel";
import { Results } from "./results-lazy";

const CROWD = 50;

export default function SimulationPage() {
  const [election, setElection] = useState<Election | null>(null);
  const [ballots, setBallots] = useState<BallotT[]>([]);
  const [result, setResult] = useState<TallyResult | null>(null);
  const [progress, setProgress] = useState<BallotProgress>(0);
  const [busy, setBusy] = useState<"simulate" | "tally" | null>(null);

  useEffect(() => {
    loadLocalElection()
      .then(setElection)
      .catch((e) => toast.error("Could not load the election key", { description: String(e) }));
  }, []);

  const append = useCallback((next: BallotT[]) => {
    let rejected = 0;
    setBallots((prev) => {
      const seen = new Set(prev.map((b) => b.voterHash));
      const fresh = next.filter((b) => !seen.has(b.voterHash) && seen.add(b.voterHash));
      rejected = next.length - fresh.length;
      return fresh.length ? [...prev, ...fresh] : prev;
    });
    setResult(null);
    return rejected;
  }, []);

  const onCast = useCallback(
    (ballot: BallotT) => {
      if (ballots.some((b) => b.voterHash === ballot.voterHash)) {
        toast.error("Already voted", { description: "This voter digest is already on the ledger." });
        return false;
      }
      append([ballot]);
      toast.success("Ballot sealed and published", { description: `Ledger entry #${ballots.length + 1}` });
      return true;
    },
    [ballots, append],
  );

  async function simulate() {
    if (!election) return;
    setBusy("simulate");
    try {
      // a plausible split: cumulative thresholds for A, B (C takes the rest)
      const pick = () => {
        const r = Math.random();
        return r < 0.46 ? "A" : r < 0.8 ? "B" : "C";
      };
      const crowd = await Promise.all(
        Array.from({ length: CROWD }, () => sealBallot(election, friendlyId(12), pick())),
      );
      append(crowd);
      toast(`${CROWD} encrypted ballots published`);
    } finally {
      setBusy(null);
    }
  }

  async function runTally() {
    setBusy("tally");
    try {
      setResult(await localTally(ballots.map((b) => b.ciphertext)));
    } catch (e) {
      toast.error("Tally failed", { description: String(e) });
    } finally {
      setBusy(null);
    }
  }

  const rows = useMemo(
    () =>
      ballots.map((b, i) => ({
        seq: i + 1,
        voter: b.voterHash,
        ciphertext: bytesToBase64(b.ciphertext),
        castAt: b.castAt,
      })),
    [ballots],
  );

  const step = result ? 4 : ballots.length > 0 && progress === 0 ? 3 : progress;

  return (
    <>
      <Hero />

      <div className="mx-auto max-w-6xl space-y-6 px-4 pt-12 sm:px-6">
        <SectionLabel n="01" title="Protocol" />
        <Protocol active={step} />
      </div>

      <div id="ballot" className="mx-auto max-w-6xl scroll-mt-20 space-y-6 px-4 pt-16 sm:px-6">
        <SectionLabel n="02" title="Simulation" aside="Runs entirely in your browser" />
        <ElectionCard election={election} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="lg:sticky lg:top-20 lg:self-start">
            <Ballot election={election} onCast={onCast} onProgress={setProgress} />
          </div>

          <div className="space-y-6">
            <Panel
              title="Public ledger"
              description={`${ballots.length.toLocaleString()} encrypted ${ballots.length === 1 ? "ballot" : "ballots"}`}
              actions={
                <Button variant="outline" size="sm" onClick={simulate} disabled={!election || busy !== null}>
                  {busy === "simulate" ? <Loader2 className="animate-spin" /> : <Users />}
                  Simulate {CROWD} voters
                </Button>
              }
            >
              <Ledger entries={rows} />
            </Panel>

            <Panel
              title="Tally"
              description="The trustee decrypts every ballot with the election's private key."
              actions={
                <Button size="sm" onClick={runTally} disabled={ballots.length === 0 || busy !== null}>
                  {busy === "tally" ? <Loader2 className="animate-spin" /> : <Sigma />}
                  {result ? "Recount" : "Tally ballots"}
                </Button>
              }
            >
              {result ? (
                <Results key={result.n + result.dt} result={result} />
              ) : (
                <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
                  {ballots.length === 0
                    ? "Nothing to count yet."
                    : "Ready when you are. Results stay sealed until the tally."}
                </p>
              )}
            </Panel>
          </div>
        </div>
      </div>
    </>
  );
}

export function SectionLabel({ n, title, aside }: { n: string; title: string; aside?: string }) {
  return (
    <div className="flex items-baseline gap-3 border-b pb-3">
      <span className="font-mono text-xs text-brand">{n}</span>
      <h2 className="text-sm font-medium tracking-tight">{title}</h2>
      {aside && <span className="ml-auto text-xs text-muted-foreground">{aside}</span>}
    </div>
  );
}
