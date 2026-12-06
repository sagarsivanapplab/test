"use client";
// no-story: renders nothing — it only reports Core Web Vitals from real visitors (CLAUDE.md §5).

import { useReportWebVitals } from "next/web-vitals";

// Real-user speed (field data) for the §5 targets, which are p75 on real devices — Lighthouse is lab data.
// Sends to our own /api/vitals with sendBeacon: no third-party script, no cookies, nothing CSP has to allow.
// Mounted once in app/[locale]/layout.tsx. NEXT_PUBLIC_VITALS_SAMPLE_RATE (0–1, default 1) thins busy sites.

const TRACKED = new Set(["LCP", "INP", "CLS", "TTFB", "FCP"]);
const SAMPLE_RATE = Number(process.env.NEXT_PUBLIC_VITALS_SAMPLE_RATE ?? "1");

let sampled: boolean | undefined;

// Module-level handler: useReportWebVitals needs a stable reference, or it re-subscribes on every render.
function report(metric: Parameters<Parameters<typeof useReportWebVitals>[0]>[0]) {
  if (!TRACKED.has(metric.name)) return;
  sampled ??= Math.random() < SAMPLE_RATE; // decided once per page load, so a visit is all-or-nothing
  if (!sampled) return;

  const body = JSON.stringify({
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    navigationType: metric.navigationType,
    path: window.location.pathname,
  });
  navigator.sendBeacon?.("/api/vitals", new Blob([body], { type: "application/json" }));
}

export function WebVitals() {
  useReportWebVitals(report);
  return null;
}
