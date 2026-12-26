import { useState, type FormEvent } from "react";
import logo from "@/assets/logo-meuchapa.png";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { writeSettings } from "@/lib/settings";

/**
 * Tela de abertura quando o analista ainda não se identificou. O nome acompanha confirmações e disparos,
 * pra os outros analistas saberem quem fez o quê. Dá pra trocar depois em Configurações → Operador.
 */
export function PedirNomeOperador({ onDone }: { onDone: () => void }) {
  const [nome, setNome] = useState("");
  const limpo = nome.trim().replace(/\s+/g, " ");
  const valido = limpo.length >= 2;

  function salvar(e: FormEvent) {
    e.preventDefault();
    if (!valido) return;
    writeSettings({ operadorNome: limpo });
    onDone();
  }

  return (
    <div className="pointer-events-auto fixed inset-0 z-[9999] flex items-center justify-center bg-background p-6">
      <form onSubmit={salvar} className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <img src={logo} alt="MCM" className="h-10" />
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-foreground">Qual é o seu nome?</h1>
          <p className="text-sm text-muted-foreground">Ele aparece nas confirmações e disparos, pra equipe saber quem fez o quê.</p>
        </div>
        <Input
          autoFocus
          aria-label="Seu nome"
          value={nome}
          maxLength={40}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Ex.: Mariana Souza"
          className="text-center"
        />
        <Button type="submit" disabled={!valido} className="w-full">Continuar</Button>
      </form>
    </div>
  );
}
