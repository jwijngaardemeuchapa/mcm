export type PortariaRule = {
  id: string;
  empresa: string;
  horasAntes: number;
};

export type UmblerSettings = {
  bearerToken: string;
  fromPhone: string;
  organizationId: string;
  templateId: string;
  cancelTemplateId: string;
  taskCancelTemplateId: string;
  captacaoTemplateId: string;
  fupBotId: string;
  fupBotTriggerName: string;
  fupBotD1Id: string;
  fupBotD1TriggerName: string;
  // PréFUP (D1) deixou de usar chatbot (start-bot) e passou a usar template
  // direto, igual ao FUP D0 — só troca o template usado. Variáveis do
  // template: [empresa, horário] (fmtTaskDateParam), nessa ordem.
  fupD1TemplateId: string;
  bidBotId: string;
  bidBotTriggerName: string;
  bidBotD1Id: string;
  bidBotD1TriggerName: string;
  webhookPort: number;
  // Canal usado pros grupos de WhatsApp com cliente — diferente do fromPhone
  // (usado só pros chapas). Descoberto direto com o usuário, não documentado
  // na Umbler — serve pra distinguir grupo de cliente vs. chat de chapa ao
  // buscar por telefone (MCM-137 fase 2).
  groupChannelPhone: string;
};

export type MensagemAutomatica = {
  id: string;
  nome: string;
  texto: string;
  // Empresas (nomes da Carteira) que recebem ESTA mensagem no lugar da padrão.
  // Vazio = não é específica de ninguém (só vale se for a ativa).
  empresas: string[];
};

// Mensagem enviada ao chapa logo depois que ele é dado como confirmado
// (ver lib/mensagemPosConfirmacao.ts). A mensagem ATIVA é a padrão (vale pra
// toda empresa sem mensagem própria); uma mensagem com `empresas` preenchidas
// vale só pra essas empresas. Os gatilhos dizem DE QUAL tipo de confirmação
// ela sai.
export type MensagemPosConfirmacaoSettings = {
  ativo: boolean;
  gatilhos: { prefup: boolean; fup: boolean; manual: boolean };
  mensagens: MensagemAutomatica[];
  mensagemAtivaId: string | null;
};

export type SonsSettings = {
  intro: boolean;        // áudio do vídeo de abertura
  alertas: boolean;      // bipe de chapa sem confirmação
  confirmacoes: boolean; // chime ao validar/concluir tarefa
  turno: boolean;        // som ao copiar troca de turno
};

// Alarme de chapas pendentes (ver lib/alarmeChapas.ts). O painel liga/desliga em `approachingAlertEnabled`.
export type AlarmeSettings = {
  som: boolean;            // bipes (1, 2 ou 3 conforme a urgência) quando uma chapa entra numa ação que pede o analista
  notificacao: boolean;    // notificação do Windows no mesmo momento
  limiteFupMin: number;    // sem resposta ao FUP por tanto tempo → recomenda remover
  limitePrefupMin: number; // idem pro PréFUP
  horizonteHoras: number;  // só olha tarefas que começam daqui a tanto tempo ou menos
};

export type AppSettings = {
  fillRateWarningThreshold: number;
  defaultDashboardView: "detailed" | "panorama" | "timeline";
  approachingAlertEnabled: boolean;
  soundAlertEnabled: boolean; // sem uso (o bipe do alarme é `alarme.som`); fica no tipo pra não quebrar o que já foi salvo
  alarme: AlarmeSettings;
  sons: SonsSettings;
  portariaRules: PortariaRule[];
  priorityPanelEnabled: boolean;
  priorityPanelHideMonitorar: boolean;
  agendaSortBy: "prazo" | "importancia";
  umblerSettings: UmblerSettings;
  operadorNome: string;
  umblerNoResponseMinutes: number;
  fupElapsedAlertMinutes: number;
  customMsgTemplates: string[];
  fupAgendarMinAntes: number;
  // FUP automático (individual, com 60 s pra cancelar) pra chapa que aparece numa tarefa depois de um sync
  // e nunca tinha estado nela — ver lib/chapasNovos.ts e lib/fupNovosChapas.ts. Desligado por padrão.
  fupAutoNovosChapas: boolean;
  firestoreEnabled: boolean;
  carteiraGruposAtivos: string[];
  metabaseTarefasCardId?: number;
  metabaseTarefas30hCardId?: number;
  metabaseCarteiraCardId?: number;
  metabaseEnderecosCardId?: number;
  metabaseTarefaEnderecosCardId?: number;
  metabaseChapas15dCardId?: number;
  metabaseLeadsRegiaoCardId?: number;
  metabaseRegistroCardId: number;
  // Question separada, filtrada por alterações do dia (não a base inteira) —
  // pega bloqueio/desbloqueio no mesmo dia, sem esperar o próximo sync 2x/
  // semana do cadastro geral completo. Ver sincronizarBloqueiosHoje.
  metabaseBloqueiosHojeCardId: number;
  // Question dedicada de CPF dos chapas (id_chapa, cpf, telefone_norm...) —
  // alimenta a resolução de CPF quando a Question de tarefas vem sem ele.
  // Ver src/lib/cpfResolver.ts.
  metabaseCpfCardId: number;
  autoCancelFupEnabled: boolean;
  autoCancelFupMinutes: number;
  fupAutoDispatchBloqueioHoras: number;
  mensagemPosConfirmacao: MensagemPosConfirmacaoSettings;
  saacApiUrl?: string;
  saacApiKey?: string;
};

export const MENSAGEM_ORIENTACOES_PADRAO = [
  "⚠️ IMPORTANTE!",
  "✔️ Vá com:",
  "",
  "* Calça comprida jeans",
  "* Blusa de manga ou camiseta",
  "* 🚫 Proibido camiseta de time e regata",
  "* Sapato de segurança (bota)",
  "* Documento com foto",
  "* Marmita/alimentação",
  "",
  "📱 Não se esqueça de atualizar as etapas no app:",
  "➡️ Quando estiver a caminho do local",
  "➡️ Quando chegar ao local",
].join("\n");

const STORAGE_KEY = "fup_settings";

export const SETTING_DEFAULTS: AppSettings = {
  fillRateWarningThreshold: 95,
  defaultDashboardView: "detailed",
  approachingAlertEnabled: true,
  soundAlertEnabled: false,
  alarme: { som: true, notificacao: true, limiteFupMin: 25, limitePrefupMin: 60, horizonteHoras: 30 },
  sons: { intro: true, alertas: false, confirmacoes: true, turno: true },
  portariaRules: [],
  priorityPanelEnabled: true,
  priorityPanelHideMonitorar: false,
  agendaSortBy: "prazo",
  umblerSettings: { bearerToken: "", fromPhone: "+5519997435351", organizationId: "Z6tcYuFXi6pOKFCf", templateId: "", cancelTemplateId: "aN0wfU8RFjQx8lKo", taskCancelTemplateId: "aJOP1sA_R8oNdffY", captacaoTemplateId: "amijY_1q6IzzA09Q", fupBotId: "", fupBotTriggerName: "", fupBotD1Id: "", fupBotD1TriggerName: "", fupD1TemplateId: "aixkbF8X47lF-5Rt", bidBotId: "", bidBotTriggerName: "", bidBotD1Id: "", bidBotD1TriggerName: "", webhookPort: 9988, groupChannelPhone: "+5511993730781" },
  operadorNome: "",
  umblerNoResponseMinutes: 30,
  fupElapsedAlertMinutes: 30,
  customMsgTemplates: [
    "Já chegou ao local da tarefa?",
    "Obrigado pela confirmação, qualquer problema me avise aqui",
  ],
  fupAgendarMinAntes: 0,
  fupAutoNovosChapas: false,
  firestoreEnabled: true,
  carteiraGruposAtivos: [],
  metabaseTarefasCardId: 1290,
  metabaseTarefas30hCardId: 1289,
  metabaseCarteiraCardId: 1944,
  metabaseEnderecosCardId: 1420,
  metabaseTarefaEnderecosCardId: 1430,
  metabaseChapas15dCardId: 1425,
  metabaseLeadsRegiaoCardId: 983,
  metabaseRegistroCardId: 1296,
  metabaseBloqueiosHojeCardId: 1558,
  metabaseCpfCardId: 1725,
  autoCancelFupEnabled: false,
  autoCancelFupMinutes: 60,
  fupAutoDispatchBloqueioHoras: 4,
  mensagemPosConfirmacao: {
    ativo: false,
    gatilhos: { prefup: true, fup: true, manual: false },
    mensagens: [
      { id: "orientacoes-pre-tarefa", nome: "Orientações pré-tarefa", texto: MENSAGEM_ORIENTACOES_PADRAO, empresas: [] },
    ],
    mensagemAtivaId: "orientacoes-pre-tarefa",
  },
};

export function readSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...SETTING_DEFAULTS };
    const parsed = JSON.parse(raw);
    // Carteira passou a vir do card 1944 (o 1291, do Fill Rate, só trazia quem tinha tarefa no ano e não
    // conhecia as carteiras novas). Quem salvou configurações tem o 1291 gravado: troca e grava.
    if (parsed.metabaseCarteiraCardId === 1291) {
      parsed.metabaseCarteiraCardId = 1944;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed)); } catch { /* noop */ }
    }
    return {
      ...SETTING_DEFAULTS,
      ...parsed,
      sons: {
        ...SETTING_DEFAULTS.sons,
        ...(parsed.sons ?? {}),
      },
      alarme: { ...SETTING_DEFAULTS.alarme, ...(parsed.alarme ?? {}) },
      mensagemPosConfirmacao: {
        ...SETTING_DEFAULTS.mensagemPosConfirmacao,
        ...(parsed.mensagemPosConfirmacao ?? {}),
        gatilhos: {
          ...SETTING_DEFAULTS.mensagemPosConfirmacao.gatilhos,
          ...(parsed.mensagemPosConfirmacao?.gatilhos ?? {}),
        },
        // Mensagens salvas antes de existir "empresas" não têm o campo.
        mensagens: (parsed.mensagemPosConfirmacao?.mensagens ?? SETTING_DEFAULTS.mensagemPosConfirmacao.mensagens).map(
          (m: MensagemAutomatica) => ({ ...m, empresas: Array.isArray(m.empresas) ? m.empresas : [] }),
        ),
      },
      umblerSettings: (() => {
        const merged = { ...SETTING_DEFAULTS.umblerSettings, ...(parsed.umblerSettings ?? {}) };
        const d = SETTING_DEFAULTS.umblerSettings;
        // ID antigo do template de Captação (404 "channel mismatch" — sempre
        // errado, nunca funcionou). Como o campo já pode ter sido persistido
        // no localStorage por qualquer edição anterior em Integrações, só
        // trocar o valor em SETTING_DEFAULTS não basta (merge abaixo prioriza
        // o valor salvo) — corrige explicitamente esse valor legado uma vez.
        const ID_CAPTACAO_ANTIGO = "agd7fmoTaSCc75vA";
        const captacaoTemplateId = (!merged.captacaoTemplateId || merged.captacaoTemplateId === ID_CAPTACAO_ANTIGO)
          ? d.captacaoTemplateId
          : merged.captacaoTemplateId;
        // fromPhone antigo tinha um "0" espúrio (+55109997435351 em vez de
        // +5519997435351) — número nunca funcionou de verdade. Mesma lógica
        // de correção de valor legado do captacaoTemplateId acima.
        const FROM_PHONE_ANTIGO = "+55109997435351";
        const fromPhone = (!merged.fromPhone || merged.fromPhone === FROM_PHONE_ANTIGO)
          ? d.fromPhone
          : merged.fromPhone;
        return {
          ...merged,
          fromPhone,
          organizationId: merged.organizationId || d.organizationId,
          cancelTemplateId: merged.cancelTemplateId || d.cancelTemplateId,
          taskCancelTemplateId: merged.taskCancelTemplateId || d.taskCancelTemplateId,
          captacaoTemplateId,
          fupD1TemplateId: merged.fupD1TemplateId || d.fupD1TemplateId,
        };
      })(),
    };
  } catch {
    return { ...SETTING_DEFAULTS };
  }
}

export function writeSettings(patch: Partial<AppSettings>): AppSettings {
  const current = readSettings();
  const next = { ...current, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
}

// Transferir configuração entre instalações (ex.: beta herdar tudo que já
// foi configurado na produção) — cada instalação do Tauri tem seu próprio
// localStorage isolado (identifier diferente = perfil separado do
// WebView2), então não existe outro jeito de levar isso de uma pra outra
// sem passar pelo próprio app. Exporta via readSettings() (já normalizado/
// com defaults aplicados), não o localStorage cru, pra nunca copiar um
// valor legado quebrado que o merge de leitura corrigiria.
export function exportSettingsJson(): string {
  return JSON.stringify(readSettings());
}

export function importSettingsJson(json: string): void {
  const parsed = JSON.parse(json);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Formato inválido — não parece uma configuração do MCM.");
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
}
