import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { links } from "@/config";

const ease = [0.2, 0, 0, 1] as const;

const FACTS = [
  { k: "Encryption", v: "ElGamal · ristretto255" },
  { k: "Voter identity", v: "SHA-256 digest" },
  { k: "Plaintext on the wire", v: "0 bytes" },
];

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b-2 border-foreground">
      <div className="mx-auto grid max-w-6xl grid-cols-12 gap-x-6 px-4 pt-14 pb-12 sm:px-6 sm:pt-20 sm:pb-16">
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, ease }}
          className="col-span-12 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-foreground pt-3 text-sm font-medium"
        >
          <span>SwissVote</span>
          <span className="text-muted-foreground">End-to-end encrypted voting · Proof of concept</span>
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05, ease }}
          className="col-span-12 mt-10 text-[clamp(3rem,9vw,7.5rem)] leading-[0.9] font-bold tracking-[-0.045em] lg:col-span-9"
        >
          Every vote
          <br />
          sealed <span className="text-brand">before</span>
          <br />
          it leaves
          <br />
          your hands.
        </motion.h1>

        <motion.div
          initial={{ opacity: 0, scale: 0.92 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.7, delay: 0.15, ease }}
          className="col-span-12 mt-10 hidden items-end justify-end lg:col-span-3 lg:flex"
          aria-hidden="true"
        >
          <SwissCross className="w-full max-w-64" />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease }}
          className="col-span-12 mt-14 grid grid-cols-12 gap-x-6 gap-y-10 border-t border-foreground pt-6"
        >
          <p className="col-span-12 max-w-xl text-lg leading-snug text-pretty md:col-span-6">
            How could Switzerland's direct democracy move online without giving up the secrecy of the ballot box?
            Ballots are encrypted in the browser, identities reduced to one-way digests, and every entry lands on a
            ledger anyone can audit.
          </p>

          <dl className="col-span-12 grid grid-cols-3 gap-x-6 md:col-span-6">
            {FACTS.map((f) => (
              <div key={f.k} className="border-l-2 border-brand pl-3">
                <dt className="text-xs text-muted-foreground">{f.k}</dt>
                <dd className="mt-1 font-mono text-sm font-medium">{f.v}</dd>
              </div>
            ))}
          </dl>

          <div className="col-span-12 flex flex-wrap gap-3">
            <Button size="lg" className="bg-brand text-brand-foreground hover:bg-brand/90" asChild>
              <a href="#ballot">
                Try the simulation <ArrowDownRight />
              </a>
            </Button>
            <Button size="lg" variant="outline" className="border-foreground" asChild>
              <a href={links.landing} target="_blank" rel="noreferrer">
                Read the whitepaper <ArrowUpRight />
              </a>
            </Button>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/** The federal cross: arms 1/6 longer than wide, on a red square. */
export function SwissCross({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="Swiss cross">
      <rect width="32" height="32" className="fill-brand" />
      <path d="M13 6h6v7h7v6h-7v7h-6v-7H6v-6h7z" fill="white" />
    </svg>
  );
}
