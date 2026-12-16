import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { passouUmaHoraDosBloqueios, sincronizarBloqueiosHoje } from "./metabaseSync";
import { readSettings } from "./settings";

const CHECAGEM_MS = 5 * 60_000;
const ESPERA_APOS_FALHA_MS = 15 * 60_000;

/**
 * Bloqueios do dia em dia com o app aberto (antes só sincronizava na primeira abertura do dia, e quem era
 * bloqueado à tarde seguia como "Disponível" no BID): a cada 5 min confere se já passou 1 h e sincroniza em silêncio.
 */
export function useBloqueiosAutoSync(): void {
  useEffect(() => {
    let vivo = true;
    let ultimaFalha = 0;
    async function checar() {
      if (!vivo || !readSettings().metabaseBloqueiosHojeCardId || !passouUmaHoraDosBloqueios()) return;
      if (Date.now() - ultimaFalha < ESPERA_APOS_FALHA_MS) return;
      try {
        const status = await invoke<{ configured: boolean }>("metabase_status");
        if (!status.configured || !vivo) return;
      } catch {
        return;
      }
      if (!(await sincronizarBloqueiosHoje(true))) ultimaFalha = Date.now();
    }
    // a primeira conferência espera um pouco: o boot (AppStartup) sincroniza na primeira abertura do dia
    const inicio = setTimeout(checar, 60_000);
    const relogio = setInterval(checar, CHECAGEM_MS);
    return () => {
      vivo = false;
      clearTimeout(inicio);
      clearInterval(relogio);
    };
  }, []);
}
