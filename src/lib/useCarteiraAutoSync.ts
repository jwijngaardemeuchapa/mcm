import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { devesSincronizarCarteira, erroDoSyncDaCarteira, sincronizarCarteira } from "./metabaseSync";

const CHECAGEM_MS = 5 * 60_000;
// depois de uma falha, só tenta de novo passado este tempo (a consulta traz milhares de linhas)
const ESPERA_APOS_FALHA_MS = 15 * 60_000;

/**
 * Mantém a carteira em dia com o app aberto (antes só sincronizava na abertura, uma vez por semana):
 * a cada 5 min confere se já passou o intervalo e sincroniza em silêncio. Vale em qualquer tela.
 */
export function useCarteiraAutoSync(): void {
  useEffect(() => {
    let vivo = true;
    async function checar() {
      if (!vivo || !devesSincronizarCarteira()) return;
      const erro = erroDoSyncDaCarteira();
      if (erro && Date.now() - new Date(erro.quando).getTime() < ESPERA_APOS_FALHA_MS) return;
      try {
        const status = await invoke<{ configured: boolean }>("metabase_status");
        if (!status.configured || !vivo) return;
      } catch {
        return;
      }
      await sincronizarCarteira(true);
    }
    // a primeira conferência espera um pouco: o boot (AppStartup) já sincroniza
    const inicio = setTimeout(checar, 60_000);
    const relogio = setInterval(checar, CHECAGEM_MS);
    return () => {
      vivo = false;
      clearTimeout(inicio);
      clearInterval(relogio);
    };
  }, []);
}
