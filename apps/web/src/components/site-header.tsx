import { NavLink } from "react-router";
import { GitHubIcon, LogoMark } from "@/components/brand";
import { ThemeToggle } from "@/components/theme";
import { Button } from "@/components/ui/button";
import { links, liveEnabled } from "@/config";
import { cn } from "@/lib/utils";

const nav = [
  { to: "/", label: "Simulation", suffix: "", end: true },
  { to: "/live", label: "Live", suffix: " election", end: false },
].filter((item) => liveEnabled || item.to !== "/live");

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 sm:gap-6 px-4 sm:px-6">
        <NavLink to="/" className="flex items-center gap-2.5 font-medium tracking-tight">
          <LogoMark className="size-6" />
          <span className="hidden min-[400px]:inline">SwissVote</span>
          <span className="hidden rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-muted-foreground sm:inline">
            Research preview
          </span>
        </NavLink>

        <nav className="flex items-center gap-0.5 text-sm sm:gap-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "rounded-md px-2.5 py-1.5 whitespace-nowrap sm:px-3 text-muted-foreground transition-colors hover:text-foreground",
                  isActive && "bg-accent text-foreground",
                )
              }
            >
              {item.label}
              <span className="hidden sm:inline">{item.suffix}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" asChild>
            <a href={links.repo} target="_blank" rel="noreferrer" aria-label="Source on GitHub">
              <GitHubIcon />
            </a>
          </Button>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
