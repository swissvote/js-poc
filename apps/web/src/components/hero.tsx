import { ArrowUpRight } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { links } from "@/config";

const ease = [0.2, 0, 0, 1] as const;

export function Hero() {
  return (
    <section className="relative isolate overflow-hidden border-b">
      <div className="bg-grid absolute inset-0 -z-10 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_0%,black,transparent)]" />
      <div className="absolute top-0 left-1/2 -z-10 h-64 w-[48rem] -translate-x-1/2 rounded-full bg-brand/10 blur-3xl" />

      <div className="mx-auto max-w-6xl px-4 pt-20 pb-16 sm:px-6 sm:pt-28 sm:pb-20">
        <motion.p
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease }}
          className="flex items-center gap-2 font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground"
        >
          <span className="size-1.5 rounded-full bg-brand" />
          End-to-end encrypted voting · Proof of concept
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.05, ease }}
          className="mt-6 max-w-4xl font-serif text-5xl leading-[1.02] tracking-tight text-balance sm:text-7xl"
        >
          Every vote sealed <em className="text-brand">before</em> it leaves your hands.
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease }}
          className="mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-muted-foreground"
        >
          SwissVote explores how Switzerland's direct democracy could move online without giving up the secrecy of the
          ballot box. Ballots are encrypted in the browser, identities reduced to one-way digests, and every entry lands
          on a ledger anyone can audit.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.18, ease }}
          className="mt-8 flex flex-wrap gap-3"
        >
          <Button size="lg" asChild>
            <a href="#ballot">Try the simulation</a>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <a href={links.landing} target="_blank" rel="noreferrer">
              Read the whitepaper <ArrowUpRight />
            </a>
          </Button>
        </motion.div>
      </div>
    </section>
  );
}
