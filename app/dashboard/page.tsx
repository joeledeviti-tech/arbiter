"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function DashboardPage() {
  const router = useRouter();
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    async function controllaUtente() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
      } else {
        setEmail(user.email ?? null);
      }
    }
    controllaUtente();
  }, [router]);

  async function esci() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-3xl px-6 py-20">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          Area personale
        </p>
        <h1 className="mt-3 text-4xl font-semibold">I tuoi tornei</h1>
        <p className="mt-4 text-neutral-600">
          {email ? `Sei dentro come ${email}.` : "Caricamento..."}
        </p>
        <p className="mt-2 text-neutral-600">
          Qui compariranno i tornei che crei e quelli condivisi con te.
        </p>
        <button
          onClick={esci}
          className="mt-10 rounded-md border border-neutral-300 bg-white px-5 py-3"
        >
          Esci
        </button>
      </div>
    </main>
  );
}