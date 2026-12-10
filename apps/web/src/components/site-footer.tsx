import { links, sha, version } from "@/config";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-6">
        <p>© {new Date().getFullYear()} SwissVote. A proof of concept for verifiable digital democracy.</p>
        <div className="flex items-center gap-4 font-mono text-xs sm:ml-auto">
          <a className="hover:text-foreground" href={links.landing}>
            Whitepaper
          </a>
          <a className="hover:text-foreground" href={links.release}>
            {version}
          </a>
          {sha && (
            <a className="hover:text-foreground" href={links.commit}>
              {sha.slice(0, 7)}
            </a>
          )}
        </div>
      </div>
    </footer>
  );
}
