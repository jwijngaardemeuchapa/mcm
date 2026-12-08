import { getDb } from "./db";
import { getCarteiraDoAnalista } from "./carteira";
import { companyMatches } from "./company";

/** Onde o FUP Dashboard guarda a empresa escolhida na lista suspensa ("__all__" = todas). */
export const CHAVE_FILTRO_EMPRESA = "dash_company_filter";
export const TODAS_AS_EMPRESAS = "__all__";

/**
 * Empresas que o analista está VENDO no dashboard agora — é a regra de todo disparo automático:
 * 1. carteira (grupos marcados + fixadas; sem grupo marcado, a carteira toda; carteira vazia não restringe);
 * 2. menos as ocultas no ícone do olho (tela Carteira);
 * 3. e, com o FUP Dashboard filtrado numa empresa, só ela.
 * Busca, horário e os filtros "só pendentes" são de tarefa, não de empresa: não entram.
 * Lança se não conseguir ler o banco — quem dispara sozinho deve tratar como "não sei" e não enviar.
 */
export async function carregarEmpresasVisiveis(): Promise<(empresa: string) => boolean> {
  const carteira = await getCarteiraDoAnalista();
  const db = await getDb();
  const ocultas = (
    await db.select<{ nome_fantasia: string }[]>("SELECT nome_fantasia FROM empresa_config WHERE oculta_dashboard = 1")
  ).map((r) => r.nome_fantasia);
  const escolhida = localStorage.getItem(CHAVE_FILTRO_EMPRESA) ?? TODAS_AS_EMPRESAS;

  return (empresa) =>
    (carteira.length === 0 || companyMatches(empresa, carteira)) &&
    !(ocultas.length > 0 && companyMatches(empresa, ocultas)) &&
    (escolhida === TODAS_AS_EMPRESAS || empresa === escolhida);
}
