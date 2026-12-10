import "./index.css";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { ThemeProvider } from "@/components/theme";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { basename, liveEnabled } from "@/config";
import NotFound from "@/pages/not-found";
import SimulationPage from "@/pages/simulation";

// Compared against the inlined env var (not `liveEnabled`) so a disabled build drops the page and its API client.
const LivePage = import.meta.env.VITE_ENABLE_LIVE !== "false" ? lazy(() => import("@/pages/live")) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider>
      <TooltipProvider delayDuration={300}>
        <BrowserRouter basename={basename}>
          <div className="flex min-h-svh flex-col">
            <SiteHeader />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<SimulationPage />} />
                {LivePage && (
                  <Route
                    path="/live"
                    element={
                      <Suspense>
                        <LivePage />
                      </Suspense>
                    }
                  />
                )}
                <Route path="/ws" element={<Navigate to={liveEnabled ? "/live" : "/"} replace />} />
                {!liveEnabled && <Route path="/live" element={<Navigate to="/" replace />} />}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <SiteFooter />
          </div>
        </BrowserRouter>
        <Toaster position="bottom-right" />
      </TooltipProvider>
    </ThemeProvider>
  </StrictMode>,
);
