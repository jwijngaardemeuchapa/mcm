import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/plugin-updater", () => ({ check: vi.fn() }));
vi.mock("@tauri-apps/plugin-process", () => ({ relaunch: vi.fn() }));

import { AtualizacaoDialogView } from "./AtualizacaoDialog";
import type { AtualizacaoAoAbrir } from "@/lib/atualizacaoAoAbrir";

function estadoDe(over: Partial<AtualizacaoAoAbrir> = {}): AtualizacaoAoAbrir {
  return {
    info: { versao: "1.0.84", atual: "1.0.83", notas: "Confirmar FUP na mão" },
    estado: "disponivel",
    progresso: 0,
    erro: null,
    aviso: null,
    atualizar: vi.fn(async () => {}),
    depois: vi.fn(),
    ...over,
  };
}

describe("AtualizacaoDialogView", () => {
  it("oculto: não mostra nada", () => {
    render(<AtualizacaoDialogView a={estadoDe({ estado: "oculto" })} />);
    expect(screen.queryByText(/Nova versão do MCM/)).toBeNull();
  });

  it("disponível: mostra a versão e as notas, e os dois botões agem", () => {
    const a = estadoDe();
    render(<AtualizacaoDialogView a={a} />);
    expect(screen.getByText("Nova versão do MCM")).toBeTruthy();
    expect(screen.getByText("1.0.84")).toBeTruthy();
    expect(screen.getByText("Confirmar FUP na mão")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Atualizar agora/ }));
    expect(a.atualizar).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Depois" }));
    expect(a.depois).toHaveBeenCalledTimes(1);
  });

  it("baixando: mostra o progresso e trava os botões", () => {
    render(<AtualizacaoDialogView a={estadoDe({ estado: "baixando", progresso: 42 })} />);
    expect(screen.getByText(/Baixando… 42%/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Atualizar agora/ }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Depois" }).hasAttribute("disabled")).toBe(true);
  });

  it("instalando: avisa que vai reiniciar", () => {
    render(<AtualizacaoDialogView a={estadoDe({ estado: "instalando", progresso: 100 })} />);
    expect(screen.getByText(/Instalando e reiniciando/)).toBeTruthy();
  });

  it("erro: mostra o motivo e oferece tentar de novo", () => {
    render(<AtualizacaoDialogView a={estadoDe({ estado: "erro", erro: "conexão caiu" })} />);
    expect(screen.getByRole("alert").textContent).toMatch(/conexão caiu/);
    expect(screen.getByRole("button", { name: /Tentar de novo/ })).toBeTruthy();
  });

  it("aviso de disparo em andamento aparece", () => {
    render(<AtualizacaoDialogView a={estadoDe({ aviso: "Há disparos em andamento. Espere terminar." })} />);
    expect(screen.getByRole("alert").textContent).toMatch(/disparos em andamento/);
  });
});
