import { Hourglass, Package, Plus, Tag } from "lucide-react";
import { toast } from "sonner";
import { estaEmOferta, remessaCurta, textoOuNulo, tituloDasExtras, vagasExtras, type TarefaExtras } from "@/lib/tarefaExtras";

/**
 * Tipo de trabalho, remessa e oferta a chapa dirigido — o MESMO componente em todas as telas (Cards, Panorama,
 * Timeline, detalhe da tarefa, BID), pra a informação ter sempre a mesma cara.
 *
 * Hierarquia: só o "Em oferta" tem cor (é o único que pede atenção; cor + ícone + texto, nunca só cor);
 * o tipo e as vagas extras são rótulos neutros e a remessa é texto discreto, curto, com o completo no hover e cópia ao clicar.
 */

async function copiarRemessa(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success("Remessa copiada");
  } catch {
    toast.error("Não foi possível copiar");
  }
}

export function OfertaBadge({ chapa, compacto = false, sobreCor = false }: { chapa?: string | null; compacto?: boolean; sobreCor?: boolean }) {
  const nome = textoOuNulo(chapa);
  return (
    <span
      title={nome ? `Em oferta para ${nome}: o chapa dirigido ainda não aceitou (a vaga conta como aberta)` : "Em oferta: o chapa dirigido ainda não aceitou (a vaga conta como aberta)"}
      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-1.5 py-0.5 rounded border shrink-0 max-w-full ${
        sobreCor ? "border-white/40 bg-white/20 text-white" : "border-warning/40 bg-warning/10 text-warning"
      }`}
    >
      <Hourglass className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      <span className="truncate">
        {compacto || !nome ? "Em oferta" : <>Em oferta · <span className="capitalize">{nome.toLowerCase()}</span></>}
      </span>
    </span>
  );
}

/** "+2 extras": quantas das vagas da tarefa foram pedidas além das solicitadas (informativo, sem cor de alerta). */
export function ExtrasBadge({ extras, total, sobreCor = false }: { extras: number; total?: number | null; sobreCor?: boolean }) {
  if (extras <= 0) return null;
  return (
    <span
      title={tituloDasExtras(extras, total)}
      className={`inline-flex items-center gap-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${
        sobreCor ? "border-white/30 bg-white/15 text-white" : "border-border bg-muted/40 text-muted-foreground"
      }`}
    >
      <Plus className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
      {extras} {extras === 1 ? "extra" : "extras"}
    </span>
  );
}

export function TarefaInfo({ t, maxRemessa = 24, className = "", sobreCor = false }: { t: TarefaExtras & { quantidade_chapas?: number | null }; maxRemessa?: number; className?: string; sobreCor?: boolean }) {
  const tipo = textoOuNulo(t.tipo_trabalho);
  const remessa = textoOuNulo(t.remessa);
  const oferta = estaEmOferta(t);
  const extras = vagasExtras(t);
  if (!tipo && !remessa && !oferta && extras === 0) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 flex-wrap min-w-0 ${className}`}>
      {oferta && <OfertaBadge chapa={t.chapa_em_oferta} sobreCor={sobreCor} />}
      <ExtrasBadge extras={extras} total={t.quantidade_chapas} sobreCor={sobreCor} />
      {tipo && (
        <span
          title="Tipo de trabalho"
          className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border ${
            sobreCor ? "border-white/30 bg-white/15 text-white" : "border-border bg-muted/40 text-muted-foreground"
          }`}
        >
          <Tag className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
          {tipo}
        </span>
      )}
      {remessa && (
        <button
          type="button"
          title={`Remessa: ${remessa} — clique para copiar`}
          onClick={(e) => { e.stopPropagation(); void copiarRemessa(remessa); }}
          className={`inline-flex items-center gap-1 text-[11px] font-mono transition-colors ${
            sobreCor ? "text-white/85 hover:text-white" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Package className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
          {remessaCurta(remessa, maxRemessa)}
        </button>
      )}
    </span>
  );
}
