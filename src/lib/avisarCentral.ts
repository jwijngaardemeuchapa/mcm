/**
 * Mudança de status feita NA MÃO pelo analista → Central.
 * Manda o estado ATUAL de cada chapa (lido do banco depois da gravação), então confirmar, "não respondeu",
 * reabrir e desfazer usam o mesmo caminho. Best effort: nunca trava nem quebra a ação local.
 * As respostas do próprio chapa já são enviadas pelo firestoreQueue.
 */
import { pushChapaStatusToCentral } from "./central";
import { getDb, placeholders } from "./db";

type LinhaChapa = {
  id_tarefa: number;
  nome_chapa: string | null;
  telefone_chapa: string | null;
  cpf: string | null;
  status_contato: string;
  prefup_confirmado_em: string | null;
  fup_confirmado_em: string | null;
};

type Envio = Parameters<typeof pushChapaStatusToCentral>[0];

/** O que a Central precisa saber sobre o chapa. `null` = status que ela não trata. Quem chama decide se envia remoção. */
export function dadosParaCentral(l: LinhaChapa, desfazendo = false): Envio | null {
  const status = l.status_contato;
  if (status !== "confirmado" && status !== "cancelado" && status !== "pendente" && status !== "nao_respondeu" && status !== "removido") return null;

  let via: Envio["confirmado_via"] = null;
  if (status === "confirmado") {
    const soPrefup = !!l.prefup_confirmado_em && !l.fup_confirmado_em;
    // confirmação na mão conta como FUP; "só PréFUP" depois de desfazer precisa apagar o FUP lá também
    via = soPrefup ? (desfazendo ? "desfazer_fup" : "prefup") : "fup";
  }

  return {
    id_tarefa: l.id_tarefa,
    telefone_chapa: l.telefone_chapa,
    cpf: l.cpf,
    nome_chapa: l.nome_chapa,
    status_contato: status,
    confirmado_via: via,
  };
}

export async function avisarCentral(chapaIds: string[], opcoes: { desfazendo?: boolean } = {}): Promise<void> {
  if (chapaIds.length === 0) return;
  try {
    const db = await getDb();
    const linhas = await db.select<LinhaChapa[]>(
      `SELECT id_tarefa, nome_chapa, telefone_chapa, cpf, status_contato, prefup_confirmado_em, fup_confirmado_em
       FROM chapas WHERE id IN (${placeholders(chapaIds.length)})`,
      chapaIds,
    );
    await Promise.all(
      linhas.map((l) => {
        const envio = dadosParaCentral(l, opcoes.desfazendo);
        return envio ? pushChapaStatusToCentral(envio) : Promise.resolve();
      }),
    );
  } catch {
    // Central é espectadora: falhar aqui não muda nada no MCM.
  }
}
