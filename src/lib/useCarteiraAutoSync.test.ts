import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  deve: true,
  erro: null as { quando: string; mensagem: string } | null,
  configurado: true,
  sync: vi.fn(async () => true),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => ({ configured: h.configurado })) }));
vi.mock("./metabaseSync", () => ({
  devesSincronizarCarteira: () => h.deve,
  erroDoSyncDaCarteira: () => h.erro,
  sincronizarCarteira: h.sync,
}));

import { useCarteiraAutoSync } from "./useCarteiraAutoSync";

const MIN = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  h.deve = true;
  h.erro = null;
  h.configurado = true;
  h.sync.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("useCarteiraAutoSync", () => {
  it("com o app aberto sincroniza sozinho (em silêncio) quando já passou o intervalo", async () => {
    renderHook(() => useCarteiraAutoSync());
    expect(h.sync).not.toHaveBeenCalled(); // o boot já cuida da abertura
    await vi.advanceTimersByTimeAsync(1 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(1);
    expect(h.sync).toHaveBeenCalledWith(true);
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(2);
  });

  it("não sincroniza se ainda está em dia ou se o Metabase não está configurado", async () => {
    h.deve = false;
    renderHook(() => useCarteiraAutoSync());
    await vi.advanceTimersByTimeAsync(20 * MIN);
    h.deve = true;
    h.configurado = false;
    await vi.advanceTimersByTimeAsync(20 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
  });

  it("depois de uma falha espera 15 min antes de tentar de novo", async () => {
    h.erro = { quando: new Date().toISOString(), mensagem: "x" };
    renderHook(() => useCarteiraAutoSync());
    await vi.advanceTimersByTimeAsync(11 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10 * MIN);
    expect(h.sync).toHaveBeenCalled();
  });

  it("ao desmontar para o relógio", async () => {
    const r = renderHook(() => useCarteiraAutoSync());
    r.unmount();
    await vi.advanceTimersByTimeAsync(30 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
  });
});
