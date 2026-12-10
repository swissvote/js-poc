import { Fingerprint, Lock, ScrollText, Sigma } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: Fingerprint,
    title: "Commit",
    body: "Your voter ID is hashed locally with SHA-256. Only the digest ever leaves the device.",
  },
  {
    icon: Lock,
    title: "Seal",
    body: "Your choice is encrypted with RSA-OAEP under the election's public key, in the browser.",
  },
  {
    icon: ScrollText,
    title: "Publish",
    body: "Digest and ciphertext are appended to a public ledger anyone can audit.",
  },
  { icon: Sigma, title: "Tally", body: "The key holder decrypts the ledger and publishes the count, with timings." },
];

export function Protocol({ active }: { active: number }) {
  return (
    <ol className="grid grid-cols-1 overflow-hidden rounded-xl border bg-card sm:grid-cols-2 lg:grid-cols-4">
      {STEPS.map((step, i) => {
        const state = i < active ? "done" : i === active ? "active" : "todo";
        return (
          <li
            key={step.title}
            data-state={state}
            className="group relative border-b p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-r lg:border-b-0 lg:last:border-r-0"
          >
            <span
              className={cn(
                "absolute inset-x-0 top-0 h-px origin-left scale-x-0 bg-brand transition-transform duration-700 ease-out",
                state !== "todo" && "scale-x-100",
              )}
            />
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
              <step.icon
                className={cn(
                  "size-4 text-muted-foreground transition-colors",
                  state === "active" && "text-brand",
                  state === "done" && "text-foreground",
                )}
              />
            </div>
            <h3 className="mt-6 font-medium tracking-tight">{step.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-pretty text-muted-foreground">{step.body}</p>
          </li>
        );
      })}
    </ol>
  );
}
