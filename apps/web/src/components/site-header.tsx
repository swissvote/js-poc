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
    <header className="sticky top-0 z-40 border-b-2 border-foreground bg-background">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-3 sm:gap-6 px-4 sm:px-6">
        <NavLink to="/" className="flex items-center gap-2.5 text-lg font-bold tracking-tight">
          <LogoMark className="size-7" />
          <span className="hidden min-[400px]:inline">SwissVote</span>
          <span className="hidden border border-foreground px-1.5 py-0.5 text-[10px] font-bold tracking-wider uppercase sm:inline">
            Research preview
          </span>
        </NavLink>

        <nav className="flex h-full items-stretch gap-0.5 text-sm font-medium sm:gap-1">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "relative flex items-center px-2.5 whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground sm:px-3",
                  "after:absolute after:inset-x-2.5 after:-bottom-0.5 after:h-1 after:bg-brand after:opacity-0 after:transition-opacity sm:after:inset-x-3",
                  isActive && "text-foreground after:opacity-100",
                )
              }
            >
              <span>
                {item.label}
                <span className="hidden sm:inline">{item.suffix}</span>
              </span>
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
