// ABOUTME: Public landing page. Primary CTA routes into the app shell (design system reference route).
// ABOUTME: Replace copy + visuals per fork; primary CTA targets the in-repo design system route.
import { Link } from "react-router";

import { Button } from "@/components/ui/button";

export function LandingPage() {
  return (
    <main className="grid min-h-svh place-items-center bg-canvas px-6 py-20" id="main-content">
      <section className="w-full max-w-2xl space-y-8 text-center">
        <p className="font-utility text-[11px] font-semibold uppercase tracking-[0.10em] text-ink-soft">
          Parity
        </p>
        <h1 className="text-balance font-display text-[56px] font-semibold leading-[1.02] text-ink sm:text-[72px] sm:leading-[0.98]">
          Production-grade scaffold. Prototype-grade features.
        </h1>
        <p className="text-pretty text-[20px] leading-[1.50] text-ink-soft">
          Copy, initialize project identifiers, and start building. Container, CI/CD, IaC, and
          pre-commit are wired from day one.
        </p>
        <div className="flex justify-center">
          <Button asChild size="lg">
            <Link to="/design-system">Get Started</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
