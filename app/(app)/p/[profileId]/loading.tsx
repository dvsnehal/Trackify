// Shown by Next while any profile page (Today, Results, a test, the doctor sheet) loads its data.
// Same frame as the page, so nothing jumps when the content arrives. Pulse only without reduced motion.
export default function Loading() {
  const bar = "rounded-full bg-surface motion-safe:animate-pulse";
  return (
    <div className="flex min-h-dvh flex-col" role="status" aria-label="Loading">
      <div className="bg-petrol">
        <div className="mx-auto max-w-[1080px] px-4 pb-8 pt-4 md:px-8">
          <div className="h-12 w-56 rounded-full bg-petrol-2" />
          <div className="mt-6 h-10 w-48 rounded-full bg-petrol-2" />
          <div className="mt-3 h-4 w-40 rounded-full bg-petrol-2" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-[1080px] px-4 pt-7 md:px-8">
        <div className={`h-11 w-72 ${bar}`} />
        <div className="mt-6 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <div key={i} className="h-64 rounded-block bg-surface motion-safe:animate-pulse" />)}
        </div>
      </div>
      <span className="sr-only">Loading…</span>
    </div>
  );
}
