// ABOUTME: Catch-all route page for unknown URLs under the root layout.
// ABOUTME: Presents a full-viewport gradient backdrop, animated mascot, quote, and a link back to `/`.

import { Link } from "react-router";

import { NotFoundMascotLottie } from "@/components/not-found/not-found-mascot-lottie";
import { AnimatedGradientBackground } from "@/components/ui/animated-gradient-background";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  return (
    <main className="relative min-h-svh overflow-hidden" id="main-content">
      <AnimatedGradientBackground breathing />

      <div className="relative z-10 flex min-h-svh flex-col items-center justify-center px-4 py-16 text-center">
        <section className="max-w-lg space-y-6 rounded-2xl border border-white/15 bg-black/35 px-8 py-10 shadow-2xl backdrop-blur-md supports-backdrop-filter:bg-black/25">
          <NotFoundMascotLottie maxWidthPx={260} />
          <h1 className="text-6xl font-semibold tracking-tight text-white tabular-nums sm:text-7xl">
            404
          </h1>
          <figure className="space-y-2 text-lg text-white/85 md:text-xl">
            <blockquote>
              <p>“Sometimes being lost is the best way to find yourself.”</p>
            </blockquote>
            <figcaption className="text-sm text-white/65">
              ― LJ Vanier, <cite>Ether: Into the Nemesis</cite>
            </figcaption>
          </figure>
          <div className="flex justify-center pt-2">
            <Button asChild size="lg" variant="secondary" className="shadow-lg">
              <Link to="/">Back to Home</Link>
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
