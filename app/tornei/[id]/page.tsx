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
};

type Giocatore = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  titolo: string | null;
  categoria: string | null;
  club: string | null;
  quota_pagata: boolean;
  ritirato: boolean;
};

type Partita = {
  id: string;
  turno: number;
  scacchiera: number;
  bianco_id: string | null;
  nero_id: string | null;
  risultato: string | null;
};

type Iscrizione = {
  id: string;
  nome: string;
  cognome: string;
  elo: number | null;
  categoria: string | null;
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

  const classifica = useMemo(() => {
    const base = calcolaClassifica(giocatori, partite);
    const puntiPerId = new Map(base.map((r) => [r.giocatore.id, r.punti]));
    const extra = (giocatoreId: string) => {
      const puntiAvversari: number[] = [];
      let sonnebornBerger = 0;
      for (const partita of partite) {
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
  }, [giocatori, partite]);

  const vincitoriPremi = useMemo(() => {
    if (!torneo) return [];
    const premi: Array<{ premio: string; giocatore: (typeof classifica)[number]["giocatore"]; punti: number }> = [];
    const giaPremiati = new Set<string>();
    const puoVincere = (id: string) =>
      torneo.premi_cumulabili || !giaPremiati.has(id);
    const assegna = (
      premio: string,
      righe: typeof classifica
    ) => {
      const riga = righe.find((r) => puoVincere(r.giocatore.id));
      if (!riga) return;
      premi.push({ premio, giocatore: riga.giocatore, punti: riga.punti });
      giaPremiati.add(riga.giocatore.id);
    };

    const posti = torneo.premi_posti_generali ?? 3;
    for (let posto = 1; posto <= posti; posto++) {
      const riga = classifica[posto - 1];
      if (!riga) break;
      premi.push({
        premio: posto === 1 ? "Vincitore del torneo" : `${posto}° classificato`,
        giocatore: riga.giocatore,
        punti: riga.punti,
      });
      giaPremiati.add(riga.giocatore.id);
    }

    if (torneo.premi_categoria) {
      const categorie = [
        ...new Set(
          classifica
            .map((r) => r.giocatore.categoria?.trim())
            .filter((c): c is string => Boolean(c))
        ),
      ].sort((a, b) => a.localeCompare(b, "it"));
      for (const categoria of categorie) {
        assegna(
          `Miglior ${categoria}`,
          classifica.filter((r) => r.giocatore.categoria?.trim() === categoria)
        );
      }
    }

    if (torneo.premi_senza_elo) {
      assegna(
        "Miglior senza Elo",
        classifica.filter((r) => !r.giocatore.elo)
      );
    }

    if (torneo.premi_fascia_elo) {
      assegna(
        `Miglior Elo sotto ${torneo.premi_fascia_elo}`,
        classifica.filter(
          (r) => r.giocatore.elo && r.giocatore.elo < torneo.premi_fascia_elo!
        )
      );
    }

    return premi;
  }, [torneo, classifica]);

  const giocatoriPerId = useMemo(() => {
    return new Map(giocatori.map((g) => [g.id, g]));
  }, [giocatori]);

  const ultimoTurno = useMemo(() => {
    if (partite.length === 0) return 0;
    return Math.max(...partite.map((p) => p.turno));
  }, [partite]);

  const turniTotali =
    torneo?.formato === "eliminazione"
      ? turniEliminazione(giocatori.filter((g) => !g.ritirato).length)
      : (torneo?.turni ?? 0);

  const turnoMostrato =
    turnoVisto === null
      ? ultimoTurno
      : Math.min(Math.max(turnoVisto, 1), Math.max(ultimoTurno, 1));

  const partiteTurnoMostrato = partite.filter(
    (p) => p.turno === turnoMostrato
  );
  const partiteUltimoTurno = partite.filter((p) => p.turno === ultimoTurno);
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
    for (const partita of partite) {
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
      for (const partita of partite) {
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
        righe: partite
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
        const partita = partite.find(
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
        premi: modPremi || null,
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
      categoria: categoria || null,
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
        categoria: modCategoriaGiocatore || null,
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
    const attivi = giocatori.filter((g) => !g.ritirato).map((g) => g.id);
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
      .eq("turno", ultimoTurno);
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
    if (giocatori.filter((g) => !g.ritirato).length < 2) {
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
    const accoppiamenti =
      torneo.formato === "girone"
        ? generaAccoppiamentiGirone(giocatori, prossimoTurno)
        : torneo.formato === "eliminazione"
          ? generaAccoppiamentiEliminazione(giocatori, partite, prossimoTurno)
          : generaAccoppiamentiSvizzero(giocatori, partite, prossimoTurno);
    const supabase = createClient();
    const { error } = await supabase.from("matches").insert(
      accoppiamenti.map((accoppiamento, indice) => ({
        tournament_id: torneo.id,
        turno: prossimoTurno,
        scacchiera: indice + 1,
        bianco_id: accoppiamento.bianco_id,
        nero_id: accoppiamento.nero_id,
        risultato: accoppiamento.risultato,
      }))
    );
    if (error) {
      setMessaggio("Errore: " + error.message);
      return;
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
      <main className="min-h-screen bg-neutral-50 text-neutral-900">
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
        <div className="mt-3 flex items-start justify-between gap-4">
          <h1 className="text-4xl font-semibold">{torneo.nome}</h1>
          {sonoCreatore && (
            <button onClick={apriImpostazioni} title="Impostazioni torneo" className="rounded-full border border-neutral-300 bg-white px-4 py-2 text-lg">⚙</button>
          )}
        </div>
        {ruoloTorneo && (
          <p className="mt-2 text-sm text-neutral-500">
            Il tuo ruolo in questo torneo: {nomiRuolo[ruoloTorneo] ?? ruoloTorneo}
            {sonoCreatore ? " · Proprietario" : ""}
          </p>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={`/tornei/${torneo.id}/locandina`} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Genera bando</a>
          {puoOrganizzare && (
            <a href={`/tornei/${torneo.id}/invita`} className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Invita</a>
          )}
          <a href="/dashboard" className="rounded-md border border-neutral-300 bg-white px-4 py-2 text-sm">Torna ai tuoi tornei</a>
        </div>

        {messaggio && <p className="mt-4 text-sm text-neutral-700">{messaggio}</p>}

        {puoOrganizzare && (
          <details className="mt-10 rounded-lg border border-neutral-200 bg-white p-6">
            <summary className="cursor-pointer text-xl font-semibold">Staff del torneo ({staffOrdinato.length})</summary>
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

        <section id="classifica" className="mt-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">Classifica</h2>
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
                <label className={labelClass}>Categoria</label>
                <input value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="U16, Over 65..." className={inputClass} />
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
                      {giocatore.ritirato ? " · Ritirato" : ""}
                    </p>
                  </div>
                  {puoOrganizzare && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => apriModificaGiocatore(giocatore)} className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">Modifica</button>
                      <button onClick={() => cambiaRitiro(giocatore)} className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">
                        {giocatore.ritirato ? "Riattiva" : "Ritira"}
                      </button>
                      <button onClick={() => cambiaQuota(giocatore)} className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">
                        {giocatore.quota_pagata ? "Quota pagata ✓" : "Quota da pagare"}
                      </button>
                      <button onClick={() => setGiocatoreDaEliminare(giocatore)} className="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm">Elimina</button>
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
            <div className="sm:col-span-2">
              <label className={labelClass}>Premi</label>
              <select
                value={modPremiPersonalizzati ? "personalizzato" : modPremi}
                onChange={(e) => {
                  if (e.target.value === "personalizzato") {
                    setModPremiPersonalizzati(true);
                    setModPremi("");
                  } else {
                    setModPremiPersonalizzati(false);
                    setModPremi(e.target.value);
                  }
                }}
                className={inputClass}
              >
                <option value="">Non indicati</option>
                {premiPredefiniti.map((opzione) => (
                  <option key={opzione} value={opzione}>{opzione}</option>
                ))}
                <option value="personalizzato">Scrivo io i premi...</option>
              </select>
              {modPremiPersonalizzati && (
                <textarea value={modPremi} onChange={(e) => setModPremi(e.target.value)} placeholder="Esempio: 1° classificato..., 2° classificato..." className={inputClass} rows={3} />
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
              <p className="font-medium">Premi automatici</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Premi classifica generale</label>
                  <select value={modPremiPostiGenerali} onChange={(e) => setModPremiPostiGenerali(Number(e.target.value))} className={inputClass}>
                    <option value={0}>Nessuno</option>
                    <option value={1}>Solo il vincitore</option>
                    <option value={2}>Primi 2</option>
                    <option value={3}>Primi 3</option>
                    <option value={5}>Primi 5</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Premio fascia Elo (sotto)</label>
                  <input type="number" value={modPremiFasciaElo} onChange={(e) => setModPremiFasciaElo(e.target.value)} placeholder="Esempio 1600, vuoto = nessuno" className={inputClass} />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={modPremiCategoria} onChange={(e) => setModPremiCategoria(e.target.checked)} />
                  Miglior giocatore per ogni categoria
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={modPremiSenzaElo} onChange={(e) => setModPremiSenzaElo(e.target.checked)} />
                  Miglior giocatore senza Elo
                </label>
                <label className="flex items-start gap-2 text-sm sm:col-span-2">
                  <input type="checkbox" checked={modPremiCumulabili} onChange={(e) => setModPremiCumulabili(e.target.checked)} className="mt-1" />
                  <span>
                    Premi cumulabili
                    <span className="block text-neutral-600">Se non è spuntato, chi vince un premio generale lascia il premio speciale al prossimo.</span>
                  </span>
                </label>
              </div>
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
                <label className={labelClass}>Categoria</label>
                <input value={modCategoriaGiocatore} onChange={(e) => setModCategoriaGiocatore(e.target.value)} placeholder="U16, Over 65..." className={inputClass} />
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
                    {giocatori.filter((g) => !g.ritirato).map((g) => (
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
                    {giocatori.filter((g) => !g.ritirato).map((g) => (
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
