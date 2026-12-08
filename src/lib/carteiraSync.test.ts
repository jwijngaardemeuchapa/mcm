import { createRequire } from "node:module";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ajustarGruposAtivos,
  colunasQueFaltam,
  garantirColunaOrigemDaCarteira,
  gravarCarteira,
  lerLinhaDaCarteira,
  listarGrupos,
  type BancoDaCarteira,
  type EmpresaDaCarteira,
} from "./carteiraSync";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");

// Linha como o card 1944 exporta (chaves em ordem alfabética, como o Rust devolve)
const linha = (extra: Record<string, unknown> = {}) => ({
  carteira: "G1",
  carteira_descricao: "Carteira 1",
  carteira_id: 11,
  cnpj: "12.345.678/0001-90",
  empresa: "Atacadista Pereira",
  empresa_ativa: "sim",
  empresa_id: 99,
  grupo_economico: "",
  razao_social: "Pereira LTDA",
  tarefas_90d: 3,
  ultima_tarefa: "2026-11-30",
  vinculada_em: "2026-10-01",
  ...extra,
});

describe("lerLinhaDaCarteira (card 1944)", () => {
  it("lê as colunas pelo nome EXATO — não confunde empresa com empresa_ativa/empresa_id", () => {
    expect(lerLinhaDaCarteira(linha())).toEqual({ nome: "Atacadista Pereira", cnpj: "12.345.678/0001-90", grupo: "G1" });
  });

  it("grava o nome da carteira como veio, só sem espaços nas pontas (nomes novos entram sem mudar o código)", () => {
    expect(lerLinhaDaCarteira(linha({ carteira: "  G2 - MM " }))?.grupo).toBe("G2 - MM");
    expect(lerLinhaDaCarteira(linha({ carteira: "CARTEIRA EM MIGRAÇÃO" }))?.grupo).toBe("CARTEIRA EM MIGRAÇÃO");
    expect(lerLinhaDaCarteira(linha({ carteira: "G6" }))?.grupo).toBe("G6");
    expect(lerLinhaDaCarteira(linha({ carteira: "G7 Nova" }))?.grupo).toBe("G7 Nova");
  });

  it("ignora 'Sem carteira' (carteira_id vazio) — a carteira do MCM é só o portfólio", () => {
    expect(lerLinhaDaCarteira(linha({ carteira: "Sem carteira", carteira_id: "" }))).toBeNull();
    expect(lerLinhaDaCarteira(linha({ carteira: "Sem carteira", carteira_id: null }))).toBeNull();
    expect(lerLinhaDaCarteira(linha({ carteira_id: undefined }))).toBeNull();
  });

  it("ignora empresa inativa ('não', com ou sem acento/caixa) e linha sem nome ou sem carteira", () => {
    expect(lerLinhaDaCarteira(linha({ empresa_ativa: "não" }))).toBeNull();
    expect(lerLinhaDaCarteira(linha({ empresa_ativa: "NAO" }))).toBeNull();
    expect(lerLinhaDaCarteira(linha({ empresa: "   " }))).toBeNull();
    expect(lerLinhaDaCarteira(linha({ carteira: "" }))).toBeNull();
  });

  it("normaliza espaços do nome e aceita CNPJ vazio; carteira_id 0 conta como carteira", () => {
    expect(lerLinhaDaCarteira(linha({ empresa: "  Madeira   Madeira  ", cnpj: "" }))).toMatchObject({ nome: "Madeira Madeira", cnpj: null });
    expect(lerLinhaDaCarteira(linha({ carteira_id: 0 }))).not.toBeNull();
  });
});

describe("colunasQueFaltam", () => {
  it("card certo: nada falta", () => {
    expect(colunasQueFaltam([linha()])).toEqual([]);
  });
  it("card antigo/errado (ou coluna escondida no export): diz quais faltam", () => {
    expect(colunasQueFaltam([{ "Nome Fantasia": "x", carteira: "G1" }])).toEqual(["empresa", "carteira_id", "empresa_ativa"]);
  });
  it("sem linhas não há o que conferir", () => {
    expect(colunasQueFaltam([])).toEqual([]);
  });
});

// ---- banco de verdade ----

let sqlite: InstanceType<typeof DatabaseSync>;
const db: BancoDaCarteira = {
  select: async <T,>(sql: string, params: unknown[] = []) => sqlite.prepare(sql).all(...params) as unknown as T,
  execute: async (sql: string, params: unknown[] = []) => sqlite.prepare(sql).run(...params),
};
let seq = 0;
const novoId = () => `id-${++seq}`;
const AGORA = "2026-12-03T10:00:00Z";
const e = (nome: string, grupo: string, cnpj: string | null = null): EmpresaDaCarteira => ({ nome, grupo, cnpj });
const tabela = () =>
  Object.fromEntries(
    (sqlite.prepare("SELECT nome_fantasia, grupo, origem FROM carteira ORDER BY nome_fantasia").all() as Array<{ nome_fantasia: string; grupo: string | null; origem: string | null }>)
      .map((r) => [r.nome_fantasia, [r.grupo, r.origem]]),
  );

beforeEach(async () => {
  sqlite = new DatabaseSync(":memory:");
  // esquema como as migrações do app deixam (sem a coluna origem)
  sqlite.exec("CREATE TABLE carteira (id TEXT PRIMARY KEY, nome_fantasia TEXT NOT NULL UNIQUE, cnpj TEXT, created_at TEXT, grupo TEXT)");
});

const antiga = (nome: string, grupo: string | null) =>
  sqlite.prepare("INSERT INTO carteira (id, nome_fantasia, grupo, created_at) VALUES (?,?,?,?)").run(novoId(), nome, grupo, "2026-01-01");

describe("garantirColunaOrigemDaCarteira", () => {
  it("cria a coluna uma vez (idempotente) e não mexe no que havia", async () => {
    antiga("Velha", "G1");
    await garantirColunaOrigemDaCarteira(db);
    await garantirColunaOrigemDaCarteira(db);
    expect(tabela()).toEqual({ Velha: ["G1", null] });
  });
  it("sem a tabela (banco novo antes da migration) não quebra", async () => {
    sqlite.exec("DROP TABLE carteira");
    await expect(garantirColunaOrigemDaCarteira(db)).resolves.toBeUndefined();
  });
});

describe("gravarCarteira", () => {
  beforeEach(async () => { await garantirColunaOrigemDaCarteira(db); });

  it("insere o portfólio como 'metabase' e troca de grupo quando o sistema troca (inclusive saindo do G2)", async () => {
    antiga("Madeira Madeira SP", "G2");
    antiga("Atacadista", "G1");
    const r = await gravarCarteira(db, [e("Madeira Madeira SP", "G2 - MM"), e("Atacadista", "G3", "1"), e("Nova", "G6")], AGORA, novoId);
    expect(r.total).toBe(3);
    expect(tabela()).toEqual({
      Atacadista: ["G3", "metabase"],
      "Madeira Madeira SP": ["G2 - MM", "metabase"],
      Nova: ["G6", "metabase"],
    });
  });

  it("quem saiu da carteira perde o grupo, mas a linha continua (e o valor antigo é devolvido)", async () => {
    await gravarCarteira(db, [e("Fica", "G1"), e("Sai", "G3")], AGORA, novoId);
    const r = await gravarCarteira(db, [e("Fica", "G1")], AGORA, novoId);
    expect(tabela()).toEqual({ Fica: ["G1", "metabase"], Sai: [null, "metabase"] });
    expect(r.sairam).toEqual([{ nome: "Sai", grupo: "G3" }]);
  });

  it("linha antiga (sem origem) com grupo que não veio mais também perde o grupo — o G2 velho não fica pendurado", async () => {
    antiga("Antiga G2", "G2");
    antiga("Antiga sem grupo", null);
    const r = await gravarCarteira(db, [e("Outra", "G1")], AGORA, novoId);
    expect(tabela()["Antiga G2"]).toEqual([null, null]);
    expect(tabela()["Antiga sem grupo"]).toEqual([null, null]);
    expect(r.sairam).toEqual([{ nome: "Antiga G2", grupo: "G2" }]);
  });

  it("o que é manual não é tocado quando não vem no card", async () => {
    sqlite.prepare("INSERT INTO carteira (id, nome_fantasia, grupo, created_at, origem) VALUES (?,?,?,?, 'manual')").run(novoId(), "Cadastrada à mão", "G4", AGORA);
    const r = await gravarCarteira(db, [e("Outra", "G1")], AGORA, novoId);
    expect(tabela()["Cadastrada à mão"]).toEqual(["G4", "manual"]);
    expect(r.sairam).toEqual([]);
  });

  it("empresa manual que aparece no sistema passa a seguir o sistema", async () => {
    sqlite.prepare("INSERT INTO carteira (id, nome_fantasia, grupo, created_at, origem) VALUES (?,?,?,?, 'manual')").run(novoId(), "Virou cliente", null, AGORA);
    await gravarCarteira(db, [e("Virou cliente", "G5")], AGORA, novoId);
    expect(tabela()["Virou cliente"]).toEqual(["G5", "metabase"]);
  });

  it("retorno vazio NUNCA limpa a carteira", async () => {
    antiga("Fica", "G1");
    const r = await gravarCarteira(db, [], AGORA, novoId);
    expect(r).toEqual({ total: 0, sairam: [], alteradas: 0 });
    expect(tabela()["Fica"]).toEqual(["G1", null]);
  });

  it("sync de hora em hora: sem mudança no card, nada é escrito; muda uma, escreve uma", async () => {
    const lista = [e("A", "G1", "1"), e("B", "G2 - MM")];
    expect((await gravarCarteira(db, lista, AGORA, novoId)).alteradas).toBe(2);
    expect((await gravarCarteira(db, lista, AGORA, novoId)).alteradas).toBe(0);
    expect((await gravarCarteira(db, [e("A", "G3", "1"), e("B", "G2 - MM")], AGORA, novoId)).alteradas).toBe(1);
    expect(tabela()["A"]).toEqual(["G3", "metabase"]);
  });

  it("nome repetido no card (duas unidades) não fica regravando a cada sync", async () => {
    const lista = [e("Brasa", "G1", "1"), e("Brasa", "G1", "2")];
    const primeira = await gravarCarteira(db, lista, AGORA, novoId);
    expect([primeira.total, primeira.alteradas]).toEqual([2, 1]);
    expect((await gravarCarteira(db, lista, AGORA, novoId)).alteradas).toBe(0);
  });

  it("sincronizar duas vezes é estável (sem duplicar nem 'sair' ninguém)", async () => {
    const lista = [e("A", "G1"), e("B", "G2 - MM")];
    await gravarCarteira(db, lista, AGORA, novoId);
    const r = await gravarCarteira(db, lista, AGORA, novoId);
    expect(r.sairam).toEqual([]);
    expect(Object.keys(tabela())).toEqual(["A", "B"]);
  });
});

describe("listarGrupos", () => {
  it("valores distintos, em ordem alfabética (CARTEIRA EM MIGRAÇÃO antes dos G), sem vazios", () => {
    const linhas = ["G6", "G1", "G2 - MM", "CARTEIRA EM MIGRAÇÃO", "G1", null, "", "G3"].map((grupo) => ({ grupo }));
    expect(listarGrupos(linhas)).toEqual(["CARTEIRA EM MIGRAÇÃO", "G1", "G2 - MM", "G3", "G6"]);
  });
  it("mantém visível um grupo que o filtro ainda cita, pra dar pra desmarcar", () => {
    expect(listarGrupos([{ grupo: "G1" }], ["G2"])).toEqual(["G1", "G2"]);
  });
});

describe("ajustarGruposAtivos — o fim do G2", () => {
  const existentes = ["CARTEIRA EM MIGRAÇÃO", "G1", "G2 - MM", "G3"];

  it("troca G2 pelos dois sucessores, mantendo os outros grupos", () => {
    expect(ajustarGruposAtivos(["G1", "G2"], existentes)).toEqual(["G1", "G2 - MM", "CARTEIRA EM MIGRAÇÃO"]);
  });
  it("não repete sucessor que já estava marcado", () => {
    expect(ajustarGruposAtivos(["G2", "G2 - MM"], existentes)).toEqual(["G2 - MM", "CARTEIRA EM MIGRAÇÃO"]);
  });
  it("só entra o sucessor que existe de fato", () => {
    expect(ajustarGruposAtivos(["G2"], ["G2 - MM"])).toEqual(["G2 - MM"]);
  });
  it("nada a mudar: sem G2 no filtro, G2 ainda existindo, ou sucessores ainda não sincronizados", () => {
    expect(ajustarGruposAtivos(["G1"], existentes)).toBeNull();
    expect(ajustarGruposAtivos(["G2"], ["G2", "G1"])).toBeNull();
    expect(ajustarGruposAtivos(["G2"], ["G1", "G3"])).toBeNull();
    expect(ajustarGruposAtivos([], existentes)).toBeNull();
  });
});
