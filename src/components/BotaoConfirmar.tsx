import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { aguardaReforcoDeFup, podeConfirmarFupNaMao, type ChapaFases } from "@/lib/fasesConfirmacao";

/**
 * Confirmar o chapa na mão (conta como FUP). Quem confirmou só o PréFUP continua podendo ser confirmado no FUP — o
 * analista ligou ou conversou e quer registrar: o botão vira "Confirmar FUP" em vez de ficar desabilitado.
 * Só fica desabilitado quando o FUP já está confirmado.
 */
export function BotaoConfirmar({
  chapa,
  onConfirm,
  tamanho,
}: {
  chapa: ChapaFases;
  onConfirm: () => void;
  /** "painel" = barra do detalhe da tarefa; "card" = linha do chapa no card */
  tamanho: "painel" | "card";
}) {
  const soPrefup = aguardaReforcoDeFup(chapa);
  const habilitado = podeConfirmarFupNaMao(chapa);
  const dica = soPrefup
    ? "Confirmou só o PréFUP: registra o FUP na mão (ligação ou conversa)"
    : habilitado
    ? "Marcar como confirmado (conta como FUP)"
    : "Já confirmou o FUP";
  return (
    <Button
      size="sm"
      title={dica}
      className={`gap-1 bg-success hover:bg-success/90 text-success-foreground ${
        tamanho === "painel" ? "h-6 text-[11px]" : "h-7 text-[13px] min-h-[28px]"
      }`}
      onClick={onConfirm}
      disabled={!habilitado}
    >
      <Check className={tamanho === "painel" ? "h-3 w-3" : "h-3.5 w-3.5"} /> {soPrefup ? "Confirmar FUP" : "Confirmar"}
    </Button>
  );
}
