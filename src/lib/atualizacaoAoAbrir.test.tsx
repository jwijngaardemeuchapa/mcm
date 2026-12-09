import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Update } from "@tauri-apps/plugin-updater";

vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn() }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

import { useAtualizacaoAoAbrir, type Dependencias } from "./atualizacaoAoAbrir";

type EventoDownload =
  | { event: "Started"; data: { contentLength?: number } }
  | { event: "Progress"; data: { chunkLength: number } }
  | { event: "Finished" };

function falsoUpdate(over: Partial<{ available: boolean; version: string; body: string; baixar: (cb: (e: EventoDownload) => void) => Promise<void> }> = {}) {
  const baixar = over.baixar ?? (async () => {});
  const downloadAndInstall = vi.fn(baixar);
  const up = {
    available: over.available ?? true,
    version: over.version ?? "1.0.84",
    currentVersion: "1.0.83",
    body: over.body ?? "Novidades da 1.0.84",
    downloadAndInstall,
  } as unknown as Update;
  return { up, downloadAndInstall };
}

function deps(over: Partial<Dependencias> = {}): Partial<Dependencias> {
  return {
    naTauri: () => true,
    verificar: async () => null,
    reiniciar: async () => {},
    haDisparoAtivo: () => false,
    haOutroDialogo: () => false,
    fallbackMs: 60_000,
    intervaloDialogoMs: 10,
    limiteEsperaMs: 200,
    ...over,
  };
}

const sinalDeBootPronto = () => act(() => { window.dispatchEvent(new CustomEvent("mcm:startup-done")); });

describe("useAtualizacaoAoAbrir — confere ao abrir e oferece a atualização", () => {
  beforeEach(() => { vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("fora do app desktop não confere nada", async () => {
    const verificar = vi.fn(async () => null);
    renderHook(() => useAtualizacaoAoAbrir(deps({ naTauri: () => false, verificar, fallbackMs: 5 })));
    await new Promise((r) => setTimeout(r, 30));
    expect(verificar).not.toHaveBeenCalled();
  });

  it("não confere antes do boot terminar; confere quando termina", async () => {
    const verificar = vi.fn(async () => null);
    renderHook(() => useAtualizacaoAoAbrir(deps({ verificar })));
    await new Promise((r) => setTimeout(r, 20));
    expect(verificar).not.toHaveBeenCalled();
    sinalDeBootPronto();
    await waitFor(() => expect(verificar).toHaveBeenCalledTimes(1));
  });

  it("sem o sinal de boot, confere pelo fallback (uma vez só, mesmo se o sinal chegar depois)", async () => {
    const verificar = vi.fn(async () => null);
    renderHook(() => useAtualizacaoAoAbrir(deps({ verificar, fallbackMs: 10 })));
    await waitFor(() => expect(verificar).toHaveBeenCalledTimes(1));
    sinalDeBootPronto();
    await new Promise((r) => setTimeout(r, 20));
    expect(verificar).toHaveBeenCalledTimes(1);
  });

  it("sem versão nova: nada aparece", async () => {
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => null })));
    sinalDeBootPronto();
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current.estado).toBe("oculto");
    expect(result.current.info).toBeNull();
  });

  it("versão nova: oferece com a versão, a atual e as notas", async () => {
    const { up } = falsoUpdate({ version: "1.0.84", body: "  Novidades da 1.0.84  " });
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up })));
    sinalDeBootPronto();
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
    expect(result.current.info).toEqual({ versao: "1.0.84", atual: "1.0.83", notas: "Novidades da 1.0.84" });
  });

  it("sem internet (a conferência falha): silêncio, sem erro na tela", async () => {
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => { throw new Error("offline"); } })));
    sinalDeBootPronto();
    await new Promise((r) => setTimeout(r, 30));
    expect(result.current.estado).toBe("oculto");
    expect(result.current.erro).toBeNull();
  });

  it("espera outro diálogo (resumo do dia) fechar antes de oferecer", async () => {
    const { up } = falsoUpdate();
    let outroAberto = true;
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up, haOutroDialogo: () => outroAberto, limiteEsperaMs: 5_000 })));
    sinalDeBootPronto();
    await new Promise((r) => setTimeout(r, 50));
    expect(result.current.estado).toBe("oculto");
    outroAberto = false;
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
  });

  it("desiste de esperar o outro diálogo depois do limite (a próxima abertura oferece de novo)", async () => {
    const { up } = falsoUpdate();
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up, haOutroDialogo: () => true, intervaloDialogoMs: 5, limiteEsperaMs: 20 })));
    sinalDeBootPronto();
    await new Promise((r) => setTimeout(r, 80));
    expect(result.current.estado).toBe("oculto");
  });

  it("'Depois' fecha o diálogo", async () => {
    const { up } = falsoUpdate();
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up })));
    sinalDeBootPronto();
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
    act(() => result.current.depois());
    expect(result.current.estado).toBe("oculto");
  });

  it("'Atualizar agora': baixa com progresso, instala e reinicia", async () => {
    const { up, downloadAndInstall } = falsoUpdate({
      baixar: async (cb) => {
        cb({ event: "Started", data: { contentLength: 200 } });
        cb({ event: "Progress", data: { chunkLength: 50 } });
        cb({ event: "Progress", data: { chunkLength: 150 } });
        cb({ event: "Finished" });
      },
    });
    const reiniciar = vi.fn(async () => {});
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up, reiniciar })));
    sinalDeBootPronto();
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
    await act(async () => { await result.current.atualizar(); });
    expect(downloadAndInstall).toHaveBeenCalledTimes(1);
    expect(result.current.progresso).toBe(100);
    expect(result.current.estado).toBe("instalando");
    expect(reiniciar).toHaveBeenCalledTimes(1);
  });

  it("disparo em andamento: não atualiza (reiniciar interromperia o envio) e avisa", async () => {
    const { up, downloadAndInstall } = falsoUpdate();
    const reiniciar = vi.fn(async () => {});
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up, reiniciar, haDisparoAtivo: () => true })));
    sinalDeBootPronto();
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
    await act(async () => { await result.current.atualizar(); });
    expect(downloadAndInstall).not.toHaveBeenCalled();
    expect(reiniciar).not.toHaveBeenCalled();
    expect(result.current.estado).toBe("disponivel");
    expect(result.current.aviso).toMatch(/disparos em andamento/i);
  });

  it("falha ao baixar: mostra o erro e deixa tentar de novo (e depois dá certo)", async () => {
    let tentativa = 0;
    const { up } = falsoUpdate({
      baixar: async () => {
        tentativa += 1;
        if (tentativa === 1) throw new Error("conexão caiu");
      },
    });
    const reiniciar = vi.fn(async () => {});
    const { result } = renderHook(() => useAtualizacaoAoAbrir(deps({ verificar: async () => up, reiniciar })));
    sinalDeBootPronto();
    await waitFor(() => expect(result.current.estado).toBe("disponivel"));
    await act(async () => { await result.current.atualizar(); });
    expect(result.current.estado).toBe("erro");
    expect(result.current.erro).toBe("conexão caiu");
    expect(reiniciar).not.toHaveBeenCalled();
    await act(async () => { await result.current.atualizar(); });
    expect(result.current.estado).toBe("instalando");
    expect(result.current.erro).toBeNull();
    expect(reiniciar).toHaveBeenCalledTimes(1);
  });
});
