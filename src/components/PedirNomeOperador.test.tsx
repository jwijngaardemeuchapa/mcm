import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PedirNomeOperador } from "./PedirNomeOperador";
import { readSettings } from "@/lib/settings";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("PedirNomeOperador", () => {
  it("só libera com um nome de verdade", () => {
    const onDone = vi.fn();
    render(<PedirNomeOperador onDone={onDone} />);
    const botao = screen.getByRole("button", { name: "Continuar" }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "  a " } });
    expect(botao.disabled).toBe(true);
    fireEvent.submit(botao.closest("form")!);
    expect(onDone).not.toHaveBeenCalled();
  });

  it("grava o nome sem espaços sobrando e segue", () => {
    const onDone = vi.fn();
    render(<PedirNomeOperador onDone={onDone} />);
    fireEvent.change(screen.getByLabelText("Seu nome"), { target: { value: "  Mariana   Souza " } });
    fireEvent.submit(screen.getByRole("button", { name: "Continuar" }).closest("form")!);
    expect(readSettings().operadorNome).toBe("Mariana Souza");
    expect(onDone).toHaveBeenCalledOnce();
  });
});
