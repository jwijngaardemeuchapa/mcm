import { invoke } from "@tauri-apps/api/core";
import { toast } from "sonner";
import { readSettings, writeSettings } from "./settings";
import { ingestTarefas } from "./ingestTarefas";
import { getDb, uuid } from "./db";
import { companyMatches } from "./company";
import { invalidarClienteBook } from "./useClienteInfo";
import { normalize } from "./normalize";
import {
  ajustarGruposAtivos,
  CARD_CARTEIRA,
  SUCESSORES_DO_G2,
  colunasQueFaltam,
  garantirColunaOrigemDaCarteira,
  gravarCarteira,
  lerLinhaDaCarteira,
  listarGrupos,
  type EmpresaDaCarteira,
} from "./carteiraSync";
import { fmtSP, todayDateISO_SP, tomorrowDateISO_SP } from "./datetime";

export async function sincronizarMetabase(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseTarefasCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta do Metabase em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const result = await ingestTarefas(rows);
    localStorage.setItem("metabase_last_sync", new Date().toISOString());
    if (!silent) toast.success(`Sync concluído — ${result.tarefas} tarefas, ${result.chapas} chapas`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar com Metabase");
    return false;
  }
}

export async function sincronizarMetabase30h(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseTarefas30hCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta '30h' do Metabase em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const result = await ingestTarefas(rows);
    localStorage.setItem("metabase_last_sync_30h", new Date().toISOString());
    if (!silent) toast.success(`Sync amanhã — ${result.tarefas} tarefas, ${result.chapas} chapas`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar tarefas das próximas 30h");
    return false;
  }
}

// Liga a sync automática das tarefas de amanhã (10 em 10min) só depois de
// pelo menos 1 FUP ou BID disparado pra alguma tarefa de amanhã — pedido
// explícito do usuário: "função que fica dormente caso nada for feito".
// fup_log não distingue disparo de FUP de outros canais registrados nela
// (cancelamento etc.) por um campo dedicado, mas qualquer linha ali já é
// uma ação de FUP registrada pra aquela tarefa — suficiente pro gatilho.
export async function haDisparoParaAmanha(): Promise<boolean> {
  try {
    const db = await getDb();
    const amanha = tomorrowDateISO_SP();
    const [fup, bid] = await Promise.all([
      db.select<{ n: number }[]>(
        `SELECT COUNT(*) as n FROM fup_log f
         JOIN tarefas t ON t.id_tarefa = f.id_tarefa
         WHERE substr(t.data_tarefa, 1, 10) = ?`,
        [amanha],
      ),
      db.select<{ n: number }[]>(
        `SELECT COUNT(*) as n FROM bid_disparos WHERE substr(data_tarefa, 1, 10) = ?`,
        [amanha],
      ),
    ]);
    return (fup[0]?.n ?? 0) > 0 || (bid[0]?.n ?? 0) > 0;
  } catch {
    return false;
  }
}

// Filtro salvo com "G2" (que deixou de existir) vira os dois sucessores; o analista é avisado uma vez
// (depois da troca "G2" não está mais no filtro). Vale mesmo no sync silencioso da abertura.
function migrarFiltroDaCarteira(gruposExistentes: string[]): void {
  const novos = ajustarGruposAtivos(readSettings().carteiraGruposAtivos ?? [], gruposExistentes);
  if (!novos) return;
  writeSettings({ carteiraGruposAtivos: novos });
  toast.info(
    `A carteira "G2" deixou de existir: seu filtro passou para ${SUCESSORES_DO_G2.filter((g) => novos.includes(g)).map((g) => `"${g}"`).join(" e ")}. Ajuste no seletor de carteira se precisar.`,
    { duration: 30_000 },
  );
}

/** Intervalo do sync automático da carteira (ao abrir o app e enquanto ele fica aberto). */
export const MINUTOS_ENTRE_SYNCS_DA_CARTEIRA = 60;
const CHAVE_ERRO_CARTEIRA = "carteira_sync_erro";

/** Última falha do sync da carteira (some quando um sync dá certo) — o automático é silencioso, isto aparece na tela. */
export function erroDoSyncDaCarteira(): { quando: string; mensagem: string } | null {
  try {
    return JSON.parse(localStorage.getItem(CHAVE_ERRO_CARTEIRA) ?? "null");
  } catch {
    return null;
  }
}

function falhaDaCarteira(mensagem: string, silent: boolean): false {
  try { localStorage.setItem(CHAVE_ERRO_CARTEIRA, JSON.stringify({ quando: new Date().toISOString(), mensagem })); } catch { /* noop */ }
  window.dispatchEvent(new CustomEvent("carteira:sync"));
  if (!silent) toast.error(mensagem);
  return false;
}

let filaDaCarteira: Promise<boolean> = Promise.resolve(true);

/** Um sync por vez (abertura, temporizador e botão podem coincidir). */
export function sincronizarCarteira(silent = false): Promise<boolean> {
  filaDaCarteira = filaDaCarteira.catch(() => false).then(() => executarSyncDaCarteira(silent));
  return filaDaCarteira;
}

async function executarSyncDaCarteira(silent: boolean): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseCarteiraCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Carteira em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const faltando = colunasQueFaltam(rows);
    if (faltando.length > 0) {
      return falhaDaCarteira(`O card ${cardId} não trouxe a(s) coluna(s) ${faltando.join(", ")}. O card da carteira é o ${CARD_CARTEIRA}.`, silent);
    }
    const empresas = rows.map(lerLinhaDaCarteira).filter((e): e is EmpresaDaCarteira => e !== null);
    if (empresas.length === 0) {
      return falhaDaCarteira(`O card ${cardId} não trouxe nenhuma empresa com carteira — nada foi alterado`, silent);
    }
    const db = await getDb();
    const now = new Date().toISOString();
    await garantirColunaOrigemDaCarteira(db);
    const resultado = await gravarCarteira(db, empresas, now, uuid);
    if (resultado.sairam.length > 0) {
      // guarda o que perdeu o grupo, pra dar pra conferir/repor
      try { localStorage.setItem("carteira_grupos_limpos", JSON.stringify({ quando: now, empresas: resultado.sairam })); } catch { /* noop */ }
    }
    const gravados = await db.select<{ grupo: string | null }[]>("SELECT grupo FROM carteira");
    migrarFiltroDaCarteira(listarGrupos(gravados));
    localStorage.setItem("carteira_last_sync", new Date().toISOString());
    localStorage.setItem("carteira_sync_card", String(cardId));
    localStorage.removeItem(CHAVE_ERRO_CARTEIRA);
    window.dispatchEvent(new CustomEvent("carteira:sync"));
    // só recarrega as telas quando algo mudou (o sync roda a cada hora)
    if (resultado.alteradas > 0) {
      window.dispatchEvent(new CustomEvent("carteira:changed"));
      window.dispatchEvent(new CustomEvent("fup:refresh"));
    }
    if (!silent) {
      const saidas = resultado.sairam.length > 0 ? ` · ${resultado.sairam.length} ficaram sem grupo (não vieram mais com carteira)` : "";
      toast.success(`Carteira sincronizada — ${resultado.total} empresas${saidas}`);
    }
    return true;
  } catch (e) {
    console.warn("sync da carteira:", e);
    return falhaDaCarteira(`Erro ao sincronizar carteira: ${e instanceof Error ? e.message : String(e)}`, silent);
  }
}

/**
 * Endereços por tarefa (MCM-96): sincroniza a partir da Question do Metabase
 * que traz Empresa/CEP/Logradouro/Numero/Bairro/Cidade/UF via
 * WorkHeader.IdTaskAddress → Address — uma linha por endereço distinto já
 * usado em alguma tarefa daquela empresa (não o cadastral único do Business).
 *
 * UPSERT em cliente_book: casa a empresa via companyMatches (nunca igualdade
 * crua — variações de LTDA/acento/espaçamento entre a origem e o caderno
 * cadastrado manualmente). Faz MERGE dos endereços novos com os já existentes
 * (nunca substitui a lista inteira) — dedup por CEP+logradouro+número
 * normalizados, para não duplicar o mesmo endereço a cada sync nem apagar
 * endereços cadastrados manualmente no ClienteBook.
 */
export async function sincronizarEnderecos(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseEnderecosCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Endereços em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();

    // Agrupa as linhas (1 por endereço distinto) por nome de empresa bruto da origem.
    const porEmpresa = new Map<string, { cep: string; logradouro: string; numero: string; bairro: string; cidade: string; uf: string; metabaseId: string }[]>();
    for (const row of rows) {
      const k = Object.keys(row);
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const str = (key: string | undefined) => key ? String(row[key] ?? "").trim() : "";
      const empresa = str(g(/^empresa$/i));
      if (!empresa) continue;
      const addr = {
        cep: str(g(/^cep$/i)),
        logradouro: str(g(/logradouro/i)),
        numero: str(g(/^numero$|^n[uú]mero$/i)),
        bairro: str(g(/bairro/i)),
        cidade: str(g(/^cidade$/i)),
        uf: str(g(/^uf$/i)),
        // ID do endereço no Metabase (Address.Id) — permite vincular tarefa->
        // endereço com exatidão via sincronizarTarefaEnderecos, em vez de só
        // texto (cep/logradouro/numero), que pode variar de grafia na fonte.
        // Normalizado pra só-dígitos: o Metabase exporta esse ID formatado
        // com separador de milhar (ex.: "402,569"), igual ao já visto em
        // "ID Tarefa" no Consultor — sem isso a comparação de string nunca bate.
        metabaseId: str(g(/^id ?endere[cç]o$/i)).replace(/\D/g, ""),
      };
      if (!addr.cep) continue;
      const list = porEmpresa.get(empresa) ?? [];
      list.push(addr);
      porEmpresa.set(empresa, list);
    }

    const existentes = await db.select<{ id: string; nome: string; enderecos: string | null }[]>(
      "SELECT id, nome, enderecos FROM cliente_book",
    );

    let empresasAtualizadas = 0;
    let enderecosNovos = 0;
    for (const [empresaOrigem, enderecosOrigem] of porEmpresa) {
      const match = existentes.find((r) => companyMatches(empresaOrigem, [r.nome]));
      const atuais: {
        id: string; label: string; endereco: string; maps_link: string;
        lat: number | null; lng: number | null; cep: string | null;
        logradouro?: string; numero?: string; bairro?: string; cidade?: string; uf?: string; principal?: boolean;
        metabase_address_ids?: string[];
      }[] = match?.enderecos ? JSON.parse(match.enderecos) : [];
      const chaveDedup = (a: { cep?: string | null; logradouro?: string; numero?: string }) =>
        `${normalize(a.cep ?? "")}|${normalize(a.logradouro ?? "")}|${normalize(a.numero ?? "")}`;
      const porChave = new Map(atuais.map((a) => [chaveDedup(a), a]));
      // Um mesmo endereço FÍSICO pode ter dezenas de Address.Id distintos na
      // origem (~8 em média, até 13 mil num caso extremo real — o Metabase
      // não deduplica endereço por tarefa). Guardar só o último ID visto
      // fazia o cruzamento por ID falhar na maioria das tarefas. Acumula
      // TODOS os IDs vistos por endereço num Set (evita custo O(n²) de
      // checar duplicata num array a cada nova linha).
      const idSets = new Map<string, Set<string>>(
        atuais.map((a) => [chaveDedup(a), new Set(a.metabase_address_ids ?? [])]),
      );

      let mudou = false;
      for (const a of enderecosOrigem) {
        const chave = chaveDedup(a);
        const existente = porChave.get(chave);
        if (existente) {
          if (a.metabaseId) {
            const set = idSets.get(chave) ?? new Set<string>();
            if (!set.has(a.metabaseId)) { set.add(a.metabaseId); idSets.set(chave, set); mudou = true; }
          }
          continue;
        }
        const linha1 = [a.logradouro, a.numero].filter(Boolean).join(", ");
        const enderecoTxt = [linha1, a.bairro, a.cidade && a.uf ? `${a.cidade} - ${a.uf}` : (a.cidade || a.uf)]
          .filter(Boolean).join(", ");
        const novo = {
          id: uuid(),
          label: "",
          endereco: enderecoTxt,
          maps_link: enderecoTxt ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoTxt)}` : "",
          lat: null,
          lng: null,
          cep: a.cep || null,
          logradouro: a.logradouro || undefined,
          numero: a.numero || undefined,
          bairro: a.bairro || undefined,
          cidade: a.cidade || undefined,
          uf: a.uf || undefined,
          principal: atuais.length === 0,
        };
        atuais.push(novo);
        porChave.set(chave, novo);
        idSets.set(chave, new Set(a.metabaseId ? [a.metabaseId] : []));
        enderecosNovos++;
        mudou = true;
      }
      if (!mudou) continue;
      for (const a of atuais) {
        const set = idSets.get(chaveDedup(a));
        if (set && set.size > 0) a.metabase_address_ids = [...set];
      }
      empresasAtualizadas++;
      const enderecosJson = JSON.stringify(atuais);
      if (match) {
        await db.execute("UPDATE cliente_book SET enderecos = ?, updated_at = ? WHERE id = ?", [enderecosJson, now, match.id]);
      } else {
        await db.execute(
          `INSERT INTO cliente_book (id,nome,cnpj,contato_nome,telefone,email,segmento,status_cliente,particularidades,exigencias,pedidos,observacoes,enderecos,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [uuid(), empresaOrigem, null, null, null, null, null, "ativo", null, null, null, null, enderecosJson, now, now],
        );
      }
    }

    invalidarClienteBook();
    localStorage.setItem("enderecos_last_sync", now);
    if (!silent) toast.success(`Endereços sincronizados — ${enderecosNovos} novos em ${empresasAtualizadas} empresas`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar endereços");
    return false;
  }
}

/**
 * Vínculo tarefa -> endereço por ID: sincroniza uma Question do Metabase que
 * traz só (ID Tarefa, ID Endereço) — WorkHeader.ID + WorkHeader.IdTaskAddress.
 * Grava em tabela própria `tarefa_enderecos`. O BID cruza `id_tarefa` aqui
 * contra a LISTA `metabase_address_ids` gravada em cada item de
 * `cliente_book.enderecos` (por `sincronizarEnderecos`) para resolver o
 * endereço EXATO da tarefa, sem depender do match fuzzy por nome de empresa
 * — um mesmo endereço físico tem vários Address.Id na origem (o Metabase não
 * deduplica por tarefa), então a lista pode ter dezenas/milhares de IDs.
 * DELETE+INSERT total: tabela pequena (2 colunas), sem histórico a preservar.
 *
 * Sem gate de frequência própria (ao contrário de chapas15d/leadsRegiao) —
 * roda todo boot junto com a sync principal de tarefas (AppStartup), porque
 * a Question em si já é filtrada pra hoje+30h (mesma janela da question de
 * "tarefas próximas 30h"), então o dataset sempre é pequeno.
 */
export async function sincronizarTarefaEnderecos(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseTarefaEnderecosCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Tarefa→Endereço em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();

    // Dedup por id_tarefa ANTES de inserir. id_tarefa é PRIMARY KEY, e a
    // Question pode devolver mais de uma linha pra mesma tarefa (join que
    // multiplica linhas, ou tarefa repetida na origem). Sem dedup, um único
    // id_tarefa repetido dentro de um chunk faz o INSERT multi-linha inteiro
    // violar UNIQUE e o catch descartava os 50 vínculos do chunk de uma vez
    // — tarefas perdiam o vínculo exato e caíam no fallback de endereço
    // errado. Map = última linha vence (todas deveriam ter o mesmo
    // IdTaskAddress pra mesma tarefa; se divergirem, não há como saber qual
    // é a certa, então qualquer uma serve e o importante é não quebrar).
    const porTarefa = new Map<number, string>();
    for (const row of rows) {
      const k = Object.keys(row);
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const idTarefaKey = g(/^id ?tarefa$/i);
      const idEnderecoKey = g(/^id ?endere[cç]o$/i);
      const idTarefa = idTarefaKey ? parseInt(String(row[idTarefaKey] ?? "").replace(/\D/g, ""), 10) : NaN;
      // Normalizado pra só-dígitos — o Metabase exporta com separador de
      // milhar (ex.: "402,569"); precisa bater exatamente com o mesmo
      // normalizeMetabase de sincronizarEnderecos pra o cruzamento funcionar.
      const idEndereco = idEnderecoKey ? String(row[idEnderecoKey] ?? "").replace(/\D/g, "") : "";
      if (!idTarefa || !idEndereco) continue;
      porTarefa.set(idTarefa, idEndereco);
    }
    const parsed: [number, string][] = [...porTarefa];

    await db.execute("DELETE FROM tarefa_enderecos");
    const CHUNK = 50;
    let count = 0;
    for (let i = 0; i < parsed.length; i += CHUNK) {
      const chunk = parsed.slice(i, i + CHUNK);
      const ph = Array(chunk.length).fill("(?,?,?)").join(",");
      try {
        // OR REPLACE por segurança extra (dedup em memória já garante chunk
        // sem colisão interna, mas mantém idempotência se algo escapar).
        await db.execute(
          `INSERT OR REPLACE INTO tarefa_enderecos (id_tarefa,metabase_address_id,importado_em) VALUES ${ph}`,
          chunk.flatMap(([idTarefa, idEndereco]) => [idTarefa, idEndereco, now]),
        );
        count += chunk.length;
      } catch (e) {
        console.error("Falha ao inserir chunk de tarefa_enderecos", e);
      }
    }

    localStorage.setItem("tarefa_enderecos_last_sync", now);
    if (!silent) toast.success(`Vínculos tarefa→endereço sincronizados — ${count}`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar vínculos tarefa→endereço");
    return false;
  }
}

/**
 * Chapas cadastrados recentemente (MCM-97): sync curto e frequente (gate
 * diário) de uma Question filtrada por data de criação (ex.: últimos 15
 * dias). Não altera chapa_registry — grava em tabela própria (chapas_novos)
 * para não colidir com o DROP+recreate do cadastro geral (2x/semana).
 * O cadastro geral segue como fonte de verdade; este sync só ADIANTA a
 * aparição de gente recém-cadastrada no BID (o ciclo completo eventualmente
 * absorve o mesmo registro em chapa_registry).
 */
export async function sincronizarChapas15d(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseChapas15dCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Chapas Recentes em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();

    const seen = new Set<string>();
    const parsed: unknown[][] = [];
    for (const row of rows) {
      const k = Object.keys(row);
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const str = (key: string | undefined) => key ? String(row[key] ?? "").trim() || null : null;
      const dig = (key: string | undefined) => key ? String(row[key] ?? "").replace(/\D/g, "") || null : null;
      const nome = str(g(/^nome$/i));
      if (!nome) continue;
      const cpf = dig(g(/^cpf$/i));
      const telefone = dig(g(/telefone|celular|fone/i));
      const dedupKey = cpf || (telefone ? `tel:${telefone}` : `nome:${nome.toLowerCase().replace(/\s+/g, " ")}`);
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      parsed.push([
        uuid(), cpf, nome, telefone,
        str(g(/data.*cadastro/i)), str(g(/^cidade$/i)), str(g(/^uf$|^estado$/i)), now,
      ]);
    }

    // Sync curta e sempre em janela pequena (~15d) — DELETE+INSERT total é
    // seguro e simples aqui, ao contrário de chapa_registry (base inteira).
    await db.execute("DELETE FROM chapas_novos");
    const CHUNK = 30;
    let count = 0;
    const ROW_PH = "(?,?,?,?,?,?,?,?)";
    for (let i = 0; i < parsed.length; i += CHUNK) {
      const chunk = parsed.slice(i, i + CHUNK);
      const ph = Array(chunk.length).fill(ROW_PH).join(",");
      try {
        await db.execute(
          `INSERT INTO chapas_novos (id,cpf,nome,telefone,data_cadastro,cidade,estado,importado_em) VALUES ${ph}`,
          chunk.flat(),
        );
        count += chunk.length;
      } catch (e) {
        console.error("Falha ao inserir chunk de chapas recentes", e);
      }
    }

    localStorage.setItem("chapas_15d_last_sync", now);
    if (!silent) toast.success(`Chapas recentes sincronizados — ${count}`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar chapas recentes");
    return false;
  }
}

/** Chapas recentes: gate diário (última sync não foi hoje, fuso SP). */
export function devesSincronizarChapas15d(): boolean {
  const last = localStorage.getItem("chapas_15d_last_sync");
  if (!last) return true;
  return fmtSP(last, "yyyy-MM-dd") !== todayDateISO_SP();
}

/**
 * Leads regionais (MCM-100, question 983): pessoas que demonstraram
 * interesse mas nunca viraram usuário cadastrado ("Lead") ou já viraram
 * ("Usuário Criado") — mostrados no BID como categoria à parte, pro
 * analista contatar manualmente quem ainda não é chapa. A question não
 * tem filtro de data embutido (variáveis {{data_inicio}}/{{data_fim}} são
 * opcionais e o comando Rust não passa parâmetros) — filtra no cliente
 * por "últimos 365 dias" para não acumular a base inteira (~65k+ linhas,
 * cresce sem parar). Exclusão contra outras listas do BID (Disponíveis/
 * Bloqueados/Leads Saac) acontece na EXIBIÇÃO, não aqui — mesmo padrão de
 * basePhoneSet em sincronizarLeadsSaac.
 */
export async function sincronizarLeadsRegiao(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseLeadsRegiaoCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Leads Regionais em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();
    const umAnoAtras = Date.now() - 365 * 24 * 60 * 60 * 1000;

    const seen = new Set<string>();
    const parsed: unknown[][] = [];
    for (const row of rows) {
      const k = Object.keys(row);
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const str = (key: string | undefined) => key ? String(row[key] ?? "").trim() || null : null;
      const dig = (key: string | undefined) => key ? String(row[key] ?? "").replace(/\D/g, "") || null : null;
      const nome = str(g(/^nome$/i));
      if (!nome) continue;
      const dataCriacaoRaw = str(g(/data.*cria/i));
      const dataCriacaoMs = dataCriacaoRaw ? Date.parse(dataCriacaoRaw) : NaN;
      if (!Number.isNaN(dataCriacaoMs) && dataCriacaoMs < umAnoAtras) continue;
      const telefone = dig(g(/telefone/i));
      const dedupKey = telefone ? `tel:${telefone}` : `nome:${nome.toLowerCase().replace(/\s+/g, " ")}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      const categoriaRaw = str(g(/categoria/i)) ?? "";
      const categoria = /criado/i.test(categoriaRaw) ? "usuario_criado" : "lead";
      parsed.push([
        uuid(), nome, telefone, dig(g(/^cep$/i)), str(g(/^cidade$/i)), str(g(/^uf$|^estado$/i)),
        categoria, str(g(/status/i)), dataCriacaoRaw, now,
      ]);
    }

    await db.execute("DELETE FROM leads_regiao");
    const CHUNK = 90; // 10 colunas x 90 = 900 binds, dentro do limite de 999 do SQLite
    let count = 0;
    const ROW_PH = "(?,?,?,?,?,?,?,?,?,?)";
    for (let i = 0; i < parsed.length; i += CHUNK) {
      const chunk = parsed.slice(i, i + CHUNK);
      const ph = Array(chunk.length).fill(ROW_PH).join(",");
      try {
        await db.execute(
          `INSERT INTO leads_regiao (id,nome,telefone,cep,cidade,estado,categoria,status,data_criacao,importado_em) VALUES ${ph}`,
          chunk.flat(),
        );
        count += chunk.length;
      } catch (e) {
        console.error("Falha ao inserir chunk de leads regionais", e);
      }
    }

    localStorage.setItem("leads_regiao_last_sync", now);
    if (!silent) toast.success(`Leads regionais sincronizados — ${count} (últimos 365 dias)`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar leads regionais");
    return false;
  }
}

/** Leads regionais: gate semanal (âncora segunda 00h) — base grande, sync menos frequente. */
export function devesSincronizarLeadsRegiao(): boolean {
  const last = localStorage.getItem("leads_regiao_last_sync");
  if (!last) return true;
  const lastDate = new Date(last);
  const now = new Date();
  const dayOfWeek = now.getDay();
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const lastMonday = new Date(now);
  lastMonday.setDate(now.getDate() - daysSinceMonday);
  lastMonday.setHours(0, 0, 0, 0);
  return lastDate < lastMonday;
}

export async function sincronizarRegistro(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseRegistroCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Cadastro em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();

    // Ensure 'fonte' column exists (safe alter)
    try { await db.execute("ALTER TABLE chapa_registry ADD COLUMN fonte TEXT DEFAULT 'metabase'"); } catch { /* already exists */ }
    // Ensure index exists
    try { await db.execute("CREATE INDEX IF NOT EXISTS idx_registry_fonte ON chapa_registry(fonte)"); } catch { /* exists */ }

    await db.execute("DELETE FROM chapa_registry WHERE fonte IS NULL OR fonte = 'metabase'");

    // 1) Parse + dedup. cpf deixou de ser PRIMARY KEY (migração v16), mas duplicatas
    // ainda poluem o BID e inflam a base — dedup por cpf (ou nome quando sem cpf).
    //
    // Detecção de coluna: se a pergunta do Metabase tiver MAIS DE UMA coluna que
    // "pareça" telefone (ex.: "Telefone" + "Telefone Indicador"/"Telefone Recrutador"),
    // um regex único (`telefone|celular|fone`) pode pegar a coluna errada para a base
    // inteira — sintoma: nome de uma pessoa com telefone de outra. `pick()` tenta
    // padrões exatos primeiro e detecta ambiguidade para alertar o operador.
    let ambiguousPhoneCols: string[] | null = null;
    let ambiguousNameCols: string[] | null = null;
    const pick = (...patterns: RegExp[]) => {
      for (const pat of patterns) {
        const match = k0.find((c) => pat.test(c));
        if (match) return match;
      }
      return undefined;
    };
    let k0: string[] = [];
    const parsed: unknown[][] = [];
    const seen = new Set<string>();
    for (const row of rows) {
      const k = Object.keys(row);
      k0 = k;
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const str = (key: string | undefined) => key ? String(row[key] ?? "").trim() || null : null;
      const dig = (key: string | undefined) => key ? String(row[key] ?? "").replace(/\D/g, "") || null : null;
      const num = (key: string | undefined) => key ? parseInt(String(row[key] ?? "0")) || 0 : 0;
      // "Nome do Chapa" nunca pode cair para "Nome da Mãe" — mesmo como fallback.
      // A pergunta de Cadastro Geral tem as duas colunas; se "Nome do Chapa" vier
      // vazio/omitido nessa linha (APIs costumam omitir campos nulos do JSON), o
      // regex genérico /nome/i pegaria "Nome da Mãe" para aquela linha específica,
      // mantendo o telefone real do chapa — produz nome feminino (da mãe) com
      // telefone do próprio chapa (geralmente homem). Exclusão explícita evita isso.
      const nomeCol = k.find((c) => /^nome do chapa$/i.test(c))
        ?? k.find((c) => /^nome$/i.test(c))
        ?? k.find((c) => /nome/i.test(c) && !/m[ãa]e/i.test(c));
      const nome = str(nomeCol) ?? "";
      if (!nome) continue;
      const telCol = pick(/^telefone$/i, /^celular$/i, /^fone$/i, /telefone|celular|fone/i);
      if (ambiguousPhoneCols === null) {
        const allPhoneLike = Array.from(new Set(k.filter((c) => /telefone|celular|fone/i.test(c))));
        ambiguousPhoneCols = allPhoneLike.length > 1 ? allPhoneLike : [];
      }
      if (ambiguousNameCols === null) {
        // "Nome da Mãe" é um caso conhecido e tratado (excluído acima) — não conta
        // como ambiguidade a alertar. Só preocupa se houver OUTRA coluna "nome"
        // além de "Nome do Chapa"/"Nome" que não seja a mãe.
        const allNameLike = Array.from(new Set(k.filter((c) => /nome/i.test(c) && !/m[ãa]e/i.test(c))));
        ambiguousNameCols = allNameLike.length > 1 ? allNameLike : [];
      }
      const cpf = dig(pick(/^cpf$/i));
      const dedupKey = cpf || `nome:${nome.toLowerCase().replace(/\s+/g, " ")}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      parsed.push([
        cpf,
        nome,
        dig(telCol),
        str(g(/^cidade$/i)),
        str(g(/bairro/i)),
        str(g(/^estado$|^uf$/i)),
        str(g(/^rua$|^endere/i)),
        dig(g(/^cep$/i)),
        str(g(/^n[uú]mero$|^num$/i)),
        num(g(/tarefas|qtd/i)),
        str(g(/primeira/i)),
        str(g(/[uú]ltima/i)),
        str(g(/situa/i)),
        str(g(/bloqueio/i)),
        str(g(/motivo/i)),
        str(g(/^aso$/i)),
        now,
        "metabase",
      ]);
    }

    // Alerta visível (sem precisar de DevTools): se a pergunta do Metabase tem mais
    // de uma coluna candidata a telefone ou nome, o regex pode estar pegando a
    // coluna errada para a base inteira — sintoma relatado: nome de mulher com
    // telefone de homem. Mostra qual coluna foi de fato usada para conferência.
    if (ambiguousPhoneCols && ambiguousPhoneCols.length > 1) {
      toast.warning(
        `Cadastro: ${ambiguousPhoneCols.length} colunas parecem telefone (${ambiguousPhoneCols.join(", ")}). Usando "${ambiguousPhoneCols[0]}". Confira se está certo em Integrações.`,
        { duration: 15000 },
      );
    }
    if (ambiguousNameCols && ambiguousNameCols.length > 1) {
      toast.warning(
        `Cadastro: ${ambiguousNameCols.length} colunas parecem nome (${ambiguousNameCols.join(", ")}). Usando "${ambiguousNameCols[0]}". Confira se está certo em Integrações.`,
        { duration: 15000 },
      );
    }

    // 2) Insert resiliente por chunk: um chunk que falhe não derruba o sync inteiro
    // (antes o catch externo engolia tudo em silêncio).
    const CHUNK = 30;
    let count = 0;
    let failed = 0;
    const ROW_PH = "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
    for (let i = 0; i < parsed.length; i += CHUNK) {
      const chunk = parsed.slice(i, i + CHUNK);
      const ph = Array(chunk.length).fill(ROW_PH).join(",");
      const vals = chunk.flat();
      try {
        await db.execute(
          `INSERT INTO chapa_registry (cpf,nome,telefone,cidade,bairro,estado,rua,cep,numero,tarefas,data_primeira_tarefa,data_ultima_tarefa,situacao,bloqueio,motivo_bloqueio,aso,importado_em,fonte) VALUES ${ph}`,
          vals,
        );
        count += chunk.length;
      } catch (e) {
        failed += chunk.length;
        console.error("Falha ao inserir chunk de cadastro", e);
      }
    }

    localStorage.setItem("chapa_registry_imported_at", now);
    if (!silent) {
      if (failed > 0) toast.warning(`Cadastro: ${count} importados, ${failed} falharam`);
      else toast.success(`Cadastro sincronizado — ${count} chapas`);
    }
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar cadastro de chapas");
    return false;
  }
}

/**
 * Alterações de bloqueio DO DIA no cadastro geral (pedido do usuário) —
 * complementa sincronizarRegistro (DROP+recreate da base inteira, só 2x/
 * semana). Sem essa sync, alguém bloqueado hoje continua aparecendo como
 * "Disponível" no BID por até ~3-4 dias, até o próximo sync completo.
 *
 * Requer uma Question SEPARADA no Metabase (metabaseBloqueiosHojeCardId),
 * filtrada na ORIGEM pra só trazer quem teve o bloqueio alterado hoje — não
 * dá pra fazer isso "ao vivo" a partir do app: o único jeito de consultar o
 * Metabase daqui é `metabase_query_card(cardId)`, que executa uma Question
 * já salva e configurada lá, sem parâmetro de data nem SQL ad-hoc. A Question
 * em si (o filtro "só hoje") precisa existir no Metabase antes de ter um
 * card ID pra configurar aqui.
 *
 * Diferente de sincronizarRegistro: NÃO apaga nada. Faz UPDATE nos registros
 * já existentes em chapa_registry, casando por CPF **ou** telefone (qualquer
 * um bate) — telefone é o campo mais usado pra cruzar candidato no resto do
 * MCM (leo_cache, ocupação, dedup etc.), então serve de rede de segurança
 * quando o CPF vier em formato diferente ou ausente. Telefone comparado em
 * 3 variantes (dígitos crus, com/sem DDI 55) porque a formatação não é
 * garantida igual entre a origem do Metabase e o que já está salvo. Se nem
 * CPF nem telefone baterem (chapa muito recente, ainda não passou pelo sync
 * completo), a linha é ignorada aqui — chapas_novos/sincronizarChapas15d já
 * cobre "gente nova".
 */
export async function sincronizarBloqueiosHoje(silent = false): Promise<boolean> {
  const s = readSettings();
  const cardId = s.metabaseBloqueiosHojeCardId;
  if (!cardId) {
    if (!silent) toast.error("Configure o ID da pergunta de Bloqueios do Dia em Integrações");
    return false;
  }
  try {
    const status = await invoke<{ configured: boolean }>("metabase_status");
    if (!status.configured) {
      if (!silent) toast.error("Metabase não configurado em Integrações");
      return false;
    }
    const rows = await invoke<Record<string, unknown>[]>("metabase_query_card", { cardId });
    const db = await getDb();
    const now = new Date().toISOString();

    let updated = 0;
    for (const row of rows) {
      const k = Object.keys(row);
      const g = (pat: RegExp) => k.find((c) => pat.test(c));
      const str = (key: string | undefined) => key ? String(row[key] ?? "").trim() || null : null;
      const dig = (key: string | undefined) => key ? String(row[key] ?? "").replace(/\D/g, "") || null : null;
      const cpf = dig(g(/^cpf$/i));
      const telBruto = dig(g(/telefone|celular|fone|phone/i));
      if (!cpf && !telBruto) continue;
      // 3 variantes do mesmo telefone, pra bater com qualquer formatação
      // já salva (com DDI, sem DDI, ou exatamente como veio da origem).
      const telSemDDI = telBruto && telBruto.startsWith("55") && telBruto.length >= 12 ? telBruto.slice(2) : telBruto;
      const telComDDI = telBruto && !telBruto.startsWith("55") ? `55${telBruto}` : telBruto;
      const bloqueio = str(g(/bloqueio/i));
      const motivo = str(g(/motivo/i));
      const situacao = str(g(/situa/i));
      const res = await db.execute(
        `UPDATE chapa_registry SET bloqueio = ?, motivo_bloqueio = ?, situacao = COALESCE(?, situacao), importado_em = ?
         WHERE (fonte IS NULL OR fonte = 'metabase')
           AND (cpf = ? OR telefone = ? OR telefone = ? OR telefone = ?)`,
        [bloqueio, motivo, situacao, now, cpf, telBruto, telSemDDI, telComDDI],
      );
      if (res.rowsAffected) updated++;
    }

    localStorage.setItem("bloqueios_hoje_last_sync", now);
    if (!silent) toast.success(`Bloqueios do dia sincronizados — ${updated} atualizados`);
    return true;
  } catch {
    if (!silent) toast.error("Erro ao sincronizar bloqueios do dia");
    return false;
  }
}

export function devesSincronizarBloqueiosHoje(): boolean {
  const last = localStorage.getItem("bloqueios_hoje_last_sync");
  if (!last) return true;
  return fmtSP(last, "yyyy-MM-dd") !== todayDateISO_SP();
}

/**
 * Sincroniza apenas os Leads Saac (Captação via Lovable API) — leve e
 * independente do cadastro geral. Faz DELETE+INSERT só de fonte='leads_saac'.
 */
export async function sincronizarLeadsSaac(silent = false): Promise<boolean> {
  const s = readSettings();
  if (!s.saacApiUrl || !s.saacApiKey) {
    if (!silent) toast.error("Configure a URL e a chave da API Saac em Integrações");
    return false;
  }
  try {
    const db = await getDb();
    const now = new Date().toISOString();

    // Garante coluna/índice 'fonte' (mesmo padrão idempotente do cadastro)
    try { await db.execute("ALTER TABLE chapa_registry ADD COLUMN fonte TEXT DEFAULT 'metabase'"); } catch { /* já existe */ }
    try { await db.execute("CREATE INDEX IF NOT EXISTS idx_registry_fonte ON chapa_registry(fonte)"); } catch { /* já existe */ }

    const res = await fetch(s.saacApiUrl, { headers: { "x-api-key": s.saacApiKey } });
    if (!res.ok) {
      console.error("Saac API HTTP Error", res.status);
      if (!silent) toast.error(`Erro na API Saac (HTTP ${res.status})`);
      return false;
    }
    const leads = await res.json();
    if (!Array.isArray(leads)) {
      if (!silent) toast.error("Resposta inesperada da API Saac");
      return false;
    }

    // 1) Parse + dedup (por cpf, senão telefone, senão nome).
    // DELETE só depois do parse: se o loop lançar exceção os dados antigos ficam intactos.
    // Dedup usa "melhor status ganha" (não "primeiro ganha"): quando dois registros
    // compartilham o mesmo telefone, mantemos o de status mais avançado.
    // Isso evita que um lead feminino de status baixo sobreponha um chapa_ativado
    // masculino que aparece depois no payload com o mesmo número.
    const STATUS_PRIO: Record<string, number> = {
      chapa_ativado: 100, candidato_apto: 80, acolhimento: 40,
      novos: 30, triagem: 20, prazo_vencido: 5,
      cadastro_cancelado: 0, chapa_bloqueado: 0, reprovado_brk: 0,
    };
    const parsedL: unknown[][] = [];
    const seenL = new Map<string, { prio: number; idx: number }>();
    for (const row of leads) {
      const nomeLead = String(row.client_name || row.name || "").trim();
      if (!nomeLead) continue;

      const cpf = row.cpf ? String(row.cpf).replace(/\D/g, "") : null;
      const fone = row.phone ? String(row.phone).replace(/\D/g, "") : null;
      const dedupKey = cpf || (fone ? `tel:${fone}` : `nome:${nomeLead.toLowerCase().replace(/\s+/g, " ")}`);

      // Bloqueio baseado em dados concretos do payload — farol_status NÃO é
      // sinal de bloqueio: aparece "vermelho" em candidato_apto e chapa_ativado
      // (leads bons). Bloquear apenas por: status explicitamente negativo,
      // block_reason ou cancel_reason preenchidos.
      const statusRaw = row.status ? String(row.status).trim() : "triagem";
      const BLOCKED_STATUSES = ["cadastro_cancelado", "chapa_bloqueado", "reprovado_brk"];
      const blocked =
        BLOCKED_STATUSES.includes(statusRaw) ||
        !!row.block_reason ||
        !!row.cancel_reason
          ? "BLOQUEADO" : null;
      const motivo = row.cancel_reason || row.block_reason || (statusRaw === "reprovado_brk" ? "reprovado" : null);

      // chapa_ativado = já fez tarefas no sistema, mas o payload não traz contagem.
      // Marca tarefas=1 para que o scoring do BID coloque no tier "ativado" (prioridade máxima).
      const tarefas = statusRaw === "chapa_ativado" ? 1
        : parseInt(String(row.tasks_done ?? row.completed_tasks ?? row.tarefas ?? row.total_tarefas ?? 0)) || 0;

      const prio = STATUS_PRIO[statusRaw] ?? 10;
      const rowData: unknown[] = [
        cpf, nomeLead, fone,
        row.city ? String(row.city).trim() : null,
        null, // bairro
        row.state ? String(row.state).trim() : null,
        null, null, null, // rua, cep, numero
        tarefas, null, null,
        statusRaw, blocked, motivo, null, // aso
        now, "leads_saac",
      ];

      const existing = seenL.get(dedupKey);
      if (existing) {
        if (prio > existing.prio) {
          // Substituir pelo registro de status mais avançado
          parsedL[existing.idx] = rowData;
          seenL.set(dedupKey, { prio, idx: existing.idx });
        }
        // senão: manter o existente (prio igual ou superior)
      } else {
        seenL.set(dedupKey, { prio, idx: parsedL.length });
        parsedL.push(rowData);
      }
    }

    // 2) Delete → Insert resiliente por chunk (DELETE só agora: parsedL já está pronto,
    //    então uma exceção no loop acima não apaga dados existentes).
    await db.execute("DELETE FROM chapa_registry WHERE fonte = 'leads_saac'");
    let leadsCount = 0;
    let failedL = 0;
    const CHUNK_L = 30;
    const ROW_PH = "(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
    for (let i = 0; i < parsedL.length; i += CHUNK_L) {
      const chunk = parsedL.slice(i, i + CHUNK_L);
      const phL = Array(chunk.length).fill(ROW_PH).join(",");
      try {
        await db.execute(
          `INSERT INTO chapa_registry (cpf,nome,telefone,cidade,bairro,estado,rua,cep,numero,tarefas,data_primeira_tarefa,data_ultima_tarefa,situacao,bloqueio,motivo_bloqueio,aso,importado_em,fonte) VALUES ${phL}`,
          chunk.flat(),
        );
        leadsCount += chunk.length;
      } catch (e) {
        failedL += chunk.length;
        console.error("Falha ao inserir chunk de leads", e);
      }
    }

    localStorage.setItem("saac_last_sync", now);
    if (!silent) {
      if (failedL > 0) toast.warning(`Leads Saac: ${leadsCount} importados, ${failedL} falharam`);
      else toast.success(`Leads Saac importados: ${leadsCount}`);
    }
    return true;
  } catch (e) {
    console.error("Erro ao puxar Saac API", e);
    if (!silent) toast.error("Erro ao sincronizar Leads Saac");
    return false;
  }
}

export function devesSincronizarCarteira(): boolean {
  // trocou o card (ex.: 1291 → 1944 numa atualização): sincroniza já, sem esperar a próxima segunda
  const cardId = readSettings().metabaseCarteiraCardId;
  if (cardId && localStorage.getItem("carteira_sync_card") !== String(cardId)) return true;
  const last = localStorage.getItem("carteira_last_sync");
  if (!last) return true;
  // antes era semanal (segundas) e a operação mexe nas carteiras no meio da semana
  const passados = Date.now() - new Date(last).getTime();
  return !(passados >= 0 && passados < MINUTOS_ENTRE_SYNCS_DA_CARTEIRA * 60_000);
}

/**
 * Endereços: gate DIÁRIO (âncora hoje 00h) — antes era semanal (mesmo da
 * Carteira), mas isso deixava o cruzamento por ID em tarefa_enderecos (que
 * roda todo boot, janela de 30h) até 7 dias defasado em relação aos
 * endereços novos, já que endereços são criados continuamente na origem.
 * MCM-120 (confirmado): diagnóstico real mostrou 15/34 IDs recentes sem match porque o
 * cliente_book só tinha sido resincronizado na segunda anterior.
 */
export function devesSincronizarEnderecos(): boolean {
  const last = localStorage.getItem("enderecos_last_sync");
  if (!last) return true;
  const lastDate = new Date(last);
  const now = new Date();
  const hoje00h = new Date(now);
  hoje00h.setHours(0, 0, 0, 0);
  return lastDate < hoje00h;
}

/**
 * Cadastro geral: devido 2x por semana — âncoras segunda (1) e quinta (4) à 00h.
 * Devido se a última sync foi antes da âncora mais recente <= agora.
 */
export function devesSincronizarRegistro(): boolean {
  const last = localStorage.getItem("chapa_registry_imported_at");
  if (!last) return true;
  const lastDate = new Date(last);
  const now = new Date();
  const dow = now.getDay(); // 0=dom..6=sáb
  // dias desde a âncora mais recente (seg=1 ou qui=4)
  const anchorDays = [1, 4];
  let minDiff = Infinity;
  for (const a of anchorDays) {
    let diff = dow - a;
    if (diff < 0) diff += 7;
    minDiff = Math.min(minDiff, diff);
  }
  const lastAnchor = new Date(now);
  lastAnchor.setDate(now.getDate() - minDiff);
  lastAnchor.setHours(0, 0, 0, 0);
  return lastDate < lastAnchor;
}
