import { beforeEach, describe, expect, it, vi } from "vitest";
import { conversasComMensagemNova, EVENTO_CONVERSA_VISTA, lerVistas, marcarConversaVista } from "./conversasVistas";
import { parseUnreadChat, type UmblerUnreadChat } from "./umbler";

const MIN = 60_000;
const T0 = Date.parse("2026-12-11T10:00:00Z");
const chat = (tel: string | null, ultima: number | null, extra: Partial<UmblerUnreadChat> = {}): UmblerUnreadChat => ({
  chatId: tel ? `chat-${tel.slice(-4)}` : "grupo-1",
  phoneNumber: tel,
  totalUnread: 2,
  ultimaDoContatoMs: ultima,
  ultimaEhDoContato: true,
  ...extra,
});

beforeEach(() => localStorage.clear());

describe("conversasComMensagemNova — o pontinho", () => {
  it("acende para quem tem não lidas e o analista ainda não abriu", () => {
    const r = conversasComMensagemNova([chat("+55 19 99999-0001", T0)], {});
    expect([...r.phones]).toEqual(["19999990001"]);
    expect([...r.chatIds]).toEqual(["chat-0001"]);
  });

  it("apaga depois que o analista abre a conversa no MCM", () => {
    marcarConversaVista({ telefone: "(19) 99999-0001" }, T0 + MIN);
    expect(conversasComMensagemNova([chat("5519999990001", T0)]).phones.size).toBe(0);
  });

  it("volta a acender quando o chapa escreve de novo depois de aberta", () => {
    marcarConversaVista({ telefone: "(19) 99999-0001" }, T0 + MIN);
    expect([...conversasComMensagemNova([chat("5519999990001", T0 + 5 * MIN)]).phones]).toEqual(["19999990001"]);
  });

  it("sem não lidas na Umbler não acende", () => {
    expect(conversasComMensagemNova([chat("5519999990001", T0, { totalUnread: 0 })], {}).phones.size).toBe(0);
  });

  it("grupo do cliente: apaga pelo id do chat", () => {
    marcarConversaVista({ chatId: "grupo-1" }, T0 + MIN);
    expect(conversasComMensagemNova([chat(null, T0)]).chatIds.size).toBe(0);
    expect([...conversasComMensagemNova([chat(null, T0 + 2 * MIN)]).chatIds]).toEqual(["grupo-1"]);
  });

  it("abrir um chapa não apaga o pontinho de outro", () => {
    marcarConversaVista({ telefone: "(19) 99999-0001" }, T0 + MIN);
    expect([...conversasComMensagemNova([chat("5519999990001", T0), chat("5519888880002", T0)]).phones]).toEqual(["19888880002"]);
  });

  it("mensagem nossa (bot, FUP, analista) por último não acende, mesmo com não lidas na Umbler", () => {
    const r = conversasComMensagemNova([chat("5519999990001", T0, { totalUnread: 5, ultimaEhDoContato: false })], {});
    expect(r.phones.size).toBe(0);
    expect(r.chatIds.size).toBe(0);
  });

  it("o chapa responde depois da nossa: acende", () => {
    expect([...conversasComMensagemNova([chat("5519999990001", T0, { ultimaEhDoContato: true })], {}).phones]).toEqual(["19999990001"]);
  });

  it("Umbler sem a origem da última mensagem: segue acendendo pelas não lidas", () => {
    expect(conversasComMensagemNova([chat("5519999990001", T0, { ultimaEhDoContato: null })], {}).phones.size).toBe(1);
  });
});

describe("marcarConversaVista", () => {
  it("avisa o watcher para atualizar na hora", () => {
    const ouvinte = vi.fn();
    window.addEventListener(EVENTO_CONVERSA_VISTA, ouvinte);
    marcarConversaVista({ telefone: "(19) 99999-0001" });
    window.removeEventListener(EVENTO_CONVERSA_VISTA, ouvinte);
    expect(ouvinte).toHaveBeenCalledTimes(1);
  });

  it("sem telefone nem chat não grava nada", () => {
    marcarConversaVista({ telefone: null, chatId: null });
    expect(lerVistas()).toEqual({});
  });

  it("esquece o que foi aberto há mais de 7 dias", () => {
    marcarConversaVista({ telefone: "(19) 99999-0001" }, T0);
    marcarConversaVista({ telefone: "(19) 98888-0002" }, T0 + 8 * 24 * 60 * MIN);
    expect(Object.keys(lerVistas())).toEqual(["tel:19988880002"]);
  });
});

describe("parseUnreadChat — hora da última mensagem do contato", () => {
  it("usa contact.lastActiveUTC", () => {
    const c = parseUnreadChat({ id: "c1", totalUnread: 3, contact: { phoneNumber: "+5519999990001", lastActiveUTC: "2026-12-11T10:15:00Z" }, lastMessage: { source: "Bot", eventAtUTC: "2026-12-11T10:15:04Z" } });
    expect(c).toEqual({ chatId: "c1", phoneNumber: "+5519999990001", totalUnread: 3, ultimaDoContatoMs: Date.parse("2026-12-11T10:15:00Z"), ultimaEhDoContato: false });
  });

  it("sem lastActiveUTC: usa a última mensagem se ela for do contato", () => {
    const c = parseUnreadChat({ id: "c1", totalUnread: 1, contact: {}, lastMessage: { source: "Contact", eventAtUTC: "2026-12-11T09:00:00Z" } });
    expect(c.ultimaDoContatoMs).toBe(Date.parse("2026-12-11T09:00:00Z"));
    expect(c.ultimaEhDoContato).toBe(true);
  });

  it("última mensagem nossa (Member/External) ou sem origem", () => {
    expect(parseUnreadChat({ id: "c1", totalUnread: 1, lastMessage: { source: "Member" } }).ultimaEhDoContato).toBe(false);
    expect(parseUnreadChat({ id: "c1", totalUnread: 1, lastMessage: { source: "External" } }).ultimaEhDoContato).toBe(false);
    expect(parseUnreadChat({ id: "c1", totalUnread: 1 }).ultimaEhDoContato).toBe(null);
  });
});
