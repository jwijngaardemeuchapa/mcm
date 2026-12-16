/**
 * Aplica no cadastro local (`chapa_registry`) os bloqueios e desbloqueios recentes que vêm da pergunta
 * "Bloqueios do Dia" do Metabase.
 *
 * Lê o cadastro UMA vez, casa em memória e grava em lotes, só quem mudou. A versão anterior fazia um UPDATE por
 * linha da pergunta, cada um varrendo o cadastro inteiro: em 16/12/2026, depois de um bloqueio em massa de 52 mil
 * chapas (53 mil linhas na pergunta), o app ficava mais de 10 min preso em "Sincronizando bloqueios do dia".
 *
 * Casamento: por CPF; por telefone só quando um dos lados não tem CPF. Telefone igual com CPF diferente é outra
 * conta (em geral uma antiga, bloqueada) e bloquearia um chapa que está livre.
 */

export const EVENTO_BLOQUEIOS_ATUALIZADOS = "bloqueios:atualizados";

export type BancoDoCadastro = {
  select: (sql: string, params?: unknown[]) => Promise<unknown>;
  execute: (sql: string, params?: unknown[]) => Promise<unknown>;
};

type Mudanca = {
  cpf: string | null;
  telefone: string | null;
  bloqueio: string | null;
  motivo: string | null;
  situacao: string | null;
};

type LinhaDoCadastro = {
  rid: number;
  cpf: string | null;
  telefone: string | null;
  bloqueio: string | null;
  motivo_bloqueio: string | null;
  situacao: string | null;
};

const LOTE = 500;
const DO_METABASE = "(fonte IS NULL OR fonte = 'metabase')";

const digitos = (v: unknown): string | null => String(v ?? "").replace(/\D/g, "") || null;
const texto = (v: unknown): string | null => String(v ?? "").trim() || null;
const semDDI = (tel: string): string => (tel.startsWith("55") && tel.length >= 12 ? tel.slice(2) : tel);

function lerMudanca(row: Record<string, unknown>): Mudanca | null {
  const colunas = Object.keys(row);
  const valor = (re: RegExp) => {
    const c = colunas.find((x) => re.test(x));
    return c === undefined ? null : row[c];
  };
  const cpf = digitos(valor(/^cpf$/i));
  const telefone = digitos(valor(/telefone|celular|fone|phone/i));
  if (!cpf && !telefone) return null;
  return {
    cpf,
    telefone: telefone ? semDDI(telefone) : null,
    bloqueio: texto(valor(/bloqueio/i)),
    motivo: texto(valor(/motivo/i)),
    situacao: texto(valor(/situa/i)),
  };
}

/**
 * Devolve quantos chapas do cadastro mudaram. `linhas` vem da pergunta, da alteração mais recente para a mais
 * antiga (ORDER BY data DESC): quando duas batem no mesmo chapa, vale a primeira.
 */
export async function aplicarBloqueios(
  db: BancoDoCadastro,
  linhas: Record<string, unknown>[],
  agora: string,
): Promise<number> {
  const porCpf = new Map<string, Mudanca>();
  const porTelefone = new Map<string, Mudanca[]>();
  for (const row of linhas) {
    const m = lerMudanca(row);
    if (!m) continue;
    if (m.cpf && !porCpf.has(m.cpf)) porCpf.set(m.cpf, m);
    if (m.telefone) {
      const lista = porTelefone.get(m.telefone);
      if (lista) lista.push(m);
      else porTelefone.set(m.telefone, [m]);
    }
  }
  if (porCpf.size === 0 && porTelefone.size === 0) return 0;

  const cadastro = (await db.select(
    `SELECT rowid AS rid, cpf, telefone, bloqueio, motivo_bloqueio, situacao FROM chapa_registry WHERE ${DO_METABASE}`,
  )) as LinhaDoCadastro[];

  // chapas que mudam, agrupados pelo valor a gravar (no bloqueio em massa, quase todos caem no mesmo grupo)
  const grupos = new Map<string, { m: Mudanca; ids: number[] }>();
  for (const chapa of cadastro) {
    const cpf = digitos(chapa.cpf);
    const tel = digitos(chapa.telefone);
    let m = cpf ? porCpf.get(cpf) : undefined;
    if (!m && tel) m = porTelefone.get(semDDI(tel))?.find((c) => !cpf || !c.cpf);
    if (!m) continue;
    const igual =
      chapa.bloqueio === m.bloqueio &&
      chapa.motivo_bloqueio === m.motivo &&
      (m.situacao === null || chapa.situacao === m.situacao);
    if (igual) continue;
    const chave = JSON.stringify([m.bloqueio, m.motivo, m.situacao]);
    const grupo = grupos.get(chave);
    if (grupo) grupo.ids.push(chapa.rid);
    else grupos.set(chave, { m, ids: [chapa.rid] });
  }

  let mudaram = 0;
  for (const { m, ids } of grupos.values()) {
    for (let i = 0; i < ids.length; i += LOTE) {
      const lote = ids.slice(i, i + LOTE);
      await db.execute(
        `UPDATE chapa_registry SET bloqueio = ?, motivo_bloqueio = ?, situacao = COALESCE(?, situacao), importado_em = ?
         WHERE ${DO_METABASE} AND rowid IN (${lote.map(() => "?").join(",")})`,
        [m.bloqueio, m.motivo, m.situacao, agora, ...lote],
      );
      mudaram += lote.length;
    }
  }
  return mudaram;
}
