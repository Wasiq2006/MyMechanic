// Report tokens are dynamic, so allow this route to block prerendering.
export const instant = false;

type ReportPageProps = {
  params: Promise<{ token: string }>;
};

export default async function ReportPage({ params }: ReportPageProps) {
  const { token } = await params;

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
        MyMechanic Report
      </p>
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
        Inspection report
      </h1>
      <p className="text-zinc-600">
        Report token: <span className="font-mono text-zinc-900">{token}</span>
      </p>
      <p className="max-w-2xl text-zinc-600">
        TODO (Amal): load inspection, photos, and AI-detected damages from
        Supabase and render a shareable report.
      </p>
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-500">
        Damage summary, annotated photos, and cost estimate go here.
      </div>
    </main>
  );
}
