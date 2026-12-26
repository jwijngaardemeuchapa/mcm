import { createRequire } from "node:module";
import { beforeEach, describe, expect, it, vi } from "vitest";

// SQLite de verdade, Metabase simulado: a regra de casamento e o sync dos bloqueios do dia de ponta a ponta.

const h = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  invoke: vi.fn(),
  sucesso: vi.fn(),
  erro: vi.fn(),
  gravacoes: 0,
  aoExecutar: null as null | ((sql: string) => void),
  sqlite: null as unknown as { prepare(sql: string): { all(...p: unknown[]): unknown[]; run(...p: unknown[]): unknown }; exec(sql: string): void },
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: h.invoke }));
vi.mock("sonner", () => ({ toast: { success: h.sucesso, error: h.erro, info: vi.fn(), warning: vi.fn() } }));
vi.mock("./db", () => ({
  getDb: async () => ({
    select: async (sql: string, p: unknown[] = []) => h.sqlite.prepare(sql).all(...p),
    execute: async (sql: string, p: unknown[] = []) => {
      if (sql.startsWith("UPDATE chapa_registry")) h.gravacoes++;
      h.aoExecutar?.(sql);
      return h.sqlite.prepare(sql).run(...p);
    },
  }),
  uuid: () => "id",
}));
vi.mock("./ingestTarefas", () => ({ ingestTarefas: vi.fn() }));
vi.mock("./useClienteInfo", () => ({ invalidarClienteBook: vi.fn() }));

import { aplicarBloqueios, EVENTO_BLOQUEIOS_ATUALIZADOS } from "./bloqueiosDoDia";
import { getDb } from "./db";
import { passouUmaHoraDosBloqueios, sincronizarBloqueiosHoje, sincronizarRegistro } from "./metabaseSync";

const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");

const daPergunta = (cpf: string | null, telefone: string | null, bloqueio = "Bloqueado em tudo", motivo = "Não interesse na plataforma") => ({
  Bloqueio: bloqueio, CPF: cpf, "Data do Bloqueio": "December 15, 2026, 3:00 PM", "Motivo Bloqueio": motivo, Telefone: telefone,
});

function cadastrar(cpf: string | null, telefone: string | null, bloqueio: string | null = "Desbloqueado em tudo", fonte = "metabase") {
  h.sqlite.prepare("INSERT INTO chapa_registry (cpf, nome, telefone, bloqueio, importado_em, fonte) VALUES (?,?,?,?,'antes',?)").run(cpf, "Chapa", telefone, bloqueio, fonte);
}
const cadastro = () =>
  h.sqlite.prepare("SELECT cpf, telefone, bloqueio, motivo_bloqueio, situacao, importado_em FROM chapa_registry ORDER BY id").all() as Array<Record<string, string | null>>;
const aplicar = async (linhas: Record<string, unknown>[]) => aplicarBloqueios(await getDb(), linhas, "agora");

beforeEach(() => {
  localStorage.clear();
  h.sqlite = new DatabaseSync(":memory:");
  h.sqlite.exec(`CREATE TABLE chapa_registry (
    id INTEGER PRIMARY KEY, cpf TEXT, nome TEXT, telefone TEXT, cidade TEXT, bairro TEXT, estado TEXT, rua TEXT, cep TEXT, numero TEXT,
    tarefas INTEGER, data_primeira_tarefa TEXT, data_ultima_tarefa TEXT, situacao TEXT, bloqueio TEXT, motivo_bloqueio TEXT, aso TEXT,
    importado_em TEXT, fonte TEXT DEFAULT 'metabase')`);
  h.linhas = [];
  h.gravacoes = 0;
  h.aoExecutar = null;
  h.invoke.mockReset();
  h.invoke.mockImplementation(async (cmd: string) => (cmd === "metabase_status" ? { configured: true } : h.linhas));
  h.sucesso.mockClear();
  h.erro.mockClear();
});

describe("aplicarBloqueios — quem casa com quem", () => {
  it("bloqueia pelo CPF, mesmo com pontuação na origem", async () => {
    cadastrar("11122233344", "11999990001");
    expect(await aplicar([daPergunta("111.222.333-44", "11888880000")])).toBe(1);
    expect(cadastro()[0]).toMatchObject({ bloqueio: "Bloqueado em tudo", motivo_bloqueio: "Não interesse na plataforma", importado_em: "agora" });
  });

  it("desbloqueia também", async () => {
    cadastrar("11122233344", "11999990001", "Bloqueado em tudo");
    await aplicar([daPergunta("11122233344", "11999990001", "Desbloqueado em tudo", "Aprovado BGC")]);
    expect(cadastro()[0].bloqueio).toBe("Desbloqueado em tudo");
  });

  it("cadastro sem CPF: casa pelo telefone, com ou sem o 55", async () => {
    cadastrar(null, "5511999990001");
    cadastrar(null, "11999990002");
    expect(await aplicar([daPergunta("11122233344", "11999990001"), daPergunta("55566677788", "+5511999990002")])).toBe(2);
    expect(cadastro().map((c) => c.bloqueio)).toEqual(["Bloqueado em tudo", "Bloqueado em tudo"]);
  });

  it("linha da pergunta sem CPF (usuário excluído): casa pelo telefone", async () => {
    cadastrar("11122233344", "11999990001");
    expect(await aplicar([daPergunta("USUARIO EXCLUIDO", "11999990001")])).toBe(1);
  });

  it("telefone igual com CPF diferente é outra conta: não bloqueia o chapa", async () => {
    cadastrar("11122233344", "11999990001");
    expect(await aplicar([daPergunta("99988877766", "11999990001")])).toBe(0);
    expect(cadastro()[0].bloqueio).toBe("Desbloqueado em tudo");
  });

  it("o CPF vale mais que o telefone", async () => {
    cadastrar("11122233344", "11999990001");
    await aplicar([daPergunta("USUARIO EXCLUIDO", "11999990001"), daPergunta("11122233344", "11999990001", "Desbloqueado em tudo", "Aprovado BGC")]);
    expect(cadastro()[0].bloqueio).toBe("Desbloqueado em tudo");
  });

  it("duas mudanças no mesmo CPF: vale a primeira (a mais recente)", async () => {
    cadastrar("11122233344", "11999990001", "Bloqueado em tudo");
    await aplicar([daPergunta("11122233344", null, "Desbloqueado em tudo", "Retorno"), daPergunta("11122233344", null)]);
    expect(cadastro()[0]).toMatchObject({ bloqueio: "Desbloqueado em tudo", motivo_bloqueio: "Retorno" });
  });

  it("não mexe em lead do Saac", async () => {
    cadastrar("11122233344", "11999990001", null, "leads_saac");
    expect(await aplicar([daPergunta("11122233344", "11999990001")])).toBe(0);
    expect(cadastro()[0].bloqueio).toBeNull();
  });

  it("linha sem CPF nem telefone é ignorada", async () => {
    cadastrar(null, null);
    expect(await aplicar([daPergunta(null, null), daPergunta("Remove", "remove")])).toBe(0);
  });

  it("a situação só muda quando a pergunta traz uma", async () => {
    cadastrar("11122233344", null);
    h.sqlite.exec("UPDATE chapa_registry SET situacao = 'Ativo'");
    await aplicar([daPergunta("11122233344", null)]);
    expect(cadastro()[0].situacao).toBe("Ativo");
  });
});

describe("aplicarBloqueios — volume", () => {
  it("rodar de novo com os mesmos dados não grava nada", async () => {
    cadastrar("11122233344", "11999990001");
    const linhas = [daPergunta("11122233344", "11999990001")];
    await aplicar(linhas);
    h.gravacoes = 0;
    expect(await aplicar(linhas)).toBe(0);
    expect(h.gravacoes).toBe(0);
  });

  it("bloqueio em massa (53 mil linhas, cadastro de 32 mil) vira poucas gravações em lote", async () => {
    h.sqlite.exec("BEGIN");
    for (let i = 0; i < 32_000; i++) cadastrar(String(10000000000 + i), String(11900000000 + i));
    h.sqlite.exec("COMMIT");
    const linhas = Array.from({ length: 53_000 }, (_, i) => daPergunta(String(10000000000 + (i < 18_000 ? i : 500_000 + i)), null));
    expect(await aplicar(linhas)).toBe(18_000);
    expect(h.gravacoes).toBe(36); // 18 mil chapas em lotes de 500; antes eram 53 mil UPDATEs
    const r = h.sqlite.prepare("SELECT COUNT(*) AS n FROM chapa_registry WHERE bloqueio = 'Bloqueado em tudo'").all() as Array<{ n: number }>;
    expect(r[0].n).toBe(18_000);
  }, 30_000);
});

describe("sincronizarBloqueiosHoje", () => {
  it("avisa as telas quando algo mudou, e só quando mudou", async () => {
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_BLOQUEIOS_ATUALIZADOS, ouvinte);
    cadastrar("11122233344", "11999990001");
    h.linhas = [daPergunta("11122233344", "11999990001")];
    expect(await sincronizarBloqueiosHoje(true)).toBe(true);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(await sincronizarBloqueiosHoje(true)).toBe(true);
    expect(ouvinte).toHaveBeenCalledTimes(1);
    window.removeEventListener(EVENTO_BLOQUEIOS_ATUALIZADOS, ouvinte);
  });

  it("duas chamadas automáticas ao mesmo tempo fazem uma consulta só", async () => {
    await Promise.all([sincronizarBloqueiosHoje(true), sincronizarBloqueiosHoje(true)]);
    expect(h.invoke.mock.calls.filter((c) => c[0] === "metabase_query_card")).toHaveLength(1);
  });

  it("o botão espera a automática terminar e mostra o resultado", async () => {
    cadastrar("11122233344", "11999990001");
    h.linhas = [daPergunta("11122233344", "11999990001")];
    await Promise.all([sincronizarBloqueiosHoje(true), sincronizarBloqueiosHoje(false)]);
    expect(h.sucesso).toHaveBeenCalledTimes(1);
  });

  it("Metabase fora do ar: devolve false e não marca como sincronizado", async () => {
    h.invoke.mockImplementation(async (cmd: string) => {
      if (cmd === "metabase_status") return { configured: true };
      throw new Error("fora do ar");
    });
    expect(await sincronizarBloqueiosHoje(true)).toBe(false);
    expect(localStorage.getItem("bloqueios_hoje_last_sync")).toBeNull();
  });

  it("espera o cadastro completo terminar antes de gravar os bloqueios", async () => {
    let soltar!: () => void;
    const trava = new Promise<void>((r) => (soltar = r));
    h.invoke.mockImplementation(async (cmd: string, args?: { cardId: number }) => {
      if (cmd === "metabase_status") return { configured: true };
      if (args?.cardId === 1296) {
        await trava;
        return [{ "Bloqueio em tudo?": "Desbloqueado em tudo", CPF: "11122233344", "Nome do Chapa": "Chapa", Telefone: "11999990001" }];
      }
      return [daPergunta("11122233344", "11999990001")];
    });
    const cadastroCompleto = sincronizarRegistro(true);
    const bloqueios = sincronizarBloqueiosHoje(true);
    await new Promise((r) => setTimeout(r, 30));
    expect(h.gravacoes).toBe(0);
    soltar();
    await Promise.all([cadastroCompleto, bloqueios]);
    // o bloqueio entrou por cima do cadastro recém-gravado, não foi apagado por ele
    expect(cadastro()).toHaveLength(1);
    expect(cadastro()[0].bloqueio).toBe("Bloqueado em tudo");
  });
});

describe("sincronizarRegistro — a base nunca fica vazia no meio da sincronização", () => {
  const daBase = (cpf: string, nome: string) => ({ CPF: cpf, "Nome do Chapa": nome, Telefone: "11999990000" });
  const antigas = () => h.sqlite.prepare("SELECT count(*) AS n FROM chapa_registry WHERE importado_em = 'antes'").all()[0] as { n: number };

  it("mantém a base anterior até a nova estar toda gravada", async () => {
    cadastrar("11122233344", "11999990001");
    cadastrar("99988877766", "11999990009", null, "leads_saac");
    h.linhas = [daBase("22233344455", "Ana"), daBase("33344455566", "Beto")];
    const durante: number[] = [];
    h.aoExecutar = (sql) => { if (sql.startsWith("INSERT INTO chapa_registry_staging")) durante.push(antigas().n); };

    expect(await sincronizarRegistro(true)).toBe(true);

    expect(durante).toEqual([2]);
    expect(cadastro().map((c) => c.cpf).sort()).toEqual(["22233344455", "33344455566", "99988877766"]);
    expect(h.sqlite.prepare("SELECT name FROM sqlite_master WHERE name = 'chapa_registry_staging'").all()).toHaveLength(0);
  });

  it("resposta vazia do Metabase não apaga a base", async () => {
    cadastrar("11122233344", "11999990001");
    h.linhas = [];
    expect(await sincronizarRegistro(true)).toBe(false);
    expect(cadastro()).toHaveLength(1);
  });
});

describe("passouUmaHoraDosBloqueios", () => {
  const T = Date.parse("2026-12-16T13:00:00Z");
  it.each([
    ["nunca sincronizou", null, true],
    ["sincronizou há 10 min", "2026-12-16T12:50:00Z", false],
    ["sincronizou há 1 h", "2026-12-16T12:00:00Z", true],
    ["valor estragado", "xx", true],
    ["relógio voltou", "2026-12-16T15:00:00Z", true],
  ])("%s", (_nome, ultima, esperado) => {
    if (ultima) localStorage.setItem("bloqueios_hoje_last_sync", ultima);
    expect(passouUmaHoraDosBloqueios(T)).toBe(esperado);
  });
});
