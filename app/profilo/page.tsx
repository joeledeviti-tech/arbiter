"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function ProfiloPage() {
  const router = useRouter();
  const [utenteId, setUtenteId] = useState("");
  const [emailAttuale, setEmailAttuale] = useState("");
  const [nuovaEmail, setNuovaEmail] = useState("");
  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [ruolo, setRuolo] = useState("entrambi");
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [messaggio, setMessaggio] = useState("Caricamento...");
  const [caricamento, setCaricamento] = useState(false);
  const [eliminaAperto, setEliminaAperto] = useState(false);
  const [nuovaPassword, setNuovaPassword] = useState("");
  const [confermaPassword, setConfermaPassword] = useState("");

  useEffect(() => {
    async function carica() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.push("/login");
        return;
      }

      setUtenteId(user.id);
      setEmailAttuale(user.email ?? "");
      setNuovaEmail(user.email ?? "");

      const { data } = await supabase
        .from("profiles")
        .select("nome, cognome, ruolo, foto_url")
        .eq("id", user.id)
        .single();

      if (data) {
        setNome(data.nome);
        setCognome(data.cognome);
        setRuolo(data.ruolo);
        setFotoUrl(data.foto_url);
      }

      setMessaggio("");
    }
    carica();
  }, [router]);

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    const { error } = await supabase.from("profiles").upsert({
      id: user.id,
      nome,
      cognome,
      ruolo,
      email: user.email,
      foto_url: fotoUrl,
    });

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }

    setMessaggio("Profilo salvato.");
  }

  async function caricaFoto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !utenteId) return;

    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const estensione = file.name.split(".").pop() ?? "jpg";
    const percorso = `${utenteId}/foto.${estensione}`;

    const { error: erroreCaricamento } = await supabase.storage
      .from("avatars")
      .upload(percorso, file, { upsert: true });

    if (erroreCaricamento) {
      setCaricamento(false);
      setMessaggio("Errore foto: " + erroreCaricamento.message);
      return;
    }

    const { data } = supabase.storage.from("avatars").getPublicUrl(percorso);
    const url = `${data.publicUrl}?v=${Date.now()}`;
    setFotoUrl(url);

    const { error } = await supabase
      .from("profiles")
      .update({ foto_url: url })
      .eq("id", utenteId);

    setCaricamento(false);
    if (error) {
      setMessaggio("Foto caricata, ma errore nel profilo: " + error.message);
      return;
    }

    setMessaggio("Foto profilo aggiornata.");
  }

  async function cambiaEmail(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      email: nuovaEmail.trim(),
    });

    setCaricamento(false);
    if (error) {
      setMessaggio("Errore email: " + error.message);
      return;
    }

    setMessaggio(
      "Ti abbiamo mandato un'email di conferma al nuovo indirizzo. Aprila per completare il cambio."
    );
  }

  async function cambiaPassword(e: React.FormEvent) {
    e.preventDefault();
    if (nuovaPassword.length < 6) {
      setMessaggio("Errore: la password deve avere almeno 6 caratteri.");
      return;
    }
    if (nuovaPassword !== confermaPassword) {
      setMessaggio("Errore: le due password non coincidono.");
      return;
    }
    setCaricamento(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      password: nuovaPassword,
    });
    setCaricamento(false);
    if (error) {
      setMessaggio("Errore cambio password: " + error.message);
      return;
    }
    setNuovaPassword("");
    setConfermaPassword("");
    setMessaggio("Password cambiata. La prossima volta entra con la nuova.");
  }

  async function esci() {
    setCaricamento(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  async function eliminaAccount() {
    setCaricamento(true);
    setMessaggio("");

    const supabase = createClient();
    const { error } = await supabase.rpc("elimina_mio_account");

    if (error) {
      setCaricamento(false);
      setEliminaAperto(false);
      setMessaggio("Errore eliminazione account: " + error.message);
      return;
    }

    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";
  const iniziali = `${nome.charAt(0)}${cognome.charAt(0)}`.toUpperCase() || "?";

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <div className="mx-auto max-w-md px-6 py-20">
        <h1 className="text-3xl font-semibold">Il tuo profilo</h1>
        <p className="mt-4 text-neutral-600">
          Nome, ruolo e foto che gli altri vedono in Arbiter.
        </p>

        <div className="mt-8 flex items-center gap-4">
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={fotoUrl}
              alt="Foto profilo"
              className="h-20 w-20 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-neutral-900 text-xl font-semibold text-white">
              {iniziali}
            </div>
          )}
          <div>
            <label className="cursor-pointer rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">
              Cambia foto
              <input
                type="file"
                accept="image/*"
                onChange={caricaFoto}
                className="hidden"
              />
            </label>
            <p className="mt-2 text-sm text-neutral-500">
              Se non metti la foto, restano le iniziali.
            </p>
          </div>
        </div>

        <form onSubmit={salva} className="mt-8 space-y-4">
          <div>
            <label className={labelClass}>Nome</label>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Cognome</label>
            <input
              required
              value={cognome}
              onChange={(e) => setCognome(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Il tuo ruolo</label>
            <select
              value={ruolo}
              onChange={(e) => setRuolo(e.target.value)}
              className={inputClass}
            >
              <option value="arbitro">Solo arbitro</option>
              <option value="organizzatore">Solo organizzatore</option>
              <option value="entrambi">Arbitro e organizzatore</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={caricamento}
            className="w-full rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50"
          >
            {caricamento ? "Salvataggio..." : "Salva profilo"}
          </button>
        </form>

        <div className="mt-12 border-t border-neutral-200 pt-8">
          <h2 className="text-xl font-semibold">Email</h2>
          <p className="mt-2 text-sm text-neutral-600">
            Email attuale: <span className="font-medium">{emailAttuale}</span>
          </p>
          <form onSubmit={cambiaEmail} className="mt-4 space-y-4">
            <div>
              <label className={labelClass}>Nuova email</label>
              <input
                type="email"
                required
                value={nuovaEmail}
                onChange={(e) => setNuovaEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <button
              type="submit"
              disabled={caricamento || nuovaEmail.trim() === emailAttuale}
              className="w-full rounded-md border border-neutral-300 bg-white px-5 py-3 disabled:opacity-50"
            >
              Cambia email
            </button>
          </form>
          <p className="mt-3 text-sm text-neutral-500">
            Il cambio si completa aprendo l&apos;email di conferma che arriva
            al nuovo indirizzo.
          </p>
        </div>

        <div className="mt-12 border-t border-neutral-200 pt-8">
          <h2 className="text-xl font-semibold">Password</h2>
          <form onSubmit={cambiaPassword} className="mt-4 space-y-4">
            <div>
              <label className={labelClass}>Nuova password</label>
              <input type="password" required value={nuovaPassword} onChange={(e) => setNuovaPassword(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Ripeti la nuova password</label>
              <input type="password" required value={confermaPassword} onChange={(e) => setConfermaPassword(e.target.value)} className={inputClass} />
            </div>
            <button type="submit" disabled={caricamento} className="w-full rounded-md border border-neutral-300 bg-white px-5 py-3 transition active:scale-[0.99] disabled:opacity-50">
              Cambia password
            </button>
          </form>
        </div>

        <div className="mt-12 border-t border-neutral-200 pt-8">
          <h2 className="text-xl font-semibold">Account</h2>
          <button
            onClick={esci}
            disabled={caricamento}
            className="mt-4 w-full rounded-md border border-neutral-300 bg-white px-5 py-3 disabled:opacity-50"
          >
            Esci
          </button>
          <button
            onClick={() => setEliminaAperto(true)}
            disabled={caricamento}
            className="mt-3 w-full rounded-md border border-red-300 bg-white px-5 py-3 text-red-700 disabled:opacity-50"
          >
            Elimina account
          </button>
        </div>

        {messaggio && messaggio !== "Caricamento..." && (
          <div className={messaggio.startsWith("Errore") ? "fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-md rounded-lg bg-red-700 px-5 py-4 text-center font-medium text-white shadow-xl" : "fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-md rounded-lg bg-neutral-900 px-5 py-4 text-center font-medium text-white shadow-xl"}>
            {messaggio}
            <button onClick={() => setMessaggio("")} className="ml-3 underline">Chiudi</button>
          </div>
        )}
        <p className="mt-6 text-sm text-neutral-600">
          <a href="/dashboard" className="underline">
            Torna ai tuoi tornei
          </a>
        </p>
      </div>

      {eliminaAperto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Eliminare l&apos;account?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Verranno cancellati il tuo profilo, i tornei creati da te e la
              tua presenza negli altri tornei. Non si può tornare indietro.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={eliminaAccount}
                disabled={caricamento}
                className="rounded-md bg-red-700 px-5 py-3 text-white disabled:opacity-50"
              >
                {caricamento ? "Eliminazione..." : "Sì, elimina account"}
              </button>
              <button
                onClick={() => setEliminaAperto(false)}
                disabled={caricamento}
                className="rounded-md border border-neutral-300 bg-white px-5 py-3 disabled:opacity-50"
              >
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
