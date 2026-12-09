import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { BotaoConfirmar } from "./BotaoConfirmar";

const chapa = (status: string, p: string | null = null, f: string | null = null) => ({ status_contato: status, prefup_confirmado_em: p, fup_confirmado_em: f });

describe("BotaoConfirmar", () => {
  it("chapa pendente: 'Confirmar' habilitado, e o clique confirma", () => {
    const aoConfirmar = vi.fn();
    render(<BotaoConfirmar chapa={chapa("pendente")} onConfirm={aoConfirmar} tamanho="painel" />);
    const b = screen.getByRole("button", { name: /Confirmar/ });
    expect(b.hasAttribute("disabled")).toBe(false);
    expect(b.textContent).toContain("Confirmar");
    expect(b.textContent).not.toContain("FUP");
    fireEvent.click(b);
    expect(aoConfirmar).toHaveBeenCalledTimes(1);
  });

  it("confirmou SÓ o PréFUP: o botão NÃO fica desabilitado — vira 'Confirmar FUP' e confirma (o bug)", () => {
    const aoConfirmar = vi.fn();
    render(<BotaoConfirmar chapa={chapa("confirmado", "2026-12-09T10:00:00Z")} onConfirm={aoConfirmar} tamanho="card" />);
    const b = screen.getByRole("button", { name: /Confirmar FUP/ });
    expect(b.hasAttribute("disabled")).toBe(false);
    expect(b.getAttribute("title")).toMatch(/só o PréFUP/);
    fireEvent.click(b);
    expect(aoConfirmar).toHaveBeenCalledTimes(1);
  });

  it("FUP já confirmado: desabilitado e explica por quê", () => {
    const aoConfirmar = vi.fn();
    render(<BotaoConfirmar chapa={chapa("confirmado", "2026-12-09T10:00:00Z", "2026-12-09T14:00:00Z")} onConfirm={aoConfirmar} tamanho="painel" />);
    const b = screen.getByRole("button", { name: /Confirmar/ });
    expect(b.hasAttribute("disabled")).toBe(true);
    expect(b.getAttribute("title")).toBe("Já confirmou o FUP");
    fireEvent.click(b);
    expect(aoConfirmar).not.toHaveBeenCalled();
  });
});
