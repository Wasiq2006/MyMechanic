import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-16">
        <header className="flex flex-col gap-4">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
            MyMechanic
          </p>
          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Settle car damage disputes in seconds, not days.
          </h1>
          <p className="max-w-2xl text-lg leading-8 text-zinc-600">
            Capture pickup and return photos, detect damage with AI, and share a
            clear inspection report with a single link.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/camera"
              className="inline-flex h-12 items-center justify-center rounded-full bg-zinc-950 px-6 text-sm font-medium text-white transition-colors hover:bg-zinc-800"
            >
              New inspection
            </Link>
            <a
              href="#recent"
              className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-300 px-6 text-sm font-medium text-zinc-900 transition-colors hover:bg-zinc-100"
            >
              View recent inspections
            </a>
          </div>
        </header>

        <section
          id="recent"
          className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        >
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold">Recent inspections</h2>
              <p className="mt-1 text-sm text-zinc-600">
                Inspection history will appear here once Supabase is connected.
              </p>
            </div>
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
              Foundation
            </span>
          </div>

          <div className="mt-6 rounded-xl border border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-500">
            No inspections yet. Start with a pickup/return photo capture.
          </div>
        </section>
      </main>
    </div>
  );
}
