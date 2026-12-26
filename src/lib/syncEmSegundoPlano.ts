import { toast } from "sonner";

export type PassoDeSync = { label: string; run: () => Promise<unknown> };

/**
 * O que não precisa travar a abertura: roda com o app já na tela, um de cada vez — o mesmo peso sobre o
 * Metabase e o banco local de antes, sem o analista ficar esperando. Falha de um não interrompe os outros.
 */
export async function rodarEmSegundoPlano(passos: PassoDeSync[]): Promise<void> {
  if (passos.length === 0) return;
  const aviso = toast.loading("Atualizando o restante em segundo plano…");
  const falhas: string[] = [];
  for (const [i, passo] of passos.entries()) {
    const nome = passo.label.replace(/^Sincronizando /, "");
    toast.loading(`Atualizando em segundo plano (${i + 1}/${passos.length}): ${nome}…`, { id: aviso });
    try {
      if ((await passo.run()) === false) falhas.push(nome);
    } catch {
      falhas.push(nome);
    }
  }
  toast.dismiss(aviso);
  if (falhas.length > 0) {
    toast.warning(`Não atualizou: ${falhas.join(", ")}. Dá para repetir em Integrações.`, { duration: 10000 });
  }
}
