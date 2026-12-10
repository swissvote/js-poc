import { safe } from "@orpc/client";
import { truncateMiddle } from "@swissvote/protocol";
import { Loader2, LockKeyhole, RotateCcw, Sigma, WifiOff } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ElectionInfo, LedgerEntry, Receipt } from "@/bindings";
import { Ballot } from "@/components/vote/ballot";
import { ElectionCard } from "@/components/vote/election-card";
import { Ledger } from "@/components/vote/ledger";
import { apiUrl } from "@/config";
import { api, type ElectionEvent, openElectionEvents, serverError } from "@/lib/api";
import { type Ballot as BallotT, type Election, makeElection, type TallyResult } from "@/lib/election";
import { cn } from "@/lib/utils";
import { Panel, SectionLabel } from "./panel";
import { Results } from "./results-lazy";

type Conn = "connecting" | "live" | "offline";

export default function LivePage() {
  const [conn, setConn] = useState<Conn>("connecting");
  const [info, setInfo] = useState<ElectionInfo | null>(null);
  const [election, setElection] = useState<Election | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [result, setResult] = useState<TallyResult | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [attempt, setAttempt] = useState(0);
  const electionId = useRef<string | null>(null);

  /** Full resync: election, ledger, and results if the polls are closed. */
  const refresh = useCallback(async () => {
    const next = await api.election.get();
    if (next.id !== electionId.current) {
      electionId.current = next.id;
      setElection(await makeElection(next.title, next.publicKey));
      setReceipt(null);
    }
    setInfo(next);
    const { entries } = await api.ledger.list({ after: 0 });
    setLedger(entries);
    setResult(next.status === "closed" ? await api.results.get() : null);
  }, []);

  const onEvent = useCallback(
    (ev: ElectionEvent) => {
      if (ev.type === "ballot") {
        setLedger((prev) => {
          if (ev.entry.seq === prev.length + 1) return [...prev, ev.entry];
          if (ev.entry.seq > prev.length + 1) void refresh(); // missed some: resync
          return prev;
        });
        setInfo((i) => (i ? { ...i, turnout: Math.max(i.turnout, ev.entry.seq) } : i));
      } else {
        void refresh();
      }
    },
    [refresh],
  );

  // Initial load + live event stream (SSE), reconnecting with a resync after any drop.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` is a manual reconnect trigger
  useEffect(() => {
    const ac = new AbortController();
    (async () => {
      setConn("connecting");
      for (let delay = 1000; !ac.signal.aborted; delay = Math.min(delay * 2, 15_000)) {
        try {
          await refresh();
          const stream = await openElectionEvents(ac.signal);
          setConn("live");
          delay = 1000;
          for await (const ev of stream) onEvent(ev);
        } catch {
          if (ac.signal.aborted) return;
          setConn("offline");
        }
        await new Promise((r) => setTimeout(r, delay));
      }
    })();
    return () => ac.abort();
  }, [refresh, onEvent, attempt]);

  const onCast = useCallback(
    async (b: BallotT) => {
      if (!info) return false;
      const { error, data } = await safe(
        api.ballots.cast({ electionId: info.id, voterHash: b.voterHash, ciphertext: b.ciphertext }),
      );
      if (error) {
        toast.error(serverError(error)?.message ?? "Could not reach the tally server");
        if (serverError(error) && serverError(error)?.code !== "ALREADY_VOTED") void refresh();
        return false;
      }
      setReceipt(data);
      toast.success(`Ballot recorded as ledger entry #${data.seq}`, {
        description: `Receipt ${truncateMiddle(data.receipt, 8)}`,
      });
      return true;
    },
    [info, refresh],
  );

  const rows = useMemo(
    () => ledger.map((e) => ({ seq: e.seq, voter: e.voterTag, ciphertext: e.ciphertext, castAt: e.castAt })),
    [ledger],
  );

  const open = info?.status === "open";
  const host = new URL(apiUrl).host;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 pt-16 sm:px-6">
      <div className="max-w-2xl pb-6">
        <h1 className="text-[clamp(3rem,8vw,6rem)] leading-[0.9] font-bold tracking-[-0.045em]">Live election</h1>
        <p className="mt-4 text-pretty text-muted-foreground">
          The same sealed ballot, sent to a real tally server written in Rust. While the polls are open the server only
          stores ciphertexts: nothing is decrypted until the trustee closes the election, and then everything is counted
          at once.
        </p>
      </div>

      <SectionLabel n="01" title="Election" aside={host} />
      <ElectionCard
        election={election}
        status={
          <>
            <ConnBadge conn={conn} />
            {info && (
              <Badge variant="outline" className="font-normal">
                {open ? "Polls open" : "Polls closed"} · {info.turnout.toLocaleString()}{" "}
                {info.turnout === 1 ? "ballot" : "ballots"}
              </Badge>
            )}
          </>
        }
      />

      {conn === "offline" && !info ? (
        <div className="flex flex-col items-start gap-4 border-y-2 border-foreground py-12">
          <WifiOff className="size-5 text-muted-foreground" />
          <div>
            <p className="font-medium">The tally server is unreachable</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Retrying in the background. Or try the in-browser simulation.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setAttempt((a) => a + 1)}>
            <RotateCcw /> Reconnect now
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-12 gap-x-6 gap-y-14 pt-4">
          <div className="col-span-12 lg:sticky lg:top-20 lg:col-span-5 lg:self-start">
            <Ballot election={open ? election : null} onCast={onCast} />
          </div>

          <div className="col-span-12 space-y-14 lg:col-span-7">
            <Panel
              title="Public ledger"
              description={
                receipt ? (
                  <span>
                    Your ballot is entry <span className="font-mono text-brand">#{receipt.seq}</span>. Receipt{" "}
                    <span className="font-mono">{truncateMiddle(receipt.receipt, 8)}</span> = SHA-256 of its ciphertext.
                  </span>
                ) : (
                  "Every sealed ballot, as stored by the server. Voter tags are HMACs: unlinkable without the server key."
                )
              }
            >
              <Ledger
                entries={rows}
                highlight={receipt?.seq}
                voterLabel="Voter tag"
                emptyHint="Be the first to cast a ballot."
              />
            </Panel>

            <Panel
              title="Tally"
              description={open ? "Sealed until the polls close." : "Added up encrypted, decrypted once at close."}
            >
              {result ? (
                <ClosedTally result={result} onReset={refresh} />
              ) : (
                <CloseControl disabled={!open || ledger.length === 0} onClosed={refresh} />
              )}
            </Panel>
          </div>
        </div>
      )}
    </div>
  );
}

function CloseControl({ disabled, onClosed }: { disabled: boolean; onClosed: () => Promise<void> }) {
  const [token, setToken] = useState("");
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  async function close() {
    if (!armed) return setArmed(true);
    setBusy(true);
    const { error } = await safe(api.election.close({ token: token || undefined }));
    setBusy(false);
    setArmed(false);
    if (error) return void toast.error(serverError(error)?.message ?? "Could not reach the tally server");
    toast.success("Polls closed. Ledger decrypted and counted.");
    await onClosed();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 border-l-2 border-brand py-2 pl-4 text-sm text-muted-foreground">
        <LockKeyhole className="mt-0.5 size-4 shrink-0" />
        <p>
          Results don't exist yet. The server has never decrypted a ballot: it holds only ciphertexts. Closing the polls
          is irreversible: it freezes the ledger and decrypts it in one pass.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="password"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          placeholder="Trustee token (if the server requires one)"
          autoComplete="off"
          className="font-mono sm:flex-1"
        />
        <Button onClick={close} disabled={disabled || busy} variant={armed ? "destructive" : "default"}>
          {busy ? <Loader2 className="animate-spin" /> : <Sigma />}
          {armed ? "Click again to close" : "Close polls & tally"}
        </Button>
      </div>
    </div>
  );
}

function ClosedTally({ result, onReset }: { result: TallyResult; onReset: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  async function reset() {
    setBusy(true);
    const { error } = await safe(api.election.reset({}));
    setBusy(false);
    if (error) return void toast.error(serverError(error)?.message ?? "Could not reach the tally server");
    await onReset();
  }
  return (
    <div className="space-y-5">
      <Results
        result={result}
        caption={result.invalid > 0 ? `${result.invalid} invalid ballot(s) excluded from the count.` : undefined}
      />
      <Button variant="outline" size="sm" onClick={reset} disabled={busy}>
        <RotateCcw /> Start a new election
      </Button>
    </div>
  );
}

function ConnBadge({ conn }: { conn: Conn }) {
  const label = { connecting: "Connecting", live: "Live", offline: "Offline" }[conn];
  return (
    <Badge variant="outline" className="gap-1.5 font-normal">
      <span className="relative flex size-1.5">
        {conn === "live" && <span className="absolute inset-0 animate-ping rounded-full bg-success opacity-75" />}
        <span
          className={cn(
            "relative size-1.5 rounded-full",
            conn === "live"
              ? "bg-success"
              : conn === "connecting"
                ? "animate-pulse bg-muted-foreground"
                : "bg-destructive",
          )}
        />
      </span>
      {label}
    </Badge>
  );
}
