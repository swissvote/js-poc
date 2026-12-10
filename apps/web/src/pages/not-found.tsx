import { Link } from "react-router";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-start px-4 pt-32 sm:px-6">
      <p className="font-mono text-xs text-brand">404</p>
      <h1 className="mt-3 font-serif text-5xl tracking-tight">This page was never on the ballot.</h1>
      <Button className="mt-8" asChild>
        <Link to="/">Back to the simulation</Link>
      </Button>
    </div>
  );
}
