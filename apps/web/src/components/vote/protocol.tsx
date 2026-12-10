import { cn } from "@/lib/utils";

const STEPS = [
  { title: "Commit", body: "Your voter ID is hashed locally with SHA-256. Only the digest ever leaves the device." },
  {
    title: "Seal",
    body: "Your choice is encrypted with ElGamal under the election's public key, in the browser, by the same Rust code the server runs.",
  },
  { title: "Publish", body: "Digest and ciphertext are appended to a public ledger anyone can audit." },
  {
    title: "Tally",
    body: "The key holder adds up the encrypted ballots and decrypts one total per option, with timings.",
  },
];

export function Protocol({ active }: { active: number }) {
  return (
    <ol className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map((step, i) => {
        const state = i < active ? "done" : i === active ? "active" : "todo";
        return (
          <li key={step.title} data-state={state} className="relative border-t-2 border-border pt-4">
            <span
              className={cn(
                "absolute inset-x-0 -top-0.5 h-0.5 origin-left scale-x-0 bg-foreground transition-transform duration-700 ease-out",
                state === "done" && "scale-x-100",
                state === "active" && "scale-x-100 bg-brand",
              )}
            />
            <span
              className={cn(
                "block text-6xl leading-none font-bold tracking-tighter tabular-nums transition-colors duration-500",
                state === "active" ? "text-brand" : state === "done" ? "text-foreground" : "text-foreground/15",
              )}
            >
              {i + 1}
            </span>
            <h3 className="mt-6 text-lg font-bold tracking-tight">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">{step.body}</p>
          </li>
        );
      })}
    </ol>
  );
}
