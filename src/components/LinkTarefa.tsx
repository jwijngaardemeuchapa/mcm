import { ExternalLink } from "lucide-react";

/** "#123 ↗" ao lado do chapa: abre no Meu Chapa a tarefa em que ELE está alocado. */
export function LinkTarefa({ id }: { id: number }) {
  return (
    <a
      href={`https://app.meu-chapa.com/admin/edit-task/${id}`}
      target="_blank"
      rel="noopener noreferrer"
      // a linha do chapa é clicável: o link não pode selecioná-la
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      title={`Este chapa está na tarefa #${id} — abrir no Meu Chapa`}
      className="shrink-0 inline-flex items-center gap-0.5 font-mono text-[11px] font-normal normal-case text-muted-foreground hover:text-primary hover:underline"
    >
      #{id}
      <ExternalLink className="h-2.5 w-2.5" aria-hidden="true" />
    </a>
  );
}
