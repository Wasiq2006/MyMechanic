export default function CameraPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-[0.2em] text-zinc-500">
        MyMechanic
      </p>
      <h1 className="text-3xl font-semibold tracking-tight text-zinc-950">
        Capture inspection photos
      </h1>
      <p className="max-w-2xl text-zinc-600">
        TODO (Talha): capture/upload pickup and return photos, store them in
        Supabase Storage, then send URLs to the AI analysis API.
      </p>
      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-sm text-zinc-500">
        Camera/upload UI goes here.
      </div>
    </main>
  );
}
