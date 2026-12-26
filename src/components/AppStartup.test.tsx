import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// A abertura só espera o que a primeira tela usa; o resto roda depois, um de cada vez.

const h = vi.hoisted(() => {
  const chamadas: string[] = [];
  const travas: Record<string, () => void> = {};
  const travar = new Set<string>();
  const sync = (nome: string) => () => {
    chamadas.push(nome);
    if (!travar.has(nome)) return Promise.resolve(true);
    return new Promise<boolean>((r) => { travas[nome] = () => r(true); });
  };
  return { chamadas, travas, travar, sync };
});

vi.mock("@tauri-apps/api/core", () => ({ invoke: async () => ({ configured: true }) }));
vi.mock("sonner", () => ({ toast: { loading: vi.fn(() => "t"), dismiss: vi.fn(), warning: vi.fn() } }));
vi.mock("@/lib/metabaseSync", () => ({
  sincronizarMetabase: h.sync("tarefas"),
  sincronizarTarefaEnderecos: h.sync("vinculos"),
  sincronizarBloqueiosHoje: h.sync("bloqueios"),
  sincronizarCarteira: h.sync("carteira"),
  sincronizarRegistro: h.sync("cadastro"),
  sincronizarEnderecos: h.sync("enderecos"),
  sincronizarChapas15d: h.sync("chapas15d"),
  sincronizarLeadsRegiao: h.sync("leadsRegiao"),
  sincronizarLeadsSaac: h.sync("saac"),
  devesSincronizarCarteira: () => true,
  devesSincronizarRegistro: () => true,
  devesSincronizarEnderecos: () => false,
  devesSincronizarChapas15d: () => false,
  devesSincronizarLeadsRegiao: () => false,
  devesSincronizarBloqueiosHoje: () => true,
}));
vi.mock("@/lib/cpfResolver", () => ({ sincronizarCpfChapas: h.sync("cpf"), devesSincronizarCpfChapas: () => true }));
vi.mock("@/lib/settings", () => ({
  readSettings: () => ({
    metabaseTarefasCardId: 1, metabaseTarefaEnderecosCardId: 2, metabaseBloqueiosHojeCardId: 3,
    metabaseCarteiraCardId: 4, metabaseRegistroCardId: 5, metabaseCpfCardId: 6,
  }),
}));
vi.mock("@/lib/db", () => ({ getDb: async () => ({ select: async () => [] }) }));
vi.mock("@/lib/geocode", () => ({ backfillCepCache: async () => {} }));
vi.mock("@/pages/AnaliseBase/modules/M_leo", () => ({ devesSincronizarLeo: async () => false, sincronizarLeoAuto: h.sync("leo") }));
vi.mock("@/components/PriorityPanel", () => ({ buildPriorities: () => [] }));

import { AppStartup } from "./AppStartup";

const pausa = () => new Promise((r) => setTimeout(r, 300));

beforeEach(() => {
  h.chamadas.length = 0;
  h.travar.clear();
});

describe("AppStartup — abertura rápida", () => {
  it("abre o app sem esperar o cadastro, que segue em segundo plano", async () => {
    h.travar.add("cadastro");
    const onDone = vi.fn();
    render(<AppStartup onDone={onDone} />);

    await waitFor(() => expect(onDone).toHaveBeenCalled(), { timeout: 9000 });
    expect(h.chamadas).toEqual(["tarefas", "vinculos", "bloqueios", "carteira", "cadastro"]);

    // um de cada vez: o CPF só começa quando o cadastro termina, e os bloqueios voltam por cima do cadastro novo
    h.travas.cadastro();
    await waitFor(() => expect(h.chamadas).toEqual(["tarefas", "vinculos", "bloqueios", "carteira", "cadastro", "bloqueios", "cpf"]));
  }, 15000);

  it("não abre antes de os bloqueios do dia entrarem", async () => {
    h.travar.add("bloqueios");
    const onDone = vi.fn();
    render(<AppStartup onDone={onDone} />);

    await waitFor(() => expect(h.chamadas).toContain("bloqueios"), { timeout: 3000 });
    await pausa();
    expect(onDone).not.toHaveBeenCalled();
    expect(h.chamadas).not.toContain("cadastro");
  });
});
