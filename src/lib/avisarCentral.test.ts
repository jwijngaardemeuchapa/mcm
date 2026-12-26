import { beforeEach, describe, expect, it, vi } from "vitest";

const enviar = vi.fn().mockResolvedValue(undefined);
const select = vi.fn();
vi.mock("./central", () => ({ pushChapaStatusToCentral: (p: unknown) => enviar(p) }));
vi.mock("./db", () => ({
  getDb: async () => ({ select }),
  placeholders: (n: number) => Array(n).fill("?").join(","),
}));

import { avisarCentral, dadosParaCentral } from "./avisarCentral";

const linha = (extra: Partial<Parameters<typeof dadosParaCentral>[0]> = {}) => ({
  id_tarefa: 10,
  nome_chapa: "Zé",
  telefone_chapa: "11999990001",
  cpf: "123",
  status_contato: "confirmado",
  prefup_confirmado_em: null,
  fup_confirmado_em: null,
  ...extra,
});

beforeEach(() => {
  enviar.mockClear();
  select.mockReset();
});

describe("dadosParaCentral", () => {
  it("confirmação na mão é FUP, mesmo de quem já tinha o PréFUP", () => {
    expect(dadosParaCentral(linha({ prefup_confirmado_em: "a", fup_confirmado_em: "b" }))?.confirmado_via).toBe("fup");
    expect(dadosParaCentral(linha({ fup_confirmado_em: "b" }))?.confirmado_via).toBe("fup");
  });

  it("desfazer o FUP volta ao PréFUP e manda apagar o FUP", () => {
    expect(dadosParaCentral(linha({ prefup_confirmado_em: "a" }), true)?.confirmado_via).toBe("desfazer_fup");
    expect(dadosParaCentral(linha({ prefup_confirmado_em: "a" }))?.confirmado_via).toBe("prefup");
  });

  it("reabrir e não respondeu vão sem fase", () => {
    for (const status of ["pendente", "nao_respondeu"]) {
      expect(dadosParaCentral(linha({ status_contato: status }))).toMatchObject({ status_contato: status, confirmado_via: null });
    }
  });

  it("remoção vai sem fase; status desconhecido não vai", () => {
    expect(dadosParaCentral(linha({ status_contato: "removido" }))).toMatchObject({ status_contato: "removido", confirmado_via: null });
    expect(dadosParaCentral(linha({ status_contato: "outro" }))).toBeNull();
  });
});

describe("avisarCentral", () => {
  it("manda o estado atual de cada chapa, com a tarefa de origem (card de grupo)", async () => {
    select.mockResolvedValue([linha({ fup_confirmado_em: "b" }), linha({ id_tarefa: 11, status_contato: "outro" })]);
    await avisarCentral(["c1", "c2"]);
    expect(select.mock.calls[0][1]).toEqual(["c1", "c2"]);
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(enviar).toHaveBeenCalledWith(expect.objectContaining({ id_tarefa: 10, confirmado_via: "fup" }));
  });

  it("lista vazia não consulta o banco", async () => {
    await avisarCentral([]);
    expect(select).not.toHaveBeenCalled();
  });

  it("erro não sobe para a tela", async () => {
    select.mockRejectedValue(new Error("banco fechado"));
    await expect(avisarCentral(["c1"])).resolves.toBeUndefined();
  });
});
