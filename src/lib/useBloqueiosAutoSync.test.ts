import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  passou: true,
  configurado: true,
  card: 1558 as number | undefined,
  sync: vi.fn(async () => true),
}));

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => ({ configured: h.configurado })) }));
vi.mock("./settings", () => ({ readSettings: () => ({ metabaseBloqueiosHojeCardId: h.card }) }));
vi.mock("./metabaseSync", () => ({
  passouUmaHoraDosBloqueios: () => h.passou,
  sincronizarBloqueiosHoje: h.sync,
}));

import { useBloqueiosAutoSync } from "./useBloqueiosAutoSync";

const MIN = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  h.passou = true;
  h.configurado = true;
  h.card = 1558;
  h.sync.mockReset();
  h.sync.mockResolvedValue(true);
});
afterEach(() => vi.useRealTimers());

describe("useBloqueiosAutoSync", () => {
  it("com o app aberto sincroniza em silêncio quando já passou 1 h", async () => {
    h.passou = false;
    renderHook(() => useBloqueiosAutoSync());
    await vi.advanceTimersByTimeAsync(55 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
    h.passou = true;
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(1);
    expect(h.sync).toHaveBeenCalledWith(true);
  });

  it("não sincroniza sem Metabase configurado nem sem a pergunta configurada", async () => {
    h.configurado = false;
    renderHook(() => useBloqueiosAutoSync());
    await vi.advanceTimersByTimeAsync(20 * MIN);
    h.configurado = true;
    h.card = undefined;
    await vi.advanceTimersByTimeAsync(20 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
  });

  it("depois de uma falha espera 15 min antes de tentar de novo", async () => {
    h.sync.mockResolvedValue(false);
    renderHook(() => useBloqueiosAutoSync());
    await vi.advanceTimersByTimeAsync(1 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(13 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(7 * MIN);
    expect(h.sync).toHaveBeenCalledTimes(2);
  });

  it("ao desmontar para o relógio", async () => {
    const r = renderHook(() => useBloqueiosAutoSync());
    r.unmount();
    await vi.advanceTimersByTimeAsync(120 * MIN);
    expect(h.sync).not.toHaveBeenCalled();
  });
});
