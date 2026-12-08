// Carteira vinda do Metabase — card 1944 "MCM - Empresas por Carteira" (uma linha por empresa, com a
// carteira ATUAL pelo vínculo ativo; "Sem carteira" quando não há). Substitui o card 1291 (Fill Rate),
// que só trazia quem tinha tarefa no ano e não deixava ninguém sair de um grupo.
//
// A tabela `carteira` do MCM é a lista do portfólio: entram só empresas COM carteira e ativas. O nome do
// grupo é gravado como vem (sem lista fixa: G1, "G2 - MM", "CARTEIRA EM MIGRAÇÃO"...). Quem estava na
// tabela e não veio mais perde o grupo, mas a linha fica; o que o analista cadastrou ou agrupou à mão
// (`origem = 'manual'`) não é tocado.
//
// Módulo sem banco global e sem tela (recebe o banco), testado com SQLite de verdade.

import { normalize } from "./normalize";

export const CARD_CARTEIRA = 1944;
export const CARD_CARTEIRA_ANTIGO = 1291;

/** "G2" deixou de existir (01/12/2026): virou estes dois. */
export const SUCESSORES_DO_G2 = ["G2 - MM", "CARTEIRA EM MIGRAÇÃO"];

/** Colunas que o export do card precisa trazer (o Metabase só exporta as visíveis na tabela do card). */
export const COLUNAS_DA_CARTEIRA = ["empresa", "carteira", "carteira_id", "empresa_ativa"];

export type EmpresaDaCarteira = { nome: string; cnpj: string | null; grupo: string };

type Linha = Record<string, unknown>;

const limpo = (v: unknown): string => String(v ?? "").trim();

/** Quais colunas obrigatórias não vieram (olha a primeira linha: o export traz as mesmas chaves em todas). */
export function colunasQueFaltam(linhas: Linha[]): string[] {
  const primeira = linhas[0];
  if (!primeira) return [];
  return COLUNAS_DA_CARTEIRA.filter((c) => !(c in primeira));
}

/**
 * Uma linha do card → empresa do portfólio, ou null se não entra (sem nome, sem carteira ou inativa).
 * Os nomes de coluna são lidos EXATOS: com este card, procurar por "empresa" pegaria também
 * `empresa_ativa` e `empresa_id`.
 */
export function lerLinhaDaCarteira(linha: Linha): EmpresaDaCarteira | null {
  const nome = limpo(linha.empresa).replace(/\s+/g, " ");
  if (!nome) return null;
  if (!limpo(linha.carteira_id)) return null; // "Sem carteira"
  if (normalize(limpo(linha.empresa_ativa)) === "nao") return null;
  const grupo = limpo(linha.carteira);
  if (!grupo) return null;
  return { nome, cnpj: limpo(linha.cnpj) || null, grupo };
}

export type BancoDaCarteira = {
  select<T>(sql: string, params?: unknown[]): Promise<T>;
  execute(sql: string, params?: unknown[]): Promise<unknown>;
};

/** Cria (uma vez) a coluna `origem` ('metabase' | 'manual'). Linha antiga fica sem origem. */
export async function garantirColunaOrigemDaCarteira(db: BancoDaCarteira): Promise<void> {
  const colunas = await db.select<{ name: string }[]>("PRAGMA table_info(carteira)");
  if (colunas.length === 0) return; // tabela ainda não existe (banco novo antes da migration)
  if (!colunas.some((c) => c.name === "origem")) await db.execute("ALTER TABLE carteira ADD COLUMN origem TEXT");
}

export type ResultadoDaCarteira = {
  /** empresas com carteira recebidas do card */
  total: number;
  /** quem tinha grupo e não veio mais: perdeu o grupo (a linha continua) — guardado pra poder conferir */
  sairam: Array<{ nome: string; grupo: string }>;
  /** linhas realmente escritas (novas, trocadas de grupo/CNPJ ou que perderam o grupo) */
  alteradas: number;
};

/**
 * Grava o portfólio recebido. Quem veio assume o grupo do sistema (inclusive trocando de carteira).
 * Quem tinha grupo e NÃO veio perde o grupo — menos o que é `manual`. Linhas antigas (sem origem)
 * contam como vindas de sync: era a única forma de quase todas terem grupo.
 */
export async function gravarCarteira(
  db: BancoDaCarteira,
  empresas: EmpresaDaCarteira[],
  agora: string,
  novoId: () => string,
): Promise<ResultadoDaCarteira> {
  if (empresas.length === 0) return { total: 0, sairam: [], alteradas: 0 }; // nunca limpa tudo por um retorno vazio
  // O sync roda a cada hora: compara antes e escreve só o que mudou (menos disputa pelo banco).
  const atuais = await db.select<{ nome_fantasia: string; cnpj: string | null; grupo: string | null; origem: string | null }[]>(
    "SELECT nome_fantasia, cnpj, grupo, origem FROM carteira",
  );
  const gravado = new Map(atuais.map((r) => [r.nome_fantasia, r]));
  const porNome = new Map(empresas.map((e) => [e.nome, e])); // nome repetido no card: vale a última
  let alteradas = 0;
  for (const e of porNome.values()) {
    const r = gravado.get(e.nome);
    if (r && r.origem === "metabase" && r.grupo === e.grupo && (r.cnpj ?? null) === e.cnpj) continue;
    await db.execute(
      `INSERT INTO carteira (id, nome_fantasia, cnpj, grupo, created_at, origem) VALUES (?, ?, ?, ?, ?, 'metabase')
       ON CONFLICT(nome_fantasia) DO UPDATE SET cnpj = excluded.cnpj, grupo = excluded.grupo, origem = 'metabase'`,
      [novoId(), e.nome, e.cnpj, e.grupo, agora],
    );
    alteradas++;
  }
  const sairam: ResultadoDaCarteira["sairam"] = [];
  for (const r of atuais) {
    if (!r.grupo || r.origem === "manual" || porNome.has(r.nome_fantasia)) continue;
    await db.execute("UPDATE carteira SET grupo = NULL WHERE nome_fantasia = ?", [r.nome_fantasia]);
    sairam.push({ nome: r.nome_fantasia, grupo: r.grupo });
  }
  return { total: empresas.length, sairam, alteradas: alteradas + sairam.length };
}

/** Grupos que existem na carteira (mais os que o filtro ainda cita), em ordem alfabética. */
export function listarGrupos(linhas: Array<{ grupo: string | null }>, tambem: string[] = []): string[] {
  const grupos = new Set<string>();
  for (const l of linhas) {
    const g = limpo(l.grupo);
    if (g) grupos.add(g);
  }
  tambem.forEach((g) => grupos.add(g));
  return [...grupos].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/**
 * Filtro salvo com "G2", que deixou de existir: troca pelos sucessores presentes na carteira.
 * null = não há o que mudar (sem G2 no filtro, G2 ainda existe, ou nenhum sucessor chegou ainda).
 */
export function ajustarGruposAtivos(ativos: string[], existentes: string[]): string[] | null {
  if (!ativos.includes("G2") || existentes.includes("G2")) return null;
  const sucessores = SUCESSORES_DO_G2.filter((g) => existentes.includes(g));
  if (sucessores.length === 0) return null;
  return [...new Set(ativos.flatMap((g) => (g === "G2" ? sucessores : [g])))];
}
