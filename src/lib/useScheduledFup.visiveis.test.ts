import { renderHook } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  tarefas: [] as { id_tarefa: number; data_tarefa: string; empresa: string }[],
  visiveis: new Set<string>(),
}));

vi.mock("./settings", () => ({ readSettings: () => ({ fupAgendarMinAntes: 60, fupAutoDispatchBloqueioHoras: 2 }) }));
vi.mock("./db", () => ({
  getDb: async () => ({ select: async (sql: string) => (sql.includes("FROM tarefas") ? h.tarefas : []) }),
}));
vi.mock("./empresasVisiveis", () => ({ carregarEmpresasVisiveis: async () => (e: string) => h.visiveis.has(e) }));
vi.mock("./dispatchQueue", () => ({ dispatchQueue: { getMassFupState: () => undefined, startAutoFup: vi.fn() } }));
vi.mock("./activityLog", () => ({ logActivity: vi.fn(async () => {}) }));

import { useScheduledFup } from "./useScheduledFup";

const daquiMin = (min: number) => new Date(Date.now() + min * 60_000).toISOString();

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  localStorage.clear();
  h.tarefas = [
    { id_tarefa: 1, data_tarefa: daquiMin(70), empresa: "Fora da Tela" },
    { id_tarefa: 2, data_tarefa: daquiMin(72), empresa: "Na Tela" },
  ];
});
afterEach(() => vi.useRealTimers());

describe("FUP agendado só pras empresas visíveis no dashboard", () => {
  it("pula a empresa que não está visível e propõe a visível", async () => {
    h.visiveis = new Set(["Na Tela"]);
    const { result } = renderHook(() => useScheduledFup());
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(result.current.pending?.taskId).toBe(2);
  });

  it("ao voltar a ficar visível, entra no ciclo seguinte (não foi descartada)", async () => {
    h.visiveis = new Set();
    const { result } = renderHook(() => useScheduledFup());
    await act(async () => { await vi.advanceTimersByTimeAsync(10); });
    expect(result.current.pending).toBeNull();
    h.visiveis = new Set(["Fora da Tela"]);
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(result.current.pending?.taskId).toBe(1);
  });
});
