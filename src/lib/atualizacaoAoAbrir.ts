import { useCallback, useEffect, useRef, useState } from "react";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

/**
 * Atualização do app oferecida NA ABERTURA: depois que a tela de boot termina (evento `mcm:startup-done`), confere se há
 * versão nova e, havendo, mostra um diálogo "Atualizar agora / Depois". Sem internet ou fora do app desktop não faz nada
 * (e não incomoda). "Depois" fecha até a próxima abertura; a conferência manual segue em Integrações.
 *
 * O diálogo espera qualquer outro diálogo aberto (ex.: o resumo do dia) fechar, pra nunca empilhar dois.
 */

export type EstadoAtualizacao = "oculto" | "disponivel" | "baixando" | "instalando" | "erro";

export type InfoAtualizacao = { versao: string; atual: string; notas: string };

export type Dependencias = {
  naTauri: () => boolean;
  verificar: () => Promise<Update | null>;
  reiniciar: () => Promise<void>;
  /** Disparo em andamento (FUP em massa, BID...): reiniciar no meio interrompe. */
  haDisparoAtivo: () => boolean;
  haOutroDialogo: () => boolean;
  /** Sem o sinal de boot pronto, confere assim mesmo depois disso (ms). */
  fallbackMs: number;
  /** De quanto em quanto tempo olha se o outro diálogo já fechou (ms). */
  intervaloDialogoMs: number;
  /** Desiste de esperar o outro diálogo depois disso (a próxima abertura oferece de novo). */
  limiteEsperaMs: number;
};

export const SELETOR_DIALOGO_ABERTO = '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]';

const PADRAO: Dependencias = {
  naTauri: () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window,
  verificar: () => check(),
  reiniciar: () => relaunch(),
  haDisparoAtivo: () => false,
  haOutroDialogo: () => typeof document !== "undefined" && !!document.querySelector(SELETOR_DIALOGO_ABERTO),
  fallbackMs: 20_000,
  intervaloDialogoMs: 1_500,
  limiteEsperaMs: 30 * 60_000,
};

const msgDoErro = (e: unknown) => (e instanceof Error ? e.message : typeof e === "string" ? e : "erro desconhecido");

export function useAtualizacaoAoAbrir(parcial: Partial<Dependencias> = {}) {
  const deps = useRef<Dependencias>({ ...PADRAO, ...parcial });
  deps.current = { ...PADRAO, ...parcial };

  const [info, setInfo] = useState<InfoAtualizacao | null>(null);
  const [estado, setEstado] = useState<EstadoAtualizacao>("oculto");
  const [progresso, setProgresso] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const update = useRef<Update | null>(null);

  useEffect(() => {
    if (!deps.current.naTauri()) return;
    let cancelado = false;
    let iniciou = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const esperar = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = setTimeout(() => { timers.delete(t); resolve(); }, ms);
        timers.add(t);
      });

    async function iniciar() {
      if (iniciou || cancelado) return;
      iniciou = true;
      try {
        const achou = await deps.current.verificar();
        if (!achou || achou.available === false || cancelado) return;
        // não empilha com outro diálogo (resumo do dia, busca...): espera fechar
        let esperado = 0;
        while (deps.current.haOutroDialogo()) {
          if (cancelado || esperado >= deps.current.limiteEsperaMs) return;
          await esperar(deps.current.intervaloDialogoMs);
          esperado += deps.current.intervaloDialogoMs;
        }
        if (cancelado) return;
        update.current = achou;
        setInfo({ versao: achou.version, atual: achou.currentVersion, notas: (achou.body ?? "").trim() });
        setEstado("disponivel");
      } catch (e) {
        // sem internet / servidor fora do ar: silencioso, tenta de novo na próxima abertura
        console.warn("Conferência de atualização na abertura falhou:", e);
      }
    }

    window.addEventListener("mcm:startup-done", iniciar);
    const fallback = setTimeout(iniciar, deps.current.fallbackMs);
    timers.add(fallback);
    return () => {
      cancelado = true;
      window.removeEventListener("mcm:startup-done", iniciar);
      timers.forEach(clearTimeout);
    };
  }, []);

  const atualizar = useCallback(async () => {
    const up = update.current;
    if (!up) return;
    if (deps.current.haDisparoAtivo()) {
      setAviso("Há disparos em andamento. Espere terminar para atualizar (reiniciar interrompe o envio).");
      return;
    }
    setAviso(null);
    setErro(null);
    setProgresso(0);
    setEstado("baixando");
    let baixado = 0;
    let total = 0;
    try {
      await up.downloadAndInstall((ev) => {
        if (ev.event === "Started") total = ev.data.contentLength ?? 0;
        if (ev.event === "Progress") {
          baixado += ev.data.chunkLength;
          setProgresso(total > 0 ? Math.min(100, Math.round((baixado / total) * 100)) : 0);
        }
        if (ev.event === "Finished") setProgresso(100);
      });
      setEstado("instalando");
      await deps.current.reiniciar();
    } catch (e) {
      setErro(msgDoErro(e));
      setEstado("erro");
    }
  }, []);

  /** "Depois": fecha; a próxima abertura do MCM oferece de novo. */
  const depois = useCallback(() => {
    setEstado("oculto");
    setAviso(null);
    setErro(null);
  }, []);

  return { info, estado, progresso, erro, aviso, atualizar, depois };
}

export type AtualizacaoAoAbrir = ReturnType<typeof useAtualizacaoAoAbrir>;
