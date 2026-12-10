import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-start px-4 pt-32 sm:px-6">
      <p className="text-8xl leading-none font-bold tracking-tighter text-brand">404</p>
      <h1 className="mt-6 max-w-3xl text-5xl leading-[0.95] font-bold tracking-[-0.04em]">
        This page was never on the ballot.
      </h1>
      <Button className="mt-8" asChild>
        <Link to="/">Back to the simulation</Link>
      </Button>
    </div>
  );
}
