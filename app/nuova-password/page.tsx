"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function NuovaPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [conferma, setConferma] = useState("");
  const [messaggio, setMessaggio] = useState("");
  const [pronto, setPronto] = useState(false);
  const [caricamento, setCaricamento] = useState(false);

  useEffect(() => {
    async function controlla() {
      const supabase = createClient();

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session) {
        setPronto(true);
        return;
      }

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, nuovaSessione) => {
        if (nuovaSessione) {
          setPronto(true);
        }
      });

      window.setTimeout(() => {
        setPronto((valore) => {
          if (!valore) {
            setMessaggio(
              "Link non valido o scaduto. Richiedi un nuovo link dalla pagina Password dimenticata."
            );
          }
          return valore;
        });
      }, 3000);

      return () => subscription.unsubscribe();
    }

    controlla();
  }, []);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    setMessaggio("");

    if (password.length < 6) {
      setMessaggio("La password deve avere almeno 6 caratteri.");
      return;
    }

    if (password !== conferma) {
      setMessaggio("Le due password non coincidono.");
      return;
    }

    setCaricamento(true);

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });

    setCaricamento(false);

    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }

    router.push("/dashboard");
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-4xl font-semibold">Nuova password</h1>

        <form
          onSubmit={salva}
          className="mt-10 rounded-lg border border-neutral-200 bg-white p-6"
        >
          <div>
            <label className="block text-sm font-medium">Nuova password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
            />
          </div>

          <div className="mt-5">
            <label className="block text-sm font-medium">
              Ripeti la nuova password
            </label>
            <input
              type="password"
              required
              value={conferma}
              onChange={(e) => setConferma(e.target.value)}
              className={inputClass}
            />
          </div>

          {messaggio && (
            <p className="mt-4 text-sm text-red-700">{messaggio}</p>
          )}

          <button
            type="submit"
            disabled={!pronto || caricamento}
            className="mt-6 w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento
              ? "Salvataggio..."
              : pronto
                ? "Salva nuova password"
                : "Controllo link..."}
          </button>
        </form>
      </div>
    </main>
  );
}
