"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Where an old address goes; a pure function for the tests. */
export function redirectTarget(to: string, search: string, { keepQuery = false, step }: { keepQuery?: boolean; step?: { to: string; param: string } }): string {
  const old = new URLSearchParams(search).get("step");
  if (step && old) return `${step.to}?${step.param}=${encodeURIComponent(old)}`;
  return keepQuery ? `${to}${search}` : to;
}

/**
 * Static export has no server redirects; this replaces the URL on the client.
 * `step` sends an old ?step= deep link elsewhere under another parameter (a war day: /gun/?day=).
 */
export function RootRedirect({ to, keepQuery = false, step }: { to: string; keepQuery?: boolean; step?: { to: string; param: string } }) {
  const router = useRouter();
  const stepTo = step?.to;
  const stepParam = step?.param;
  useEffect(
    () => router.replace(redirectTarget(to, window.location.search, { keepQuery, ...(stepTo && stepParam ? { step: { to: stepTo, param: stepParam } } : {}) })),
    [router, to, keepQuery, stepTo, stepParam],
  );
  return (
    <main className="parchment grid min-h-full place-items-center">
      <Link href={to} className="font-display text-2xl underline">
        Tarixin İçində
      </Link>
    </main>
  );
}
