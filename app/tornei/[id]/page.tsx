"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  calcolaClassifica,
  generaAccoppiamentiSvizzero,
  puntiRisultato,
} from "@/lib/svizzero";
import { generaAccoppiamentiGirone } from "@/lib/girone";
import {
  generaAccoppiamentiEliminazione,
  turniEliminazione,
} from "@/lib/eliminazione";
import { nomeFileCsv, numeroCsv, scaricaCsv } from "@/lib/csv";
import {
  notePredefinite,
  premiPredefiniti,
  tempiDiGioco,
} from "@/lib/opzioni-locandina";

type Torneo = {
  id: string;
  creator_id: string;
  nome: string;
  formato: string;
  turni: number;
  luogo: string | null;
  data: string | null;
  ora: string | null;
  ora_fine: string | null;
  quota: number | null;
  tempo: string | null;
  premi: string | null;
  scadenza_iscrizioni: string | null;
  ora_scadenza_iscrizioni: string | null;
  max_giocatori: number | null;
  contatto: string | null;
  note: string | null;
  stato: string;
  pubblico: boolean;
  iscrizioni_aperte: boolean;
  premi_cumulabili: boolean;
  premi_posti_generali: number;
  premi_categoria: boolean;
  premi_senza_elo: boolean;
  premi_fascia_elo: number | null;
  premi_lista: PremioLista[] | null;
  categorie: boolean;
  tipo_torneo: string;
  sezioni: string[] | null;
  sezioni_unite: string[][] | null;
};

type Giocatore = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  titolo: string | null;
  categoria: string | null;
  anno_nascita: number | null;
  club: string | null;
  quota_pagata: boolean;
  ritirato: boolean;
  sezione: string | null;
  bye_prossimo_turno: boolean;
  punti_bye: number;
};

type Partita = {
  id: string;
  turno: number;
  scacchiera: number;
  bianco_id: string | null;
  nero_id: string | null;
  risultato: string | null;
  sezione: string | null;
};


function IconaMatita() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

function IconaCestino() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
      <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
      <line x1="10" x2="10" y1="11" y2="17" />
      <line x1="14" x2="14" y1="11" y2="17" />
    </svg>
  );
}

function IconaPausa() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="6" y="4" width="4" height="16" rx="1" />
      <rect x="14" y="4" width="4" height="16" rx="1" />
    </svg>
  );
}

function IconaPlay() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="6 3 20 12 6 21 6 3" />
    </svg>
  );
}


function IconaFrecciaIndietro() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m12 19-7-7 7-7" /><path d="M19 12H5" />
    </svg>
  );
}

function IconaDocumento() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" />
    </svg>
  );
}

function IconaPersonaPiu() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 21a8 8 0 0 1 13.292-6" /><circle cx="10" cy="8" r="5" />
      <path d="M19 16v6" /><path d="M22 19h-6" />
    </svg>
  );
}

function categoriaDaAnno(annoNascita: number | null, dataTorneo: string | null) {
  if (!annoNascita) return null;
  const annoTorneo = dataTorneo
    ? Number(dataTorneo.slice(0, 4))
    : new Date().getFullYear();
  const eta = annoTorneo - annoNascita;
  if (eta <= 8) return "U8";
  if (eta <= 10) return "U10";
  if (eta <= 12) return "U12";
  if (eta <= 14) return "U14";
  if (eta <= 16) return "U16";
  if (eta <= 18) return "U18";
  if (eta <= 20) return "U20";
  if (eta >= 65) return "Over 65";
  if (eta >= 50) return "Over 50";
  return "Senior";
}

const sezioniPossibili = [
  "U8", "U10", "U12", "U14", "U16", "U18", "U20", "Senior", "Over 50", "Over 65",
];


function sezioneDelGiocatore(
  giocatore: { sezione?: string | null; categoria?: string | null; anno_nascita?: number | null },
  dataTorneo: string | null
) {
  return (
    giocatore.sezione ??
    giocatore.categoria ??
    categoriaDaAnno(giocatore.anno_nascita ?? null, dataTorneo) ??
    ""
  );
}

type PremioLista = {
  tipo: string;
  dettaglio: string;
  descrizione: string;
};

const tipiPremio: Record<string, string> = {
  posto1: "1° classificato",
  posto2: "2° classificato",
  posto3: "3° classificato",
  posto4: "4° classificato",
  posto5: "5° classificato",
  categoria: "Miglior giocatore di categoria",
  fascia: "Miglior giocatore sotto fascia Elo",
  senza_elo: "Miglior giocatore senza Elo",
  sezione1: "1° di categoria",
  sezione2: "2° di categoria",
  sezione3: "3° di categoria",
};

function nomePremio(premio: PremioLista) {
  if (premio.tipo === "categoria")
    return `Miglior ${premio.dettaglio || "categoria"}`;
  if (premio.tipo.startsWith("sezione"))
    return `${premio.tipo.slice(-1)}° ${premio.dettaglio || "categoria"}`;
  if (premio.tipo === "fascia")
    return `Miglior Elo sotto ${premio.dettaglio || "?"}`;
  return tipiPremio[premio.tipo] ?? premio.tipo;
}

type Iscrizione = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  categoria: string | null;
  anno_nascita: number | null;
  club: string | null;
  contatto: string | null;
  stato: string;
  created_at: string;
};

type MembroStaff = {
  user_id: string;
  nome: string;
  cognome: string;
  foto_url: string | null;
  ruolo_torneo: string;
  ruolo_profilo: string;
  creatore: boolean;
};

const nomiFormato: Record<string, string> = {
  svizzero: "Sistema svizzero",
  girone: "Girone all'italiana",
  eliminazione: "Eliminazione diretta",
};

const nomiRuolo: Record<string, string> = {
  arbitro: "Arbitro",
  organizzatore: "Organizzatore",
  entrambi: "Organizzatore / Arbitro",
};

const risultatiPossibili = ["1-0", "1/2-1/2", "0-1", "1-0F", "0-1F", "0-0F"];
const risultatiEliminazione = ["1-0", "0-1", "1-0F", "0-1F"];

function oggiLocale() {
  const adesso = new Date();
  const anno = adesso.getFullYear();
  const mese = String(adesso.getMonth() + 1).padStart(2, "0");
  const giorno = String(adesso.getDate()).padStart(2, "0");
  return `${anno}-${mese}-${giorno}`;
}

function nomeGiocatore(giocatore?: Giocatore) {
  if (!giocatore) return "—";
  return `${giocatore.cognome} ${giocatore.nome}`;
}

function Avatar({
  fotoUrl,
  nome,
  cognome,
  dimensione = "h-10 w-10",
}: {
  fotoUrl: string | null;
  nome: string;
  cognome: string;
  dimensione?: string;
}) {
  if (fotoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fotoUrl}
        alt={`Foto di ${nome} ${cognome}`}
        className={`${dimensione} rounded-full object-cover`}
      />
    );
  }

  return (
    <span
      className={`flex ${dimensione} items-center justify-center rounded-full bg-neutral-900 text-sm font-semibold text-white`}
    >
      {`${nome.charAt(0)}${cognome.charAt(0)}`.toUpperCase()}
    </span>
  );
}

function TorneoPageInterna() {
  const router = useRouter();
  const params = useParams();
  const [mioId, setMioId] = useState<string | null>(null);
  const [torneo, setTorneo] = useState<Torneo | null>(null);
  const [giocatori, setGiocatori] = useState<Giocatore[]>([]);
  const [partite, setPartite] = useState<Partita[]>([]);
  const [staff, setStaff] = useState<MembroStaff[]>([]);
  const [iscrizioni, setIscrizioni] = useState<Iscrizione[]>([]);
  const [ruoloTorneo, setRuoloTorneo] = useState<string | null>(null);
  const [sonoCreatore, setSonoCreatore] = useState(false);
  const [turnoVisto, setTurnoVisto] = useState<number | null>(null);
  const [sezioneAttiva, setSezioneAttiva] = useState<string | null>(null);
  const [mioProfilo, setMioProfilo] = useState<{
    nome: string;
    cognome: string;
    foto_url: string | null;
  } | null>(null);
  const [messaggio, setMessaggio] = useState("Caricamento...");
  const [membroDaRimuovere, setMembroDaRimuovere] =
    useState<MembroStaff | null>(null);
  const [giocatoreDaEliminare, setGiocatoreDaEliminare] =
    useState<Giocatore | null>(null);
  const [giocatoreDaModificare, setGiocatoreDaModificare] =
    useState<Giocatore | null>(null);
  const [modNomeGiocatore, setModNomeGiocatore] = useState("");
  const [modCognomeGiocatore, setModCognomeGiocatore] = useState("");
  const [modEloGiocatore, setModEloGiocatore] = useState("");
  const [modTitoloGiocatore, setModTitoloGiocatore] = useState("");
  const [modCategoriaGiocatore, setModCategoriaGiocatore] = useState("");
  const [modAnnoNascitaGiocatore, setModAnnoNascitaGiocatore] = useState("");
  const [modSezioneGiocatore, setModSezioneGiocatore] = useState("");
  const [modClubGiocatore, setModClubGiocatore] = useState("");
  const [modQuotaGiocatore, setModQuotaGiocatore] = useState(false);
  const [annullaTorneoAperto, setAnnullaTorneoAperto] = useState(false);
  const [eliminaTurnoAperto, setEliminaTurnoAperto] = useState(false);
  const [correzioneAperta, setCorrezioneAperta] = useState(false);
  const [bozzaAccoppiamenti, setBozzaAccoppiamenti] = useState<
    Array<{ scacchiera: number; bianco_id: string; nero_id: string }>
  >([]);
  const [erroreCorrezione, setErroreCorrezione] = useState("");
  const [impostazioniAperte, setImpostazioniAperte] = useState(false);
  const [classificaFinaleAperta, setClassificaFinaleAperta] = useState(false);
  const [exportAperto, setExportAperto] = useState<
    "classifica" | "accoppiamenti" | "giocatori" | "tabellone" | null
  >(null);

  const [nome, setNome] = useState("");
  const [cognome, setCognome] = useState("");
  const [elo, setElo] = useState("");
  const [titolo, setTitolo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [annoNascita, setAnnoNascita] = useState("");
  const [club, setClub] = useState("");
  const [quotaPagata, setQuotaPagata] = useState(false);
  const [caricamento, setCaricamento] = useState(false);

  const [modNome, setModNome] = useState("");
  const [modFormato, setModFormato] = useState("svizzero");
  const [modTurni, setModTurni] = useState(5);
  const [modLuogo, setModLuogo] = useState("");
  const [modData, setModData] = useState("");
  const [dataMinima, setDataMinima] = useState("");
  const [modOra, setModOra] = useState("");
  const [modOraFine, setModOraFine] = useState("");
  const [modQuota, setModQuota] = useState("");
  const [modTempo, setModTempo] = useState("");
  const [modTempoPersonalizzato, setModTempoPersonalizzato] = useState(false);
  const [modPremi, setModPremi] = useState("");
  const [modPremiPersonalizzati, setModPremiPersonalizzati] = useState(false);
  const [modScadenza, setModScadenza] = useState("");
  const [modOraScadenza, setModOraScadenza] = useState("");
  const [linkCopiato, setLinkCopiato] = useState("");
  const [modMaxGiocatori, setModMaxGiocatori] = useState("");
  const [modContatto, setModContatto] = useState("");
  const [modNote, setModNote] = useState("");
  const [modPubblico, setModPubblico] = useState(false);
  const [modIscrizioniAperte, setModIscrizioniAperte] = useState(false);
  const [modPremiCumulabili, setModPremiCumulabili] = useState(false);
  const [modPremiPostiGenerali, setModPremiPostiGenerali] = useState(3);
  const [modPremiCategoria, setModPremiCategoria] = useState(true);
  const [modPremiSenzaElo, setModPremiSenzaElo] = useState(false);
  const [modPremiFasciaElo, setModPremiFasciaElo] = useState("");
  const [modPremiLista, setModPremiLista] = useState<PremioLista[]>([]);
  const [modCategorie, setModCategorie] = useState(true);
  const [modTipoTorneo, setModTipoTorneo] = useState("categorie");
  const [modSezioni, setModSezioni] = useState<string[]>([]);
  const [modSezioniUnite, setModSezioniUnite] = useState<string[][]>([]);
  const [unisciScelte, setUnisciScelte] = useState<string[]>([]);

  const puoArbitrare =
    sonoCreatore || ruoloTorneo === "arbitro" || ruoloTorneo === "entrambi";
  const puoOrganizzare =
    sonoCreatore ||
    ruoloTorneo === "organizzatore" ||
    ruoloTorneo === "entrambi";

  const carica = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    setMioId(user.id);

    const { data: profilo } = await supabase
      .from("profiles")
      .select("nome, cognome, foto_url")
      .eq("id", user.id)
      .single();

    setMioProfilo(profilo ?? null);

    const { data: torneoData, error } = await supabase
      .from("tournaments")
      .select("*")
      .eq("id", params.id)
      .single();

    if (error || !torneoData) {
      setMessaggio("Torneo non trovato.");
      return;
    }

    setTorneo(torneoData);
    setSonoCreatore(torneoData.creator_id === user.id);
    setMessaggio("");

    const { data: membro } = await supabase
      .from("tournament_members")
      .select("ruolo")
      .eq("tournament_id", params.id)
      .eq("user_id", user.id)
      .single();

    setRuoloTorneo(membro?.ruolo ?? null);

    const { data: staffData } = await supabase.rpc("lista_staff", {
      p_tournament_id: params.id,
    });

    setStaff(staffData ?? []);

    const { data: giocatoriData } = await supabase
      .from("players")
      .select("*")
      .eq("tournament_id", params.id)
      .order("elo", { ascending: false, nullsFirst: false })
      .order("cognome", { ascending: true });

    setGiocatori(giocatoriData ?? []);

    const { data: partiteData } = await supabase
      .from("matches")
      .select("*")
      .eq("tournament_id", params.id)
      .order("turno", { ascending: true })
      .order("scacchiera", { ascending: true });

    setPartite(partiteData ?? []);

    const { data: iscrizioniData } = await supabase
      .from("iscrizioni")
      .select("*")
      .eq("tournament_id", params.id)
      .eq("stato", "in_attesa")
      .order("created_at", { ascending: true });

    setIscrizioni(iscrizioniData ?? []);
  }, [params.id, router]);

  useEffect(() => {
    setDataMinima(oggiLocale());
    carica();
  }, [carica]);

  const staffOrdinato = useMemo(() => {
    return [...staff].sort((a, b) => {
      const peso = (membro: MembroStaff) => {
        if (membro.creatore) return 0;
        if (membro.user_id === mioId) return 1;
        if (membro.ruolo_torneo === "entrambi") return 2;
        if (membro.ruolo_torneo === "organizzatore") return 3;
        return 4;
      };

      const differenza = peso(a) - peso(b);
      if (differenza !== 0) return differenza;
      return `${a.cognome} ${a.nome}`.localeCompare(
        `${b.cognome} ${b.nome}`,
        "it"
      );
    });
  }, [staff, mioId]);

  const aSezioni = torneo?.tipo_torneo === "sezioni";
  const sezioniTorneo = aSezioni ? (torneo?.sezioni ?? []) : [];
  const gruppiSezioni: string[][] = [];
  if (aSezioni) {
    const usate = new Set<string>();
    for (const gruppo of torneo?.sezioni_unite ?? []) {
      const valide = gruppo.filter((x) => sezioniTorneo.includes(x));
      if (valide.length > 1) {
        gruppiSezioni.push(valide);
        valide.forEach((x) => usate.add(x));
      }
    }
    for (const sezione of sezioniTorneo) {
      if (!usate.has(sezione)) gruppiSezioni.push([sezione]);
    }
  }
  const etichetteGruppi = gruppiSezioni.map((g) => g.join("+"));
  const sezioneCorrente = aSezioni
    ? sezioneAttiva && etichetteGruppi.includes(sezioneAttiva)
      ? sezioneAttiva
      : etichetteGruppi[0] ?? null
    : null;
  const gruppoCorrente =
    gruppiSezioni.find((g) => g.join("+") === sezioneCorrente) ?? [];
  const giocatoriSezione = aSezioni
    ? giocatori.filter((g) => gruppoCorrente.includes(sezioneDelGiocatore(g, torneo?.data ?? null)))
    : giocatori;
  const partiteSezione = aSezioni
    ? partite.filter((pt) => pt.sezione === sezioneCorrente)
    : partite;

  const classifica = useMemo(() => {
    const base = calcolaClassifica(giocatoriSezione, partiteSezione).map((r) => ({
      ...r,
      punti: r.punti + ((r.giocatore as { punti_bye?: number }).punti_bye ?? 0),
    }));
    const puntiPerId = new Map(base.map((r) => [r.giocatore.id, r.punti]));
    const extra = (giocatoreId: string) => {
      const puntiAvversari: number[] = [];
      let sonnebornBerger = 0;
      for (const partita of partiteSezione) {
        if (!partita.risultato || partita.risultato === "bye") continue;
        const conBianco = partita.bianco_id === giocatoreId;
        const conNero = partita.nero_id === giocatoreId;
        if (!conBianco && !conNero) continue;
        const avversarioId = conBianco ? partita.nero_id : partita.bianco_id;
        if (!avversarioId) continue;
        const puntiAvversario = puntiPerId.get(avversarioId) ?? 0;
        puntiAvversari.push(puntiAvversario);
        const vinto =
          (conBianco && (partita.risultato === "1-0" || partita.risultato === "1-0F")) ||
          (conNero && (partita.risultato === "0-1" || partita.risultato === "0-1F"));
        if (vinto) sonnebornBerger += puntiAvversario;
        else if (partita.risultato === "1/2-1/2") sonnebornBerger += puntiAvversario / 2;
      }
      const buchholz = puntiAvversari.reduce((somma, p) => somma + p, 0);
      return {
        buchholzCut:
          puntiAvversari.length > 0 ? buchholz - Math.min(...puntiAvversari) : 0,
        sonnebornBerger,
      };
    };
    // Ordine spareggi dei tornei veri: punti, Buchholz Cut 1, Buchholz,
    // Sonneborn-Berger, vittorie, Elo.
    return [...base].sort((a, b) => {
      if (b.punti !== a.punti) return b.punti - a.punti;
      const ea = extra(a.giocatore.id);
      const eb = extra(b.giocatore.id);
      if (eb.buchholzCut !== ea.buchholzCut) return eb.buchholzCut - ea.buchholzCut;
      if (b.buchholz !== a.buchholz) return b.buchholz - a.buchholz;
      if (eb.sonnebornBerger !== ea.sonnebornBerger)
        return eb.sonnebornBerger - ea.sonnebornBerger;
      if (b.vittorie !== a.vittorie) return b.vittorie - a.vittorie;
      return (b.giocatore.elo ?? 0) - (a.giocatore.elo ?? 0);
    });
  }, [giocatoriSezione, partiteSezione]);

  const vincitoriPremi = useMemo(() => {
    if (!torneo) return [];
    const lista = torneo.premi_lista ?? [];
    const premi: Array<{ premio: string; giocatore: (typeof classifica)[number]["giocatore"]; punti: number }> = [];
    const giaPremiati = new Set<string>();
    const puoVincere = (id: string) =>
      torneo.premi_cumulabili || !giaPremiati.has(id);

    for (const premio of lista) {
      let candidati = classifica;
      if (premio.tipo.startsWith("posto")) {
        const posto = Number(premio.tipo.replace("posto", ""));
        candidati = classifica.slice(posto - 1, posto);
      } else if (premio.tipo === "categoria") {
        candidati = classifica.filter(
          (r) =>
            (r.giocatore.categoria ?? "").toLowerCase() ===
            premio.dettaglio.trim().toLowerCase()
        );
      } else if (premio.tipo.startsWith("sezione")) {
        const posizione = Number(premio.tipo.slice(-1));
        const inSezione = classifica.filter(
          (r) =>
            sezioneDelGiocatore(r.giocatore, torneo?.data ?? null) ===
            premio.dettaglio
        );
        candidati = inSezione.slice(posizione - 1);
      } else if (premio.tipo === "fascia") {
        const soglia = Number(premio.dettaglio);
        candidati = classifica.filter(
          (r) => r.giocatore.elo && r.giocatore.elo < soglia
        );
      } else if (premio.tipo === "senza_elo") {
        candidati = classifica.filter((r) => !r.giocatore.elo);
      }
      const vincitore = candidati.find((r) => puoVincere(r.giocatore.id));
      if (vincitore) {
        premi.push({
          premio: premio.descrizione
            ? `${nomePremio(premio)}: ${premio.descrizione}`
            : nomePremio(premio),
          giocatore: vincitore.giocatore,
          punti: vincitore.punti,
        });
        giaPremiati.add(vincitore.giocatore.id);
      }
    }
    return premi;
  }, [torneo, classifica]);

  const giocatoriPerId = useMemo(
    () => new Map(giocatori.map((g) => [g.id, g])),
    [giocatori]
  );

  const ultimoTurno = useMemo(
    () => partiteSezione.reduce((massimo, partita) => Math.max(massimo, partita.turno), 0),
    [partiteSezione]
  );
  const turniTotali = torneo?.turni ?? 0;
  const turnoMostrato = turnoVisto ?? ultimoTurno;
  const partiteTurnoMostrato = partiteSezione
    .filter((partita) => partita.turno === turnoMostrato)
    .sort((a, b) => a.scacchiera - b.scacchiera);
  const partiteUltimoTurno = partiteSezione.filter((p) => p.turno === ultimoTurno);
  const risultatiMancanti = partiteUltimoTurno.some((p) => !p.risultato);
  const torneoFinito =
    torneo !== null &&
    turniTotali > 0 &&
    ultimoTurno >= turniTotali &&
    !risultatiMancanti;

  function spareggiExtra(giocatoreId: string) {
    const puntiPerId = new Map(classifica.map((r) => [r.giocatore.id, r.punti]));
    const puntiAvversari: number[] = [];
    let sonnebornBerger = 0;
    for (const partita of partiteSezione) {
      if (!partita.risultato || partita.risultato === "bye") continue;
      const conBianco = partita.bianco_id === giocatoreId;
      const conNero = partita.nero_id === giocatoreId;
      if (!conBianco && !conNero) continue;
      const avversarioId = conBianco ? partita.nero_id : partita.bianco_id;
      if (!avversarioId) continue;
      const puntiAvversario = puntiPerId.get(avversarioId) ?? 0;
      puntiAvversari.push(puntiAvversario);
      const vinto =
        (conBianco && (partita.risultato === "1-0" || partita.risultato === "1-0F")) ||
        (conNero && (partita.risultato === "0-1" || partita.risultato === "0-1F"));
      if (vinto) sonnebornBerger += puntiAvversario;
      else if (partita.risultato === "1/2-1/2") sonnebornBerger += puntiAvversario / 2;
    }
    const buchholz = puntiAvversari.reduce((somma, p) => somma + p, 0);
    const buchholzCut =
      puntiAvversari.length > 0
        ? buchholz - Math.min(...puntiAvversari)
        : 0;
    return { buchholzCut, sonnebornBerger };
  }

  function datiExport(tipo: "classifica" | "accoppiamenti" | "giocatori" | "tabellone") {
    if (tipo === "classifica") {
      return {
        titolo: "Classifica",
        intestazioni: ["Posizione", "Cognome", "Nome", "Titolo", "Elo", "Categoria", "Club", "Punti", "Buchholz", "Buchholz Cut 1", "Sonneborn-Berger", "Vittorie"],
        righe: classifica.map((riga, indice) => [
          indice + 1,
          riga.giocatore.cognome,
          riga.giocatore.nome,
          riga.giocatore.titolo,
          riga.giocatore.elo,
          riga.giocatore.categoria,
          riga.giocatore.club,
          numeroCsv(riga.punti),
          numeroCsv(riga.buchholz),
          numeroCsv(spareggiExtra(riga.giocatore.id).buchholzCut),
          numeroCsv(spareggiExtra(riga.giocatore.id).sonnebornBerger),
          riga.vittorie,
        ]),
      };
    }

    if (tipo === "accoppiamenti") {
      const puntiPrimaDelTurno = new Map<string, number>();
      for (const giocatore of giocatori) {
        puntiPrimaDelTurno.set(giocatore.id, 0);
      }
      for (const partita of partiteSezione) {
        if (partita.turno >= turnoMostrato || !partita.risultato) continue;
        const punti = puntiRisultato(partita.risultato);
        if (partita.bianco_id) {
          puntiPrimaDelTurno.set(
            partita.bianco_id,
            (puntiPrimaDelTurno.get(partita.bianco_id) ?? 0) + punti.bianco
          );
        }
        if (partita.nero_id) {
          puntiPrimaDelTurno.set(
            partita.nero_id,
            (puntiPrimaDelTurno.get(partita.nero_id) ?? 0) + punti.nero
          );
        }
      }

      return {
        titolo: `Accoppiamenti Turno ${turnoMostrato}`,
        intestazioni: ["Turno", "Scacchiera", "Bianco", "Punti bianco", "Elo bianco", "Nero", "Punti nero", "Elo nero", "Risultato"],
        righe: partiteSezione
          .filter((partita) => partita.turno === turnoMostrato)
          .map((partita) => {
            const bianco = partita.bianco_id
              ? giocatoriPerId.get(partita.bianco_id)
              : undefined;
            const nero = partita.nero_id
              ? giocatoriPerId.get(partita.nero_id)
              : undefined;
            return [
              partita.turno,
              partita.scacchiera,
              nomeGiocatore(bianco),
              partita.bianco_id
                ? numeroCsv(puntiPrimaDelTurno.get(partita.bianco_id) ?? 0)
                : null,
              bianco?.elo ?? null,
              partita.risultato === "bye" ? "Bye" : nomeGiocatore(nero),
              partita.nero_id
                ? numeroCsv(puntiPrimaDelTurno.get(partita.nero_id) ?? 0)
                : null,
              nero?.elo ?? null,
              partita.risultato,
            ];
          }),
      };
    }

    if (tipo === "tabellone") {
      const cella = (giocatoreId: string, turno: number) => {
        const partita = partiteSezione.find(
          (pt) =>
            pt.turno === turno &&
            (pt.bianco_id === giocatoreId || pt.nero_id === giocatoreId)
        );
        if (!partita) return "—";
        if (partita.risultato === "bye") return "bye 1";
        const conBianco = partita.bianco_id === giocatoreId;
        const avversarioId = conBianco ? partita.nero_id : partita.bianco_id;
        const numeroAvversario =
          classifica.findIndex((r) => r.giocatore.id === avversarioId) + 1;
        let simbolo = "·";
        if (partita.risultato === "1/2-1/2") simbolo = "½";
        else if (
          (conBianco && (partita.risultato === "1-0" || partita.risultato === "1-0F")) ||
          (!conBianco && (partita.risultato === "0-1" || partita.risultato === "0-1F"))
        ) simbolo = "1";
        else if (partita.risultato) simbolo = "0";
        return `${numeroAvversario || "?"} ${conBianco ? "B" : "N"} ${simbolo}`;
      };
      const turni = Array.from({ length: ultimoTurno }, (_, i) => i + 1);
      return {
        titolo: "Tabellone incrociato",
        intestazioni: ["Posizione", "Giocatore", "Elo", ...turni.map((t) => `T${t}`), "Punti", "Buchholz", "Buchholz Cut 1", "Sonneborn-Berger", "Vittorie"],
        righe: classifica.map((riga, indice) => [
          indice + 1,
          `${riga.giocatore.cognome} ${riga.giocatore.nome}`,
          riga.giocatore.elo,
          ...turni.map((t) => cella(riga.giocatore.id, t)),
          numeroCsv(riga.punti),
          numeroCsv(riga.buchholz),
          numeroCsv(spareggiExtra(riga.giocatore.id).buchholzCut),
          numeroCsv(spareggiExtra(riga.giocatore.id).sonnebornBerger),
          riga.vittorie,
        ]),
      };
    }

    return {
      titolo: "Giocatori",
      intestazioni: ["Numero", "Cognome", "Nome", "Titolo", "Elo", "Categoria", "Club", "Quota pagata", "Ritirato"],
      righe: giocatori.map((giocatore, indice) => [
        indice + 1,
        giocatore.cognome,
        giocatore.nome,
        giocatore.titolo,
        giocatore.elo,
        giocatore.categoria,
        giocatore.club,
        giocatore.quota_pagata ? "Sì" : "No",
        giocatore.ritirato ? "Sì" : "No",
      ]),
    };
  }

  function scaricaExportCsv() {
    if (!torneo || !exportAperto) return;
    const dati = datiExport(exportAperto);
    scaricaCsv(
      nomeFileCsv(
        torneo.nome,
        exportAperto === "accoppiamenti"
          ? `accoppiamenti-turno-${turnoMostrato}`
          : exportAperto
      ),
      dati.intestazioni,
      dati.righe
    );
    setExportAperto(null);
  }

  function stampaExportPdf() {
    if (!torneo || !exportAperto) return;
    const dati = datiExport(exportAperto);

    const escapeHtml = (valore: string | number | null | undefined) =>
      String(valore ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const documento = iframe.contentWindow?.document;
    if (!documento || !iframe.contentWindow) {
      iframe.remove();
      setMessaggio("Non riesco ad aprire la finestra di stampa.");
      return;
    }

    documento.open();
    documento.write(`
      <!doctype html>
      <html lang="it">
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(torneo.nome)} - ${escapeHtml(dati.titolo)}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #171717; }
            h1 { font-size: 24px; margin: 0 0 4px; }
            h2 { font-size: 16px; font-weight: normal; color: #525252; margin: 0 0 24px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border-bottom: 1px solid #e5e5e5; padding: 8px; text-align: left; }
            th { color: #737373; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; }
            @media print { body { margin: 16px; } }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(torneo.nome)}</h1>
          <h2>${escapeHtml(dati.titolo)}</h2>
          <table>
            <thead><tr>${dati.intestazioni.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
            <tbody>
              ${dati.righe.map((riga) => `<tr>${riga.map((cella) => `<td>${escapeHtml(cella)}</td>`).join("")}</tr>`).join("")}
            </tbody>
          </table>
        </body>
      </html>
    `);
    documento.close();

    setExportAperto(null);

    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => iframe.remove(), 1000);
    }, 100);
  }

  function stampaDocumentoFinale() {
    if (!torneo) return;
    const pagine = [datiExport("classifica"), datiExport("tabellone")];

    const escapeHtml = (valore: string | number | null | undefined) =>
      String(valore ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const documento = iframe.contentWindow?.document;
    if (!documento || !iframe.contentWindow) {
      iframe.remove();
      setMessaggio("Non riesco ad aprire la finestra di stampa.");
      return;
    }

    documento.open();
    documento.write(`
      <!doctype html>
      <html lang="it">
        <head>
          <meta charset="utf-8" />
          <title>${escapeHtml(torneo.nome)} - Documento finale</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 32px; color: #171717; }
            h1 { font-size: 24px; margin: 0 0 4px; }
            h2 { font-size: 16px; font-weight: normal; color: #525252; margin: 0 0 24px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            th, td { border-bottom: 1px solid #e5e5e5; padding: 8px; text-align: left; }
            th { color: #737373; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; }
            .pagina { page-break-after: always; }
            .pagina:last-child { page-break-after: auto; }
            @media print { body { margin: 16px; } }
          </style>
        </head>
        <body>
          ${pagine
            .map(
              (dati) => `
          <section class="pagina">
            <h1>${escapeHtml(torneo.nome)}</h1>
            <h2>${escapeHtml(dati.titolo)}</h2>
            <table>
              <thead><tr>${dati.intestazioni.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
              <tbody>
                ${dati.righe.map((riga) => `<tr>${riga.map((cella) => `<td>${escapeHtml(cella)}</td>`).join("")}</tr>`).join("")}
              </tbody>
            </table>
          </section>`
            )
            .join("")}
        </body>
      </html>
    `);
    documento.close();

    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => iframe.remove(), 1000);
    }, 100);
  }

  async function copiaLinkPubblico(iscrizione = false) {
    if (!torneo) return;
    const origine =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
        ? "https://arbiter-beige.vercel.app"
        : window.location.origin;
    const link = `${origine}/pubblico/${torneo.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setLinkCopiato(iscrizione ? "iscrizione" : "pubblico");
    } catch {
      setLinkCopiato(iscrizione ? "iscrizione" : "pubblico");
    }
  }

  function linkPubblicoTesto(iscrizione = false) {
    if (!torneo) return "";
    const origine =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
        ? "https://arbiter-beige.vercel.app"
        : window.location.origin;
    return `${origine}/pubblico/${torneo.id}`;
  }

  function apriImpostazioni() {
    if (!torneo) return;
    setModNome(torneo.nome);
    setModFormato(torneo.formato);
    setModTurni(torneo.turni);
    setModLuogo(torneo.luogo ?? "");
    setModData(torneo.data ?? "");
    setModOra(torneo.ora?.slice(0, 5) ?? "");
    setModOraFine(torneo.ora_fine?.slice(0, 5) ?? "");
    setModQuota(torneo.quota?.toString() ?? "");
    setModTempo(torneo.tempo ?? "");
    setModPremi(torneo.premi ?? "");
    setModScadenza(torneo.scadenza_iscrizioni ?? "");
    setModOraScadenza(torneo.ora_scadenza_iscrizioni?.slice(0, 5) ?? "");
    setModMaxGiocatori(torneo.max_giocatori?.toString() ?? "");
    setModContatto(torneo.contatto ?? "");
    setModNote(torneo.note ?? "");
    setModPubblico(torneo.pubblico ?? false);
    setModIscrizioniAperte(torneo.iscrizioni_aperte ?? false);
    setModPremiCumulabili(torneo.premi_cumulabili ?? false);
    setModPremiPostiGenerali(torneo.premi_posti_generali ?? 3);
    setModPremiCategoria(torneo.premi_categoria ?? true);
    setModPremiSenzaElo(torneo.premi_senza_elo ?? false);
    setModPremiFasciaElo(torneo.premi_fascia_elo?.toString() ?? "");
    setModPremiLista(torneo.premi_lista ?? []);
    setModCategorie(torneo.categorie ?? true);
    setModTipoTorneo(torneo.tipo_torneo ?? (torneo.categorie ? "categorie" : "open"));
    setModSezioni(torneo.sezioni ?? []);
    setModSezioniUnite(torneo.sezioni_unite ?? []);
    setModTempoPersonalizzato(
      Boolean(torneo.tempo && !tempiDiGioco.includes(torneo.tempo))
    );
    setModPremiPersonalizzati(
      Boolean(torneo.premi && !premiPredefiniti.includes(torneo.premi))
    );
    setImpostazioniAperte(true);
  }

  async function salvaImpostazioni(e: React.FormEvent) {
    e.preventDefault();
    if (!torneo) return;

    if (modData && modData < oggiLocale() && modData !== torneo.data) {
      setMessaggio("La data del torneo non può essere nel passato.");
      return;
    }

    if (modOra && modOraFine && modOraFine <= modOra) {
      setMessaggio("L'orario di fine deve essere dopo l'orario di inizio.");
      return;
    }

    const supabase = createClient();
    const { error } = await supabase
      .from("tournaments")
      .update({
        nome: modNome,
        formato: ultimoTurno === 0 ? modFormato : torneo.formato,
        turni: ultimoTurno === 0 ? modTurni : torneo.turni,
        luogo: modLuogo || null,
        data: modData || null,
        ora: modOra || null,
        ora_fine: modOraFine || null,
        quota: modQuota ? Number(modQuota) : null,
        tempo: modTempo || null,
        premi:
          modPremiLista.length > 0
            ? modPremiLista
                .map((premio) =>
                  premio.descrizione
                    ? `${nomePremio(premio)}: ${premio.descrizione}`
                    : nomePremio(premio)
                )
                .join(" · ")
            : modPremi || null,
        premi_lista: modPremiLista,
        categorie: modTipoTorneo !== "open",
        tipo_torneo: modTipoTorneo,
        sezioni: modTipoTorneo === "sezioni" ? modSezioni : [],
        sezioni_unite: modTipoTorneo === "sezioni" ? modSezioniUnite : [],
        scadenza_iscrizioni: modScadenza || null,
        ora_scadenza_iscrizioni: modOraScadenza || null,
        max_giocatori: modMaxGiocatori ? Number(modMaxGiocatori) : null,
        contatto: modContatto || null,
        note: modNote || null,
        pubblico: modPubblico,
        iscrizioni_aperte: modIscrizioniAperte,
        premi_cumulabili: modPremiCumulabili,
        premi_posti_generali: modPremiPostiGenerali,
        premi_categoria: modPremiCategoria,
        premi_senza_elo: modPremiSenzaElo,
        premi_fascia_elo: modPremiFasciaElo ? Number(modPremiFasciaElo) : null,
      })
      .eq("id", torneo.id);

    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }

    setImpostazioniAperte(false);
    setMessaggio("Informazioni del torneo aggiornate.");
    carica();
  }

  async function confermaRimuoviDalloStaff() {
    if (!torneo || !membroDaRimuovere) return;
    const supabase = createClient();
    const { data, error } = await supabase.rpc("rimuovi_membro", {
      p_tournament_id: torneo.id,
      p_user_id: membroDaRimuovere.user_id,
    });
    setMembroDaRimuovere(null);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    setMessaggio(data);
    carica();
  }

  async function confermaAnnullaTorneo() {
    if (!torneo) return;
    const supabase = createClient();
    const { data, error } = await supabase.rpc("annulla_torneo", {
      p_tournament_id: torneo.id,
    });
    setAnnullaTorneoAperto(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    setTurnoVisto(null);
    setMessaggio(data);
    carica();
  }

  async function confermaEliminaUltimoTurno() {
    if (!torneo) return;
    const supabase = createClient();
    const { data, error } = await supabase.rpc("elimina_ultimo_turno", {
      p_tournament_id: torneo.id,
    });
    setEliminaTurnoAperto(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    setTurnoVisto(null);
    setMessaggio(data);
    carica();
  }

  async function accettaIscrizione(iscrizione: Iscrizione) {
    const supabase = createClient();
    const { error } = await supabase.rpc("accetta_iscrizione", {
      p_iscrizione_id: iscrizione.id,
    });
    if (error) {
      setMessaggio("Errore iscrizione: " + error.message);
      return;
    }
    setMessaggio(
      `${iscrizione.cognome} ${iscrizione.nome} è iscritto al torneo.`
    );
    carica();
  }

  async function rifiutaIscrizione(iscrizione: Iscrizione) {
    const supabase = createClient();
    const { error } = await supabase
      .from("iscrizioni")
      .update({ stato: "rifiutata" })
      .eq("id", iscrizione.id);
    if (error) {
      setMessaggio("Errore iscrizione: " + error.message);
      return;
    }
    carica();
  }

  async function aggiungi(e: React.FormEvent) {
    e.preventDefault();
    setCaricamento(true);
    setMessaggio("");
    const supabase = createClient();
    const { error } = await supabase.from("players").insert({
      tournament_id: params.id,
      nome,
      cognome,
      elo: elo ? Number(elo) : null,
      titolo: titolo || null,
      categoria: torneo?.categorie
        ? categoriaDaAnno(annoNascita ? Number(annoNascita) : null, torneo.data)
        : null,
      anno_nascita: annoNascita ? Number(annoNascita) : null,
      sezione:
        torneo?.tipo_torneo === "sezioni"
          ? categoriaDaAnno(annoNascita ? Number(annoNascita) : null, torneo.data)
          : null,
      club: club || null,
      quota_pagata: quotaPagata,
    });
    setCaricamento(false);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    setNome("");
    setCognome("");
    setElo("");
    setTitolo("");
    setCategoria("");
    setAnnoNascita("");
    setClub("");
    setQuotaPagata(false);
    carica();
  }

  async function confermaEliminaGiocatore() {
    if (!giocatoreDaEliminare) return;
    const supabase = createClient();
    await supabase.from("players").delete().eq("id", giocatoreDaEliminare.id);
    setGiocatoreDaEliminare(null);
    carica();
  }

  function apriModificaGiocatore(giocatore: Giocatore) {
    setGiocatoreDaModificare(giocatore);
    setModNomeGiocatore(giocatore.nome);
    setModCognomeGiocatore(giocatore.cognome);
    setModEloGiocatore(giocatore.elo?.toString() ?? "");
    setModTitoloGiocatore(giocatore.titolo ?? "");
    setModCategoriaGiocatore(giocatore.categoria ?? "");
    setModAnnoNascitaGiocatore(giocatore.anno_nascita?.toString() ?? "");
    setModSezioneGiocatore(giocatore.sezione ?? "");
    setModClubGiocatore(giocatore.club ?? "");
    setModQuotaGiocatore(giocatore.quota_pagata);
  }

  async function salvaModificaGiocatore(e: React.FormEvent) {
    e.preventDefault();
    if (!giocatoreDaModificare) return;
    const supabase = createClient();
    const { error } = await supabase
      .from("players")
      .update({
        nome: modNomeGiocatore,
        cognome: modCognomeGiocatore,
        elo: modEloGiocatore ? Number(modEloGiocatore) : null,
        titolo: modTitoloGiocatore || null,
        categoria: torneo?.categorie
          ? categoriaDaAnno(
              modAnnoNascitaGiocatore ? Number(modAnnoNascitaGiocatore) : null,
              torneo.data
            )
          : null,
        anno_nascita: modAnnoNascitaGiocatore
          ? Number(modAnnoNascitaGiocatore)
          : null,
        sezione:
          torneo?.tipo_torneo === "sezioni"
            ? modSezioneGiocatore ||
              categoriaDaAnno(
                modAnnoNascitaGiocatore ? Number(modAnnoNascitaGiocatore) : null,
                torneo.data
              )
            : null,
        club: modClubGiocatore || null,
        quota_pagata: modQuotaGiocatore,
      })
      .eq("id", giocatoreDaModificare.id);
    if (error) {
      setMessaggio("Errore modifica giocatore: " + error.message);
      return;
    }
    setGiocatoreDaModificare(null);
    setMessaggio("Giocatore aggiornato.");
    carica();
  }

  async function cambiaRitiro(giocatore: Giocatore) {
    const supabase = createClient();
    const { error } = await supabase
      .from("players")
      .update({ ritirato: !giocatore.ritirato })
      .eq("id", giocatore.id);
    if (error) {
      setMessaggio("Errore ritiro giocatore: " + error.message);
      return;
    }
    setMessaggio(
      giocatore.ritirato
        ? `${giocatore.cognome} ${giocatore.nome} è di nuovo in torneo.`
        : `${giocatore.cognome} ${giocatore.nome} è ritirato: non verrà accoppiato nei prossimi turni.`
    );
    carica();
  }

  async function cambiaByeRichiesto(giocatore: Giocatore) {
    const supabase = createClient();
    const { error } = await supabase
      .from("players")
      .update({ bye_prossimo_turno: !giocatore.bye_prossimo_turno })
      .eq("id", giocatore.id);
    if (error) {
      setMessaggio("Errore bye: " + error.message);
      return;
    }
    setMessaggio(
      giocatore.bye_prossimo_turno
        ? `${giocatore.cognome} ${giocatore.nome}: bye annullato, gioca il prossimo turno.`
        : `${giocatore.cognome} ${giocatore.nome}: bye a richiesta, salta il prossimo turno e prende mezzo punto.`
    );
    carica();
  }

  async function cambiaQuota(giocatore: Giocatore) {
    const supabase = createClient();
    await supabase
      .from("players")
      .update({ quota_pagata: !giocatore.quota_pagata })
      .eq("id", giocatore.id);
    carica();
  }



  function apriCorrezioneAccoppiamenti() {
    setErroreCorrezione("");
    setBozzaAccoppiamenti(
      partiteTurnoMostrato.map((partita) => ({
        scacchiera: partita.scacchiera,
        bianco_id: partita.bianco_id ?? "",
        nero_id: partita.risultato === "bye" ? "" : (partita.nero_id ?? ""),
      }))
    );
    setCorrezioneAperta(true);
  }

  async function salvaCorrezioneAccoppiamenti() {
    if (!torneo) return;
    const scelti = bozzaAccoppiamenti.flatMap((riga) =>
      [riga.bianco_id, riga.nero_id].filter(Boolean)
    );
    if (new Set(scelti).size !== scelti.length) {
      setErroreCorrezione("Un giocatore compare più di una volta.");
      return;
    }
    const attivi = giocatoriSezione.filter((g) => !g.ritirato).map((g) => g.id);
    const mancanti = attivi.filter((id) => !scelti.includes(id));
    if (mancanti.length > 0) {
      const nomi = mancanti
        .map((id) => nomeGiocatore(giocatoriPerId.get(id)))
        .join(", ");
      setErroreCorrezione(`Mancano questi giocatori: ${nomi}`);
      return;
    }
    if (bozzaAccoppiamenti.some((riga) => !riga.bianco_id)) {
      setErroreCorrezione("Ogni scacchiera deve avere almeno il Bianco.");
      return;
    }

    const supabase = createClient();
    const { error: erroreElimina } = await supabase
      .from("matches")
      .delete()
      .eq("tournament_id", torneo.id)
      .eq("turno", ultimoTurno)
      .eq("sezione", sezioneCorrente);
    if (erroreElimina) {
      setErroreCorrezione("Errore: " + erroreElimina.message);
      return;
    }

    const { error } = await supabase.from("matches").insert(
      bozzaAccoppiamenti.map((riga) => ({
        tournament_id: torneo.id,
        turno: ultimoTurno,
        scacchiera: riga.scacchiera,
        bianco_id: riga.bianco_id,
        nero_id: riga.nero_id || null,
        risultato: riga.nero_id ? null : "bye",
        sezione: sezioneCorrente,
      }))
    );
    if (error) {
      setErroreCorrezione("Errore: " + error.message);
      return;
    }
    setCorrezioneAperta(false);
    setMessaggio(`Accoppiamenti del Turno ${ultimoTurno} corretti.`);
    carica();
  }

  async function generaTurno() {
    if (!torneo) return;
    if (giocatoriSezione.filter((g) => !g.ritirato).length < 2) {
      setMessaggio("Servono almeno 2 giocatori per generare un turno.");
      return;
    }
    if (risultatiMancanti) {
      setMessaggio("Inserisci tutti i risultati del turno corrente prima.");
      return;
    }
    const prossimoTurno = ultimoTurno + 1;
    if (prossimoTurno > turniTotali) {
      setMessaggio("I turni sono finiti.");
      return;
    }
    const giocatoriInGioco = giocatoriSezione.filter(
      (g) => !g.bye_prossimo_turno
    );
    const accoppiamenti =
      torneo.formato === "girone"
        ? generaAccoppiamentiGirone(giocatoriInGioco, prossimoTurno)
        : torneo.formato === "eliminazione"
          ? generaAccoppiamentiEliminazione(giocatoriInGioco, partiteSezione, prossimoTurno)
          : generaAccoppiamentiSvizzero(giocatoriInGioco, partiteSezione, prossimoTurno);
    const supabase = createClient();
    const { error } = await supabase.from("matches").insert(
      accoppiamenti.map((accoppiamento, indice) => ({
        tournament_id: torneo.id,
        turno: prossimoTurno,
        scacchiera: indice + 1,
        bianco_id: accoppiamento.bianco_id,
        nero_id: accoppiamento.nero_id,
        risultato: accoppiamento.risultato,
        sezione: sezioneCorrente,
      }))
    );
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    for (const giocatore of giocatoriSezione.filter((g) => g.bye_prossimo_turno)) {
      await supabase
        .from("players")
        .update({
          bye_prossimo_turno: false,
          punti_bye: (giocatore.punti_bye ?? 0) + 0.5,
        })
        .eq("id", giocatore.id);
    }
    await supabase
      .from("tournaments")
      .update({ stato: "in_corso" })
      .eq("id", torneo.id);
    setTurnoVisto(prossimoTurno);
    carica();
  }

  async function salvaRisultato(partita: Partita, risultato: string) {
    const supabase = createClient();
    const { error } = await supabase
      .from("matches")
      .update({ risultato: risultato || null })
      .eq("id", partita.id);
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
    }
    carica();
  }

  const inputClass =
    "mt-1 w-full rounded-md border border-neutral-300 bg-white px-3 py-2";
  const labelClass = "block text-sm font-medium";
  const pulsanteCsvClass =
    "rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm";

  if (!torneo) {
    return (
      <main className="min-h-screen overflow-x-hidden bg-neutral-50 text-neutral-900">
        <div className="mx-auto max-w-3xl px-6 py-20">
          <p className="text-neutral-600">{messaggio}</p>
        </div>
      </main>
    );
  }

  const testoPulsanteTurno = torneoFinito
    ? "Turni finiti · Vai alla classifica finale"
    : risultatiMancanti
      ? `Turno ${ultimoTurno} in corso`
      : ultimoTurno === 0
        ? "Genera Turno 1"
        : `Genera Turno ${ultimoTurno + 1}`;

  return (
    <main className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <a href="/dashboard" className="text-lg font-semibold">Arbiter</a>
          {mioProfilo && (
            <a href="/profilo" title="Il tuo profilo">
              <Avatar fotoUrl={mioProfilo.foto_url} nome={mioProfilo.nome} cognome={mioProfilo.cognome} />
            </a>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-16">
        <p className="text-sm uppercase tracking-widest text-neutral-500">
          {nomiFormato[torneo.formato] ?? torneo.formato}
          {torneo.formato === "eliminazione" ? "" : ` · ${torneo.turni} turni`}
          {torneo.luogo ? ` · ${torneo.luogo}` : ""}
          {torneo.data ? ` · ${torneo.data}` : ""}
          {torneo.ora ? ` · ${torneo.ora.slice(0, 5)}` : ""}
          {torneo.ora_fine ? `–${torneo.ora_fine.slice(0, 5)}` : ""}
        </p>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <h1 className="min-w-0 break-words text-4xl font-semibold">{torneo.nome}</h1>
          <div className="flex shrink-0 gap-2">
            <a href="/dashboard" title="Torna ai tuoi tornei" aria-label="Torna ai tuoi tornei" className="rounded-full border border-neutral-300 bg-white p-3 text-neutral-700 transition hover:bg-neutral-100 active:scale-95">
              <IconaFrecciaIndietro />
            </a>
            <a href={`/tornei/${torneo.id}/locandina`} title="Genera bando" aria-label="Genera bando" className="rounded-full border border-neutral-300 bg-white p-3 text-neutral-700 transition hover:bg-neutral-100 active:scale-95">
              <IconaDocumento />
            </a>
            {sonoCreatore && (
              <button onClick={apriImpostazioni} title="Impostazioni torneo" aria-label="Impostazioni torneo" className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-lg transition hover:bg-neutral-100 active:scale-95">⚙</button>
            )}
          </div>
        </div>
        {ruoloTorneo && (
          <p className="mt-2 text-sm text-neutral-500">
            Il tuo ruolo in questo torneo: {nomiRuolo[ruoloTorneo] ?? ruoloTorneo}
            {sonoCreatore ? " · Proprietario" : ""}
          </p>
        )}
        {messaggio && (
          <div className={messaggio.startsWith("Errore") || messaggio.startsWith("Servono") || messaggio.startsWith("Inserisci") ? "fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-md rounded-lg bg-red-700 px-5 py-4 text-center font-medium text-white shadow-xl" : "fixed inset-x-4 bottom-4 z-[70] mx-auto max-w-md rounded-lg bg-neutral-900 px-5 py-4 text-center font-medium text-white shadow-xl"}>
            {messaggio}
            <button onClick={() => setMessaggio("")} className="ml-3 underline">Chiudi</button>
          </div>
        )}

        {puoOrganizzare && (
          <details className="mt-10 rounded-lg border border-neutral-200 bg-white p-6">
            <summary className="cursor-pointer text-xl font-semibold">Staff del torneo ({staffOrdinato.length})</summary>
            <a href={`/tornei/${torneo.id}/invita`} className="mt-4 inline-flex items-center gap-2 rounded-md bg-neutral-900 px-4 py-2 text-sm text-white transition active:scale-95">
              <IconaPersonaPiu /> Invita nello staff
            </a>
            <div className="mt-5 space-y-3">
              {staffOrdinato.length === 0 ? (
                <p className="text-sm text-neutral-600">Nessuno staff ancora. Invita arbitri e organizzatori.</p>
              ) : (
                staffOrdinato.map((membro) => (
                  <div key={membro.user_id} className="flex items-center justify-between gap-3 rounded-md border border-neutral-100 p-3">
                    <div className="flex items-center gap-3">
                      <Avatar fotoUrl={membro.foto_url} nome={membro.nome} cognome={membro.cognome} dimensione="h-11 w-11" />
                      <div>
                        <p className="font-medium">{membro.nome} {membro.cognome}{membro.user_id === mioId ? " · Tu" : ""}</p>
                        <p className="text-sm text-neutral-500">{membro.creatore ? "Proprietario · " : ""}{nomiRuolo[membro.ruolo_torneo] ?? membro.ruolo_torneo}</p>
                      </div>
                    </div>
                    {!membro.creatore && membro.user_id !== mioId && (
                      <button onClick={() => setMembroDaRimuovere(membro)} className="rounded-md border border-red-300 bg-white px-3 py-1 text-sm text-red-700">Rimuovi</button>
                    )}
                  </div>
                ))
              )}
            </div>
          </details>
        )}

        {aSezioni && sezioniTorneo.length > 0 && (
          <div className="mt-10 flex flex-wrap gap-2">
            {etichetteGruppi.map((sezione) => (
              <button
                key={sezione}
                onClick={() => {
                  setSezioneAttiva(sezione);
                  setTurnoVisto(null);
                }}
                className={
                  sezione === sezioneCorrente
                    ? "rounded-md bg-neutral-900 px-5 py-2 text-white"
                    : "rounded-md border border-neutral-300 bg-white px-5 py-2"
                }
              >
                {sezione} ({giocatori.filter((g) => sezione.split("+").includes(sezioneDelGiocatore(g, torneo.data))).length})
              </button>
            ))}
          </div>
        )}

        <section id="classifica" className="mt-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">Classifica{aSezioni && sezioneCorrente ? ` · ${sezioneCorrente}` : ""}</h2>
            <button onClick={() => setExportAperto("classifica")} className={pulsanteCsvClass}>Scarica CSV</button>
          </div>
          <div className="mt-6 overflow-x-auto rounded-lg border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 text-neutral-500">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Giocatore</th>
                  <th className="px-4 py-3">Elo</th>
                  <th className="px-4 py-3">Punti</th>
                  <th className="px-4 py-3">Buchholz</th>
                  <th className="px-4 py-3">Buchholz Cut 1</th>
                  <th className="px-4 py-3">Sonneborn-Berger</th>
                  <th className="px-4 py-3">Vittorie</th>
                </tr>
              </thead>
              <tbody>
                {classifica.map((riga, indice) => (
                  <tr key={riga.giocatore.id} className="border-b border-neutral-100 last:border-0">
                    <td className="px-4 py-3">{indice + 1}</td>
                    <td className="px-4 py-3 font-medium">{riga.giocatore.cognome} {riga.giocatore.nome}</td>
                    <td className="px-4 py-3">{riga.giocatore.elo ?? "—"}</td>
                    <td className="px-4 py-3 font-semibold">{riga.punti}</td>
                    <td className="px-4 py-3">{riga.buchholz}</td>
                    <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).buchholzCut}</td>
                    <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).sonnebornBerger}</td>
                    <td className="px-4 py-3">{riga.vittorie}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-2xl font-semibold">
              {ultimoTurno === 0 ? "Accoppiamenti" : `Turno ${turnoMostrato} di ${turniTotali}`}
            </h2>
            <div className="flex flex-wrap gap-2">
              {torneoFinito ? (
                <button onClick={() => setClassificaFinaleAperta(true)} className="rounded-md bg-neutral-900 px-5 py-3 text-white">{testoPulsanteTurno}</button>
              ) : puoArbitrare ? (
                <button onClick={generaTurno} disabled={risultatiMancanti} className="rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50">{testoPulsanteTurno}</button>
              ) : (
                <span className="rounded-md border border-neutral-300 bg-white px-5 py-3 text-sm text-neutral-600">
                  {risultatiMancanti ? `Turno ${ultimoTurno} in corso` : "In attesa dell'arbitro"}
                </span>
              )}
            </div>
          </div>

          {ultimoTurno > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <button onClick={() => setTurnoVisto(Math.max(1, turnoMostrato - 1))} disabled={turnoMostrato <= 1} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm disabled:opacity-40">← Turno precedente</button>
              {Array.from({ length: ultimoTurno }, (_, indice) => indice + 1).map((turno) => (
                <button key={turno} onClick={() => setTurnoVisto(turno)} className={turno === turnoMostrato ? "rounded-md bg-neutral-900 px-4 py-2 text-sm text-white" : "rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"}>Turno {turno}</button>
              ))}
              <button onClick={() => setTurnoVisto(Math.min(ultimoTurno, turnoMostrato + 1))} disabled={turnoMostrato >= ultimoTurno} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm disabled:opacity-40">Turno successivo →</button>
            </div>
          )}

          <div className="mt-6 space-y-3">
            {partiteTurnoMostrato.length === 0 ? (
              <p className="text-neutral-600">
                Nessun turno generato ancora.
                {puoArbitrare ? " Aggiungi i giocatori e genera il Turno 1." : " L'arbitro deve generare il Turno 1."}
              </p>
            ) : (
              partiteTurnoMostrato.map((partita) => (
                <div key={partita.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4">
                  <p className="font-medium">
                    Scacchiera {partita.scacchiera}: {nomeGiocatore(partita.bianco_id ? giocatoriPerId.get(partita.bianco_id) : undefined)} — {partita.risultato === "bye" ? "Bye" : nomeGiocatore(partita.nero_id ? giocatoriPerId.get(partita.nero_id) : undefined)}
                  </p>
                  {partita.risultato === "bye" ? (
                    <span className="text-sm text-neutral-600">Passa il turno</span>
                  ) : puoArbitrare ? (
                    <select value={partita.risultato ?? ""} onChange={(e) => salvaRisultato(partita, e.target.value)} className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">
                      <option value="">Risultato</option>
                      {(torneo.formato === "eliminazione" ? risultatiEliminazione : risultatiPossibili).map((risultato) => (
                        <option key={risultato} value={risultato}>{risultato}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-sm font-medium text-neutral-700">{partita.risultato ?? "Da giocare"}</span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button onClick={() => setExportAperto("accoppiamenti")} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Scarica CSV</button>
            {puoArbitrare && ultimoTurno > 0 && turnoMostrato === ultimoTurno && (
              <button onClick={apriCorrezioneAccoppiamenti} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Correggi accoppiamenti</button>
            )}
            {puoArbitrare && ultimoTurno > 0 && (
              <button onClick={() => setEliminaTurnoAperto(true)} className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-700">Elimina ultimo turno</button>
            )}
            {puoOrganizzare && ultimoTurno > 0 && (
              <button onClick={() => setAnnullaTorneoAperto(true)} className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-700">Annulla torneo</button>
            )}
          </div>
        </section>

        <section className="mt-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">Giocatori ({giocatori.length})</h2>
            <button onClick={() => setExportAperto("giocatori")} className={pulsanteCsvClass}>Scarica CSV</button>
          </div>

          {puoOrganizzare ? (
            <form onSubmit={aggiungi} className="mt-6 grid gap-4 rounded-lg border border-neutral-200 bg-white p-6 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Nome</label>
                <input required value={nome} onChange={(e) => setNome(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Cognome</label>
                <input required value={cognome} onChange={(e) => setCognome(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Elo</label>
                <input type="number" value={elo} onChange={(e) => setElo(e.target.value)} placeholder="1600" className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Titolo</label>
                <input value={titolo} onChange={(e) => setTitolo(e.target.value)} placeholder="CM, FM, IM..." className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Anno di nascita</label>
                <input type="number" value={annoNascita} onChange={(e) => setAnnoNascita(e.target.value)} placeholder="Esempio 2012" className={inputClass} />
                {torneo.categorie && annoNascita && (
                  <p className="mt-1 text-sm text-neutral-600">
                    Categoria: {categoriaDaAnno(Number(annoNascita), torneo.data)}
                  </p>
                )}
              </div>
              <div>
                <label className={labelClass}>Club</label>
                <input value={club} onChange={(e) => setClub(e.target.value)} className={inputClass} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={quotaPagata} onChange={(e) => setQuotaPagata(e.target.checked)} />
                Quota pagata
              </label>
              <button type="submit" disabled={caricamento} className="rounded-md bg-neutral-900 px-5 py-3 text-white disabled:opacity-50">
                {caricamento ? "Aggiunta..." : "Aggiungi giocatore"}
              </button>
            </form>
          ) : (
            <p className="mt-4 text-sm text-neutral-600">Come arbitro puoi vedere i giocatori, ma non aggiungerli o modificarli.</p>
          )}

          <div className="mt-8 space-y-3">
            {giocatori.length === 0 ? (
              <p className="text-neutral-600">Nessun giocatore ancora.</p>
            ) : (
              giocatori.map((giocatore, indice) => (
                <div key={giocatore.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white p-4 ${giocatore.ritirato ? "opacity-60" : ""}`}>
                  <div>
                    <p className="font-medium">{indice + 1}. {giocatore.cognome} {giocatore.nome}{giocatore.titolo ? ` (${giocatore.titolo})` : ""}</p>
                    <p className="text-sm text-neutral-600">
                      {giocatore.elo ? `Elo ${giocatore.elo}` : "Senza Elo"}
                      {giocatore.categoria ? ` · ${giocatore.categoria}` : ""}
                      {giocatore.club ? ` · ${giocatore.club}` : ""}
                      {giocatore.quota_pagata ? " · Quota pagata ✓" : ""}
                      {giocatore.ritirato ? " · Ritirato" : ""}{giocatore.bye_prossimo_turno ? " · Bye prossimo turno" : ""}
                    </p>
                  </div>
                  {puoOrganizzare && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button title="Modifica giocatore" aria-label="Modifica giocatore" onClick={() => apriModificaGiocatore(giocatore)} className="rounded-md border border-neutral-300 bg-white p-2 text-neutral-700 hover:bg-neutral-100">
                        <IconaMatita />
                      </button>
                      <button title={giocatore.ritirato ? "Riattiva giocatore" : "Ritira giocatore"} aria-label={giocatore.ritirato ? "Riattiva giocatore" : "Ritira giocatore"} onClick={() => cambiaRitiro(giocatore)} className="rounded-md border border-neutral-300 bg-white p-2 text-neutral-700 hover:bg-neutral-100">
                        {giocatore.ritirato ? <IconaPlay /> : <IconaPausa />}
                      </button>
                      {!giocatore.ritirato && (
                        <button title={giocatore.bye_prossimo_turno ? "Annulla bye" : "Bye prossimo turno, mezzo punto"} aria-label="Bye prossimo turno" onClick={() => cambiaByeRichiesto(giocatore)} className={giocatore.bye_prossimo_turno ? "rounded-md border border-neutral-900 bg-neutral-900 px-2 py-1 text-sm font-semibold text-white" : "rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"}>
                          ½
                        </button>
                      )}
                      <button title={giocatore.quota_pagata ? "Quota pagata, clicca per annullare" : "Segna quota pagata"} aria-label="Quota pagata" onClick={() => cambiaQuota(giocatore)} className={giocatore.quota_pagata ? "rounded-md border border-green-600 bg-green-600 px-2 py-1 text-sm font-semibold text-white" : "rounded-md border border-neutral-300 bg-white px-2 py-1 text-sm font-semibold text-neutral-700 hover:bg-neutral-100"}>
                        €
                      </button>
                      <button title="Elimina giocatore" aria-label="Elimina giocatore" onClick={() => setGiocatoreDaEliminare(giocatore)} className="rounded-md border border-red-300 bg-white p-2 text-red-700 hover:bg-red-50">
                        <IconaCestino />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </section>

        {puoOrganizzare && iscrizioni.length > 0 && (
          <section className="mt-14">
            <h2 className="text-2xl font-semibold">
              Iscrizioni in attesa ({iscrizioni.length})
            </h2>
            <div className="mt-6 space-y-3">
              {iscrizioni.map((iscrizione) => (
                <div key={iscrizione.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4">
                  <div>
                    <p className="font-medium">{iscrizione.cognome} {iscrizione.nome}</p>
                    <p className="text-sm text-neutral-600">
                      {iscrizione.elo ? `Elo ${iscrizione.elo}` : "Senza Elo"}
                      {iscrizione.categoria ? ` · ${iscrizione.categoria}` : ""}
                      {iscrizione.club ? ` · ${iscrizione.club}` : ""}
                      {iscrizione.contatto ? ` · ${iscrizione.contatto}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => accettaIscrizione(iscrizione)} className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Accetta</button>
                    <button onClick={() => rifiutaIscrizione(iscrizione)} className="rounded-md border border-red-300 bg-white px-4 py-2 text-sm text-red-700">Rifiuta</button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

      </div>

      {classificaFinaleAperta && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-10">
          <div className="mx-auto w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
            <p className="text-sm uppercase tracking-widest text-neutral-500">{torneo.nome}</p>
            <h2 className="mt-2 text-3xl font-semibold">Classifica finale</h2>

            {classifica[0] && (
              <div className="mt-6 rounded-lg bg-neutral-900 p-5 text-white">
                <p className="text-sm uppercase tracking-widest text-neutral-300">Vincitore</p>
                <p className="mt-2 text-2xl font-semibold">
                  {classifica[0].giocatore.cognome} {classifica[0].giocatore.nome}
                </p>
                <p className="mt-1 text-sm text-neutral-300">
                  {classifica[0].punti} punti · Buchholz {classifica[0].buchholz} · {classifica[0].vittorie} vittorie
                </p>
              </div>
            )}

            {vincitoriPremi.length > 0 && (
              <div className="mt-6 rounded-lg border border-neutral-200 p-5">
                <h3 className="text-lg font-semibold">Vincitori dei premi</h3>
                <div className="mt-4 space-y-3">
                  {vincitoriPremi.map((vincitore) => (
                    <div key={vincitore.premio} className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-3 last:border-0 last:pb-0">
                      <span className="text-sm text-neutral-600">{vincitore.premio}</span>
                      <span className="font-medium">
                        {vincitore.giocatore.cognome} {vincitore.giocatore.nome}
                        <span className="text-sm text-neutral-500"> · {vincitore.punti} punti</span>
                      </span>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-neutral-500">
                  Premi {torneo.premi_cumulabili ? "cumulabili" : "non cumulabili"}.
                </p>
              </div>
            )}

            <div className="mt-6 overflow-x-auto rounded-lg border border-neutral-200">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-neutral-200 text-neutral-500">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Giocatore</th>
                    <th className="px-4 py-3">Elo</th>
                    <th className="px-4 py-3">Punti</th>
                    <th className="px-4 py-3">Buchholz</th>
                    <th className="px-4 py-3">Buchholz Cut 1</th>
                    <th className="px-4 py-3">Sonneborn-Berger</th>
                    <th className="px-4 py-3">Vittorie</th>
                  </tr>
                </thead>
                <tbody>
                  {classifica.map((riga, indice) => (
                    <tr key={riga.giocatore.id} className="border-b border-neutral-100 last:border-0">
                      <td className="px-4 py-3">{indice + 1}</td>
                      <td className="px-4 py-3 font-medium">{riga.giocatore.cognome} {riga.giocatore.nome}</td>
                      <td className="px-4 py-3">{riga.giocatore.elo ?? "—"}</td>
                      <td className="px-4 py-3 font-semibold">{riga.punti}</td>
                      <td className="px-4 py-3">{riga.buchholz}</td>
                      <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).buchholzCut}</td>
                      <td className="px-4 py-3">{spareggiExtra(riga.giocatore.id).sonnebornBerger}</td>
                      <td className="px-4 py-3">{riga.vittorie}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button onClick={stampaDocumentoFinale} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Scarica documento finale</button>
              <button onClick={() => setClassificaFinaleAperta(false)} className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Chiudi</button>
            </div>
          </div>
        </div>
      )}


      {exportAperto && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Come vuoi scaricarlo?</h2>
            <p className="mt-2 text-sm text-neutral-600">
              {exportAperto === "classifica"
                ? "Classifica"
                : exportAperto === "accoppiamenti"
                  ? `Accoppiamenti Turno ${turnoMostrato}`
                  : exportAperto === "tabellone"
                    ? "Tabellone incrociato"
                    : "Giocatori"}{" "}
              di {torneo.nome}
            </p>
            <div className="mt-6 grid gap-3">
              <button onClick={scaricaExportCsv} className="rounded-md bg-neutral-900 px-4 py-3 text-left text-white">
                <span className="block font-medium">CSV per Excel</span>
                <span className="block text-sm text-neutral-300">File da aprire e modificare in Excel</span>
              </button>
              <button onClick={stampaExportPdf} className="rounded-md border border-neutral-300 bg-white px-4 py-3 text-left">
                <span className="block font-medium">Stampa / PDF</span>
                <span className="block text-sm text-neutral-600">Si apre la stampa: puoi stampare o salvare in PDF</span>
              </button>
              <button onClick={() => setExportAperto(null)} className="rounded-md px-4 py-2 text-sm text-neutral-600">
                Annulla
              </button>
            </div>
          </div>
        </div>
      )}

      {impostazioniAperte && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-10">
          <form onSubmit={salvaImpostazioni} className="mx-auto grid w-full max-w-2xl gap-5 rounded-lg bg-white p-6 shadow-xl sm:grid-cols-2">
            <h2 className="text-xl font-semibold sm:col-span-2">Impostazioni torneo</h2>
            <div className="sm:col-span-2">
              <label className={labelClass}>Nome del torneo</label>
              <input required value={modNome} onChange={(e) => setModNome(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Formato</label>
              <select value={modFormato} onChange={(e) => setModFormato(e.target.value)} disabled={ultimoTurno > 0} className={inputClass}>
                <option value="svizzero">Sistema svizzero</option>
                <option value="girone">Girone all&apos;italiana</option>
                <option value="eliminazione">Eliminazione diretta</option>
              </select>
              {ultimoTurno > 0 && (
                <p className="mt-1 text-xs text-neutral-500">Formato e turni si cambiano solo prima di generare il Turno 1, oppure dopo aver annullato il torneo.</p>
              )}
            </div>
            <div>
              <label className={labelClass}>Turni</label>
              <input type="number" min={1} value={modTurni} onChange={(e) => setModTurni(Number(e.target.value))} disabled={ultimoTurno > 0} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Luogo</label>
              <input value={modLuogo} onChange={(e) => setModLuogo(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Data</label>
              <input type="date" min={dataMinima || undefined} value={modData} onChange={(e) => setModData(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Ora di inizio</label>
              <input type="time" value={modOra} onChange={(e) => setModOra(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Ora di fine indicativa</label>
              <input type="time" value={modOraFine} onChange={(e) => setModOraFine(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Quota di iscrizione (€)</label>
              <input type="number" min={0} step="0.01" value={modQuota} onChange={(e) => setModQuota(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Tempo di riflessione</label>
              <select
                value={modTempoPersonalizzato ? "personalizzato" : modTempo}
                onChange={(e) => {
                  if (e.target.value === "personalizzato") {
                    setModTempoPersonalizzato(true);
                    setModTempo("");
                  } else {
                    setModTempoPersonalizzato(false);
                    setModTempo(e.target.value);
                  }
                }}
                className={inputClass}
              >
                <option value="">Non indicato</option>
                {tempiDiGioco.map((opzione) => (
                  <option key={opzione} value={opzione}>{opzione}</option>
                ))}
                <option value="personalizzato">Altro tempo...</option>
              </select>
              {modTempoPersonalizzato && (
                <input value={modTempo} onChange={(e) => setModTempo(e.target.value)} placeholder="Scrivi il tempo di gioco" className={inputClass} />
              )}
            </div>
            <div>
              <label className={labelClass}>Scadenza iscrizioni</label>
              <input type="date" value={modScadenza} onChange={(e) => setModScadenza(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Ora scadenza iscrizioni</label>
              <input type="time" value={modOraScadenza} onChange={(e) => setModOraScadenza(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Massimo giocatori</label>
              <input type="number" min={2} value={modMaxGiocatori} onChange={(e) => setModMaxGiocatori(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Contatto per iscriversi</label>
              <input value={modContatto} onChange={(e) => setModContatto(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Note</label>
              <textarea
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                placeholder="Scrivi le note del torneo, oppure aggiungi i blocchetti qui sotto"
                className={inputClass}
                rows={4}
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {notePredefinite.map((opzione) => (
                  <button
                    key={opzione}
                    type="button"
                    onClick={() =>
                      setModNote((attuali) =>
                        attuali.includes(opzione)
                          ? attuali
                          : attuali.trim()
                            ? `${attuali.trim()}\n${opzione}`
                            : opzione
                      )
                    }
                    className="rounded-full border border-neutral-300 bg-white px-3 py-1 text-left text-sm"
                  >
                    + Aggiungi: {opzione}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
              <label className={labelClass}>Tipo di torneo</label>
              <select
                value={modTipoTorneo}
                onChange={(e) => setModTipoTorneo(e.target.value)}
                className={inputClass}
              >
                <option value="open">Open, senza categorie</option>
                <option value="categorie">Open con premi di categoria</option>
                <option value="sezioni">Sezioni per categoria</option>
              </select>
              {modTipoTorneo === "sezioni" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {sezioniPossibili.map((sezione) => (
                    <label key={sezione} className="flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-sm">
                      <input
                        type="checkbox"
                        checked={modSezioni.includes(sezione)}
                        onChange={(e) =>
                          setModSezioni((attuali) =>
                            e.target.checked
                              ? [...attuali, sezione]
                              : attuali.filter((x) => x !== sezione)
                          )
                        }
                      />
                      {sezione}
                    </label>
                  ))}
                </div>
              )}
              <p className="mt-2 text-sm text-neutral-600">
                Con le categorie attive, dall&apos;anno di nascita Arbiter ricava da solo U8, U10, U12, U14, U16, U18, U20, Senior, Over 50 e Over 65.
              </p>
              {modTipoTorneo === "sezioni" && (
                <div className="mt-4">
                  <p className="font-medium">Unisci sezioni con pochi giocatori</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {modSezioni.map((sezione) => (
                      <label key={sezione} className="flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-sm">
                        <input
                          type="checkbox"
                          checked={unisciScelte.includes(sezione)}
                          onChange={(e) =>
                            setUnisciScelte((attuali) =>
                              e.target.checked
                                ? [...attuali, sezione]
                                : attuali.filter((x) => x !== sezione)
                            )
                          }
                        />
                        {sezione}
                      </label>
                    ))}
                  </div>
                  <button type="button" onClick={() => {
                    if (unisciScelte.length < 2) return;
                    setModSezioniUnite((attuali) => {
                      const restanti = attuali.filter(
                        (g) => !g.some((x) => unisciScelte.includes(x))
                      );
                      const giaUnite = attuali
                        .filter((g) => g.some((x) => unisciScelte.includes(x)))
                        .flat();
                      const gruppo = Array.from(new Set([...giaUnite, ...unisciScelte]));
                      return [...restanti, gruppo];
                    });
                    setUnisciScelte([]);
                  }} className="mt-3 rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">
                    Aggiungi unione
                  </button>
                  <p className="mt-2 text-sm text-neutral-600">
                    Spunta due o più sezioni e premi Aggiungi unione. Puoi creare più unioni, e se spunti una sezione già unita, il gruppo si allarga.
                  </p>
                  {modSezioniUnite.map((gruppo, indice) => (
                    <p key={indice} className="mt-2 text-sm">
                      {gruppo.join(" + ")} giocano insieme{" "}
                      <button type="button" onClick={() => setModSezioniUnite((attuali) => attuali.filter((_, i) => i !== indice))} className="underline">
                        Togli unione
                      </button>
                    </p>
                  ))}
                </div>
              )}
            </div>
            <div className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
              <p className="font-medium">Premi</p>
              <p className="mt-1 text-sm text-neutral-600">
                Una riga per premio: a chi va e cos&apos;è. Il bando si scrive da solo da questa lista.
              </p>
              <div className="mt-4 space-y-3">
                {modPremiLista.map((premio, indice) => (
                  <div key={indice} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]">
                    <select
                      value={premio.tipo}
                      onChange={(e) =>
                        setModPremiLista((attuali) =>
                          attuali.map((pr, i) => (i === indice ? { ...pr, tipo: e.target.value } : pr))
                        )
                      }
                      className={inputClass}
                    >
                      {Object.entries(tipiPremio).map(([chiave, nome]) => (
                        <option key={chiave} value={chiave}>{nome}</option>
                      ))}
                    </select>
                    {premio.tipo === "categoria" || premio.tipo.startsWith("sezione") ? (
                      <select
                        value={premio.dettaglio}
                        onChange={(e) =>
                          setModPremiLista((attuali) =>
                            attuali.map((pr, i) => (i === indice ? { ...pr, dettaglio: e.target.value } : pr))
                          )
                        }
                        className={inputClass}
                      >
                        <option value="">Scegli la categoria</option>
                        {sezioniPossibili.map((categoria) => (
                          <option key={categoria} value={categoria}>{categoria}</option>
                        ))}
                      </select>
                    ) : premio.tipo === "fascia" ? (
                      <input
                        type="number"
                        value={premio.dettaglio}
                        onChange={(e) =>
                          setModPremiLista((attuali) =>
                            attuali.map((pr, i) => (i === indice ? { ...pr, dettaglio: e.target.value } : pr))
                          )
                        }
                        placeholder="Sotto Elo, es. 1600"
                        className={inputClass}
                      />
                    ) : (
                      <span />
                    )}
                    <input
                      value={premio.descrizione}
                      onChange={(e) =>
                        setModPremiLista((attuali) =>
                          attuali.map((pr, i) => (i === indice ? { ...pr, descrizione: e.target.value } : pr))
                        )
                      }
                      placeholder="Cos'è: Coppa, 50 €, cesto..."
                      className={inputClass}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setModPremiLista((attuali) => attuali.filter((_, i) => i !== indice))
                      }
                      className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                    >
                      Togli
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setModPremiLista((attuali) => [
                    ...attuali,
                    { tipo: `posto${Math.min(attuali.length + 1, 5)}`, dettaglio: "", descrizione: "" },
                  ])
                }
                className="mt-4 rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm"
              >
                + Aggiungi premio
              </button>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" checked={modPremiCumulabili} onChange={(e) => setModPremiCumulabili(e.target.checked)} className="mt-1" />
                <span>
                  Premi cumulabili
                  <span className="block text-neutral-600">Se non è spuntato, chi vince un premio lascia gli altri al prossimo.</span>
                </span>
              </label>
            </div>
            <div className="rounded-md border border-neutral-200 p-4 sm:col-span-2">
              <label className={labelClass}>Link del torneo</label>
              <select
                value={!modPubblico ? "spento" : modIscrizioniAperte ? "visione_iscrizioni" : "visione"}
                onChange={(e) => {
                  if (e.target.value === "spento") {
                    setModPubblico(false);
                    setModIscrizioniAperte(false);
                  } else if (e.target.value === "visione") {
                    setModPubblico(true);
                    setModIscrizioniAperte(false);
                  } else {
                    setModPubblico(true);
                    setModIscrizioniAperte(true);
                  }
                }}
                className={inputClass}
              >
                <option value="spento">Spento</option>
                <option value="visione">Solo visione: turni e classifica</option>
                <option value="visione_iscrizioni">Visione + iscrizioni</option>
              </select>
              <p className="mt-2 text-sm text-neutral-600">
                Un solo link da condividere. Con le iscrizioni attive, chi lo apre trova anche la sezione Iscrizione, fino alla scadenza o al limite giocatori.
              </p>
              {modPubblico && (
                <>
                  <p className="mt-4 break-all text-sm text-neutral-600">{linkPubblicoTesto()}</p>
                  <button type="button" onClick={() => copiaLinkPubblico()} className="mt-3 rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Copia link</button>
                  <p className="mt-2 text-sm text-neutral-500">Il link funziona dopo aver salvato le modifiche.</p>
                  {linkCopiato === "pubblico" && <p className="mt-2 text-sm font-medium text-green-700">Link copiato.</p>}
                </>
              )}
            </div>
            <div className="flex justify-end gap-3 sm:col-span-2">
              <button type="button" onClick={() => setImpostazioniAperte(false)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Annulla</button>
              <button type="submit" className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Salva modifiche</button>
            </div>
          </form>
        </div>
      )}

      {membroDaRimuovere && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Rimuovere dallo staff?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Stai per rimuovere <strong>{membroDaRimuovere.nome} {membroDaRimuovere.cognome}</strong> dallo staff. Il torneo sparirà dalla sua dashboard e non potrà più entrarci.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setMembroDaRimuovere(null)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Annulla</button>
              <button onClick={confermaRimuoviDalloStaff} className="rounded-md bg-red-600 px-4 py-2 text-sm text-white">Rimuovi</button>
            </div>
          </div>
        </div>
      )}


      {giocatoreDaModificare && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-10">
          <div className="mx-auto w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Modifica giocatore</h2>
            <form onSubmit={salvaModificaGiocatore} className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Nome</label>
                <input required value={modNomeGiocatore} onChange={(e) => setModNomeGiocatore(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Cognome</label>
                <input required value={modCognomeGiocatore} onChange={(e) => setModCognomeGiocatore(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Elo</label>
                <input type="number" value={modEloGiocatore} onChange={(e) => setModEloGiocatore(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Titolo</label>
                <input value={modTitoloGiocatore} onChange={(e) => setModTitoloGiocatore(e.target.value)} placeholder="CM, FM, IM..." className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Anno di nascita</label>
                <input type="number" value={modAnnoNascitaGiocatore} onChange={(e) => setModAnnoNascitaGiocatore(e.target.value)} placeholder="Esempio 2012" className={inputClass} />
                {torneo.categorie && modAnnoNascitaGiocatore && (
                  <p className="mt-1 text-sm text-neutral-600">
                    Categoria: {categoriaDaAnno(Number(modAnnoNascitaGiocatore), torneo.data)}
                  </p>
                )}
                {torneo.tipo_torneo === "sezioni" && (
                  <>
                    <label className={labelClass}>Sezione</label>
                    <select value={modSezioneGiocatore} onChange={(e) => setModSezioneGiocatore(e.target.value)} className={inputClass}>
                      <option value="">Automatica dall&apos;anno di nascita</option>
                      {(torneo.sezioni ?? []).map((sezione) => (
                        <option key={sezione} value={sezione}>{sezione}</option>
                      ))}
                    </select>
                  </>
                )}
              </div>
              <div>
                <label className={labelClass}>Club</label>
                <input value={modClubGiocatore} onChange={(e) => setModClubGiocatore(e.target.value)} className={inputClass} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={modQuotaGiocatore} onChange={(e) => setModQuotaGiocatore(e.target.checked)} />
                Quota pagata
              </label>
              <div className="flex justify-end gap-3 sm:col-span-2">
                <button type="button" onClick={() => setGiocatoreDaModificare(null)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Annulla</button>
                <button type="submit" className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Salva modifiche</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {giocatoreDaEliminare && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Eliminare questo giocatore?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Stai per eliminare <strong>{giocatoreDaEliminare.cognome} {giocatoreDaEliminare.nome}</strong> dal torneo. Non si può annullare.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setGiocatoreDaEliminare(null)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Annulla</button>
              <button onClick={confermaEliminaGiocatore} className="rounded-md bg-red-600 px-4 py-2 text-sm text-white">Elimina giocatore</button>
            </div>
          </div>
        </div>
      )}

      {annullaTorneoAperto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Annullare il torneo?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Verranno cancellati tutti i turni generati e tutti i risultati di <strong>{torneo.nome}</strong>. Giocatori e staff restano, e il torneo torna in bozza. Non si può annullare.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setAnnullaTorneoAperto(false)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Indietro</button>
              <button onClick={confermaAnnullaTorneo} className="rounded-md bg-red-600 px-4 py-2 text-sm text-white">Annulla torneo</button>
            </div>
          </div>
        </div>
      )}

      {correzioneAperta && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/50 px-4 py-10">
          <div className="mx-auto w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-2xl font-semibold">Correggi accoppiamenti · Turno {ultimoTurno}</h2>
            <p className="mt-2 text-sm text-neutral-600">
              Scambia i giocatori tra le scacchiere o inverti i colori. Nero vuoto = bye. Salvando, i risultati già inseriti in questo turno vengono azzerati.
            </p>
            <div className="mt-6 space-y-3">
              {bozzaAccoppiamenti.map((riga, indice) => (
                <div key={riga.scacchiera} className="grid gap-2 rounded-lg border border-neutral-200 p-3 sm:grid-cols-[auto_1fr_auto_1fr] sm:items-center">
                  <span className="text-sm font-medium">Scacchiera {riga.scacchiera}</span>
                  <select
                    value={riga.bianco_id}
                    onChange={(e) =>
                      setBozzaAccoppiamenti((attuali) =>
                        attuali.map((r, i) => (i === indice ? { ...r, bianco_id: e.target.value } : r))
                      )
                    }
                    className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Bianco...</option>
                    {giocatoriSezione.filter((g) => !g.ritirato).map((g) => (
                      <option key={g.id} value={g.id}>{g.cognome} {g.nome}{g.elo ? ` (${g.elo})` : ""}</option>
                    ))}
                  </select>
                  <span className="text-center text-sm text-neutral-500">—</span>
                  <select
                    value={riga.nero_id}
                    onChange={(e) =>
                      setBozzaAccoppiamenti((attuali) =>
                        attuali.map((r, i) => (i === indice ? { ...r, nero_id: e.target.value } : r))
                      )
                    }
                    className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="">Bye</option>
                    {giocatoriSezione.filter((g) => !g.ritirato).map((g) => (
                      <option key={g.id} value={g.id}>{g.cognome} {g.nome}{g.elo ? ` (${g.elo})` : ""}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            {erroreCorrezione && <p className="mt-4 text-sm text-red-700">{erroreCorrezione}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setCorrezioneAperta(false)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Annulla</button>
              <button onClick={salvaCorrezioneAccoppiamenti} className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">Salva accoppiamenti</button>
            </div>
          </div>
        </div>
      )}

      {eliminaTurnoAperto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
            <h2 className="text-xl font-semibold">Eliminare il Turno {ultimoTurno}?</h2>
            <p className="mt-3 text-sm text-neutral-600">
              Verranno cancellati accoppiamenti e risultati del <strong>Turno {ultimoTurno}</strong>. I turni precedenti restano intatti. Non si può annullare.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button onClick={() => setEliminaTurnoAperto(false)} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Indietro</button>
              <button onClick={confermaEliminaUltimoTurno} className="rounded-md bg-red-600 px-4 py-2 text-sm text-white">Elimina turno</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

export default function TorneoPage() {
  return (
    <Suspense fallback={<p className="p-10">Caricamento...</p>}>
      <TorneoPageInterna />
    </Suspense>
  );
}
