"use client";

import { buttonClass } from "@/components/ui";

// Deliberately shows nothing from the error itself: messages can contain health data (§6).
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-[680px] px-4 py-16">
      <h1 className="font-display text-4xl font-bold">Something went wrong</h1>
      <p className="mt-3 text-lg">It&rsquo;s a problem on our side, and your saved reports are safe. Please try again.</p>
      <button type="button" onClick={reset} className={buttonClass("primary", "mt-6")}>Try again</button>
    </main>
  );
}
