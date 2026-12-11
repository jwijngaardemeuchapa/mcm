import { last11Digits, type UmblerUnreadChat } from "./umbler";

/**
 * Pontinho de "mensagem nova" (pedido do usuário, 11/12/2026: no lugar da prévia da mensagem, só um sinal
 * discreto ao lado do nome do chapa e nos cards). A Umbler diz quem tem mensagem não lida (`totalUnread`),
 * mas abrir a conversa NO MCM não marca como lida lá. Então guardamos aqui, por computador, quando o analista
 * abriu cada conversa: o pontinho apaga ao abrir e volta a acender quando o chapa escreve de novo.
 * Só conta mensagem DO CHAPA: se a última da conversa é nossa (bot, FUP, analista), não acende (11/12/2026).
 */

const CHAVE = "mcm.conversasVistas";
const VALIDADE_MS = 7 * 24 * 3_600_000;
export const EVENTO_CONVERSA_VISTA = "conversa:vista";

type Vistas = Record<string, number>; // "tel:<11 dígitos>" ou "chat:<id>" → quando foi aberta (ms)

const chaveTel = (tel: string) => `tel:${last11Digits(tel)}`;
const chaveChat = (id: string) => `chat:${id}`;

export function lerVistas(): Vistas {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
    return v && typeof v === "object" ? (v as Vistas) : {};
  } catch {
    return {};
  }
}

/** O analista está vendo a conversa: apaga o pontinho dela (até o contato escrever de novo). */
export function marcarConversaVista(alvo: { telefone?: string | null; chatId?: string | null }, agora: number = Date.now()): void {
  const chaves: string[] = [];
  if (alvo.telefone && last11Digits(alvo.telefone).length > 0) chaves.push(chaveTel(alvo.telefone));
  if (alvo.chatId) chaves.push(chaveChat(alvo.chatId));
  if (chaves.length === 0) return;
  const vistas = lerVistas();
  for (const [k, quando] of Object.entries(vistas)) if (agora - quando > VALIDADE_MS) delete vistas[k];
  for (const k of chaves) vistas[k] = agora;
  try {
    localStorage.setItem(CHAVE, JSON.stringify(vistas));
  } catch {
    /* sem espaço: o pontinho só não apaga antes da Umbler marcar como lida */
  }
  window.dispatchEvent(new CustomEvent(EVENTO_CONVERSA_VISTA));
}

/** Das conversas com não lidas na Umbler, quais ainda têm mensagem que o analista não abriu no MCM. */
export function conversasComMensagemNova(chats: UmblerUnreadChat[], vistas: Vistas = lerVistas()): { phones: Set<string>; chatIds: Set<string> } {
  const phones = new Set<string>();
  const chatIds = new Set<string>();
  for (const c of chats) {
    if (c.totalUnread <= 0) continue;
    if (c.ultimaEhDoContato === false) continue; // a última é nossa (bot, FUP, analista): nada novo do chapa
    const tel = c.phoneNumber ? last11Digits(c.phoneNumber) : "";
    const vista = Math.max(tel ? vistas[`tel:${tel}`] ?? 0 : 0, c.chatId ? vistas[chaveChat(c.chatId)] ?? 0 : 0);
    if (vista > 0 && (c.ultimaDoContatoMs === null || vista >= c.ultimaDoContatoMs)) continue;
    if (tel) phones.add(tel);
    if (c.chatId) chatIds.add(c.chatId);
  }
  return { phones, chatIds };
}
