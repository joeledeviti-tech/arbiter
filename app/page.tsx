export default function Home() {
  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          Gestione tornei di scacchi
        </p>
        <h1 className="mt-3 text-5xl font-semibold">Arbiter</h1>
        <p className="mt-4 text-lg text-neutral-600">
          Tornei svizzeri, gironi all&apos;italiana ed eliminazione diretta,
          per arbitri e organizzatori.
        </p>
        <div className="mt-10 flex gap-3">
          <a
            href="/login"
            className="rounded-md bg-neutral-900 px-5 py-3 text-white"
          >
            Accedi
          </a>
          <a
            href="/registrati"
            className="rounded-md border border-neutral-300 bg-white px-5 py-3"
          >
            Registrati
          </a>
        </div>
      </div>
    </main>
  );
}