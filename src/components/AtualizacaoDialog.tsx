import { Download, Loader2, RefreshCw } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { bidDispatchQueue, dispatchQueue } from "@/lib/dispatchQueue";
import { useAtualizacaoAoAbrir, type AtualizacaoAoAbrir } from "@/lib/atualizacaoAoAbrir";

/** Há envio em andamento (FUP em massa, BID, cancelamentos)? Reiniciar no meio interrompe. */
const haDisparoAtivo = () =>
  dispatchQueue.getActiveJobs().length > 0 || bidDispatchQueue.getActiveBatchList().length > 0;

/** Parte visual — separada do hook pra testar sem o Tauri. */
export function AtualizacaoDialogView({ a }: { a: AtualizacaoAoAbrir }) {
  const { info, estado, progresso, erro, aviso, atualizar, depois } = a;
  const aberto = estado !== "oculto" && !!info;
  const ocupado = estado === "baixando" || estado === "instalando";

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (!v && !ocupado) depois(); }}>
      <DialogContent
        className="max-w-md"
        onInteractOutside={(e) => { if (ocupado) e.preventDefault(); }}
        onEscapeKeyDown={(e) => { if (ocupado) e.preventDefault(); }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-4 w-4 text-primary" /> Nova versão do MCM
          </DialogTitle>
          <DialogDescription>
            A versão <strong>{info?.versao}</strong> está disponível (você usa a {info?.atual}).
          </DialogDescription>
        </DialogHeader>

        {info?.notas && estado === "disponivel" && (
          <div className="max-h-40 overflow-y-auto rounded-md border border-border bg-muted/40 p-2.5 text-[13px] text-muted-foreground whitespace-pre-line">
            {info.notas}
          </div>
        )}

        {estado === "baixando" && (
          <div className="space-y-1.5" role="status">
            <Progress value={progresso} className="h-2" aria-label="Progresso do download" />
            <p className="text-xs text-muted-foreground">Baixando… {progresso}%</p>
          </div>
        )}
        {estado === "instalando" && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
            <Loader2 className="h-4 w-4 animate-spin" /> Instalando e reiniciando o MCM…
          </p>
        )}
        {aviso && <p className="text-sm text-warning" role="alert">{aviso}</p>}
        {estado === "erro" && (
          <p className="text-sm text-destructive" role="alert">
            Não deu para atualizar agora ({erro}). Tente de novo, ou use Integrações → Atualização.
          </p>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={depois} disabled={ocupado}>
            Depois
          </Button>
          <Button onClick={() => void atualizar()} disabled={ocupado} className="gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> {estado === "erro" ? "Tentar de novo" : "Atualizar agora"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Montado no AppLayout: confere na abertura e oferece a atualização. */
export function AtualizacaoDialog() {
  const a = useAtualizacaoAoAbrir({ haDisparoAtivo });
  return <AtualizacaoDialogView a={a} />;
}
