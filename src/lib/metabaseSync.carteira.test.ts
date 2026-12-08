import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";

// O sync da carteira de verdade (SQLite real, Metabase simulado): card 1944, filtro "G2" antigo,
// card errado e a sincronização logo depois da troca de card.

const h = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  invoke: vi.fn(),
  sucesso: vi.fn(),
  erro: vi.fn(),
  info: vi.fn(),
  sqlite: null as unknown as { prepare(sql: string): { all(...p: unknown[]): unknown[]; run(...p: unknown[]): unknown }; exec(sql: string): void },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: h.invoke }));
vi.mock("sonner", () => ({ toast: { success: h.sucesso, error: h.erro, info: h.info, warning: vi.fn() } }));
vi.mock("./db", () => {
  let n = 0;
  return {
    getDb: async () => ({
      select: async (sql: string, p: unknown[] = []) => h.sqlite.prepare(sql).all(...p),
      execute: async (sql: string, p: unknown[] = []) => h.sqlite.prepare(sql).run(...p),
    }),
    uuid: () => `id-${++n}`,
  };
});
vi.mock("./ingestTarefas", () => ({ ingestTarefas: vi.fn() }));
vi.mock("./useClienteInfo", () => ({ invalidarClienteBook: vi.fn() }));

import { devesSincronizarCarteira, erroDoSyncDaCarteira, sincronizarCarteira } from "./metabaseSync";
import { readSettings, writeSettings } from "./settings";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");

const doCard = (empresa: string, carteira: string, extra: Record<string, unknown> = {}) => ({
  carteira, carteira_descricao: "", carteira_id: carteira === "Sem carteira" ? "" : 1, cnpj: "", empresa, empresa_ativa: "sim",
  empresa_id: 1, grupo_economico: "", razao_social: "", tarefas_90d: 0, ultima_tarefa: "", vinculada_em: "", ...extra,
});

const grupos = () =>
  Object.fromEntries((h.sqlite.prepare("SELECT nome_fantasia, grupo FROM carteira").all() as Array<{ nome_fantasia: string; grupo: string | null }>).map((r) => [r.nome_fantasia, r.grupo]));

beforeEach(() => {
  localStorage.clear();
  h.sqlite = new DatabaseSync(":memory:");
  h.sqlite.exec("CREATE TABLE carteira (id TEXT PRIMARY KEY, nome_fantasia TEXT NOT NULL UNIQUE, cnpj TEXT, created_at TEXT, grupo TEXT)");
  h.linhas = [
    doCard("Madeira Madeira Curitiba", "G2 - MM"),
    doCard("Atacadista Pereira", "G1", { cnpj: "11.111.111/0001-11" }),
    doCard("Em Migração SA", "CARTEIRA EM MIGRAÇÃO"),
    doCard("Sem Carteira Ltda", "Sem carteira"),
    doCard("Inativa Ltda", "G3", { empresa_ativa: "não" }),
  ];
  h.invoke.mockReset();
  h.invoke.mockImplementation(async (cmd: string) => (cmd === "metabase_status" ? { configured: true } : h.linhas));
  h.sucesso.mockClear();
  h.erro.mockClear();
  h.info.mockClear();
});

describe("card da carteira nas configurações", () => {
  it("instalação nova já usa o 1944", () => {
    expect(readSettings().metabaseCarteiraCardId).toBe(1944);
  });
  it("quem salvou o 1291 passa pro 1944, e fica gravado", () => {
    localStorage.setItem("fup_settings", JSON.stringify({ metabaseCarteiraCardId: 1291, operadorNome: "Ana" }));
    expect(readSettings().metabaseCarteiraCardId).toBe(1944);
    const salvo = JSON.parse(localStorage.getItem("fup_settings")!);
    expect(salvo.metabaseCarteiraCardId).toBe(1944);
    expect(salvo.operadorNome).toBe("Ana");
  });
  it("outro card escolhido pelo analista é respeitado", () => {
    localStorage.setItem("fup_settings", JSON.stringify({ metabaseCarteiraCardId: 777 }));
    expect(readSettings().metabaseCarteiraCardId).toBe(777);
  });
});

describe("sincronizarCarteira com o card 1944", () => {
  it("consulta o 1944, grava só quem tem carteira e é ativa, e conta certo no aviso", async () => {
    expect(await sincronizarCarteira(false)).toBe(true);
    expect(h.invoke).toHaveBeenCalledWith("metabase_query_card", { cardId: 1944 });
    expect(grupos()).toEqual({ "Madeira Madeira Curitiba": "G2 - MM", "Atacadista Pereira": "G1", "Em Migração SA": "CARTEIRA EM MIGRAÇÃO" });
    expect(h.sucesso).toHaveBeenCalledWith("Carteira sincronizada — 3 empresas");
  });

  it("empresa que mudou de carteira muda; a que saiu perde o grupo e aparece no aviso", async () => {
    h.sqlite.exec("INSERT INTO carteira (id, nome_fantasia, grupo) VALUES ('a','Madeira Madeira Curitiba','G2'), ('b','Saiu da carteira','G4')");
    await sincronizarCarteira(false);
    expect(grupos()["Madeira Madeira Curitiba"]).toBe("G2 - MM");
    expect(grupos()["Saiu da carteira"]).toBeNull();
    expect(h.sucesso).toHaveBeenCalledWith("Carteira sincronizada — 3 empresas · 1 ficaram sem grupo (não vieram mais com carteira)");
    expect(JSON.parse(localStorage.getItem("carteira_grupos_limpos")!).empresas).toEqual([{ nome: "Saiu da carteira", grupo: "G4" }]);
  });

  it("filtro salvo com 'G2' vira 'G2 - MM' + 'CARTEIRA EM MIGRAÇÃO', com aviso uma vez só (mesmo no sync silencioso)", async () => {
    writeSettings({ carteiraGruposAtivos: ["G1", "G2"] });
    const mudou = vi.fn();
    window.addEventListener("carteira:changed", mudou);
    await sincronizarCarteira(true);
    window.removeEventListener("carteira:changed", mudou);
    expect(readSettings().carteiraGruposAtivos).toEqual(["G1", "G2 - MM", "CARTEIRA EM MIGRAÇÃO"]);
    expect(h.info).toHaveBeenCalledTimes(1);
    expect(h.info.mock.calls[0][0]).toContain('"G2 - MM" e "CARTEIRA EM MIGRAÇÃO"');
    expect(h.sucesso).not.toHaveBeenCalled();
    expect(mudou).toHaveBeenCalled();
    await sincronizarCarteira(true);
    expect(h.info).toHaveBeenCalledTimes(1);
  });

  it("card errado (sem as colunas): não mexe em nada e diz o que faltou", async () => {
    h.sqlite.exec("INSERT INTO carteira (id, nome_fantasia, grupo) VALUES ('a','Fica','G1')");
    h.linhas = [{ "Nome Fantasia": "x", carteira: "G1" }];
    expect(await sincronizarCarteira(false)).toBe(false);
    expect(grupos()).toEqual({ Fica: "G1" });
    expect(h.erro.mock.calls[0][0]).toContain("empresa, carteira_id, empresa_ativa");
  });

  it("retorno sem nenhuma empresa com carteira não limpa nada", async () => {
    h.sqlite.exec("INSERT INTO carteira (id, nome_fantasia, grupo) VALUES ('a','Fica','G1')");
    h.linhas = [doCard("Só sem carteira", "Sem carteira")];
    expect(await sincronizarCarteira(false)).toBe(false);
    expect(grupos()).toEqual({ Fica: "G1" });
  });

  it("vale de hora em hora (antes era só às segundas): 30 min depois não, 61 min depois sim", async () => {
    await sincronizarCarteira(true);
    expect(devesSincronizarCarteira()).toBe(false);
    localStorage.setItem("carteira_last_sync", new Date(Date.now() - 30 * 60_000).toISOString());
    expect(devesSincronizarCarteira()).toBe(false);
    localStorage.setItem("carteira_last_sync", new Date(Date.now() - 61 * 60_000).toISOString());
    expect(devesSincronizarCarteira()).toBe(true);
  });

  it("falha no sync silencioso fica registrada com o motivo, e some quando um sync dá certo", async () => {
    h.invoke.mockImplementation(async (cmd: string) => {
      if (cmd === "metabase_status") return { configured: true };
      throw "Metabase retornou 403 ao consultar a pergunta 1944";
    });
    expect(await sincronizarCarteira(true)).toBe(false);
    expect(erroDoSyncDaCarteira()?.mensagem).toContain("403");
    expect(h.erro).not.toHaveBeenCalled(); // silencioso não incomoda com toast
    h.invoke.mockImplementation(async (cmd: string) => (cmd === "metabase_status" ? { configured: true } : h.linhas));
    expect(await sincronizarCarteira(true)).toBe(true);
    expect(erroDoSyncDaCarteira()).toBeNull();
  });

  it("sync sem mudança não manda as telas recarregarem", async () => {
    await sincronizarCarteira(true);
    const recarregar = vi.fn();
    window.addEventListener("fup:refresh", recarregar);
    await sincronizarCarteira(true);
    window.removeEventListener("fup:refresh", recarregar);
    expect(recarregar).not.toHaveBeenCalled();
  });

  it("pedidos simultâneos (boot + temporizador + botão) rodam um de cada vez", async () => {
    let ativos = 0;
    let maximo = 0;
    h.invoke.mockImplementation(async (cmd: string) => {
      if (cmd === "metabase_status") return { configured: true };
      maximo = Math.max(maximo, ++ativos);
      await new Promise((r) => setTimeout(r, 5));
      ativos--;
      return h.linhas;
    });
    await Promise.all([sincronizarCarteira(true), sincronizarCarteira(true), sincronizarCarteira(false)]);
    expect(maximo).toBe(1);
  });

  it("depois da troca de card sincroniza na próxima abertura, sem esperar a segunda-feira", async () => {
    localStorage.setItem("carteira_last_sync", new Date().toISOString()); // sincronizou hoje, mas com o card antigo
    expect(devesSincronizarCarteira()).toBe(true);
    await sincronizarCarteira(true);
    expect(devesSincronizarCarteira()).toBe(false);
  });
});
