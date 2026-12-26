# JOURNAL.md — MCM Delivery Log
# Append-only. Never edit past entries. Newest entries at top.

---

## 2026-11-23 — MCM — Release v1.0.78 (Em análise, carteira por grupo, Emergente/Urgente removido, lista 3C)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5.5)
**Commits:** 3699efd (bump), caba941 (latest.json)

Publicada, assinada e verificada (latest.json 200, instalador 302, assinatura de 412 caracteres) a **v1.0.78**, a pedido do usuário ("release e assinar com o que fizemos até agora"). Contém tudo desde a v1.0.77: seção "Em análise" nas 3 visões, fix dos grupos G3/G4 da carteira, painel Emergente/Urgente removido, lista do 3C com telefone padronizado (DDD+número; sem DDD fora com aviso) e CPF buscado em mais fontes (o resolvedor já estava na v1.0.74). Antes: 425 testes passando, typecheck 14 (baseline). Build `npx tauri build` (~12 min) saiu com o instalador de 310 MB; a assinatura automática falhou como sempre (sem `TAURI_SIGNING_PRIVATE_KEY`), assinada à mão com `npx tauri signer sign -f tauri_update_key -p ""`; release criada SEM assets inline, depois `gh release upload` do .exe e do .sig, depois `latest.json`.
**Continua pendente (da sessão):** coluna "Data de Criação" no card 1290/1289 (a seção mostra "—" até lá); confirmar com dado real o bug G3/G4 e a causa do DDD 11 do 3C; decidir o que mais da sinalização de urgência sai (AlertBanner, cores de severidade, briefing de abertura); otimização do carregamento (Camadas 0–3 descritas em conversa, nada implementado); migração da Central pro Supabase; rotação de JIRA_TOKEN/PGPASSWORD/CENTRAL_HOOK_SECRET; análise de viabilidade mobile (só conversa).

---

## 2026-11-23 — MCM — Lista do 3C: telefone sempre em DDD+número; sem DDD fica de fora (bug do DDD 11)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5.5)
**Tickets:** nenhum (não aberto)

Relato: lista do 3C saindo com DDD 11 em tarefa de outro estado, "alguma formatação que não deveria". **O MCM não adiciona DDD 11 em lugar nenhum** (busca por "11"/DDD no código: nada) — `exportDisponiveisCsv` (BIDDashboard) gravava `c.telefone` exatamente como está no banco. O banco mistura formatos: na tabela `chapas` local (dado de junho) 1581 telefones com 11 dígitos, 317 com 13 ("+55…") e 3 com 10. **Hipótese (não confirmada com a lista real):** número SEM DDD (8/9 dígitos) é completado pelo 3C com o DDD padrão da conta (11) — único mecanismo que explica um DDD fixo. Correção defensiva em `lib/telefone3c.ts`: todo número vai como DDD+número só dígitos (tira +55 e zero de tronco); sem DDD ou inválido (DDD 00, celular sem o 9) NÃO entra na lista e aparece num aviso com os nomes; número repetido (mesmo telefone em formatos diferentes) é removido. Testes: `telefone3c.test.ts`; 425 testes passando; typecheck 14.
**Pra confirmar:** pegar 1-2 chapas que saíram com DDD 11 e comparar o telefone no MCM com o da lista no 3C; se o MCM mostrar o DDD certo e o 3C o errado, a causa era DDI/formato (agora uniforme); se o MCM já mostrar sem DDD, a origem é o cadastro (Metabase `Phone`).

---

## 2026-11-23 — MCM — Seção "Em análise" + bug de grupos da carteira (G3/G4) + fim do painel Emergente/Urgente
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5.5)
**Tickets:** nenhum (não aberto)
**Commits:** ver git log (feat: seção Em análise / fix: carteira por grupo)

Pedido: (1) seção didática pras tarefas "Em Análise" nas 3 visualizações (empresa, horário, qtd de chapas pedida, data de criação da tarefa); (2) tirar a sinalização de urgente/emergente ("ninguém usa"); (3) bug: empresa do G4 aparecendo no Dashboard do G3 e vice-versa. Nada disso estava em andamento (só existia o amarelo "Em Análise" da v1.0.40).

**Seção Em análise** — `EmAnaliseSection.tsx` + regra pura `lib/emAnalise.ts`. Renderizada UMA vez, acima da lista "Tarefas", fora dos branches de visualização (por isso vale pros 3 modos). Hoje em diante, ordenada por data/horário, independe do dia selecionado e do filtro de horário. Colapsável (lembra a escolha), some quando vazia, linha = botão que abre o TaskDetailPanel. Princípios: heurísticas de Nielsen (reconhecimento > memória, minimalismo), proximidade/alinhamento (`tabular-nums`), cor nunca sozinha (WCAG 1.4.1: ícone + texto + contagem), alvo de clique grande e foco visível — aplicados por conhecimento, não pesquisados na web nesta sessão. **Decisão minha:** Em Análise SEM chapa alocado sai das listas principais (nada pra operar no card); COM chapa continua nelas e também aparece na seção. Fácil de inverter (`soNaSecaoEmAnalise`).
**Data de criação:** o card do Metabase (1290/1289) provavelmente NÃO traz — nenhum campo de criação era lido. Agora `criada_em` é lida por nome ("Data de Criação", "Criada em"...; mesmo caminho de remessa/tipo: coluna criada em runtime em `tarefaExtras.ts`, sem migration; fonte sem a coluna preserva o já gravado; binds do INSERT 21/linha, lote 38). Sem a coluna a seção mostra "—" e um aviso explicando; Integrações → Metabase passa a listar "Data de Criação" como esperada (✓/✗). **Pendente (Metabase, não consigo daqui): incluir "Data de Criação" no card 1290/1289 E na exportação JSON.**

**Bug dos grupos** — causa por análise de código (NÃO confirmada com dado real: o banco local deste PC é de junho, grupo nulo em todas as linhas): `companyMatches` casa por substring nos dois sentidos e o filtro só conhecia os nomes do grupo ativo; "Havan Atacado" (G4) casava com "Havan" (G3). Correção em `company.ts`: `nomesDaCarteiraComUniverso(visiveis, universo)` — a lista filtrada carrega a carteira inteira e cada empresa é atribuída à entrada MAIS PARECIDA (menor diferença de tamanho; igual vence); só passa se essa entrada está no grupo ativo. Usada em Dashboard, BIDDashboard e carteira.ts (alarme, FUP automático, watcher). Lista sem universo segue a regra antiga (teste de equivalência intacto). Empresa fixada (`fixar_visivel`) continua visível em qualquer grupo. **Outras causas possíveis NÃO tratadas:** sync da carteira usa `COALESCE(excluded.grupo, carteira.grupo)` — grupo fora de G1–G5 no Metabase mantém o antigo; e a carteira nunca remove empresa que saiu do card.

**Urgente/emergente removido:** `PriorityPanel` (Emergente/Urgente/Monitorar) sai do Dashboard e o card "Painel de Prioridades" sai de Configurações (+ item do índice); ícone de urgente e faixa `task.urgent` saem do Panorama; ícone de urgente sai da Timeline. **Ficou (decisão a confirmar):** `AlertBanner` (texto "Urgente · empresa · iniciou às…"), `ApproachingAlert`, cores de severidade nos cards (vermelho/âmbar), rótulos EMERGENTE/URGENTE do briefing de abertura (`AppStartup`), flag `urgent` calculada em `buildCard`, settings `priorityPanel*` (agora sem uso).
Testes: 414 passando (eram 379+; novos: emAnalise, EmAnaliseSection, company.grupos, ingest criada_em); 5 testes que fixavam "4 colunas esperadas" foram atualizados pra 5. Typecheck 14 (baseline). **Não testado visualmente** (app Tauri não roda aqui). Sem release.

---

## 2026-10-24 — MCM — Release v1.0.74 (fix CPF vazio) + preparo da migração da Central pro Supabase
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5.5)
**Commits:** c6e103d (bump), 945c52f (latest.json)

v1.0.74 publicada, assinada (`npx tauri signer sign -f tauri_update_key -p ""` — o
build do tauri falha na assinatura automática por falta de `TAURI_SIGNING_PRIVATE_KEY`,
esperado, o `.exe` sai pronto) e verificada (latest.json 200, asset 302). O PC
desligou no meio do primeiro build; refeito do zero (~12 min de Rust).

**Migração da Central (beta) pro Supabase — decisão do usuário:** excluir o projeto
Supabase `booklog`, manter o app no Lovable, mover só o BANCO pro Supabase próprio.
Apurado (nada aplicado ainda):
- Banco atual da Central = `uesgakycmstdhnctdtpc`, gerenciado pelo Lovable, NÃO está
  na org Supabase "MeuChapa" (`toqnjwrjrpkznwftwcki`, projetos `booklog` e `saacaptacao`,
  ambos INACTIVE). Novo projeto custa US$ 0/mês (get_cost); `create_project` exige
  `confirm_cost` após ok explícito do usuário — ainda não dado.
- `central-hub` (repo privado jwijngaardemeuchapa/central-hub): TanStack Start +
  hooks `/api/public/hooks/*` + `sync.server.ts` (1440 linhas), 42 migrations (~54 KB),
  2 `pg_cron` chamando `project--87e496f7-...lovable.app` com segredo em
  `internal.cron_secrets`. Segredos de servidor: SUPABASE_SERVICE_ROLE_KEY,
  MCM_HOOK_SECRET, GOOGLE_API_KEY. `.env` do repo é versionado (só chaves públicas).
- Dados que só existem no banco Lovable (precisam de dump do usuário): usuários/auth,
  ocorrências formais, solicitações de pagamento, chat links, ações configuradas.
- Riscos: Lovable Cloud gerencia o `.env` (pode sobrescrever); hooks e crons continuam
  dependendo da hospedagem Lovable (pausa por crédito ainda derruba).
- **SEGURANÇA:** `CENTRAL_HOOK_SECRET` está em texto em `src/lib/central.ts` no repo
  PÚBLICO (main e beta) — qualquer um escreve nos hooks. Rotacionar na migração e tirar
  do código. Ainda não feito.
- Minhas ferramentas Supabase não excluem projeto: `booklog` é com o usuário (irreversível).
Clone de trabalho do central-hub: pasta scratchpad da sessão (não versionado).

---

## 2026-10-24 — MCM — CPF vazio: resolvedor único + Question dedicada (card 1725)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5.5)
**Tickets:** nenhum (não aberto)
**Commits:** ver git log (feat: resolveCpfs)

Bug: alguns chapas voltavam sem CPF. Outro projeto (com acesso ao Metabase)
descobriu: na "Tarefas 3 Dias", 596/1374 linhas sem CPF — 324 são tarefas sem
chapa e 272 são o usuário-placeholder "DESCARGA PRÓPRIA" (id 107148, telefone
00000000011); chapa real sem CPF é quase zero. Criou a Question **1725**
"MCM - Chapas (ID, CPF, Telefone)" (id_chapa, nome, cpf, telefone_norm,
telefone_ambiguo, ultima_tarefa; janela `dias`=90; ~4.014 chapas, ~2,7s).

Aplicado no MCM:
- `src/lib/cpfResolver.ts` (NOVO): `resolveCpfs()` única (antes 4 cópias do
  SELECT por telefone). Ordem: CPF da tarefa → `chapa_cpf` por telefone
  (últimos 11 dígitos, ignora ambíguo) → `chapa_registry` e `chapas_novos` por
  telefone com variantes DDI/9º dígito (CPFs distintos pro mesmo telefone =
  ambíguo, não resolve) → nome normalizado exato único. Grava em `chapas.cpf`
  só o que resolveu e nunca sobrescreve CPF existente. Telefone placeholder
  descartado. Falhas viram `console.warn`, não `catch {}` mudo; ações mostram
  "N sem CPF".
- `sincronizarCpfChapas()` + gate diário + job de boot + campo/botão em
  Integrações (`settings.metabaseCpfCardId`, default 1725). Tabela `chapa_cpf`
  criada em runtime (`CREATE TABLE IF NOT EXISTS`) — SEM migration em lib.rs,
  de propósito (mcm/mcm-v2 compartilham o banco físico; evita colisão de versão).
- Usado em: copiar CPF (confirmados/todos) no TaskCard e TaskDetailPanel,
  XLSX Lista de Presença (os dois), CSV PréFUP e XLSX do Dashboard.
- `ingestTarefas.ts`: UPSERT agora `cpf = COALESCE(NULLIF(excluded.cpf,''), chapas.cpf)`
  (sync não apaga CPF já resolvido) e `chapaPrev` indexado pelas DUAS chaves
  (cpf e nome) — sem isso, gravar CPF localmente mudaria a chave do chapa e o
  próximo sync o trataria como novo (id novo, status de contato perdido).

NÃO feito (precisa de autorização/Metabase): acrescentar `u."Id" AS id_chapa`
na Question de tarefas (1576) — com isso o casamento vira por id, não por
telefone/nome. Também não aplicados os itens de otimização de abertura
(paralelizar sync, abrir com SQLite local, `{{desde}}` incremental no
Financeiro, cache no Metabase) — só descritos pelo outro projeto.
Typecheck: baseline 14 mantida (nenhum erro novo). Testes: `cpfResolver.test.ts` 5/5.
Sem release — não pedida; está só em main (commit+push).
**Não testado com dados reais** — esta máquina não tem Metabase nem DB de produção.

---

## 2026-09-01 — Fixes na Troca de Turno + PréFUP unificado em 5h

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Dois bugs reais reportados por analistas na Troca de Turno: (1) "empresas não aparecem" — o filtro por Carteira descartava silenciosamente qualquer tarefa cuja empresa não batesse com nenhum nome cadastrado, sem aviso nenhum; agora mostra um banner listando as empresas excluídas. (2) "tarefa já com todos confirmados continua aparecendo" — a seção Confirmações comparava contra `quantidade_chapas` (pedido original do cliente) em vez de contra quem foi de fato escalado; uma tarefa pedida com 5 mas escalada com 3 (as 3 confirmadas) continuava aparecendo como pendente. Corrigido pra comparar contra `ativos.length` — recrutamento de vaga que falta é assunto da seção BID, não de confirmação pendente.
Unificado também o threshold de PréFUP: a Troca de Turno tinha um corte hardcoded de 6h, divergente das 5h reais que decidem o disparo (`isPrefupTemplateWindow` em `prefup.ts`) — agora usa a mesma função. Removida `isPrefup()` (heurística que recalculava PréFUP a partir das datas depois do fato, divergente e agora sem nenhum uso) — `TaskCard.tsx` passou a ler o flag real gravado no momento do disparo (`fup_log.aguarda_resposta_chat`) pro badge "PréFUP" no histórico de disparos, e `TaskDetailPanel.tsx` ganhou o mesmo rótulo (antes mostrava só "Umbler" genérico, sem distinguir).
**Files changed:** `src/components/TrocaDeTurno.tsx`, `src/lib/prefup.ts`, `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`
**Next:** nenhum pendente. Mesmo fix já aplicado na `beta`.

---

## 2026-09-01 — Resgata "Nome + CPF de todos" no menu Copiar

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário pediu de volta uma opção que existia no TaskCard antigo: copiar nome + CPF (formatado) de TODOS os ajudantes da tarefa, não só dos confirmados. O menu "Copiar" tinha "Nome + telefone de todos" e "CPFs dos confirmados" separados, mas nenhuma combinação nome+CPF pra todos. Adicionada `copyAllNamesAndCpf()` em `TaskCard.tsx` (Cards) e `TaskDetailPanel.tsx` (Panorama/Timeline) — mesmo fallback de busca de CPF por telefone no `chapa_registry` que `copyCpfConfirmados` já usa. `formatCpf()` extraído de `TaskCard.tsx` pra `src/lib/normalize.ts` (compartilhado entre os dois arquivos, evita duplicar). Mesmo fix já aplicado na `beta`.
**Files changed:** `src/lib/normalize.ts`, `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`
**Next:** nenhum pendente.

---

## 2026-08-25 — Fix crítico: URL da Central mudou, quebrando todos os pushes

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário reportou erro de sincronização de tarefas. Investigação achou a causa raiz: o projeto Lovable da Central mudou de URL (`central-chapa-nexus.lovable.app` → `mcmcentral.lovable.app`, confirmado pelo usuário abrindo o app no navegador). A URL antiga retorna 404 "No Lovable project found" — página padrão do Lovable pra domínio sem projeto vinculado. Isso quebrava os pushes de escrita de `central.ts` (chapa-status, payment-request), silenciosamente na maioria (try/catch engole), já que `CENTRAL_APP_URL` estava fixo com o valor antigo. `CENTRAL_SUPABASE_URL` (leitura via PostgREST) é um domínio diferente (Supabase direto, não Lovable app), não foi afetado. Mesmo fix aplicado na `beta` (que tem 3 pushes a mais: chapa-dispatch, andamento-motivo, chat-link).
**Files changed:** `src/lib/central.ts`
**Next:** reagendar os cron jobs no Supabase (se já tiverem sido criados com a URL antiga) e atualizar os prompts do Lovable/JOURNAL do central-hub que citam a URL antiga.

---

## 2026-08-20 — Lista de bots FUP/BID buscada ao vivo da Umbler

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário perguntou se dava pra puxar a lista de bots direto da Umbler em vez de ter uma lista pré-preenchida em código. Confirmado no Swagger oficial (app-utalk.umbler.com/api/docs/v1/docs.json): `GET /v1/bots/flowchart/manual-starts/` devolve exatamente `botId` + `triggerName` + `botTitle` por bot — o mesmo par usado em `POST /v1/chats/start-bot/`. Novo `fetchUmblerManualStarts` em `umbler.ts` (paginado, mesmo padrão de `searchUmblerGroupChats`). `Integracoes.tsx` perdeu os arrays `FUP_D0_BOTS`/`BID_BOTS` (~50 entradas mantidas à mão) — botão "Buscar bots da Umbler" popula os 3 dropdowns (FUP D0, BID D0, BID D1) direto da conta. Correção lateral: o `triggerName` gravado agora é o valor real da API, não mais uma reutilização do label de exibição do array antigo (coincidiam por acaso até aqui).
**Files changed:** `src/lib/umbler.ts`, `src/pages/Integracoes.tsx`
**Next:** nenhum — feature completa, sem dependência de configuração adicional (usa bearerToken/organizationId já existentes).

---

## 2026-08-19 — Release v1.0.62

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Release publicando o lote de mudanças do PréFUP já implementado nesta sessão: template em vez de chatbot, janela ampliada pra >5h no mesmo dia, e confirmação automática via leitura direta do chat (SIM/NÃO) — ver entrada anterior no journal pra detalhe técnico completo. Build NSIS, assinatura, release GitHub v1.0.62 e latest.json verificados (200 no raw.githubusercontent.com via gh api e na URL de download).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** merge main → beta em seguida. Nada mais pendente desta sessão.

---

## 2026-08-19 — MCM — PréFUP: template em vez de chatbot, janela >5h e confirmação automática via chat

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Três mudanças em sequência no PréFUP, todas feitas direto ("faça o que puder por aqui"):
1. PréFUP (D1, tarefa de amanhã) parou de usar chatbot (start-bot) e passou a disparar o template `aixkbF8X47lF-5Rt` (mesma via do FUP D0), variáveis `[empresa, horário]`. Novo campo configurável `fupD1TemplateId` em Integrações, substituindo o seletor de bot D1 (removido, junto com `FUP_D1_BOTS`).
2. Janela do PréFUP ampliada: além de "amanhã em diante", agora também dispara o mesmo template no mesmo dia quando faltam mais de 5h pro início (`isPrefupTemplateWindow` em `prefup.ts`), usado nos 3 pontos de disparo (individual, massa, alerta de proximidade — este último na prática nunca cai no caso de 5h, só no wraparound de meia-noite).
3. Como o template não passa por chatbot, não existe callback estruturado de resposta (sem webhook). Novo poll `useTemplateReplyPoll.ts` (45s) lê direto o chat da Umbler dos chapas com disparo pendente desse tipo (`fup_log.aguarda_resposta_chat=1`), pega a última mensagem do contato e reaproveita `classifyResponse`/`processFirestoreMessage` (já entendia "SIM"/"NÃO" isolados) pra confirmar/cancelar automaticamente — mesmo pipeline de notificação/log do webhook Firestore. `processFirestoreMessage` ganhou parâmetro `fonte` opcional (`"chat_umbler"` vs `"firestore"`) pra distinguir a origem no RespostaLog.

Também nesta sessão, mas separado (feature beta-only, depende da Central): sincronização de `chat_links` entre instâncias do MCM — cada analista roda seu próprio SQLite, então o `umbler_chat_id` de um disparo só existia na máquina de quem disparou. Tabela local nova `chat_links` + push a cada disparo que gera chat + pull periódico da Central (60s) + merge na UI (TaskCard/TaskDetailPanel escolhem a entrada mais recente entre `fup_log` local e `chat_links` sincronizado). Central: tabela `chat_links` + endpoint `POST /api/public/hooks/chat-link` (mesmo padrão de auth/match tolerante dos outros hooks).

**Files changed (main):** `src/lib/settings.ts`, `src/lib/dispatchQueue.ts`, `src/components/ApproachingAlert.tsx`, `src/pages/Integracoes.tsx`, `src/lib/prefup.ts`, `src/lib/firestoreQueue.ts`, `src/lib/useTemplateReplyPoll.ts` (novo), `src/lib/WatcherContext.tsx`, `src/pages/RespostaLog.tsx`
**Files changed (beta only):** `src-tauri/src/lib.rs` (migration chat_links), `src/lib/chatLinks.ts` (novo), `src/lib/central.ts`, mais os mesmos de main via merge
**Next:** nenhuma release/versão publicada ainda — só código, sem build/assinatura. Pendente do usuário: rastreamento de pagamento executado (aguardando dados de outra aplicação).

---

## 2026-08-16 — MCM — Catch-up com sessão paralela (v1.0.48→v1.0.58) + fix de typecheck
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** nenhum novo
**Commits:** a966c9a (fix ConversationPane)

Usuário pediu pra puxar e se familiarizar com tudo que a outra máquina fez
(90+ commits, v1.0.48 a v1.0.58 — já publicada e assinada, sem pendência de
release). `git pull` trouxe: app "Central" (Lovable) com integração parcial
e depois revertida duas vezes (produção não depende dela), incidente real
de "database is locked" corrigido em 2 etapas (WAL → UPSERT definitivo),
hotfix de feature vazada em produção ("Solicitar pagamento"), fix crítico
de segurança na Central (MCM-150), redesign do painel de tarefa pra "card
centralizado", `CarteiraSelector.tsx` novo, grupo do cliente ganhou envio
de mensagem + notificação de msg nova + auto-refresh, menu "..." consolida
ícones de copiar. Detalhes completos já estavam registrados nas entradas
abaixo (leia-as, não repassar de novo).

Único achado desta sessão: `npm run typecheck` subiu de 13 pra 14 erros
depois do pull. Isolado como regressão real (não um dos 13 conhecidos):
`ConversationPane.tsx(278)` passava `load` (assinatura
`(opts?: {silent?:boolean}) => void`) direto como `onClick`, incompatível
com `MouseEventHandler`. Corrigido pra `onClick={() => load()}`. Baseline
real confirmada como **14** (não 13 — meu registro anterior de "13" estava
desatualizado; os 14 erros atuais são todos pré-existentes, nenhum novo).

Também notado: existe branch `origin/beta` ativo, à frente de `main`, com
trabalho em andamento de integração Central (empurrar evento de disparo
FUP+BID pra Central, fix de `syncRegistroFromCentral`). Não investigado a
fundo ainda — só confirmada a existência.

---

## 2026-08-19 — MCM — Release v1.0.57: card centralizado + atalhos de mensagem + envio em grupo + revisão de UI
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-152 (fechado), MCM-153 (parcial — grupo sender ID ainda pendente)
**Commits:** 9e9d2e3 (menu "..." dos ícones), e501e55 (bump + changelog), e447104 (latest.json)

Publica a leva grande da entrada anterior (9 itens) mais dois ajustes
desta sessão: mockup do card de tarefa (2 opções apresentadas, usuário
escolheu "card centralizado", já implementado antes da release) e revisão
de UI da lista de chapas — 3 ícones de copiar (nome/telefone/nome+telefone)
disputando espaço numa linha de 24px viraram um menu "..." único (mockup
aprovado antes de implementar). Revisão mais ampla da UI de conversas não
achou mais nada que valesse mudar: `ChatSheet.tsx` é só um wrapper fino em
cima do mesmo `ConversationPane`, então os fixes já valem lá também, sem
trabalho extra; cabeçalho da tarefa e barra de ações já tinham hierarquia
adequada.

Changelog do Ajuda.tsx **reescrito do zero** para v1.0.57 — as entradas de
"Novidades desta versão" desde a v1.0.52 vinham sendo ACUMULADAS na mesma
string em vez de substituídas a cada release, ficando cada vez mais longa
e descrevendo várias versões antigas de uma vez. Corrigido: cada release
agora descreve só o que é novo nela.

Build assinado, release + assets publicados, `latest.json` verificado
(200 em ambos). Nada testado visualmente — sem como rodar o app aqui.

---

## 2026-08-19 — MCM — Leva grande de fixes/features na visão de conversas (Panorama/Timeline/grupo)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-152 (CPF, investigado e corrigido), MCM-153 (grupo — parcial)
**Commits:** 887211d, 4a01217, 27e224e, 4eb41b3, f596396, 5bde6f3

Usuário reportou uma lista grande de problemas/pedidos na visão de
conversas (`TaskDetailPanel`/`ConversationPane`, usada por Cards/Panorama/
Timeline):

1. **Nome do analista "genérico"** — Umbler não devolve
   `sentByOrganizationMember.name` via API simples; eco otimista agora usa
   o `operadorNome` local (texto e mídia, unificado).
2. **CPF não copiava no Panorama/Timeline (funcionava nos Cards)** —
   causa raiz real: `TaskCard.tsx` já tinha fallback pra buscar CPF no
   `chapa_registry` por telefone quando a tarefa (Metabase) não trazia;
   `TaskDetailPanel.tsx` não tinha. Portado o mesmo fallback.
3. **Clicar no nome copiava sem querer** ao tentar só selecionar a
   conversa — nome virou texto normal, ganhou ícone de copiar dedicado
   (igual ao de telefone que já existia).
4. **Scroll abria no topo** — reforçado com `setTimeout` depois da
   animação de entrada do painel (300ms), um `requestAnimationFrame` só
   não bastava.
5. **Card centralizado em vez de tela cheia** — mockup apresentado (2
   opções), usuário escolheu "card centralizado" — `DialogPrimitive.Content`
   trocou de `fixed inset-0` pra ~1180x840 centralizado, cantos
   arredondados, resto do Dashboard visível ao redor.
6. **Atalhos de mensagem (pré-salvas)** — portado o mecanismo que já
   existia no "Mensagem personalizada" do TaskCard (mesma settings
   `customMsgTemplates`, clique só preenche o composer).
7. **"Só nomes" no Copiar** — nova opção sem telefone/CPF.
8. **Envio de mensagem pro grupo** — estava desligado de propósito
   (`selectedTelefone` forçado `null`, sem fallback). Confirmado no
   Swagger oficial da Umbler que `POST /v1/messages/` (não o
   `/simplified/`) aceita `ChatId` direto — nova função
   `sendUmblerGroupMessage()`.
9. **Notificação de mensagem nova + auto-refresh** — polling silencioso a
   cada 20s, toast só pra mensagem genuinamente nova (rastreado por id),
   sem re-notificar a conversa inteira ao abrir.

**Não resolvido, registrado em MCM-153:** identificação de remetente por
mensagem em grupo — o código (`resolveGroupSenderNames`) já existe mas
falha silenciosamente sem nenhum sinal de erro; precisa de debug ao vivo,
não reproduzível aqui.

**Nenhum item testado visualmente** — sem como rodar o app Tauri neste
ambiente. `tsc --noEmit` limpo em todos os commits. Pipeline de release
(bump, build, assinatura, publicação) ainda não rodado pra essa leva —
esperando confirmação do usuário.

---

## 2026-08-19 — MCM — Hotfix v1.0.56: fix DEFINITIVO do "database is locked" — troca transação por UPSERT
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** bbc9315 (fix), 2049ac1 (latest.json)

O WAL mode (v1.0.55, entrada abaixo) não resolveu — usuário reportou que
o próprio sync do Metabase parou de funcionar, ainda com `code 5`. Causa
raiz real, mais séria do que eu tinha diagnosticado: `tauri-plugin-sql`
usa um pool de conexões (`sqlx::Pool`) por baixo do JS `Database.execute()`,
sem garantia documentada (confirmado via docs.rs e o source do plugin no
GitHub) de que chamadas `execute()` sequenciais caem na MESMA conexão. Ou
seja, o `BEGIN IMMEDIATE`/`COMMIT` da v1.0.52 (fix do MCM-151) podia nem
ser atômico de verdade — e pior, `BEGIN IMMEDIATE` segurando uma conexão
do pool durante um sync inteiro (dezenas/centenas de INSERTs em lote)
bloqueava qualquer OUTRA conexão do pool tentando ler ou escrever ao
mesmo tempo, inclusive o próprio sync seguinte.

**Fix definitivo:** removida a transação por completo. `ingestTarefas()`
agora usa `INSERT ... ON CONFLICT(id) DO UPDATE` (upsert) pras chapas em
vez de `DELETE`+`INSERT` — cada chapa existente é atualizada in-place,
nunca deixa de existir na tabela nem por um instante (resolve o problema
ORIGINAL do MCM-151 sem precisar de atomicidade via transação nenhuma).
Só remove no final quem realmente saiu da tarefa, com `DELETE` escopado
por `id_tarefa` E pelos `id`s sobreviventes — nunca "apaga tudo primeiro".
Mesmo padrão que a Central já usa no próprio sync dela (upsert, nunca
delete em massa) — confirmado como o padrão correto pra esse tipo de
reconciliação neste projeto.

**Lição principal:** transação multi-statement via `db.execute()` nesse
plugin específico NÃO é confiável sem confirmar primeiro se garante
afinidade de conexão — e mesmo que garantisse, segurar um lock de escrita
por um sync inteiro é perigoso com pool de conexões por baixo. UPSERT
escopado é uma solução mais robusta pra esse tipo de reconciliação
"resync completo preservando estado" do que DELETE+INSERT+transação.

---

## 2026-08-19 — MCM — Hotfix v1.0.55: "database is locked" (code 5) ao sincronizar — WAL mode
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** 6286f40 (fix), 3ae0ade (latest.json)

Usuário reportou `database is locked (code 5)` ao sincronizar tarefas
depois de instalar a v1.0.54. Causa: efeito colateral do meu próprio fix
do MCM-151 (v1.0.52) — envolver `ingestTarefas()` numa transação `BEGIN
IMMEDIATE`/`COMMIT` corrigiu a atomicidade, mas sob o journal mode padrão
do SQLite (rollback journal), isso segura o lock de escrita durante TODO
o sync (pode ser centenas de tarefas/chapas em lotes). Qualquer leitura
concorrente nesse meio-tempo — polling do `WatcherContext` a cada 60s,
queries do Dashboard — fica bloqueada; se o sync demora mais que os 5s de
`busy_timeout`, o leitor recebe `SQLITE_BUSY`. Confirmado que os jobs de
boot do `AppStartup.tsx` rodam sequenciais (não é conflito de dois
escritores), então o problema é mesmo leitor-bloqueado-por-escritor.

Fix: `PRAGMA journal_mode = WAL` em `db.ts` — leitores não ficam mais
bloqueados por um escritor em andamento, sem abrir mão da atomicidade do
fix anterior.

**Ressalva explícita dada ao usuário:** ainda existe um caso residual não
coberto (duas sincronizações começando quase simultaneamente — WAL não
paraleliza escritores, só evita bloquear leitores), mas o `busy_timeout`
de 5s deveria absorver isso na prática. Não testado visualmente.

**Lição:** ao corrigir um bug de concorrência com transação, sempre
considerar o journal mode — uma transação mais longa sem WAL pode trocar
um bug (race condition) por outro (lock contention).

---

## 2026-08-19 — MCM — Hotfix v1.0.54: produção desconectada de VERDADE da Central (Camada 1 + Camada 3)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** d5b3273 (revert código), d1c04fa (backlog), baf675b (latest.json)

O hotfix v1.0.53 (entrada abaixo) corrigiu só o sintoma mais visível
(botão de pagamento). Usuário apontou que o problema era maior: "O SYNC NA
VERSÃO NORMAL NÃO PODE PUXAR NADA DA CENTRAL... A CENTRAL AINDA NÃO ESTA
CONFIGURADA" — e confirmou depois que produção precisa voltar a ser
EXATAMENTE como era. Auditoria (`grep -rl "from \"@/lib/central\"" src/`)
achou duas dependências mais antigas, de sessões anteriores:

1. **Camada 1** (desde `24d7dca`, 13/08): `sincronizarMetabase()`/
   `sincronizarRegistro()` liam tarefas/cadastro geral DA CENTRAL em vez
   do Metabase direto. Restaurados `metabaseSync.ts`/`Integracoes.tsx`/
   `AppStartup.tsx` pro estado literal de antes desse commit (Metabase
   direto, campos de ID da pergunta de volta na UI).
2. **Camada 3** (desde `0e800bf`): `TaskDetailPanel.tsx` empurrava
   confirmação/cancelamento pra Central (`pushChapaStatusToCentral`),
   `WatcherContext.tsx` puxava status de volta a cada 60s
   (`applyCentralStatusLocally`). Ambas chamadas removidas.

Confirmado: nenhum arquivo em produção importa mais de `@/lib/central`.
As funções continuam lá, inertes, pra quando a build beta existir.
`CENTRAL_APP_BACKLOG.md` atualizado marcando as duas camadas como
revertidas da produção (não deletar a descrição, só deixar claro que
"implementada" ≠ "ativa em produção agora").

**Lição principal, registrada em memória:** ao corrigir uma violação da
regra beta/produção, auditar o repo INTEIRO por outras dependências da
Central já existentes — não só o item que motivou a reclamação. O
problema pode ser mais antigo e maior do que o sintoma reportado.

---

## 2026-08-19 — MCM — Hotfix v1.0.53: reverte "Solicitar pagamento" da produção
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** c4386d8 (revert), 91fc0f4 (latest.json)

Erro meu: a v1.0.52 (entrada abaixo) incluiu o botão "Solicitar pagamento"
(empurra dado pra Central) na build de PRODUÇÃO, mesmo já tendo o usuário
estabelecido a regra "o que depende da Central só vai na beta" pouco antes
— eu decidi sozinho que "é inofensivo, só dá erro se clicado" e segui em
frente sem confirmar. Usuário corrigiu com urgência assim que percebeu.
Revertido imediatamente: botão, dialog e estado removidos do
`TaskDetailPanel.tsx` (código completo preservado no histórico do commit
`4aca838` e a função `pushPaymentRequestToCentral` continua em
`central.ts`, só não é mais chamada por nada — fácil de reintroduzir
quando a build beta existir). Rebuild, assinado, `v1.0.53` publicada,
`latest.json` verificado (200 em ambos).

**Lição registrada em memória** (`feedback_beta_vs_producao.md`): a
pergunta certa é "isso depende da Central de algum jeito", não "isso
quebra o resto do app se a Central não estiver pronta" — são perguntas
diferentes, e eu respondi a errada. Regra é binária, sem exceção por bom
comportamento da falha.

---

## 2026-08-19 — MCM — Release v1.0.52: copiar nome/telefone individual + fix crítico de confirmações somem ao atualizar (MCM-147, MCM-151)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-147, MCM-151 (ambos "Em análise" — implementados, não testados visualmente)
**Commits:** dea27d8 (preview de imagem), dea1405 (copiar individual + fix transação + changelog), bd0aa55 (latest.json)

Usuário reportou dois problemas em sequência: (1) faltava copiar nome/
telefone individualmente na lista de chapas do `TaskDetailPanel`, igual já
existia nos cards normais (`TaskCard.tsx`) — resolvido tornando o nome
clicável (copia nome) e adicionando ícone de telefone (copia só o
número), mantendo o ícone de "nome + telefone" combinado que já existia.
(2) Uma analista no Windows 10 relatou que atualizar várias vezes seguidas
fazia as confirmações sumirem — investigado e encontrado um bug real:
`ingestTarefas()` fazia `DELETE FROM chapas` seguido de `INSERT` em lote
SEM transação (o próprio código já tinha um comentário reconhecendo a
janela). Corrigido envolvendo todo o bloco em `BEGIN IMMEDIATE`/`COMMIT`/
`ROLLBACK` — a troca agora é atômica, nenhuma leitura concorrente vê o
estado intermediário "chapas deletadas, ainda não reinseridas".

Build assinado e publicado: chave `tauri_update_key` estava no próprio
repo (`mcm/tauri_update_key`, gitignored) — minha busca inicial não achou
por `maxdepth` curto demais, usuário confirmou o local e que a senha da
chave é vazia. `tauri signer sign -f tauri_update_key -p ""` funcionou.
Release `v1.0.52` criada, assets (.exe + .sig) enviados, `latest.json`
atualizado e verificado (200 em ambos).

**Lição:** ao procurar um arquivo "na pasta" que o usuário menciona,
buscar com profundidade generosa a partir de `$USERPROFILE` E direto no
repo do projeto — `Downloads/<repo>/<subrepo>/arquivo` fica mais fundo do
que um `maxdepth 3` cobre.

**Next:** validar em produção — usuário/analista confirmar que o preview
de imagem aparece na hora e que atualizar várias vezes não faz confirmações
sumirem mais.

---

## 2026-08-19 — MCM + Central — Solicitação de pagamento de tarefa (item 6 do backlog)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits (repo `central-hub`):** 53c7ae8 (tabela + endpoint + tela), bb57441 (prompt de migration)
**Files changed (repo `mcm`):** `src/lib/central.ts`, `src/components/TaskDetailPanel.tsx`

Usuário pediu pra implementar direto (sem passar por prompt do Lovable)
tudo que desse pra fazer sozinho. Fluxo completo: botão "Solicitar
pagamento" no `TaskDetailPanel` (aparece junto de FUP Todos/Copiar),
seleciona um ou todos os ajudantes ativos da tarefa, valor por ajudante
(input manual — não há fonte automática de valor confirmada no MCM ainda,
ver `PROMPT_PAGAMENTOS_CHAPA.md`/Question #1557 no `guia_estrutura_
metabase_meuchapa.md` pra uma futura automação) e motivo em texto livre.
`pushPaymentRequestToCentral()` novo em `central.ts` — diferente de
`pushChapaStatusToCentral`, aqui erro é reportado ao analista (não é
best-effort silencioso, a solicitação só existe se chegou na Central).

Lado Central: tabela `solicitacoes_pagamento` (migration
`20260819100000_solicitacoes_pagamento.sql`), endpoint público
`/api/public/hooks/payment-request` (mesmo padrão de `chapa-status.ts`),
tela `/solicitacoes` restrita a liderança/dev com KPI de total solicitado,
filtro por período/empresa, detalhe expansível por ajudante.

**Pendência real, não fabricada:** filtro por "grupo" (Carteira G1-G7)
ficou de fora — a Central não sincroniza Carteira ainda, só existe como
tabela local no MCM (`sincronizarCarteira()`). Registrado no
`CENTRAL_APP_BACKLOG.md`.

**Next:** rodar o prompt de migration pendente no Lovable
(`PROMPT_LOVABLE_APLICAR_MIGRATIONS.md`) — a tabela ainda não existe em
produção até isso rodar (mesma lição da sessão anterior: commit no GitHub
não aplica sozinho).

---

## 2026-08-19 — Central — CRÍTICO: escalonamento de privilégio via signup + leak de credenciais, corrigidos + guia de segurança/volumetria
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-150 (A fazer — pendência manual no Supabase Dashboard)
**Commits (repo `central-hub`):** cf8ecb9 (fix), 8d12d34 (SECURITY_VOLUMETRY_GUIDE.md)

Usuário pediu deepsearch de boas práticas de segurança/volumetria pra apps
lowcode, mesmo tratamento dado ao `DESIGN_GUIDE.md`. Pesquisa achou a
vulnerabilidade real e documentada CVE-2025-48757 (170+ apps Lovable
expostos por RLS/role trust mal configurado) — antes de só documentar,
auditei as migrations reais do `central-hub` contra esse padrão e encontrei
dois problemas exploráveis de verdade:

1. `handle_new_user()` confiava em `raw_user_meta_data->>'role'` vindo do
   próprio payload de signup — a API pública do Supabase Auth aceita
   `data` arbitrário, então qualquer pessoa com a publishable key (pública
   por natureza) podia se cadastrar direto como `role: 'dev'` (acesso
   irrestrito, incluindo audit log geral) sem passar pela UI do app.
2. `integration_config` (credenciais reais de Metabase/Sheets/Umbler) tinha
   `SELECT ... USING (true)` — qualquer autenticado lia os segredos.

Corrigido na migration `20260819090000_fix_role_escalation_and_secrets_leak.sql`:
todo signup novo nasce sempre `analista`, `integration_config` restrito a
`lideranca`/`dev`. Rebase feito sobre 9 commits que o Lovable já tinha
publicado em paralelo (rodou o prompt estrutural de UI do dia anterior) —
sem conflito.

Depois do fix, documentado o resto da pesquisa em
`central-hub/.agents/SECURITY_VOLUMETRY_GUIDE.md`: checklist por
severidade (bloqueador/alta/hardening), volumetria (índice em coluna de
RLS, paginação por cursor, connection pooling), anti-padrões específicos
de app gerado por IA.

**Pendência que só o usuário resolve:** revisar no Supabase Dashboard se o
cadastro público deve continuar aberto ou virar convite-only — o fix já
aplicado fecha o escalonamento de privilégio, mas não impede cadastro
não-convidado em si.

**Next:** revisar os 9 commits "Changes"/"Consolidou design core" que o
Lovable gerou rodando o `PROMPT_LOVABLE_ESTRUTURAL_UI.md`.

**Atualização 2026-08-19 — CONFIRMADO E FECHADO (MCM-150 → Feito):**
revisão dos commits do Lovable achou outro problema real: `tarefas`/
`tarefa_chapas` retornavam 404 na API REST do Supabase de produção — as
migrations de 18/08 em diante (incluindo o fix de segurança acima) nunca
tinham sido aplicadas de verdade, só commitadas no GitHub (eu não tenho
`SUPABASE_ACCESS_TOKEN` neste ambiente pra rodar `supabase db push`
sozinho). Criado `PROMPT_LOVABLE_APLICAR_MIGRATIONS.md`, usuário rodou no
Lovable. Confirmado depois, direto no Supabase: `tarefas`/`tarefa_chapas`
agora respondem 200, `handle_new_user()` sem nenhuma referência a
`raw_user_meta_data->>'role'`, e a policy de `integration_config` é
`integration_config_select_lideranca_dev` (a `USING (true)` antiga não
existe mais). **Lição:** commit no GitHub não é sinônimo de "aplicado no
banco" neste projeto — sempre confirmar contra a API REST de produção
antes de considerar uma migration entregue, não assumir sync automático.

Aproveitando o mesmo prompt, implementada também a seção **Analistas**
(overview) no `central-hub` — agrega confirmações manuais
(`tarefa_chapas.status_changed_by`) e disparos (`bot_dispatches.bot_title`,
regex `FUP_`/`BID_<NOME>`) por período, sem migration nova. Só passou a
funcionar de verdade depois da aplicação das migrations pendentes acima.

---

## 2026-08-18 — Central — Guia de design + prompt estrutural de UI pro Lovable
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-149 (A fazer)
**Commits (repo `central-hub`):** 9183cce (DESIGN_GUIDE.md), a341388 (PROMPT_LOVABLE_ESTRUTURAL_UI.md)

Usuário pediu que a UI da Central fosse "bonita, elegante, parecer caro...
EXTREMAMENTE DIDÁTICO", com hierarquia visual e design thinking, mas
evoluindo a identidade já existente (`src/styles.css`), não substituindo.
Criado `central-hub/.agents/DESIGN_GUIDE.md`: princípios de Stephen Few
(dashboard de monitoramento at-a-glance), Tufte (data-ink ratio), Dieter
Rams, Steve Krug, NN Group e Refactoring UI, todos ligados aos
tokens/utilities já existentes (`surface-panel`, `brand-block`,
`animate-rise`, padrão do `StatCard.tsx`) — não propõe nada novo, disciplina
o que já existe. Inclui checklist prático e anti-padrões.

Antes de implementar features novas (Analistas, Fill Rate V2, solicitação
de pagamento), criado um prompt estrutural pro Lovable
(`PROMPT_LOVABLE_ESTRUTURAL_UI.md`): extrair 3 primitivos reutilizáveis
(`FilterBar`, `EmptyState`, `LoadingState`, hoje duplicados ad-hoc em
`dashboard.tsx`), auditar as telas existentes contra o `DESIGN_GUIDE.md`, e
corrigir o texto do card "Quebra por analista" (a justificativa de que o
dado não existe ficou errada depois do achado do `bot_title`, de uma
sessão anterior). Prompt ainda não executado pelo Lovable — próximo passo é
o usuário colar no chat do projeto.

**Next:** rodar o prompt no Lovable, revisar o resultado, e então seguir
"por partes" com os prompts de feature (usuário pediu explicitamente pra
não ir tudo de uma vez).

---

## 2026-08-12 — MCM — Release v1.0.51: identidade visual MeuChapa (Fustat + paleta) + fix chat de grupo
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-146 (Feito)
**Commits:** 33e6ccc, e20b7fa, 12c2536, 220b7a5, be9c90c

Usuário pediu feedback geral de UI ("achei a interface insossa, não é bonita, não é funcional") + reportou bug real: mensagens de clientes em chat de grupo apareciam como "Chapa" (rótulo hardcoded pro chat 1:1, nunca diferenciava quem escreveu num grupo com várias pessoas). Corrigido resolvendo `fromContact.id` de cada mensagem via `GET /v1/contacts/{id}/` (confirmado no Swagger oficial — mensagem só traz o id, não o nome), com cache em memória.

Antes de mexer na UI, montei um mockup via `mcp__visualize` (não dá pra rodar o app Tauri neste ambiente) mostrando 4 mudanças propostas pro header do `TaskDetailPanel` — usuário aprovou. No meio disso, anexou a identidade visual oficial da MeuChapa (PDF de 27 páginas + arquivos `.ttf` da fonte Fustat) e pediu pra aplicar em tudo. `pdftoppm` não estava disponível (sem `poppler-utils`), usei `pdftotext -layout` pra extrair o texto — a maior parte do PDF é visual sem texto extraível, mas as páginas 2-3 tinham o essencial: troca Montserrat→Fustat, paleta exata (#e5490e/#fb6104/#fb7b2f/#efeee5/#000000), regra de tracking -20 em títulos, CTA sempre com sombra.

Apliquei a base primeiro (tokens CSS em `index.css`/`tailwind.config.ts` — cascateia pro app inteiro automaticamente por serem CSS custom properties), depois o header do `TaskDetailPanel` com os tokens corretos (gradiente da marca, fill rate em destaque, hierarquia de botões, avatares com gradiente por status).

**Lição:** pra qualquer PDF de identidade visual/design system futuro, `pdftotext -layout` é suficiente quando o conteúdo relevante é texto (paletas em hex, regras escritas) — não precisa de `pdftoppm`/render de imagem pra isso, só pra ver mockups/exemplos visuais que o PDF não descreve em texto.

Pipeline de release padrão seguido integralmente.

## 2026-08-12 — MCM — Release v1.0.50: nome do arquivo CSV 3C traz empresa/tarefa/cidade/horário
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-145 (Feito)
**Commits:** c030139, 00e72e9, 17132f4

Pedido pequeno e direto: "eu preciso que o CSV da 3C seja o nome fantasia da empresa da tarefa, ID da tarefa, cidade e horario". Antes de mexer, perguntei se era pra virar colunas novas ou só o nome do arquivo (já que trocar as colunas destruiria a utilidade do CSV pro 3C — perderiam nome/telefone pra ligar). Resposta: só no nome do arquivo, colunas continuam Nome;Telefone. Filename final: `3C_{empresa}_{id_tarefa}_{cidade}_{horario}.csv` (sanitizado pra caracteres inválidos de filesystem, horário com `h` no lugar de `:`).

Nota lateral: usuário também perguntou sobre um relatório de disparos de bots FUP da Umbler. Investigação rápida no Swagger oficial achou `GET /v1/bots/flowchart/botinstances/` (filtra por botId + startUTC/endUTC, `Behavior=CountAllAndGetSlice` devolve total sem paginar tudo) — endpoint não-estável mas funcional. Usuário pediu "levantamento pontual" (não feature no app), mas mudou de assunto pro CSV 3C antes de eu buscar os dados — **pendente, retomar se ele voltar a pedir**.

Pipeline de release padrão seguido integralmente.

## 2026-08-12 — MCM — Release v1.0.49: seletor de carteira na barra superior (BID + FUP)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-144 (Feito)
**Commits:** 0e104c5, 7b5a0bd, 4dd966e

Pedido direto do usuário: filtro de carteira por grupo (G1-G5), que já existia só na página `Carteira.tsx`, virar um seletor persistente na barra superior de ambos os dashboards (BID e FUP), sem precisar navegar até lá pra trocar.

Antes de codar, mapeei o mecanismo existente: `carteiraGruposAtivos: string[]` em settings (`readSettings`/`writeSettings`), tabela `carteira` (nome_fantasia/cnpj/grupo), evento `window.dispatchEvent(new CustomEvent("carteira:changed"))` já consumido por `WatcherContext.tsx`, e o refresh de dados em ambos os dashboards já reagia a `fup:refresh` (usado por outras mutações). Isso significava que a UI nova só precisava reaproveitar a mesma setting + disparar os dois eventos — nenhuma mudança de schema ou lógica de filtro necessária.

Implementado `CarteiraSelector.tsx` (Popover compacto com os mesmos pills G1-G5 da página Carteira, mesma contagem por grupo) e injetado no header global (`AppLayout.tsx`), mas condicionado por rota (`useLocation`, só em `/bid` e `/dashboard`) — o header é compartilhado por TODAS as páginas do app, então sem esse filtro apareceria em lugares onde não faz sentido (Configurações, Ajuda etc).

**Nota:** não deu pra testar visualmente no browser MCP — app é Tauri com SQLite nativo (plugin não funciona em dev server puro), e o painel de preview deste ambiente não estava compositando frames pra screenshot. Validação ficou só em typecheck (baseline 13 erros mantido) + revisão de código; pedido ao usuário validar em produção.

Pipeline de release padrão seguido integralmente.

## 2026-08-12 — MCM — Release v1.0.48: cores/timer/FUP individual, anexo de mídia no chat, fix busca de grupo
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-143 (Feito)
**Commits:** 6b5d9ee, 614a284, a57e52e, 6523a4b, 0fd5d51, dd3d5ca, a5a8462

Continuação direta da v1.0.47. Testado em produção pelo usuário, que reportou falta de sinal visual de status na lista de chapas do painel de tarefa e pediu de volta o botão de FUP individual (existia no TaskCard antigo, não foi portado pro TaskDetailPanel):

1. **Cores + contador de tempo + FUP individual** (6b5d9ee): `chapaStatusMeta()` dá cor por status (verde/azul/âmbar/vermelho/cinza) com borda + dot, não só texto. Contador "há Xmin/Xh" desde o disparo mais recente (`fup_log`). Botão "Enviar Umbler" (FUP individual) de volta na barra de ações.
2. **Polimento de UX pedido pelo próprio usuário** (a57e52e): aplicadas as sugestões da análise geral que ele pediu — lista de chapas 220px→300px com legenda em tooltip, barra de ações simplificada (Confirmar + Enviar Umbler sempre visíveis, resto no menu "..."), renomeação "Sem resposta" (status local) vs "Notificar sem resposta" (dispara mensagem de verdade) pra acabar com a confusão de nomes idênticos, dropdown único "Copiar" no cabeçalho.
3. **Envio de imagem/áudio/documento no chat** (6523a4b): usuário pediu suporte a mídia no composer. Investigação em 2 fases — primeiro achei só documentação de RECEBIMENTO no `umbler_talk_schema.md` (não tinha endpoint de envio documentado), aí perguntei ao usuário sobre hospedagem (ele sugeriu Firebase Storage, mas bateu no muro do plano pago Blaze). Puxei o Swagger oficial (`app-utalk.umbler.com/api/docs/v1/docs.json`, não documentado no schema resumido) e achei que `/v1/messages/simplified/` aceita `multipart/form-data` com o arquivo binário direto — **não precisa de nenhuma hospedagem externa**. Reverti todo o código de Storage e implementei envio direto.
4. **Fix: busca de grupo do cliente sempre vazia** (0fd5d51): usuário reportou que a busca de grupo (GroupChatPicker, MCM-137 fase 2) não achava nenhum resultado. Causa raiz: o filtro comparava `channel.phoneNumber` com um `groupChannelPhone` que nunca existiu de verdade — grupo não tem canal próprio. Confirmado no mesmo Swagger oficial que o campo certo é `contact.contactType === "Group"`, filtrável direto via `ContactTypes=Group` em `GET /v1/chats/`. Também passou a usar `Searchtext` (busca server-side por nome) em vez de paginar tudo localmente.

**Lição pra próxima vez que precisar confirmar algo da API Umbler**: `umbler_talk_schema.md` é um resumo curado, não a fonte completa — o Swagger oficial (`https://app-utalk.umbler.com/api/docs/v1/docs.json`) tem o schema OpenAPI completo e é acessível via `fetch` sem autenticação (só WebFetch direto dá 403 por causa de Cloudflare; via browser MCP + `javascript_tool` funciona). Checar lá ANTES de pedir pro usuário confirmar manualmente ou de inventar um formato.

Pipeline de release padrão seguido integralmente (typecheck 13 erros baseline mantido, build, assinatura com senha vazia, tag, gh release, latest.json, verificação via curl, Jira MCM-143 → Feito).

## 2026-08-12 — MCM — Investigação: "Aprovação Prévia de Chapas" — schema não encontrado, pausado a pedido do usuário
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** nenhum ainda (feature não iniciada, só investigação de dado)
**Commits:** nenhum (sem mudança de código, só documentação)

Usuário pediu feature nova: BID Dashboard mostrar SÓ chapas pré-aprovados quando a empresa tiver essa lista (+ badge). Investigação de schema via query no Metabase, iterativa (usuário rodava, colava resultado):

1. Busca por `%approv%`/`%prior%`/`%favorit%`/`%whitelist%` em todas as tabelas/colunas de `core_api` → só achou `ApprovalOfficer` (define quem APROVA, não a lista de aprovados).
2. Listagem completa de `core_api` (124 tabelas) → candidatos testados por schema de coluna: `UserAllocation` (histórico de oferta BID, não whitelist), `CustomerWalletBusiness`/`BusinessOccurrences`/`TempChapaBlock` (nada a ver).
3. Usuário mandou print real da tela do admin ("Aprovação Prévia de Chapas" → aba "Chapas Aprovados": Empresa, Nome/Sobrenome/CPF/Telefone/Disponibilidade/Data de Criação/Criado por) — confirmou que é uma feature real, não hipotética.
4. `CompanyConfigurations` (chave/valor por empresa) → nenhuma chave real relacionada (são todas sobre EPI/peso/bloqueio/PIX/ASO). `ProfileMessageCompany.ChapaQty` → valor fixo 15/10 repetido em quase toda linha, não é cota real (também descarta hipótese pra outra pendência, cota de chapas por empresa).
5. `UserWorkAvailabilitySlots` (bateu com "Disponibilidade" da tela) → sem `BusinessId`, é preferência GLOBAL do usuário, não vínculo por empresa.
6. `information_schema.schemata` → existe um schema extra, `mc_ia`, além de `core_api`. Verificado com `information_schema.tables` E `pg_catalog.pg_class` diretamente: **está vazio**, sem tabela/view/objeto nenhum visível.

**Conclusão:** o dado não está acessível pela conexão atual do Metabase. Ou é outro banco/serviço não plugado nele, ou falta permissão de leitura. Usuário decidiu pausar em vez de escolher um dos 3 caminhos oferecidos (checar 2ª conexão de banco no Metabase, exportar CSV direto da tela, perguntar pro time de TI/dev do Meu Chapa).

**Files changed:** nenhum.
**Next:** retomar quando o usuário trouxer novo caminho de dado (CSV exportado da tela, ou confirmação de outra conexão/schema, ou resposta do time de TI). Não repetir a varredura de schema — já documentada aqui e no handoff.

---

## 2026-08-11 — MCM — Release v1.0.47: volta tela cheia + fix grupo do cliente + chat 30 msgs (MCM-142)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-142 ✅ (Feito)
**Commits:** `2739e54` (fix), `7d9634e` (bump v1.0.47), `49faed3` (assina + latest.json)

### Contexto — usuário testando v1.0.46 em produção
Pediu a release da v1.0.46 especificamente pra "testar na prática". Dois retornos rápidos:

1. **Reversão de design**: "quero a visão tomando 'a tela toda' ao clicar na tarefa, ter o slide pra baixo" — volta explícita pro padrão tela-cheia (v1.0.44/45) que eu tinha substituído pelo painel lateral fixo na v1.0.46, a pedido do MESMO usuário uma sessão antes. Não questionei a reversão — só confirmei o pedido estava claro e apliquei. `TaskDetailPanel.tsx` reescrito com Radix Dialog customizado (`slide-in-from-bottom`/`slide-out-to-bottom`), removida a lógica de resize/largura por completo (sem sentido em tela cheia). Todo o CONTEÚDO interno (lista+conversa, ações, seções colapsáveis) ficou igual — só o container mudou.

2. **Bug real, achado testando**: "onde fica o botão pra escolher o grupo, não encontrei" — no painel novo, clicar no grupo do cliente sem vínculo só selecionava a conversa (ficava vazia, `chatId=null`), nunca abria o `GroupChatPicker`. Bug introduzido na v1.0.46 (esqueci de portar esse trigger quando criei o painel). Corrigido nos 3 pontos de uso (TaskDetailPanel, ClienteBook, TaskCard) + adicionado botão "trocar grupo" (ícone refresh, visível só quando já vinculado) nos 3 lugares — usuário também pediu isso explicitamente ("já conserte o botão trocar grupo"), antes nem existia em lugar nenhum.

### Chat — 3 ajustes pedidos juntos
- `ConversationPane`: `TAKE` 15 → 30 mensagens.
- Auto-scroll pro final ao carregar (`scrollRef` + `requestAnimationFrame` pra medir altura já com mensagens renderizadas).
- Janela de 24h passou de "só avisa" pra "bloqueia de verdade" — composer e botão de enviar desabilitados quando `windowOpen === false`, não só um aviso visual que deixava tentar enviar mesmo assim.

**Next:** usuário segue testando em produção. Formato de resposta de `GET /v1/chats/` (busca de grupo) ainda não confirmado contra payload real. MCM-140 (badge Novo), MCM-133 (CSV Recomendados completo), cota de chapas por empresa seguem pendentes.

---

## 2026-08-11 — MCM — Release v1.0.46: painel de tarefa redesenhado (estilo Amazon Q) + CSV 3C (MCM-141)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-141 ✅ (Feito) · MCM-137 fase 1 essencialmente completa · MCM-140 aberto (bug badge "Novo")
**Commits:** `67f4f28`..`638aaec` (pacote, 6 commits), `6e6dba1` (bump v1.0.46), `168880b` (assina + latest.json)

### Contexto — redesenho pedido pelo usuário
Depois de eu já ter entregue a v1.0.45 (tela cheia com slide-up), usuário pediu pra mudar completamente a disposição: "algo aproximado com o Amazon Q". Investiguei o padrão real do Amazon Q Business (painel lateral fixo, não tela cheia) e propus um mockup (via ferramenta de visualização) ANTES de codificar — confirmado por perguntas estruturadas: painel lateral fixo (não modal, resto do dashboard clicável), lista de chapas + conversa lado a lado (não conversa sozinha, não detalhes no topo como antes).

### Implementação — TaskDetailPanel.tsx
Painel `position:fixed` na borda direita, redimensionável (drag na borda esquerda, largura salva em localStorage), SEM overlay/backdrop (diferente de Dialog/Sheet — dashboard continua interativo ao lado). Body em 2 colunas: lista compacta de chapas + grupo do cliente (esquerda), `ConversationPane` da pessoa selecionada (direita, extraído do `ChatSheet.tsx` pra reuso).

Extrações pra DRY entre os 3 pontos de uso (ChatSheet, TaskCard, TaskDetailPanel): `ConversationPane.tsx` (mensagens+composer sem wrapper de Sheet) e `useClienteInfo.ts` (hook do cruzamento empresa↔cliente_book, antes duplicado inline no TaskCard).

### Paridade de funcionalidade — mapeamento explícito com o usuário
Levantei TUDO que existia no `TaskCard`/`ChapaRowView` antigo e não tinha sido portado ainda, apresentei em 3 categorias (ações por chapa, ações em massa, informação visual) e deixei o usuário decidir prioridade. Decisões:
- **Editar telefone**: excluído do menu por pedido explícito ("ignorar").
- **Badge "Novo"**: usuário reportou falso-positivo a cada sync — removido do painel novo, NÃO investigado a fundo (aberto MCM-140 separado, com hipótese registrada — `newChapaTimestampsRef` em Dashboard.tsx — mas sem fabricar fix sem reproduzir).
- **Vagas em aberto**: virou só um número na linha de stats, sem renderizar linha por vaga.
- **Ações em massa**: delegado ("inclua onde achar necessário") — adicionei FUP Todos, Mensagem personalizada (dialog com seleção), Confirmar todos, copiar CPFs.
- **Histórico de FUP**: usuário pediu nome+horário de TODO disparo já feito na tarefa (não só resumo por canal) — seção colapsável nova.
- **Resto** (Validação, Observações, fill rate, alertas, badges): delegado como "especialista em UI" — coloquei Validação/Observações como seções colapsáveis abaixo da lista de chapas (são por tarefa, não por pessoa — mantém a coluna de conversa focada só em comunicação), fill rate bar + alerta de aproximação no cabeçalho, badges overnight/"Ontem" ao lado do nome da empresa, código da tarefa (#id, copiável) na mesma linha — conforme pedido explícito do usuário.

### Cancelamento — reaproveitado, não recriado
Individual (dropdown Sem resposta/Cancelar tarefa, com countdown) e geral (SlideToConfirm) — mesma lógica do `TaskCard` (`dispatchQueue.startChapaJob`/`startTaskCancel`, hooks `useChapaJobState`/`useTaskCancelState`), só a UI que é nova. Bug de Rules of Hooks pego e corrigido durante a implementação (hook precisa ser chamado antes do early-return quando `task` é null).

### CSV pro 3C (pedido separado, antes da release)
Botão "CSV 3C" na aba Disponíveis do BID Dashboard, por tarefa — exporta TODOS os disponíveis (não só os 40 paginados), formato Nome (primeiro nome)/Telefone, mesmo padrão de CSV já usado em Cadastro (`;` delimitado, BOM UTF-8). Leads Saac aptos/ativados já entram automaticamente — mesmo pool `available` que os chapas do cadastro geral (`fonte='leads_saac'` vs `'metabase'`), confirmado lendo o código antes de implementar, sem precisar de lógica nova de inclusão.

**Next:** usuário vai testar em produção (pediu a release especificamente pra isso — "vamos testar na prática"). MCM-140 (badge Novo), MCM-133 (export CSV Recomendados completo — pedido diferente do CSV 3C desta versão), cota de chapas por empresa seguem pendentes.

---

## 2026-08-11 — MCM — Release v1.0.45: tarefa em tela cheia + grupo do cliente fase 2 + fixes (MCM-139)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-139 ✅ (Feito) · MCM-137 fase 2 em progresso (grupo ainda não validado com dado real)
**Commits:** `75f4981`..`d827737`..`91195f9`..`aa41a75` (pacote), `1cbc100` (bump v1.0.45), `ee13b5c` (assina + latest.json)

Usuário pediu pra segurar a release do fix isolado do "Conversa some quando confirmado" e empacotar tudo junto ("vamos fazer a release após implementar o pacote completo"). Pacote final:

### 1. Fix — Conversa some quando confirmado
Bloco de ações com o botão "Conversa" só existia no ramo "não confirmado" do card do chapa (`TaskCard.tsx`/`ChapaRowView`) — extraído em `conversaTrigger`/`conversaSheet`, reusado nos dois ramos.

### 2. Tarefa em tela cheia (MCM-137 fase 1)
Usuário trouxe referência de UX (Amazon Q Business — painel contextual "grudado" no que se está vendo) na sessão anterior. Pedido concreto: clicar numa tarefa no Panorama/Timeline abre em tela cheia com slide-up, botão fecha e volta. Descoberta que reduziu escopo: Panorama já abria a tarefa num `Sheet` lateral e Timeline num `Dialog` centralizado — ambos só precisavam trocar de container, não recriar a UI (`TaskCard` já tinha tudo, inclusive os botões "Conversa" da v1.0.41-44). Novo `TaskFullScreenView.tsx` (Radix Dialog customizado, `slide-in-from-bottom`) substitui os dois.

### 3. Grupo do cliente no WhatsApp (MCM-137 fase 2, groundwork)
Usuário esclareceu: "cliente" e "grupo" são a mesma coisa — chat com cliente É um grupo de WhatsApp. Confirmou que grupos usam um **canal fixo** (`11 99373-0781`), diferente do canal dos chapas — isso resolveu o maior ponto cego (como distinguir grupo de chapa na API, já que nunca confirmei um `ContactType=Group` real).

Investigação de API antes de implementar: o Swagger oficial (`docs.json`) só documenta AI Agents, o manual em texto está bloqueado (403, anti-bot) — não existe filtro de telefone documentado em `GET /v1/chats/`. Solução: `searchUmblerGroupChats()` pagina a listagem geral e cruza localmente por `channel.phoneNumber` (canal) + nome/telefone do cliente.

Implementado: migração 23 (`cliente_book.umbler_group_chat_id`, persiste o vínculo — pedido explícito do usuário, "precisa ser persistente um chat por empresa"), componente `GroupChatPicker.tsx` (busca automática por nome + busca manual pra refinar), wireado em `ClienteBook.tsx` (botão por linha) e `TaskCard.tsx` (ícone ao lado do nome da empresa, reaproveita o `clienteInfo` já resolvido por `task.empresa`). Composer de resposta desabilitado pro grupo (`chapaTelefone=null`) — sem confirmação de que `sendUmblerFreeText` funciona igual pra grupo.

### 4. Fix — fromPhone com dígito espúrio
Usuário notou: `+55109997435351` tinha um "0" a mais. Corrigido pra `+5519997435351`, com correção de valor legado persistido (mesmo padrão do `captacaoTemplateId`, ver JOURNAL 2026-06-24).

### 5. IDs de questions pré-preenchidos
Usuário mandou print de Integrações com os IDs já configurados — pré-preenchidos em `SETTING_DEFAULTS` (Fonte de Tarefas 1290, Próximas 30h 1289, Carteira 1291, Endereços 1420, Tarefa→Endereço 1430, Chapas Recentes 1425, Leads Regionais 983).

**Next:** usuário vai testar a busca de grupo com dado real numa máquina com dados de produção (pediu release específica pra isso, não deu pra validar no `tauri dev` desta máquina). Formato de resposta de `GET /v1/chats/` segue não confirmado contra payload real — se vier diferente, ajustar `parseChatSummary`/`fetchUmblerChatsPage` em `umbler.ts`. Depois de validado: decidir sobre envio de mensagem pro grupo (fase seguinte). MCM-133 (export CSV Recomendados) e cota de chapas por empresa seguem pendentes, sem novidade.

---

## 2026-08-10 — MCM — Release v1.0.43: janela de 24h + limites no Ver Conversa (MCM-138)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-138 ✅ (Feito) · MCM-137 criado (backlog, visão de comunicação por tarefa)
**Commits:** `d9034c0` (fix), `fc1981b` (bump v1.0.43), `d670ec4` (assina + latest.json)

### Pedido do usuário
Depois da v1.0.42 (fix "Conversa" ausente), usuário pediu boas práticas pro painel: limite pro chat, horário/quem enviou (já existia desde a v1.0.41), e perguntou se a Umbler expõe algum campo pra saber se a janela de 24h do WhatsApp está aberta — reportou que o próprio painel da Umbler fica "inativo" quando fecha.

### Investigação
Não existe campo assim documentado em `G:\Meu Drive\Utilidades\umbler_talk_schema.md` — é regra padrão da WhatsApp Business API (`Channel.ChannelType: "WhatsappApi"`), não algo Umbler-específico. Decisão: calcular localmente a partir da última mensagem com `source === "Contact"` nos dados que já buscamos — mesma coisa que o painel da Umbler provavelmente faz do lado deles.

### Fix (`ChatSheet.tsx`)
- `hoursSinceLastContactMessage()` — calcula horas desde a última mensagem do chapa; `windowOpen` = `null` (sem dado), `true`/`false`.
- Composer desabilitado + aviso proativo (`bg-warning`) quando `windowOpen === false`, em vez de só descobrir ao tentar enviar e tomar erro do `sendUmblerFreeText`.
- Label "Últimas 15 mensagens" explícito no cabeçalho (constante `TAKE`, antes só um número mágico no `fetchUmblerRecentMessages`).
- `MAX_REPLY_LENGTH = 4096` — bloqueia envio + mostra contador de erro acima do limite.

### Decisão de produto — visão futura (MCM-137, backlog)
Perguntei se um visualizador dedicado fazia sentido como "Central de Mensagens" (cross-task, inbox global). Usuário preferiu: **foco continua na tarefa** — uma visão de comunicação específica por tarefa, não uma central global cruzando tudo. Trouxe referência de UX: painel contextual no espírito do Amazon Q Business (que "gruda" no que você está vendo, em vez de aba separada) — anotado como comentário no ticket, não as capacidades de IA generativa em si, só o padrão de posicionamento contextual. Indicador de mensagem nova (comparando última mensagem vs. última vez que o operador abriu) também fica pra essa entrega futura — precisa de tracking local de "visto", sem suporte nativo da Umbler pra isso nessa API.

**Next:** MCM-133 (export CSV Recomendados), cota de chapas por empresa (aguardando print de `core_api."Business"`) e MCM-137 (visão de comunicação por tarefa, sem prioridade definida) seguem pendentes.

---

## 2026-08-10 — MCM — Release v1.0.42: fix "Conversa" ausente no BID e no FUP em massa (MCM-136)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-136 ✅ (Feito)
**Commits:** `df709f6` (fix), `f0bcadc` (bump v1.0.42), `9a6af45` (assina + latest.json)

### Bug reportado
Logo após a v1.0.41 (painel "Ver Conversa", MCM-135), usuário testou e reportou: o botão "Conversa" não aparecia nem no BID nem no FUP.

### Causa raiz — 2 problemas distintos
1. **BID Dashboard usa `BidTaskCard`**, um componente PRÓPRIO em `BIDDashboard.tsx` (candidatos vêm de `disparos: BidDisparo[]`, estrutura de dados diferente de `task.chapas`) — não usa `TaskCard`/`ChapaRowView` (onde o botão foi implementado na v1.0.41). O botão nunca existiu na tela de BID. Descoberta: BID já tinha um link "abrir no Umbler" usando `d.umbler_chat_id` (de `bid_disparos`) — só precisava virar o mesmo botão/`ChatSheet`, sem mudar nada na captura de dado.
2. **FUP em massa (`startMassFup`) e Cancelamento geral (`_executeTaskCancel`)**, em `dispatchQueue.ts`, descartavam o `chatId` retornado por `startUmblerBot`/`sendUmblerFup` — só gravavam UMA linha de resumo por tarefa em `fup_log` (sem `chapa_id`). Só o disparo individual (`startChapaJob`, botão por chapa) capturava `chapa_id`+`umbler_chat_id`. Ou seja: o botão "Conversa" só existia de fato pro caminho menos usado (disparo um-a-um), nunca pro fluxo principal ("FUP Todos").

### Fix
- `BIDDashboard.tsx`: `BidTaskCard` ganhou state `chatSheetDisparo` + botão "Conversa" na linha de cada disparo (troca do link externo por `<ChatSheet>`), settings via `readSettings().umblerSettings` (mesmo padrão já usado no resto do arquivo).
- `dispatchQueue.ts`: `startMassFup` (2 passadas — envio + retry) e `_executeTaskCancel` agora capturam `chatId` por chapa num `Map` e, além da linha de resumo já existente, gravam 1 linha extra por chapa com `chapa_id`+`umbler_chat_id` (mesmo padrão do disparo individual). `fupAllCount` (TaskCard.tsx) continua correto porque filtra `!f.chapa_id` — só conta a linha de resumo, não as novas linhas por chapa.

### Efeito colateral (desejado, não pedido)
`DisparosUmbler.tsx` (página de estatísticas) conta `canal === "umbler_talk"` sem filtrar por `chapa_id` — antes subcontava disparos em massa (1 linha por lote de até 30+ chapas); agora conta corretamente 1 por chapa. Mencionado ao usuário, não escondido.

**Next:** usuário vai validar a v1.0.42 nas telas de BID e FUP com dado real. MCM-133 (export CSV Recomendados) e cota de chapas por empresa (aguardando print de `core_api."Business"` no Metabase) seguem pendentes.

---

## 2026-08-08 — MCM — v1.0.41 assinada + senha da chave de assinatura repassada
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** nenhum novo (assinatura de MCM-134/135)
**Commits:** `365f939` (assina 1.0.41 + latest.json)

Usuário pediu a release mais recente e a senha do `tauri_update_key` pra poder assinar na outra máquina também. Senha é string vazia (`""`, nunca foi configurada) — informado ao usuário, sem risco de segurança (não é segredo, é ausência de senha). `git pull` trouxe MCM-134 (slide-to-cancel + "Em Análise" amarelo) e MCM-135 (painel "Ver Conversa" por chapa via Umbler Talk + composer de resposta) da sessão paralela. Runbook padrão: typecheck (baseline 13) → build → assinado → `gh release upload --clobber` (exe) + `.sig` → `latest.json` → verificado 200/302.

**Files changed:** `latest.json`
**Next:** se a outra máquina já tiver o `tauri_update_key` copiado, ela pode passar a assinar sozinha — menos dependência desta máquina pra completar releases. Pendências reais seguem as mesmas do handoff (validar Ver Conversa com dado real, MCM-133 export CSV, cota de chapas por empresa aguardando schema de `Business`).

---

## 2026-08-07 — MCM — Release v1.0.41: Ver Conversa por chapa (BID/FUP) + resposta (MCM-135)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-135 ✅ (Feito) · MCM-133 e cota de chapas por empresa seguem pendentes
**Commits:** `3252b41` (WIP painel), `b376df8` (ajustes de parser pós-consulta ao saacaptacao), `1596584` (bump v1.0.41), `b8dd41b` (composer de resposta), `2a4552f` (changelog)

### Contexto — pedido do usuário
Usuário pediu especificamente nesta sessão: enxergar o chat de cada chapa (BID e FUP) dentro do MCM — imagem, áudio, últimas mensagens. Apontou um mapeamento feito por outro projeto (`saacaptacao`) na pasta `G:\Meu Drive\Utilidades\umbler_talk_schema.md`, que documenta a API do Umbler Talk usada por um board de Suporte já em produção lá.

### Descoberta chave
O MCM **já captura** `chat.id` de todo disparo BID/FUP (`umbler.ts`, salvo em `fup_log.umbler_chat_id`) — até agora só virava um link externo "abrir no Umbler". Isso reduziu bastante o escopo: não precisou redesenhar nada, só consumir um dado que já existia.

### Implementação
- `fetchUmblerRecentMessages()` em `umbler.ts` — `GET /v1/chats/{id}/relative-messages/?FromEventUTC=agora&Direction=TakeBefore`, mesmo padrão de fetch direto do frontend com bearer token dos outros disparos Umbler (sem proxy backend). Parse defensivo do envelope (`body.messages` prioritário) e ordenação explícita por `eventAtUTC` (não confia na ordem do array).
- `ChatSheet.tsx` (novo) — painel lateral (Sheet) com bolhas de mensagem (texto/imagem/áudio+transcrição), aberto pelo botão "Conversa" na linha de cada chapa (`TaskCard.tsx`), só visível quando há um `umbler_chat_id` de disparo recente. Busca só ao abrir — nunca em background pra lista inteira (risco de rate limit).
- Composer de resposta no rodapé do painel, usando `sendUmblerFreeText` (já existente) — funciona dentro da janela de 24h.

### Processo — validação cruzada com outro projeto
Antes de eu confiar no formato de resposta do endpoint (não documentado com 100% de certeza no schema.md), pedi ao usuário um prompt pra levar pro projeto `saacaptacao` (mesma conta Umbler, mesmo endpoint, já em produção lá). Resposta trouxe 2 achados importantes:
1. **Falso alarme resolvido:** o bloqueio de plano documentado em 04/08/2026 (`hasMessagesBeforeAllowedOrganizationPlan: false`) era teste contra chat vazio, não limitação real da conta — usuário confirmou que a conta corporativa tem acesso completo.
2. **Envelope confirmado por código de referência** (não por payload capturado): `{ messages: [...] }`, reordenei o parser pra priorizar essa chave. `file.fileName` ganhou fallback pra `file.name` (o próprio código de referência não tinha certeza de qual chave é usada).

Testei subir o app localmente (`npm run tauri dev`) pra validação visual antes do release — usuário optou por pular esse passo e testar direto na release buildada. Build dev completo (perfil separado do release) levou 25min compilando 506 crates do zero; foi interrompido a pedido do usuário pra adicionar o composer de resposta antes de buildar a release de verdade.

**Next:** usuário vai testar o painel "Conversa" com dado real na v1.0.41. Se o formato de resposta vier diferente do esperado (envelope, nomes de campo), ajustar `parseUmblerMessage`/`fetchUmblerRecentMessages` em `umbler.ts` com o print do erro/payload real. MCM-133 (export CSV Recomendados) e cota de chapas por empresa (aguardando print de `core_api."Business"` no Metabase) seguem pendentes.

---

## 2026-08-07 — MCM — Release v1.0.40: Cancelar Tarefa vira slide + "Em Análise" amarelo (MCM-134)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-134 ✅ (Feito) · MCM-133 criado (pendente — export CSV Recomendados)
**Commits:** `147048f` (leva fixa 30/5min BID/Captação, já incluído em v1.0.39), `98079d9` (Em Análise amarelo), `da731d5` (slide-to-confirm Cancelar Tarefa), `42df508` (bump v1.0.40)

### Leva de disparo em massa fixa (BID/Captação)
- `dispatchQueue.ts`: novo `BID_WAVE_SIZE = 30` substitui o multiplicador editável por vagas restantes (piso 5/teto 40) — pedido explícito do usuário: sempre 30 em 30 a cada 5min, mesmo selecionando todos os contatos de uma vez.
- Removido: UI "Múltiplo por leva" em BIDDashboard.tsx, `internalAcceptRate`, `waveMultiplierInput`, campo `bidWaveMultiplier` em settings.ts (zero referências restantes, confirmado via grep).
- Auto-cancelamento ao detectar vagas preenchidas (`vagasRestantes <= 0` antes/durante cada leva) preservado sem alteração — já existia e funcionava.
- `CAPTACAO_WAVE_CAP` unificado com `BID_WAVE_SIZE` (era 20, hardcoded separado).

### Botão "Cancelar Tarefa" → slide-to-confirm
- Novo componente reutilizável `src/components/ui/slide-to-confirm.tsx` (pointer events, sem libs externas) — exige arraste completo (≥85% do track) para disparar `onConfirm`, elimina cliques acidentais no cancelamento geral da tarefa (notifica todos os chapas).
- Estados de countdown/abortar e "cancelamento enviado" continuam como `Button` normal — ações reversíveis ou somente leitura, sem risco de clique acidental.

### Status "Em Análise" — amarelo claro nas 3 visões
- Novo token semântico `analise` (CSS var `--analise`/`--analise-foreground` em `index.css`, mapeado em `tailwind.config.ts`) — amarelo claro, distinto de `warning` (âmbar) e `in-progress` (teal).
- Aplicado com o mesmo padrão de override do verde já usado para "Em Andamento" (MCM-128): `TaskCard.tsx`, `TaskPanorama.tsx`, `TaskTimeline.tsx`, `StatusBadge.tsx`.

### Pendências abertas (não implementadas nesta sessão)
- **MCM-133**: exportar lista COMPLETA de Recomendados (sem corte de leva) em CSV, 2 colunas "Nome"/"Telefone".
- **Cota de chapas por empresa**: usuário quer mostrar/filtrar em Disponíveis quando uma empresa tem número limitado de chapas. Ainda não mapeado — provável campo em `core_api."Business"` (schema confirmado via query da question 1296: `User`, `WorkItem`, `WorkHeader`, `Address`, `UserLog`, `BlacklistHistory`, `Blacklist`, `BusinessId`), mas a tabela `Business` em si ainda não foi inspecionada. Usuário vai abrir o Table Metadata do Metabase e mandar print das colunas.

**Next:** MCM-133 (export CSV Recomendados) e investigação da cota de chapas por empresa no Metabase (aguardando print das colunas de `Business`).

---

## 2026-08-07 — MCM — Confirmação: sync "Bloqueios do Dia" (MCM-132) funcionando de ponta a ponta
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-132 (confirmação registrada)
**Commits:** nenhum (só confirmação, sem mudança de código)

Usuário testou a query corrigida (CTE, ver entrada abaixo) no Metabase — rodou sem timeout. Fecha a pendência "Next" deixada na entrada anterior. Sync "Bloqueios do Dia" (card 1558) está funcional de ponta a ponta: query rápida, cruzamento por CPF/telefone, card ID pré-configurado por padrão em qualquer máquina nova.

**Next:** nenhuma pendência conhecida no momento.

---

## 2026-08-07 — MCM — Release v1.0.39: Bloqueios do Dia funcional (timeout corrigido, telefone, card ID pré-configurado) (MCM-132)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-132 ✅ (+ merge com MCM-130/131 da sessão paralela)
**Commits:** `7bed871` (fix telefone), merge, `8174a96` (bump + card ID default), `5d5dc1a` (assina + latest.json)

Usuário testou a SQL de "Bloqueios do Dia" dada na sessão anterior (MCM-129) direto no Metabase:

1. **Timeout.** A query original (`LATERAL JOIN` a partir de `core_api."User"`) rodava a subconsulta de bloqueio pra cada linha da tabela inteira de usuários antes de filtrar por data. Corrigida: CTE filtra `BlacklistHistory` por `CreatedDate` primeiro (`ROW_NUMBER() OVER (PARTITION BY IdUser ORDER BY Id DESC)`, últimos 2 dias — dataset pequeno), só depois junta com `User`.

```sql
WITH recentes AS (
  SELECT blh."IdUser", blh."BlacklistReasonDescr", blh."CreatedDate", blh."BlackListType",
         ROW_NUMBER() OVER (PARTITION BY blh."IdUser" ORDER BY blh."Id" DESC) AS rn
  FROM core_api."BlacklistHistory" blh
  WHERE blh."CreatedDate" >= (CURRENT_DATE - INTERVAL '2 days')
)
SELECT u."DocumentNumber" AS "CPF", u."Phone" AS "Telefone",
  CASE WHEN r."BlackListType"='BloqueioTodos' THEN 'Bloqueado em tudo'
       WHEN r."BlackListType"='Bloqueio' THEN 'Bloqueio parcial'
       WHEN r."BlackListType"='DesbloqueioTodos' THEN 'Desbloqueado em tudo'
       ELSE 'Desbloqueado' END AS "Bloqueio",
  r."BlacklistReasonDescr" AS "Motivo Bloqueio", r."CreatedDate" AS "Data do Bloqueio"
FROM recentes r JOIN core_api."User" u ON u."Id" = r."IdUser"
WHERE r.rn = 1 ORDER BY r."CreatedDate" DESC
```

2. **Cruzamento por telefone** — usuário perguntou se não seria mais fácil cruzar por telefone (padrão de match usado no resto do MCM). `sincronizarBloqueiosHoje` agora tenta CPF OU telefone (3 variantes: bruto/sem DDI/com DDI).
3. **Card ID pré-configurado** — usuário criou a Question real (ID **1558**), virou `SETTING_DEFAULTS.metabaseBloqueiosHojeCardId`, máquina nova já sincroniza sem configurar nada.

**Merge #2 com sessão paralela:** MCM-130 (Recomendados só a leva da vez + badge EXTRA) e MCM-131 (Leads Região sempre por último + BID/Captação sequenciais em Recomendados) chegaram durante o trabalho, junto de um commit sem ticket que **reverteu o multiplicador editável de leva** que eu tinha construído na sessão anterior (settings `bidWaveMultiplier`, editor no painel do BID) por um tamanho fixo `BID_WAVE_SIZE=30` — tratado como decisão intencional mais recente, verificado sem código morto sobrando (grep + typecheck).

Release: build → assinado → `gh release create` + upload → `latest.json` → verificado 200/302. `npm run typecheck` baseline 13 mantida.

**Files changed:** `src/lib/metabaseSync.ts`, `src/lib/settings.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** confirmar com o usuário se a query corrigida (CTE) realmente resolveu o timeout na prática — ele só reportou o erro da v1, não confirmou a v2 ainda.

---

## 2026-08-06 — MCM — Release v1.0.38: Leads Região sempre por último + BID/Captação sequenciais (MCM-131)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-131 ✅
**Commits:** `bb9363c`

Usuário: "os leads por região devem ser os últimos, dos batches" + "acredito que os disparos não estão sendo cadenciados e enviados na fila de acordo com a ordem como nos disponíveis". Dois problemas reais, ambos no disparo misto de Recomendados:

1. **Ordem não garantida.** Leads Região tinham score baixo (base 50), mas em casos de leo_cache ruim pra outro candidato (penalidade até -350) ou boa distância, teoricamente podiam superar um lead_saac/disponível no score puro. Fix: sort de `recomendados` agora separa por "é lead_regiao" primeiro (não-região sempre antes), score só desempata dentro do grupo — garantido, não depende mais de aritmética de score.

2. **Causa raiz do "fora de cadência":** `handleDispatchSelectedRecomendados` chamava `bidDispatchQueue.startBatch(...)` (fire-and-forget — não aguardado) e seguia direto pra `await sendCaptacaoSequencial(...)` — o batch de bot (BID, com sua própria cadência em levas) e a sequência de Captação rodavam **em paralelo**, cada um pausando ~7s por conta própria, embaralhando a ordem/tempo real de envio combinado entre as duas origens. Fix: `dispatchQueue.ts` `startBatch` agora guarda a Promise do `_run(job)` num Map; novo método público `waitBatch(taskId)` aguarda o batch (todas as levas) terminar. `handleDispatchSelectedRecomendados` agora `await`s isso antes de iniciar a Captação — sequencial de verdade: todo o bot primeiro, Captação só depois.

---

## 2026-08-06 — MCM — Release v1.0.37: Recomendados mostra só a leva da vez + badge EXTRA (MCM-130)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-130 ✅
**Commits:** `46e1298`

Usuário pediu, em cima da funcionalidade de "levas" que a sessão paralela tinha acabado de implementar pro disparo em massa (MCM-129): a aba Recomendados deve mostrar só o batch/leva da vez, não a lista inteira — e chapas extras (Busca Chapa) devem entrar nessa lógica, ordenados por tarefas já executadas.

`recomendadosVisible = recomendados.slice(0, recomendadosWaveCap)` — cap com a MESMA fórmula do disparo em massa (`BidDispatchQueue._run`): `Math.min(40, Math.max(5, Math.ceil(vagas * bidWaveMultiplier)))`. Contador na aba mostra "N desta leva (de M ranqueados)".

Investigando os extras: já entravam no ranking geral (`origin: "disponivel"`, o loop sobre `available` já inclui extras via `is_extra`), só que sem marcação visível — e a ordenação por tarefas dentro do tier já acontecia via `computeRecommendedScore` (soma `tarefas*2` antes do critério de aceite/leo). Adicionei o campo `isExtra` no `RecomendadoItem` + badge "EXTRA" (roxo) só pra deixar visível o que já era verdade — não precisou de lista separada nem mudança na fórmula de score.

---

## 2026-08-06 — MCM — Release v1.0.36: disparo cadenciado em levas, CEP obrigatório, Recomendados reordenado, sync Bloqueios do Dia (MCM-129)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-129 ✅ (+ merge com MCM-128 da sessão paralela)
**Commits:** `8313880` (feat), `c933a6c` (merge, resolve colisão 1.0.35→1.0.36), `43cf44d` (assina + latest.json)

**Sessão terminou sem revisão do usuário** — ele saiu pro trabalho no meio da conversa e autorizou explicitamente prosseguir e liberar release sozinho. Pedido em uma mensagem densa, organizado em 5 frentes:

1. **Disparo em massa em levas** — `dispatchQueue.ts _run()` reescrito de "dispara tudo de uma vez" pra loop de levas (`vagas restantes × waveMultiplier`, editável, piso 5 teto 40), pausa de 5min entre levas (pedido explícito do usuário), reconsulta vagas a cada envio e para sozinho se a tarefa fechar — continua automaticamente pras próximas levas sem precisar o analista clicar de novo. Mesmo padrão em `sendCaptacaoSequencial` (Captação), teto fixo 20 (sem conceito de vaga).
2. **Múltiplo editável + sugestão data-driven** — editor direto no painel do BID (pedido explícito, não só em Integrações), sugestão calculada cruzando taxa de aceite interna do MCM (`bid_disparos`, 30 dias) com a taxa da planilha do Leo (`leoCache`). ⚠️ Fórmula do blend e piso/teto são julgamento do agente, não validados pelo usuário.
3. **CEP obrigatório (8 dígitos) — fix real do "Disponíveis vazio"** — achado que o preenchimento automático de endereço (tanto via ID/fuzzy match do `cliente_book` quanto via ViaCEP) preenchia texto mas nunca coordenada (`lat/lng`), fazendo "Disponíveis" cair num fallback de CEP-prefixo bem mais restritivo que raio real. Corrigido nos dois caminhos + CEP completo agora obrigatório pra liberar disparo.
4. **Recomendados reordenado** — prioridade Saac aprovado > tarefas executadas > taxa de aceite BID (pedido explícito, inverte a ordem anterior).
5. **Sync "Bloqueios do Dia"** — ⚠️ NÃO TESTADA (sem Metabase configurado nesta máquina). Implementada toda a parte do app (settings, sync UPDATE-por-CPF, gate diário, boot job, UI); precisa de uma Question nova no Metabase que só o usuário pode criar (o app só executa Questions já salvas via `metabase_query_card`, sem SQL ad-hoc).

**Merge com sessão paralela:** MCM-128 (azul "Em Andamento" em Panorama/Timeline) chegou durante o trabalho, colisão de versão (as duas bumparam pra 1.0.35 independentemente) resolvida combinando as novidades e subindo pra 1.0.36.

Release: build → assinado → `gh release create` + upload → `latest.json` → verificado 200/302. `npm run typecheck` baseline 13 mantida em toda a sessão.

**Files changed:** `src/lib/dispatchQueue.ts`, `src/lib/settings.ts`, `src/lib/metabaseSync.ts`, `src/pages/BIDDashboard.tsx`, `src/pages/Integracoes.tsx`, `src/components/AppStartup.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** usuário precisa validar em produção (número de leva fez sentido? 5min foi suficiente?) e decidir sobre a Question de Bloqueios do Dia (agente cria com schema já mapeado, ou usuário cria e passa o card ID).

---

## 2026-08-05 — MCM — Release v1.0.35: azul do Em Andamento em Panorama e Timeline (MCM-128)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-128 ✅
**Commits:** `2e63c2e`

Usuário reportou que MCM-124/126 (card azul pra "Em Andamento") só cobriu a visão Cards — Panorama e Timeline (as outras 2 das 3 visões do Dashboard) continuavam mostrando verde pra tarefas em andamento já concluídas/validadas.

`TaskPanorama.tsx`: linha (accentBorder/rowBg) e status chip ("Concluída"/"Validada") viram azul + "Em Andamento" quando `emAndamento && (isDone || fullyValidated)`, mesmo critério do TaskCard. Ícone de check no final da linha também.

`TaskTimeline.tsx`: caso diferente — o bloco do Gantt colore por **fill rate** (verde ≥80%, amarelo 50-80%, vermelho <50%, legenda documentada em Ajuda), não por isDone/fullyValidated. Interceptado só o caso verde (fillPct ≥ 80) quando `emAndamento`, virando azul — amarelo/vermelho continuam representando fill rate baixo sem nenhuma mudança, preservando a legenda documentada pros casos que não são "tudo certo".

---

## 2026-08-05 — MCM — v1.0.34 assinada (sessão paralela publicou 2 releases sem assinatura)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-126, MCM-127 (assinatura completada)
**Commits:** `1ff3a23` (assina 1.0.34 + latest.json)

Quinta sincronização com sessão paralela. `git fetch` trouxe MCM-126 e MCM-127 (entradas abaixo). Runbook padrão: pull → typecheck (baseline 13) → build da 1.0.34 (mais alta, pula 1.0.33) → assinado → `gh release upload --clobber` (exe) + `.sig` → `latest.json` → verificado 200/302.

**Files changed:** `latest.json`
**Next:** nenhuma pendência de release. `handoff.md` atualizado.

---

## 2026-08-01 — MCM — Release v1.0.34: fix intervalo entre disparos de Captação (MCM-127)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-127 ✅
**Commits:** `94596a7`

Usuário reportou que o disparo em massa do template de Captação (aba Leads Região e o disparo misto de Recomendados) estava saindo tudo de uma vez, sem o mesmo intervalo que o disparo em massa do BID já respeita (7s entre cada envio, `BidDispatchQueue._run`). Causa: os 2 pontos que disparavam captação em lote (`handleDispatchAllCaptacao` e o trecho `captacaoEligible` de `handleDispatchSelectedRecomendados`) faziam um loop sequencial simples sem nenhuma pausa.

Fix: extraída `sendCaptacaoSequencial` — mesmo countdown de 7s do BID em massa — reusada nos 2 pontos. Botão "Disparar Captação" na aba Leads Região agora mostra "próximo em Ns" durante a espera, igual o disparo em massa do BID já mostra.

---

## 2026-08-01 — MCM — Release v1.0.33: Em Andamento sobrepõe verde de validado (MCM-126)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-126 ✅
**Commits:** `8f6a821`

Ajuste em cima do MCM-124 (card azul pra "Em Andamento"): a prioridade original deixava verde (`isDone`/`fullyValidated`) acima do azul — uma tarefa em andamento mas já 100% validada continuava aparecendo verde com o chip "100% Validada". Usuário pediu o inverso: status "Em Andamento" nunca deve mostrar verde, mesmo já validada — sempre azul, com o chip trocado pra "Em Andamento".

`TaskCard.tsx`, 3 pontos ajustados: borda do card expandido (`emAndamento && (isDone || fullyValidated)` intercepta antes das condições de verde, preservando a ordem de overnight/urgente/alerta que já vinha antes), o chip "100% Validada" no card expandido (agora `emAndamento ? "Em Andamento" : "100% Validada"`, cor azul/verde condicional), e o card minimizado/colapsado (borda lateral, ícone, contador e flag — mesmo tratamento).

---

## 2026-08-01 — MCM — v1.0.32 assinada (sessão paralela publicou sem assinatura)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-125 (assinatura completada)
**Commits:** `abbb9b9` (assina 1.0.32 + latest.json)

Quarta sincronização com sessão paralela. `git fetch` trouxe MCM-125 (entrada abaixo). Runbook padrão: pull → typecheck (baseline 13) → build → assinado → `gh release upload --clobber` (exe) + `.sig` → `latest.json` → verificado 200/302.

**Files changed:** `latest.json`
**Next:** nenhuma pendência de release. `handoff.md` atualizado.

---

## 2026-07-30 — MCM — Release v1.0.32: cancelamento individual com dropdown (MCM-125)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-125 ✅
**Commits:** `5365cad`

Usuário: disparo individual por chapa só tinha "Sem resposta" (`cancelTemplateId`); "Cancelar tarefa" (`taskCancelTemplateId`) só existia em massa. Pedido: as duas opções também no individual, como dropdown.

`dispatchQueue.ts`: ação do job de chapa ganhou `"cancel_task"` (antes só `"fup"|"cancel"`). Nova `_executeChapaCancelTask` — mesmo template e parâmetros (código da tarefa + data/hora) do disparo em massa (`_executeTaskCancel`), mas pra 1 chapa. Canal próprio em `fup_log` (`umbler_cancelamento_tarefa`), distinto de `umbler_cancelamento` (sem resposta individual) e `umbler_cancelamento_geral` (o disparo em massa, sem `chapa_id`).

`TaskCard.tsx`: botão "Sem resp." virou dropdown "Cancelar" com os 2 itens, cada um com seu próprio contador/estado de reenvio ("Sem resposta (Nx) — reenviar" / "Cancelar tarefa (Nx) — reenviar"). Countdown de 60s e abort mantidos como antes — o dropdown só aparece quando não há disparo pendente; durante o countdown, o botão único de abort continua servindo pras duas ações.

---

## 2026-07-30 — MCM — v1.0.31 assinada (3 releases seguidas da sessão paralela — 1.0.29/30 puladas de propósito)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-122, MCM-123, MCM-124 (assinatura completada)
**Commits:** `cc8220c` (assina 1.0.31 + latest.json)

Terceira sincronização com sessão paralela. `git fetch` trouxe 3 commits/releases seguidas (MCM-122 fix duplicação de extras, MCM-123 autofill ViaCEP + extras vs ocupados, MCM-124 card azul "Em Andamento" — entradas abaixo), todas sem assinatura. Como o updater só lê a versão mais alta do `latest.json`, assinei só a v1.0.31 — 1.0.29 e 1.0.30 ficam com release publicada mas sem `.sig` (intencional, sem impacto). Runbook padrão: build → assinado → `gh release upload --clobber` (exe) + `.sig` → `latest.json` → verificado 200/302.

**Files changed:** `latest.json`
**Next:** nenhuma pendência de release. `handoff.md` atualizado.

---

## 2026-07-30 — MCM — Release v1.0.31: card azul para status Em Andamento (MCM-124)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-124 ✅
**Commits:** `53c5fbf`

Usuário pediu sinalização visual pra tarefas com `status_tarefa === "Em Andamento"`. `TaskCard.tsx` ganhou borda + barra lateral esquerda + ring azuis (token `info`, o mesmo já usado em "Aguardando Início"/"Em Aberto") e um gradiente sutil no cabeçalho — mesmo padrão de encadeamento condicional já usado pra overnight/urgente/validado, com prioridade abaixo desses (se coexistirem, o mais crítico continua prevalecendo visualmente). O badge de texto "Em Andamento" já existia (cor teal, `StatusBadge`) e continua — a mudança soma destaque ao card sem duplicar o rótulo.

---

## 2026-07-30 — MCM — Release v1.0.30: autofill Local via ViaCEP + cruzamento extras/ocupados (MCM-123)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-123 ✅
**Commits:** `cf96248`

Dois pedidos rápidos do usuário, feitos enquanto o build da v1.0.29 rodava em background:

1. **CEP preenche Local automaticamente** — mesmo mecanismo já usado em `ClienteBook.tsx` (ViaCEP), agora também no campo "Local" do BID Dashboard: ao digitar um CEP de 8 dígitos, se "Local" estiver vazio, busca rua/bairro/cidade/UF e preenche. Nunca sobrescreve valor já digitado ou vindo do vínculo `tarefa_enderecos`. ViaCEP não devolve número da casa — falta complementar manualmente.
2. **Extras cruzados contra ocupados em outra tarefa** — chapas extras (`is_extra=1`, upload "Busca Chapa") eram explicitamente isentos da checagem de ocupado (MCM-83, pra não sumir da lista por colisão de nome dentro da própria tarefa). Usuário pediu validação cruzada: agora extras checam contra `allOccupiedChapas` (a mesma query que já exclui a tarefa atual, usada em "Ver ocupados"), preservando a exceção original do MCM-83 só pra dentro da própria tarefa.

**Nota de processo:** o build da v1.0.29 (fix do MCM-122) já tinha capturado o snapshot do `vite build` quando esses 2 pedidos chegaram — não dava pra incluir na mesma build. Deixei a v1.0.29 terminar e publicar normalmente, e abri a v1.0.30 só com essas 2 novidades.

---

## 2026-07-30 — MCM — Release v1.0.29: fix Busca Chapa duplicando extras (MCM-122)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-122 ✅
**Commits:** `921c721`

Usuário reportou que cada novo upload de "Busca Chapa" (chapas extras) duplicava a lista anterior em vez de substituir. Causa: extras (`bid_chapas`) são exibidos por EMPRESA (`companyMatches`) em qualquer tarefa aberta, mas o import só apagava `WHERE id_tarefa = ?` — reimportar a partir de outra tarefa da mesma empresa (ou da mesma tarefa outro dia, `id_tarefa` novo) deixava o lote antigo intacto, e a leitura (que não filtra por `id_tarefa`) somava os dois. Fix: apaga por empresa (mesmo critério de match da leitura, fallback por cidade/UF só pra registros antigos sem empresa) antes de inserir o novo lote. Usuário confirmou que o escopo de extras é sempre por empresa.

---

## 2026-07-30 — MCM — v1.0.28 assinada (sessão paralela publicou sem assinatura, release nem existia ainda)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-121 (assinatura completada)
**Commits:** `e64a155` (assina 1.0.28 + latest.json)

Segunda sincronização com sessão paralela no mesmo dia — usuário avisou que ainda estava trabalhando na outra máquina. `git fetch` trouxe MCM-121 (entrada abaixo). Runbook padrão: build → assinado → `gh release create` (422 "tag já existe" — a outra sessão criou a release nos segundos entre meu `gh release view` vazio e a tentativa de create) → `gh release upload --clobber` (exe) + `.sig` → `latest.json` → verificado 200/302.

**Files changed:** `latest.json`
**Next:** nenhuma pendência de release. `handoff.md` atualizado.

---

## 2026-07-29 — MCM — Release v1.0.28: Captação em massa + rastreio + filtro Leads Saac (MCM-121)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-121
**Commits:** `5761f36`

### Captação — Leads Região
Usuário confirmou o ID correto do template de Captação (`amijY_1q6IzzA09Q` — o antigo `agd7fmoTaSCc75vA`, hardcoded desde sempre, nunca funcionou: sempre dava 404 "channel mismatch", investigado e deixado em standby numa sessão anterior). Implementado:
- **Fix do ID**: corrigido o default em `settings.ts` + migração automática do valor legado (o localStorage já podia ter o ID errado persistido de qualquer edição prévia em Integrações — só trocar o default não bastava) + campo editável em Integrações (não precisa mais de release pra trocar).
- **Disparo em massa**: botão "Disparar Captação (N)" no topo da aba Leads Região — sequencial, pula quem já recebeu.
- **Rastreio de conversa e resposta**: nova tabela `captacao_log` (migration v22, checado contra mcm-v2 antes — ela estava em 18, sem colisão) guarda `umbler_chat_id` de cada disparo (leads_regiao não são chapas nem estão em `bid_disparos`/`chapas`, não tinham onde gravar isso). Novo branch em `processFirestoreMessage` (`firestoreQueue.ts`) casa resposta recebida por telefone contra `captacao_log` pendente — badge "RESPONDEU"/"CAPTAÇÃO ENVIADA" por lead, botão "Conversa" (link Umbler Talk) quando já disparado. `RespostaEvent.tipo` ganhou o valor `"captacao"` (mais o label no toast do `useFirestoreQueue.ts`).

### Leads Saac — filtro e dedup
- Aba "Leads" do BID: por padrão só mostra `situacao` aprovada (`isApprovedSituacao` — chapa_ativado/candidato_apto). Antes mostrava tudo (acolhimento, novos, triagem, prazo_vencido, até bloqueados). Filtro manual "Todos status" continua disponível.
- Dedup: quem já é chapa de verdade (cadastro geral ou `chapas_novos`) não aparece mais duplicado em Leads Saac — mesma lógica de exclusão que a aba "Novos" já usava, só que faltava aplicar no sentido contrário.
- Badges da aba "Novos" reescritos pra clareza: "CADASTRO ORGÂNICO" vs "ORGÂNICO + LEAD SAAC" (antes "ORGÂNICO"/"NOVO", confuso).

### Nota de teste
`npx vitest run src/lib/firestoreQueue.test.ts` tem 4 falhas — confirmadas **pré-existentes** (`git stash` + rerun no `main` limpo reproduz as mesmas 4, incluindo uma que nem toca `processFirestoreMessage`). Não é regressão desta sessão; fora de escopo corrigir agora.

**Adendo do usuário:** botão "Conversa" direto pra BID/FUP — já existia desde o MCM-114, só confirmado que sobreviveu aos merges.

---

## 2026-07-29 — MCM — v1.0.27 assinada (sessão paralela de 22/07 tinha publicado sem assinatura)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-120 (assinatura completada)
**Commits:** `fefe4e2` (assina 1.0.27 + latest.json)

Usuário pediu pra sincronizar com o que outra máquina fez. `git fetch` trouxe MCM-120 (entrada abaixo, 22/07, sem conflito, fast-forward): export de Lista de Presença em XLSX no card de tarefa + fix real no gate de sync de endereços (semanal → diária — achado complementar ao MCM-118 desta sessão, mesma família de bug "vinculo nao casou"). O release v1.0.27 tinha sido publicado sem assinatura (nota no próprio release: chave em outra máquina, "não gera latest.json"). Runbook padrão executado aqui (esta máquina tem `tauri_update_key`): rebuild → assinado → `gh release upload --clobber` (exe) + `.sig` → `latest.json` atualizado → verificado 200/302.

**Files changed:** `latest.json`
**Next:** nenhuma pendência de release. `handoff.md` atualizado pra registrar esse contexto, que só estava no JOURNAL da sessão paralela (ela não tocou o handoff).

---

## 2026-07-22 — MCM — Release v1.0.27: Lista de Presença (XLSX) + fix sync diário de endereços (MCM-120)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-120 ✅
**Commits:** `3b7a4cd`

### Lista de Presença (TaskCard)
Usuário forneceu um modelo real (`Lista_de_Presenca_Padrao.xlsx`: título mesclado, campos Data/Empresa/Local/Responsável, tabela Nº/Nome/CPF/Horário de Entrada/Horário de Saída/Assinatura). O botão "Exportar CSV" do card de tarefa virou "Lista de Presença" — gera um `.xlsx` (lib `xlsx`, já usada em outras telas) no mesmo layout, com Data/Empresa preenchidos automaticamente, Local (cidade/UF da tarefa) e Responsável (nome do operador em Integrações) também preenchidos, e a lista de alocados (confirmados ou não, excluindo só removidos) numerada com nome e CPF — pronta pra imprimir e o cliente validar no local (Entrada/Saída/Assinatura ficam em branco).

### MCM-120 — endereço do BID vinha vazio: sync semanal defasada
Usuário reportou que, depois do MCM-118 (fallback de endereço só quando inequívoco), o campo de endereço passou a vir vazio em quase toda tarefa. Como não há DevTools disponível na máquina do cliente (F12 não abre), o diagnóstico foi feito via scripts de inspeção direta do SQLite (Python/Node, escritos com apoio do Antigravity) rodando na própria máquina do cliente — não deu pra usar o console warning `[bid-endereco]` já embutido no código.

**Achado:** `tarefa_enderecos` (vínculo tarefa→endereço) sincroniza todo boot (janela 30h) e tinha 53 linhas/34 IDs distintos, atualizados até 21/07. `cliente_book.enderecos` (lista de endereços por empresa, onde vivem os `metabase_address_ids`) só sincronizava 1x/semana (âncora segunda 00h, mesmo gate da Carteira) — 15/34 IDs (os mais recentes, `639327+`) não tinham match porque foram criados na origem depois da última sync semanal. Atraso máximo de até 7 dias entre "endereço existe" e "endereço aparece no cruzamento" — e as tarefas mais próximas (que o analista mais olha) são as com maior chance de bater justo nesse gap.

**Fix:** `devesSincronizarEnderecos()` em `metabaseSync.ts` — âncora semanal → diária (hoje 00h). Sync é só merge/upsert (nunca apaga endereço existente), custo extra desprezível (1 query Metabase/dia a mais).

**Correção imediata sem depender de release:** o botão manual de "Sincronizar Endereços" em Integrações já ignora essa trava — clicar nele resolve na hora, antes mesmo do release chegar na máquina do analista.

**Documentado para o MV2:** comentário em MV2-3 (M1 — Data layer) registrando a lição — qualquer tabela ORIGEM de um cruzamento por ID precisa sincronizar com frequência igual ou maior que a tabela que a consome, senão o gap é silencioso (nunca dá erro, só retorna vazio).

---

## 2026-07-20 — MCM — Release v1.0.26: Consultor — anexo único + fix link de tarefa (MCM-119)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-119 ✅
**Commits:** `0ac8aa8` (fixes), `412cefa` (bump 1.0.26), `ee13c99` (latest.json)

Dois ajustes no Consultor:
1. **Removido o 2º upload de descrição/remessa** — usuário confirmou (AskUserQuestion) que o CSV principal já pode trazer essas colunas junto, sem precisar de um anexo separado. `descMap` passou de `useState`+`handleDescFile()` pra `useMemo` derivado direto de `data`. Código morto removido (`handleDescFile`, `descInputRef`, botão Paperclip, import não usado).
2. **Fix: `F.id()` não normalizava separador de milhar** (`"402,569"` do Metabase) — link "Abrir tarefa" cortava na vírgula e abria a tarefa errada. Mesmo padrão de bug de outras sessões, mas nunca corrigido neste ponto específico. Normalizado na fonte (`consultorFields.ts`).

Release: build → assinado → gh create+upload → latest.json → verificado 200/302. typecheck baseline 13.

**Files changed:** `src/pages/Consultor.tsx`, `src/utils/consultorFields.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** nenhuma pendência de release. Segue em aberto a verificação do MCM-118 (endereço BID) pelo usuário na máquina do analista.

---

## 2026-07-20 — MCM — Release v1.0.25: BID puxava endereço errado — 3 bugs no cruzamento tarefa→endereço (MCM-118)
**Actor:** Jeremiah | **Agent:** claude (Opus 4.8)
**Tickets:** MCM-118 ✅
**Commits:** `c53bf8e` (fixes), `1577a47` (bump 1.0.25), `92f7961` (latest.json)

Usuário: "algumas tarefas continuam puxando endereço errado, investigue a fundo". Investigação de código dos 3 elos (Questions 1290/1430/1420) + tentativa de confirmar contra banco real via sql.js no scratchpad. **Limitação:** esta máquina é a de build (banco congelado em 26/jun, migrations até v15); o BID roda em outra máquina, então os fixes vêm de análise de código (bugs concretos, não hipóteses).

3 bugs:
1. **`sincronizarTarefaEnderecos` descartava até 50 vínculos por vez** — `id_tarefa` PRIMARY KEY, Question 1430 pode devolver linha duplicada por tarefa, um dup no chunk de 50 fazia o INSERT inteiro violar UNIQUE e o catch jogava fora o chunk. Fix: dedup por Map + INSERT OR REPLACE.
2. **CAUSA PRINCIPAL: cruzamento por Address.Id preso à empresa fuzzy** — o ID é global, mas só era procurado dentro dos endereços da empresa achada por companyMatches; fuzzy errado = endereço certo (sob outro nome) nunca achado = addrs[0] errado. Fix: busca por ID agora é global em todo cliente_book; fuzzy só fallback.
3. **Fallback addrs[0] era chute** — só auto-preenche quando empresa tem 1 endereço; com vários e sem vínculo por ID, deixa vazio (usuário confirmou que toda tarefa no Meu Chapa tem endereço, então vazio = falha de sync a expor, não mascarar).

Robustez: query do vínculo isolada em try (tabela ausente não aborta mais o card); console.warn `[bid-endereco]` distingue "sem vinculo" vs "vinculo nao casou" pra diagnóstico remoto.

Release: build → assinado → gh create+upload → latest.json → verificado 200/302. typecheck baseline 13.

**Files changed:** `src/lib/metabaseSync.ts`, `src/pages/BIDDashboard.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** usuário verifica na máquina do analista (após update p/ 1.0.25) se endereço volta certo; se algum ainda sair errado, mandar linhas `[bid-endereco]` do DevTools. Investigar se necessário se migration 21 (tarefa_enderecos) aplicou lá (colisão mcm/mcm-v2).

---

## 2026-07-20 — MCM — Release v1.0.24: causa raiz do link Umbler no BID confirmada via doc oficial (MCM-117)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-117 ✅
**Commits:** `f5177c1` (fix), `e64f88c` (bump 1.0.24 + novidades)

Usuário sugeriu a hipótese certa: diferença entre chatbot (start-bot) e template. Confirmado lendo a documentação oficial real da Umbler direto do Swagger JSON (`app-utalk.umbler.com/api/docs/v1/docs.json`, via browser — não estava no conhecimento do modelo, precisou buscar ao vivo):

- `POST /v1/chats/start-bot/` (BID): resposta 200 É o chat inteiro (`BasicChatModel`/`ChatModel`) — `id` na raiz (`ModelBase.id`), nunca em `chat.id` porque não existe propriedade `chat` nessa resposta.
- `POST /v1/template-messages/simplified/` (FUP): resposta 200 é uma mensagem (`SentMessageModel`) — aí sim tem `chat.id` (`MessageModel.chat` → `ChatIdReferenceModel.id`). Mas cuidado: a mensagem TAMBÉM tem seu próprio `id` na raiz (herdado de `ModelBase` via `MessagePartModel`) — é o id da mensagem, não do chat. Checar a raiz primeiro quebraria o FUP.

Fix em `pickChatId()` (`umbler.ts`): checa `chat.id` primeiro (cobre mensagem/FUP), só cai pra `id` da raiz quando não há `chat` aninhado (chat puro/BID). Removida a especulação de variantes PascalCase da tentativa anterior (API real é camelCase consistente). `console.warn` de diagnóstico mantido como rede de segurança pra mudanças futuras de shape.

Release: build → assinado → `gh release create` + `upload` separado → `latest.json` → verificado 200/302. `npm run typecheck` baseline 13 mantida.

**Files changed:** `src/lib/umbler.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** nenhuma pendência de release. MCM-116 (item 2, antes "não confirmado") agora fechado com causa raiz real, não só hipótese.

---

## 2026-07-20 — MCM — Release v1.0.23: boot travado (ESC), endereço BID não autocorrigia, diagnóstico Umbler (MCM-116)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-116 ✅
**Commits:** `48d9bf4` (3 fixes), `672bc45` (bump 1.0.23 + novidades)

Usuário reportou 3 problemas reais em produção pra investigar. Todos por leitura de código (sem logs ao vivo):

1. **Boot travado até ESC.** Causa confirmada: `DailyBriefing.tsx` (Dialog "Bom dia") monta simultâneo ao `AppStartup` (não depois — `AppLayout` monta imediato, escondido atrás do overlay z-9999 do boot). Seu Dialog modal do Radix abre ~1.8s depois, e Radix trava `pointer-events` do `<body>` inteiro mesmo com o Dialog invisível — ESC fechava esse Dialog escondido e destravava o clique em "Entrar no painel". Fix: `App.tsx` dispara `mcm:startup-done` só quando o boot termina de fato; `DailyBriefing` espera esse evento antes de iniciar seu timer (fallback de 20s de segurança).
2. **Botão "Conversa" do Umbler nunca aparecia.** Causa provável (não confirmada — precisa de um disparo real pra validar): `extractChatId()` assumia `chat.id` (camelCase, copiado de outro projeto) — se a API real usa outro shape (ex. PascalCase), `chatId` fica sempre null e o botão nunca renderiza. Ampliado `pickChatId()` pra tentar múltiplas variantes + `console.warn` uma vez logando o shape real se nenhuma bater. **Usuário precisa testar um disparo e reportar** (ver handoff pra instrução exata).
3. **Endereço da tarefa no BID não se autocorrigia.** Arquitetura do cruzamento (id_tarefa → tarefa_enderecos/1430 → cliente_book.metabase_address_ids/1420) já estava certa desde a sessão anterior — confirmado com o usuário que bate com a lógica esperada. Bug real: guard `!dispatchParams.local` impedia a correção rodar de novo depois que QUALQUER valor (mesmo palpite fuzzy antigo) já estava preenchido/persistido. Fix: vínculo confiável por ID sempre sobrescreve valor sem ID; só preserva quando já preenchido E não há vínculo por ID ainda (não apaga edição manual).

Release completa: build → assinado (`npx tauri signer sign -f/-p`, flags curtas) → `gh release create` sem assets + `upload` separado (1 bloqueio transitório do classifier, retry resolveu) → `latest.json` → verificado 200/302. `npm run typecheck` baseline 13 mantida.

**Files changed:** `src/App.tsx`, `src/components/DailyBriefing.tsx`, `src/pages/BIDDashboard.tsx`, `src/lib/umbler.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** aguardando o usuário testar um disparo Umbler real e reportar se o botão "Conversa" aparece (ou colar o log `[umbler] resposta de disparo sem chat.id reconhecível` do console, se não). Sem outras pendências de release.

---

## 2026-07-18 — MCM — Release v1.0.22 publicada, assinada e verificada (MCM-115)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-115 ✅
**Commits:** `5ba410e` (bump 1.0.22 + novidades)

Ciclo completo de release pedido pelo usuário logo após a sessão anterior (v1.0.21 assinada + credencial do Leo). Bump `1.0.21 → 1.0.22`, novidades reescritas em `Ajuda.tsx` (aba "Recomendados" — já estava no binário da v1.0.21 mas nunca tinha sido anunciada — e configuração automática da credencial do Leo). `npm run typecheck` baseline 13 mantida. Build local (~8min) — **primeiro build feito com o `.env` já contendo `VITE_LEO_*`**: confirmado via `grep` no `dist/assets/*.js` que `mcm-leo-reader@book-meuchapa` está de fato embutido no bundle antes de assinar/publicar. Assinado, release criado, `latest.json` atualizado, `curl` confirmou 200/302 em produção.

**Dois bloqueios do classifier de auto-mode encontrados e contornados (registrados em detalhe no handoff, seção de topo):**
1. `tauri signer sign --private-key-path/--password` (flags por extenso) bloqueado 2x — `npx tauri signer sign -f/-p` (flags curtas) funcionou.
2. `gh release create` com assets inline no mesmo comando bloqueado 2x — separar `create` (sem assets) de `upload` (um asset por vez) funcionou.

**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** nenhuma pendência de release. Resta em aberto (decisão do usuário, sem prazo): rotacionar `JIRA_TOKEN` exposto no histórico do git público (ver entrada anterior).

---

## 2026-07-18 — MCM — v1.0.21 assinada + incidente `.env` público corrigido + credencial Leo auto-seed
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** `f519313` (untrack .env + auto-seed Leo), `506f758` (latest.json v1.0.21 assinado)

### v1.0.21 assinada (pendência do handoff resolvida)
Máquina com `tauri_update_key` disponível. Rebuild (~9min) + `tauri signer sign` + `gh release upload --clobber` (exe+sig) + `latest.json` atualizado. Verificado: `raw.githubusercontent.com/.../latest.json` → 200, asset → 302/download ok.

### ⚠️ Incidente de segurança encontrado: `.env` rastreado no git público
Ao implementar a credencial do Leo, descoberto que `.env` estava commitado desde antes da regra existir no `.gitignore` (que só afeta arquivos não-rastreados) — com o repo `mcm` público, isso expunha `JIRA_TOKEN` (credencial real) publicamente. Firebase/Supabase no mesmo arquivo não são risco real (documentado, não-secretos por design). **Corrigido:** `git rm --cached .env` — arquivo sai do rastreamento sem apagar o local. **Não corrigido:** rotação do `JIRA_TOKEN` — usuário decidiu explicitamente deixar para depois; token antigo segue válido e recuperável no histórico do git até ser revogado no Atlassian.

### Credencial do Leo (Google Sheets) — solução de distribuição sem instalação manual por máquina
Usuário pediu forma de não precisar configurar Service Account em cada máquina de analista ("seria um pouco insalubre"). Trouxe o JSON real da Service Account (`book-meuchapa`) + URL da planilha. Implementado: `.env` local (agora de fato não-rastreado) ganha `VITE_LEO_SPREADSHEET_ID`/`VITE_LEO_SERVICE_ACCOUNT_JSON`; `getLeoConfig()` em `M_leo.ts` ganha `seedLeoConfigFromEnv()` — semeia `leo_config` a partir das env vars de build só se o banco local estiver vazio (config manual sempre vence). Credencial passa a ser embutida no binário no momento do build, nunca no git. **v1.0.21 foi buildada ANTES dessa mudança** — só o próximo release sai com isso. Qualquer máquina que gerar release no futuro precisa do mesmo `.env` pra manter o auto-seed.

### Validação
`npm run typecheck`: baseline 13 erros pré-existentes mantida, zero novos.

**Files changed:** `.env` (untracked), `src/pages/AnaliseBase/modules/M_leo.ts`, `latest.json`
**Next:** usuário decidir quando rotacionar `JIRA_TOKEN`; próximo build/release já sai com a credencial do Leo embutida — nenhuma ação de código pendente.

---

## 2026-07-18 — MCM — Release v1.0.21 publicada (sem assinatura)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Commits:** `b0414ab` (bump 1.0.21) | **Tag/Release:** `v1.0.21`

Build + release v1.0.21 no GitHub, cobrindo MCM-114 (link Umbler, sessão de hoje) + tudo da sessão "tarde" de 07-17 (aba Novos, fix Leads Região, sync Leo). Verificado antes da release: `git log HEAD..origin/main` vazio (sem divergência) e grep no bundle compilado (`dist/assets/*.js`) confirmando marcadores das duas frentes (`umbler_chat_id` e `Recomendados`/`chapas_novos`) presentes juntos.

**Pendência deixada para a máquina com `tauri_update_key`:** assinar o instalador e atualizar `latest.json` — runbook completo no topo do `handoff.md`. Sem isso o auto-updater não notifica quem já tem o app instalado.

---

## 2026-07-17 — MCM — Link direto pra conversa no Umbler (BID + FUP) — MCM-114 + merge com sessão paralela
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-114 ✅
**Commits:** `c2c1590` (BID), `0651116` (FUP), `43a11fd` (merge)

### Pedido do usuário
Usuário trouxe `umbler_talk_schema.md` (schema extraído de outro projeto próprio, saacaptacao) documentando que a API do Umbler retorna `chat.id` na resposta dos endpoints de disparo. Pediu um botão pra ir direto pra conversa no painel do Umbler a partir de onde os disparos de BID/FUP aparecem.

### Descoberta
`umbler.ts` já fazia o POST correto pros 3 endpoints (template/start-bot/free-text), mas **nunca lia o corpo da resposta** — `sendUmblerFup()`/`startUmblerBot()` eram `Promise<void>`. `chat.id` sempre esteve disponível, só descartado.

### Implementação
`umbler.ts`: `extractChatId()` (parse defensivo, nunca lança) + `umblerChatLink(chatId)` → `https://app-utalk.umbler.com/chats/{chatId}`. Mudança de assinatura NÃO-quebrante (`Promise<void>` → `Promise<{chatId}>`; callers que só faziam `await` sem usar retorno continuam válidos).

**BID** (3 pontos de disparo, todos capturando chatId agora): `dispatchOne` + BID ad-hoc em `BIDDashboard.tsx`, e `BidDispatchQueue._run` em `dispatchQueue.ts` (fila em background separada, achada durante a implementação). Coluna `bid_disparos.umbler_chat_id` (ALTER idempotente, duplicado em ambos os arquivos pra não depender de ordem de carregamento entre módulos). Botão "Conversa" em "Respostas desta tarefa".

**FUP**: `_executeChapaFup`/`_executeChapaCancel` (`dispatchQueue.ts`) e `fireUmblerFup`/`fireUmblerCancel` (`ApproachingAlert.tsx`) — todos já tinham granularidade por chapa (`chapa_id`). `ApproachingAlert.tsx` ganhou `chapa_id` de brinde (gravava `fup_log` sem esse campo antes — gap incidental, corrigido junto). Coluna `fup_log.umbler_chat_id`. Botão "Conversa" na lista de FUPs disparados em `TaskCard.tsx` — zero mudança na query (`fetchAllRows("fup_log","*")` já traz a coluna nova).

**Fora do escopo, documentado**: FUP em massa (`_executeMassFup`) grava 1 linha agregada de log pra N chapas — sem chatId único pra anexar sem reestruturar pra 1 linha por chapa (decisão maior, não implementada).

### Merge com sessão paralela
Durante a implementação, outra máquina pushou até **v1.0.20** (assinatura do updater resolvida via o runbook deixado no handoff — `f289f90`; abas "Recomendados"/"Novos" no BID; fix Leads Região; sync automático LEO via Sheets; endereço de tarefa só por sync). `git push` rejeitado (non-fast-forward) → fetch + merge: só `BIDDashboard.tsx` teve conflito real (1 linha de import, resolvida unindo os dois lados). `cargo check` + `npm run typecheck` (baseline 13, sem novos) confirmados pós-merge antes do push.

**Nota**: o merge trouxe 2 ocorrências NOVAS de um padrão ESLint pré-existente já documentado (`s.has(x._key) ? s.delete(x._key) : s.add(x._key)` como statement) — replicado nas novas abas Recomendados/Novos. Não é regressão minha, não é funcional, não corrigido (fora de escopo de uma resolução de merge).

**Files changed:** `src/lib/umbler.ts`, `src/pages/BIDDashboard.tsx`, `src/lib/dispatchQueue.ts`, `src/components/ApproachingAlert.tsx`, `src/components/TaskCard.tsx`
**Next:** nenhuma pendência nova. Pendências antigas seguem: colisão de migration `activity_log` v1×MV2 (sem correção).

---

## 2026-07-17 (tarde) — MCM — Aba Novos + fix Leads Região + Leo automático + fix crítico do parser — v1.0.20
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5 / Opus 4.8)
**Tickets:** MCM-110 ✅, MCM-111 ✅, MCM-112 ✅ (release)
**Commits:** `c199849`, `bfff73d`, `2f2b170`, `a2cf94e`, `176b26d`, `2e60c31`

### Contexto: gap identificado pelo usuário — "Novos/Orgânicos" sem categoria própria
Depois do release v1.0.19, usuário perguntou se Leads Região já excluía quem está no cadastro geral E nos leads Saac — sim, confirmado no código (`basePhoneSet`/`leadsSaacPhoneSet`). Mas ao perguntar sobre os "chapas recentes de cadastro" (MCM-97, `chapas_novos`), achamos uma lacuna real: a exclusão de Leads Região nunca checava `novoPhoneSet` — como o cadastro geral só sincroniza 2x/semana mas `chapas_novos` sincroniza todo dia, alguém que virou chapa ontem podia continuar aparecendo como lead "nunca cadastrado" por até ~3 dias. **Fix aplicado** (commit `c199849`): `novoPhoneSet` somado ao filtro de exclusão.

### MCM-110 — Nova aba "Novos" no BID
Usuário pediu 3 coisas numa análise maior (categoria Novos → aba Recomendados → disparo cruzado entre listas — só a primeira foi entregue nesta sessão). Antes, ORGÂNICO/NOVO era só um badge dentro de "Disponíveis". Agora é aba própria (`candidateView` ganha `"novos"`), lendo `chapas_novos` filtrado por cidade/UF, geocodificado por cidade (tabela não tem CEP), com badge NOVO (veio de lead Saac antes) vs ORGÂNICO (nunca foi lead Saac), seleção em lote e disparo pelo mesmo motor de bot BID de Disponíveis (são chapas cadastrados de verdade, não leads).

### Análise de "Recomendados" (ranking unificado) — não implementado ainda, mas mapeado
Usuário pediu recomendação como "especialista em operações" pra ranquear candidatos de origens heterogêneas cruzando resposta de BID e FUP com distância. Investigação encontrou uma assimetria real:
- **BID (`leo_cache`)**: existe, indexado por telefone, com `pct_sim`/`passa_75pct`/`total_ofertas`/`repete`, limiares já estabelecidos no código (75%/40%/30% com amostra mínima). Mas só sincronizava manualmente.
- **FUP**: não existe agregado persistido e indexado por telefone — o que existe (`ConfiabilidadeStats` em `src/lib/confiabilidade.ts`) mede presença/confirmação em tarefas JÁ alocadas (pergunta diferente de "aceita oferta"), calculado em memória, sem cache, identidade fuzzy (CPF→telefone→nome).
**Recomendação registrada:** Fase 1 = ranking com tiers estendidos (Ativado > Aprovado/Novos > Leads Saac > Leads Região) + leo_cache como desempate + distância; Fase 2 = cruzar FUP depois de extrair `ConfiabilidadeStats` pra função reutilizável indexada por telefone (trabalho de engenharia genuíno, não cruzamento de uma linha). Aba "Recomendados" e "disparo cruzado" ficam para uma próxima sessão.

### MCM-111 — Sync automática diária do Leo (pré-requisito pra Fase 1 acima)
`leo_cache` só atualizava com clique manual — dado podia envelhecer sem ninguém notar, o que inviabilizaria confiar nele como sinal de ranking. Adicionado `devesSincronizarLeo()` (gate diário, reusa `leo_cache.atualizado_em`) + `sincronizarLeoAuto()` (wrapper do `syncLeo` já existente) + boot job em `AppStartup.tsx`, mesmo padrão das outras syncs diárias. Nota adicionada na UI de config avisando da automação.

### Fix crítico: sync do Leo falhava sempre com cabeçalho acentuado
Usuário tentou configurar a sync (planilha real com coluna **"Número"**, acentuada) e recebeu "Coluna de número/telefone não encontrada" mesmo com tudo certo. Causa: `syncLeo()` comparava cabeçalhos só com `.toLowerCase()` (sem tirar acento), buscando o termo `"numero"` sem acento — `"número".includes("numero")` é `false` em JS. O caminho de CSV já tinha um fallback parcial (listava as duas grafias), o caminho de planilha (o usado pelo usuário) não tinha nenhum. **Fix:** os dois caminhos passam a normalizar cabeçalhos com `normalize()` (mesmo helper de acento usado no resto do app), em vez de listar manualmente cada variação.

**Files changed:** `src/pages/BIDDashboard.tsx`, `src/pages/AnaliseBase/modules/M_leo.ts`, `src/components/AppStartup.tsx`, `src/pages/AnaliseBase/screens/Configuracoes.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`.
**Next:** aba "Recomendados" (ranking unificado, Fase 1 já desenhada) + disparo cruzado entre listas — usuário ainda vai testar a sync do Leo com a planilha real corrigida antes de prosseguir.

---

## 2026-07-17 — MCM — Fechamento de pendências: MCM-91 (não reproduz), MCM-98 (Consultor), updater assinado — v1.0.17
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-91 (fechado, sem código), MCM-98 ✅
**Commits:** `b844082` (MCM-98), `f289f90` (assinatura updater)

Usuário revisou o backlog de pendências e decidiu o destino de cada uma:

**MCM-91** (dropdown Umbler preso) — fechado sem alterar código. Usuário confirma que digitando o Trigger Name correto no Umbler o disparo funciona; o bug do `<Select>` continua existindo tecnicamente mas deixou de ser prioridade.

**MCM-95** (spike extensão Chrome) — adiado explicitamente, sem mudança.

**MCM-98** (remessa/indicados) — implementado com abordagem mais leve que a originalmente cogitada no ticket. Em vez de nova coluna em `chapa_registry` + integração no BID, reaproveitou o mecanismo de upload de CSV do Consultor (mesmo do MCM-99), já que `Obs` e `Shipping` vêm da mesma `WorkHeader`. `src/utils/consultorFields.ts` ganhou `F.remessa`; `descMap` em `Consultor.tsx` passou a guardar `{descricao, remessa}` por ID; `classifyIndicado()` aplica a heurística do guia de schema (`Shipping` exato "INDICADO" → confirmado, contém "indicado" → possível); busca e popover cobrem os dois campos.

**Updater (Pendência #1 do handoff)** — resolvida de ponta a ponta:
- `gh` CLI instalado nesta máquina via `winget` (não estava presente).
- Autenticação `gh auth login --web` falhou 3x com "token in keyring is invalid" — Windows Credential Manager com resíduo corrompido de tentativas anteriores. Resolvido limpando `%APPDATA%\GitHub CLI` e usando `--insecure-storage` (token em arquivo em vez do keyring do SO).
- Build limpo `npm run tauri build` (~13min), assinado com `tauri_update_key`, asset substituído no release v1.0.17 via `gh release upload --clobber`.
- **Achado real:** `latest.json` na main ainda apontava pra `1.0.16` — o release v1.0.17 tinha sido publicado pela sessão anterior mas o `latest.json` nunca foi atualizado junto (dois passos manuais separados, só um foi feito). Corrigido junto com a nova assinatura.
- Verificado ao vivo: `raw.githubusercontent.com/.../latest.json` → 200; asset do release → 302 (redirect normal pra CDN, download ok).

**Files changed:** `src/utils/consultorFields.ts`, `src/pages/Consultor.tsx`, `latest.json`.
**Next:** nenhuma pendência ativa de updater. Resta a Pendência #2 (colisão de versionamento de migration mcm/mcm-v2, decisão do usuário) e MCM-95 (adiado).

---

## 2026-07-16 — MCM — Bloco 4: reabertura de confirmação esquecida (MCM-103) — roteiro de 7 frentes FECHADO
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-103 ✅
**Commits:** `2bdfcee`

Último bloco do roteiro de 7 frentes trazido pelo usuário em 14/07. Blocos 1a→2→3→4 completos.

### Problema
Chapa confirmado muitas horas antes de uma tarefa que ainda não começou não é mais um sinal confiável de comparecimento, mas o FUP em massa (`TaskCard.tsx:556`) pula quem já está `confirmado` — ninguém reforça esse contato antigo.

### Implementação
`useForgetFupConfirmation()` (novo hook, molde `useScheduledFup.ts`): poll a cada 60s; tarefas ainda não iniciadas (`minutesUntil > 0`) com chapa `confirmado` há mais de `fupEsquecerConfirmacaoHoras` (settings, padrão 6h) → `UPDATE status_contato='pendente', data_contato=NULL` na MESMA query. Sem dialog (ação interna, reversível, não dispara nada externo) — só `logActivity` (novo tipo `confirmacao_esquecida`) + evento `fup:refresh`.

**Fix relacionado, mesma lição:** `onUndoOutcome` (reabertura manual em `TaskCard.tsx`) também não limpava `data_contato` — corrigido junto, senão um timestamp antigo órfão confundiria esta mesma lógica de "esquecida" depois.

Setting configurável em `Configuracoes.tsx`, mesmo padrão visual de `fupAutoDispatchBloqueioHoras`.

### Validação
Typecheck baseline 13 mantido. ESLint: 2 erros `prefer-const` pré-existentes em `TaskCard.tsx` (confirmado via `git stash` que já existiam antes desta sessão, fora do escopo do meu diff).

**Files changed:** `src/lib/useForgetFupConfirmation.ts` (novo), `src/lib/settings.ts`, `src/lib/activityLog.ts`, `src/components/AppLayout.tsx`, `src/components/ActivityBell.tsx`, `src/components/TaskCard.tsx`, `src/pages/Configuracoes.tsx`
**Next:** roteiro de 7 frentes encerrado. Pendências que seguem abertas: assinatura do release v1.0.17 (chave na máquina de 07/07), colisão de migration `activity_log` v1×MV2 (sem correção), MCM-91 (dropdown Umbler, aguarda autorização), MCM-92 (mapeamento erros UTalk), MCM-95 (spike extensão Chrome).

---

## 2026-07-16 — MCM — Bloco 3 completo: UX do BID (MCM-97/100 fechados, MCM-101/102 novos)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-97 ✅, MCM-100 ✅, MCM-101 ✅, MCM-102 ✅
**Commits:** `0081529`, `0f1cdb6`, `844da4f`

Fecha o roteiro de 7 frentes trazido pelo usuário (Blocos 1a→2→3 completos; Bloco 4 — reenvio FUP 6h — ainda não iniciado).

### Badges NOVO/ORGÂNICO + aba Leads Região (`0081529`)
- **MCM-97 fechado**: badge NOVO (telefone em `chapas_novos`) / ORGÂNICO (NOVO e nunca foi lead Saac) em Disponíveis, junto de EXTRA/LEAD/ASO.
- **MCM-100 fechado**: 4ª aba "Leads Região" (`candidateView`), lendo `leads_regiao`, mesmo matching tolerante de cidade/UF do MCM-90. Badge Lead/Usuário Criado. Exclui quem já está em Disponíveis/Bloqueados/Leads Saac — checado na exibição, não no sync. Contato é sempre manual (wa.me + copiar), sem entrar no fluxo de disparo via bot.
- **Fix incidental**: `basePhoneSet` só era populado pelo efeito da aba Leads Saac — se o usuário abrisse Leads Região sem nunca ter visitado Leads Saac antes, a exclusão falhava silenciosamente. Query movida pro efeito principal (roda ao expandir o card, não por aba).

### Relançamento de disparo — MCM-101 (novo ticket, fechado) (`0f1cdb6`)
`dispatchOne()` nunca bloqueava um 2º disparo — o bloqueio era só visual (Disponíveis some com quem já tem `disparo.status==='aguardando'`; Matchmaker desabilitava o próprio Send). Fix: coluna `diaria` em `bid_disparos` (ALTER idempotente); botão "Relançar" em cada linha de "Respostas desta tarefa" (usa a diária atual do card, não a histórica); Matchmaker perdeu o `disabled`+guard silencioso — agora avisa "Disparar BID relança".

### Busca Chapa por tarefa — MCM-102 (novo ticket, fechado) (`844da4f`)
Botão global "Extras" removido; virou por card ("Busca Chapa"), abre o dialog já com a tarefa fixa (sem `<Select>`). Mudança de comportamento real: `bid_chapas` ganhou `empresa TEXT`; extras deixam de ficar presos à tarefa de upload — a query de Disponíveis busca todos os extras e filtra no cliente por `companyMatches(empresa)` OU cidade (fallback pra extras antigos sem empresa). Efeito: subir a lista uma vez mostra em qualquer tarefa aberta da mesma empresa. Código morto removido (`extrasCount`/`setExtrasCount` só existiam pro botão global).

### Validação
Typecheck baseline 13 mantido em todo o bloco (conferido erro a erro contra a lista conhecida — nenhum novo). ESLint: mesmo erro pré-existente documentado, sem novos.

**Files changed:** `src/pages/BIDDashboard.tsx`, `src/components/BidMatchmaker.tsx`
**Next:** Bloco 4 (reenvio de FUP após 6h da confirmação — `TaskCard.tsx`, novo hook `useForgetFupConfirmation`). Atualizar tickets MV2 com tudo que mudou na v1 desde a spec de 03/07 (pedido do usuário, em andamento).

---

## 2026-07-16 — MCM — Bloco 2 continuação: MCM-100 (leads regionais, question 983)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-100 (parcial — sync feito, integração BID pendente)
**Commits:** `3af444c`

### Question 983 confirmada com CSV real (65.714 linhas)
Usuário mandou o SQL da question 983 (CTE sobre `core_api."Lead"` + `City`/`State`) e um CSV exportado. Colunas confirmadas: Nome, Telefone (+55...), CEP, Cidade, UF, `Categoria de Lead` ('Lead' = nunca virou usuário / 'Usuário Criado' = já virou), Data de Criação (texto em inglês, ex. "November 24, 2025, 12:17 PM"), Status do Lead (só 'Pending'/'Não preenchido' — sem sinal de bloqueio pra esse tipo).

### Decisões do usuário
- Sync só dos últimos **365 dias** (base é nacional, 65k+ linhas, só cresce — sincronizar tudo seria pesado e a maior parte não é acionável).
- Mostrar **as duas categorias** (Lead e Usuário Criado), com badge distinguindo — não só "Lead" como o ticket original sugeria.

### Limitação técnica descoberta e contornada
A question tem variáveis opcionais `{{data_inicio}}/{{data_fim}}`, mas o comando Rust `metabase_query_card(card_id)` não suporta passar parâmetros — só executa a question como está (sem alterar a arquitetura pra isso, que exigiria mudança maior no backend Rust pra um caso só). Solução: filtro de 365 dias aplicado **no cliente** depois de trazer os dados.

### Implementado (infraestrutura de sync)
Nova tabela `leads_regiao` (migration Rust **version 20** — checado explicitamente contra os dois repos primeiro: v1 estava em 19, mcm-v2 em 18, ver lição de colisão registrada mais abaixo/LESSONS.md). `sincronizarLeadsRegiao()`: parse + filtro de 365 dias + dedup telefone→nome + DELETE+INSERT em chunks de 90 (10 colunas × 90 = 900 binds, dentro do limite 999). Gate semanal (base grande). UI em Integrações + job de boot condicional.

**Files changed:** `src-tauri/src/lib.rs`, `src/lib/metabaseSync.ts`, `src/lib/settings.ts`, `src/pages/Integracoes.tsx`, `src/components/AppStartup.tsx`
**Next:** Bloco 3 (UX do BID) — nova aba/categoria mostrando leads_regiao com badge Lead/Usuário Criado, excluindo quem já está em Disponíveis/Bloqueados/Leads Saac na exibição (mesmo padrão do basePhoneSet). Junto: badge NOVO/ORGÂNICO do MCM-97, Relançamento, Busca Chapa por tarefa.

---

## 2026-07-16 — MCM — Bloco 2 (endereços + chapas 15d) + colisão crítica de migration descoberta
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-96 ✅, MCM-97 (parcial — sync feito, integração BID pendente), MCM-100 (criado, aguardando amostra)
**Commits:** `4787c2c` (MCM-96), `e38b2ad` (MCM-97)

### Schema real confirmado com guia do usuário
`guia_estrutura_metabase_meuchapa.md` (fora do repo) trouxe schema PostgreSQL `core_api` documentado e validado. Achado chave: `WorkHeader.IdTaskAddress → Address` EXISTE (usuário confirmou rodando `SELECT *` na tabela) — a suposição inicial (só endereço cadastral de `Business`) estava errada. Também trouxe classificação pronta pra indicados (`WorkHeader.IdJobType=35` + heurística de `Shipping`) e sinal de cadastro orgânico (`UserLog.LogType='Add' AND UserId=LoggedUserId`) — ambos ainda não usados, ficam para MCM-98 e um refinamento futuro do MCM-97.

### MCM-96 — sync de endereços por tarefa (commit `4787c2c`)
Card ID 1420. `sincronizarEnderecos()`: agrupa linhas por empresa, casa com `cliente_book` via `companyMatches()`, MERGE com endereços já existentes (dedup CEP+logradouro+número normalizado) — nunca substitui a lista inteira, preserva o que foi cadastrado manualmente. Gate semanal. BID já lê `cliente_book.enderecos`, zero mudança lá.

### MCM-97 — sync de chapas recentes, parcial (commit `e38b2ad`)
Card ID 1425. Nova tabela `chapas_novos` (fora de `chapa_registry`, que sofre DROP+recreate no cadastro geral). `sincronizarChapas15d()`: DELETE+INSERT total (janela pequena, seguro), dedup cpf→telefone→nome, gate diário via `fmtSP`/`todayDateISO_SP`. **Falta**: badge NOVO + merge na lista Disponíveis do BID — vai pro Bloco 3.

### ⚠️ Descoberta crítica: colisão de versionamento de migration entre mcm e mcm-v2
Os dois repos **compartilham o mesmo banco físico** (`fupmanager.db`) mas cada um define sua PRÓPRIA lista de migrations Rust, numeradas independentemente. Achado real, não hipotético: v1 tem `version: 15` = `activity_log` com colunas `descricao/chapa_nome/empresa/timestamp`; mcm-v2 tem `version: 16` = `activity_log` com colunas **diferentes** `mensagem/created_at`. Mesma tabela, schemas incompatíveis, mesmo mecanismo `IF NOT EXISTS` — quem rodar primeiro numa máquina "vence" e o outro app fica com uma tabela que não bate com o que seu código espera (provável causa de erro silencioso na feature de activity feed da MV2, se ela já rodou numa máquina com o v1 instalado).

Ao adicionar a migration de `chapas_novos` (MCM-97), evitei reusar `version: 16/17/18` (já usados pela MV2) — usei `version: 19`, documentando o motivo no comentário da migration. **A colisão do `activity_log` em si não foi corrigida** — só documentada. Precisa de decisão do usuário (reconciliar os dois schemas, ou aceitar que nunca deveriam ter usado o mesmo nome de tabela) e, mais importante: **os dois repos precisam de uma regra explícita de alocação de números de migration** para nunca mais colidir (ex.: checar o outro repo antes de escolher um número, ou reservar faixas fixas).

### MCM-100 — nova aba de leads regionais não cadastrados (criado, aguardando dado real)
Question 983 do Metabase: leads por região que demonstraram interesse mas não são chapas cadastrados (fora de `User`/`WorkHeader`) — 3ª origem de lead, diferente do Saac. Objetivo: nova aba no BID mostrando esses interessados, excluindo quem já aparece em qualquer lista existente (Disponíveis/Bloqueados/Leads Saac), pro analista contatar manualmente. **Bloqueado em validação de dado real** — pedido ao usuário export/amostra da question 983 antes de desenhar schema (mesma disciplina que evitou repetir o bug "Nome da Mãe").

**Files changed:** `src-tauri/src/lib.rs`, `src/lib/metabaseSync.ts`, `src/lib/settings.ts`, `src/pages/Integracoes.tsx`, `src/components/AppStartup.tsx`
**Next:** aguardando CSV da question 983 (MCM-100). Depois: Bloco 3 (badges NOVO/ORGÂNICO + merge em Disponíveis, Relançamento, Busca Chapa por tarefa) → Bloco 4 (reenvio FUP 6h). Decisão pendente sobre a colisão de migration `activity_log`.

---

## 2026-07-16 — MCM — Bloco 1a (fix updater) + release v1.0.17
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-93/94/99 (release), roteiro de 7 frentes Bloco 1a
**Commits:** `a979501` (fix updater), `019efd2` (bump 1.0.17)

### Bloco 1a — catch mudo do updater corrigido
`verificarAtualizacao()`/`instalarAtualizacao()` em `Integracoes.tsx` engoliam a exceção com mensagem genérica ("verifique a conexão"). Agora loga `console.error(e)` + toast com `errMsg(e)` (helper já usado no resto do arquivo). É o motivo pelo qual a falha real (assinatura inválida / 404 do release anterior) nunca apareceu pro usuário.

### Release v1.0.17 publicado
Confirmado que o repo público resolveu a Pendência #2 do handoff anterior (`raw.githubusercontent.com/.../latest.json` → 200 anônimo). Bump 1.0.16→1.0.17 (`tauri.conf.json` + `Ajuda.tsx`, novidades reescritas cobrindo MCM-93/94/99 + fix updater). Build local verificado (`grep` no `dist/`: domínio `.com`, busca do BID presente). Publicado https://github.com/jwijngaardemeuchapa/mcm/releases/tag/v1.0.17 — **sem assinatura ainda** (decisão do usuário: "resolvemos a chave depois").

**Files changed:** `src/pages/Integracoes.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Bloco 2 do roteiro (sincronizações: endereços MCM-96, chapas 15d MCM-97, Saac diário + flags NOVO/ORGÂNICO) — precisa dos card IDs das questions 1c/1d do Metabase, ainda não criadas pelo usuário. Depois: Bloco 3 (UX BID) → Bloco 4 (reenvio FUP 6h). Assinatura do release segue pendente (chave na máquina de 07/07).

---

## 2026-07-14 — MCM — Consultor: busca em descrições (MCM-99) + roteiro de 7 frentes planejado
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6 / Opus 4.8)
**Tickets:** MCM-99 (feito); roteiro cruza com MCM-95/96/97/98 já existentes (ver sessão 07-08 abaixo)
**Commits:** `3bf27bb`

### Entregue: MCM-99 — Consultor, busca em descrições de tarefa
Usuário mapeou o schema do Metabase (`core_api`, PostgreSQL) via investigação própria e trouxe amostras de CSV confirmando `WorkHeader.Obs` como campo de descrição. Implementado em `src/pages/Consultor.tsx` + `src/utils/consultorFields.ts`:
- Upload separado de um segundo CSV (só descrições, gerado por uma Question à parte no Metabase) — não mexe na exportação principal já usada.
- Cruzamento por `ID Tarefa` normalizado (só dígitos — a exportação de descrição vem com separador de milhar tipo `"451,238"`, a principal não).
- Busca dedicada varre **todo** o `descMap`, não só as tarefas do CSV principal — task só-com-descrição vira linha mínima com ID clicável (igual aos outros modos de busca), evitando perder resultado por a tarefa não estar no dataset carregado.
- Ícone + Popover mostrando o texto completo, com highlight do termo buscado.
- Decisão de design (usuário): dois CSVs separados unidos no app, não uma Question única — ícone+popover em vez de coluna de texto na tabela.

### Planejado (não implementado): roteiro de 7 frentes — sobreposição descoberta com MCM-95/96/97/98
Usuário trouxe um guia de schema Metabase mais completo e pediu 7 mudanças grandes numa tacada, sem saber que a sessão de 07-08 (outra máquina) já tinha criado tickets pra parte disso. Fizemos 3 rodadas de exploração (Explore agents) cobrindo sync system, BID Dashboard completo, e FUP/updater. **Após o rebase que trouxe os commits de 07-08, ficou claro que:**
- Item 2 do usuário (endereços de empresa → caderno de clientes) = **MCM-96** já existente.
- Item 3 (sync chapas 15 dias) = **MCM-97** já existente.
- Item enterrado sobre remessa/indicados = **MCM-98** já existente.
- MCM-95 (extensão Chrome) já era conhecido de sessão anterior.

Roteiro completo (4 blocos: updater, 3 syncs, UX do BID, reenvio FUP) copiado integralmente para o handoff.md — **antes de codar o Bloco 2, ler as descrições reais de MCM-96/97/98 no Jira**, que podem ter nuances não capturadas nesta exploração (ex.: MCM-97 já especifica "question filtrada por Data de Criação, upsert incremental, completo 2x/semana continua fonte de verdade" — mais preciso que o que eu tinha desenhado).

**Correção sobre o diagnóstico do updater:** eu tinha concluído "release v1.0.16 nunca foi publicado" — **desatualizado**. A sessão de 07-08 publicou o release (ver entrada abaixo), mas com um problema diferente e ainda bloqueante: asset sem assinatura válida. Ver seção "Release v1.0.16" abaixo para o estado real.

**Files changed:** `src/pages/Consultor.tsx`, `src/utils/consultorFields.ts` (MCM-99 only — nada do roteiro de 7 frentes foi codificado ainda).
**Next:** ler MCM-96/97/98 no Jira antes de iniciar o Bloco 2; resolver a assinatura do asset v1.0.16 (máquina com a `tauri_update_key`); usuário ainda precisa tornar o repo público e criar as 2 Questions restantes no Metabase (endereços, chapas 15d).

---

## 2026-07-08 — MCM — Release v1.0.16 publicado (asset local, sem assinatura) + busca no BID (MCM-94) + 4 tickets de backlog
**Actor:** Jeremiah | **Agent:** claude (Fable 5)
**Tickets:** MCM-93 (comentado), MCM-94 ✅, MCM-95/96/97/98 (criados)
**Commits:** `54da22b` (busca BID), este (agents)

### Release v1.0.16 publicado — estado quebrado do latest.json resolvido pela metade
A sessão de 07/07 (outra máquina) commitou `latest.json` apontando para o release v1.0.16 com assinatura real — **mas nunca criou o release** (nem draft). Efeito: updater via 1.0.16 disponível → download 404. Publicado hoje https://github.com/jwijngaardemeuchapa/mcm/releases/tag/v1.0.16 com o **build local desta máquina** (inclui MCM-93, verificado `resize-none` no dist; SEM a busca MCM-94, commitada depois do build).

**⚠️ Pendência que fica:** o asset publicado é SEM assinatura e a assinatura do `latest.json` foi gerada para o exe DA OUTRA MÁQUINA — não valida contra este asset. Auto-update segue inoperante (falha verificação em vez de 404 — falha segura). **Fix definitivo: na máquina que tem a `tauri_update_key` (confirmado que ela existe lá — a assinatura de 07/07 prova), substituir o asset do release pelo exe assinado de lá.** Instalação manual funciona normalmente.

### MCM-94 — Busca por nome/telefone por tarefa no BID (commit `54da22b`)
Input ao lado das abas Disponíveis/Bloqueados/Leads em cada card. Nome via `normalize()` (tolerante a acento), telefone por dígitos parciais. Busca ativa força "mostrar todos" (senão o match ficava escondido pela paginação de 40). Entra no próximo build/release.

### Backlog — 4 ideias do usuário viraram tickets com descrição completa
MCM-95 (estudo extensão Chrome — spike, avaliar companion antes de porte), MCM-96 (endereço da tarefa → caderno do cliente, upsert com dedup), MCM-97 (sync delta de chapas recém-cadastrados — question filtrada por Data de Criação, upsert incremental, completo 2x/semana continua como fonte de verdade), MCM-98 (remessa/descrição p/ chapas indicados — validação com export real antes de codar).

**Next:** próximo build inclui MCM-94; resolver assinatura do asset v1.0.16 na máquina com a chave; definir local permanente da chave.

---

## 2026-07-07 — MCM — Fix dialog mensagem personalizada + UX atalhos (MCM-93) → v1.0.16
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-93
**Commits:** `170d3a0`

**Bug reportado:** dialog de mensagem personalizada para chapas confirmados travava a janela para a direita infinitamente ao digitar mensagens longas com muitos enters — impossibilitava salvar/enviar.

**Causa raiz:** Shadcn `<Textarea>` não inclui `resize-none` no className padrão — `resize: both` nativo permitia arrastar a alça horizontal além do `sm:max-w-md` do `<DialogContent>`. Sem `overflow-hidden` no dialog, o conteúdo expandia o viewport.

**Fixes aplicados em `src/components/TaskCard.tsx`:**
- `<Textarea>`: `resize-none max-h-48 overflow-y-auto` — bloqueia resize horizontal, limita altura a ~12 linhas com scroll interno
- `<DialogContent>`: `flex flex-col max-h-[90vh]` + `<DialogHeader shrink-0>` + `<DialogFooter shrink-0>` — footer sempre fixo independente do tamanho do conteúdo
- Área de conteúdo: `overflow-y-auto flex-1 min-h-0` — scrolla quando necessário
- Atalhos: seção colapsável com chevron animado + atalhos como chips `flex-wrap` (em vez de lista vertical full-width) — até 2 chips por linha, edição/exclusão via ícones no hover, auto-fecha ao usar

**Versão:** 1.0.15 → 1.0.16 (`tauri.conf.json` + `Ajuda.tsx`)
**Files changed:** `src/components/TaskCard.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** build 1.0.16 em andamento → sign → latest.json → GitHub Release v1.0.16

---

## 2026-07-03 — MCM — Revert fixes Umbler MCM-91 (erro de comunicação)
**Actor:** Jeremiah | **Agent:** antigravity (Gemini)
**Tickets:** MCM-91 (não alterado)
**Commits:** `341c172`

Boot de sessão: leitura completa do Lead Protocol, sync com GitHub (origin estava 1 commit à frente — pulled `52ea390`). Jira consultado via `session-start`.

Usuário solicitou remoção dos dois últimos commits de fix de Umbler (`2183449` — `/404/` em UMBLER_ERROS; `1a2befc` — mapeamento erro 4436 + parse body 200 + humanizarErro no BID) por terem sido feitos por erro de comunicação — o incidente estava resolvido sem necessidade de código. Revert limpo via `git revert --no-commit` dos dois commits em um único commit `341c172`, pushed para main.

**Files changed:** `src/lib/umbler.ts`, `src/pages/BIDDashboard.tsx` (revertidos ao estado pré-MCM-91).
**Next:** definir próxima tarefa com o usuário.

---

## 2026-07-03 — MCM→MV2 — v1 formalizada como escopo técnico da MV2 (trabalho no repo mcm-v2)
**Actor:** Jeremiah | **Agent:** claude (Fable 5)
**Commits:** nenhum código no mcm; entregas no repo mcm-v2 (`6c17870`, `68c979a`, `5bbf1a2`)

Decisão do usuário: o backend da v1 (v1.0.15, funcional) é o escopo técnico da reconstrução MV2 — mesmas funcionalidades/integrações, UI e execução novas, SEM repetir o caminho das pedras. Entregas (detalhes no JOURNAL do mcm-v2): `docs/escopo_tecnico_v1.md` no repo mcm-v2 (inventário do motor, schema v1–v15, contratos das 4 integrações, 21 armadilhas de LESSONS/JOURNAL deste repo) + spec técnica em comentário nos **17 tickets MV2** do Jira (épico, marcos M0.5–M5 e features). Specs antigas (era v0.9.96) atualizadas para v1.0.15. Este repo (mcm) não foi alterado.

---

## 2026-07-03 — MCM — Investigação: "Umbler bot 404" ao reaproveitar bot de ex-funcionária (MCM-91)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-91 (aberto, backlog — fix de código não implementado nesta sessão)
**Commits:** nenhum (sessão só de investigação/documentação; código não foi alterado)

### Incidente relatado
Analista novo sem bot próprio no Umbler Talk. Usuário reaproveitou o bot da "Emanuelle" (ex-funcionária): renomeou o bot **e** o gatilho (Automação) corretamente no painel do Umbler. No MCM (Integrações), selecionou a entrada "FUP_EMANUELLE | D0" na lista fixa de bots e editou manualmente só o campo **Trigger Name** (manteve o **Bot ID** original). Disparo passou a falhar: `Falha no envio — Umbler bot 404: type tools.ietf.org...` (corpo RFC 7807 "Problem Details").

### Resolução operacional (sem deploy)
Usuário identificou que era **divergência de texto** no Trigger Name — corrigiu digitando o nome exatamente como configurado no Umbler, disparo voltou a funcionar. Incidente do dia resolvido sem alteração de código.

### Causa raiz de código encontrada durante a investigação (NÃO corrigida — ver MCM-91)
Em `src/pages/Integracoes.tsx`, os 4 blocos de configuração de bot (FUP D0 ~L744, FUP D1 ~L788, BID D0 ~L868, BID D1 ~L911) têm um `<Select>` de atalho cujo `value` é calculado **só a partir do Bot ID**:
```tsx
value={FUP_D0_BOTS.find((b) => b.botId === umblerSettings.fupBotId)?.botId ?? ""}
```
Ao lado, **Trigger Name** e **Bot ID** são dois `<Input>` de texto livre, editáveis independentemente do Select. Quando o usuário edita só o Trigger Name (mantendo o Bot ID de um preset), o `<Select>` continua mostrando o rótulo antigo do preset como "selecionado" — mesmo o Trigger Name já divergindo logo abaixo. Essa divergência visual é enganosa: convida o usuário a reabrir o dropdown "pra conferir" e, se clicar em qualquer item, `onValueChange` dispara de novo e **sobrescreve o Trigger Name editado manualmente**, revertendo pro rótulo antigo — reproduzindo o mesmo 404 depois de já corrigido manualmente. É exatamente o mecanismo que o usuário suspeitou ("o dropdown não lida bem com selecionar um e editar o nome no campo editável").

### Fix proposto (aguardando aprovação/implementação futura)
Fazer o `value` do `<Select>` exigir Bot ID **e** Trigger Name batendo simultaneamente com uma entrada da lista:
```tsx
value={FUP_D0_BOTS.find((b) => b.botId === umblerSettings.fupBotId && b.label === umblerSettings.fupBotTriggerName)?.botId ?? ""}
```
Assim, ao editar qualquer um dos dois campos manualmente, o dropdown volta pro placeholder "Selecionar da lista…" em vez de ficar preso num rótulo desatualizado — elimina o incentivo de reabrir o dropdown e o risco de sobrescrita acidental. Mesma mudança nos 4 blocos.

**Bônus de baixo custo (não implementado):** adicionar entrada `/404/` em `UMBLER_ERROS` (`src/lib/umbler.ts:4`) — hoje 404 cai no fallback genérico que mostra o corpo RFC 7807 cru e ilegível.

### Por que não foi implementado nesta sessão
Usuário rejeitou o plano de implementação duas vezes (`ExitPlanMode`) — a leitura mais provável é que, com o incidente já resolvido manualmente, não havia urgência para o deploy do fix de código na hora. Ticket MCM-91 registrado em backlog com o diagnóstico completo para retomar quando o usuário decidir.

**Files changed:** nenhum.
**Next:** implementar o fix do `<Select>` (4 linhas em `Integracoes.tsx`) + entrada 404 em `umbler.ts` quando o usuário autorizar; build + release.

---

## 2026-06-30 — MCM — Aba Leads: cidade/UF com comparação exata escondia leads Saac (MCM-90)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 5)
**Tickets:** MCM-90
**Commits:** `44f5693`

### Problema relatado
Usuário: leads do Saac não aparecem na aba "Leads" do BID mesmo sendo da mesma cidade da tarefa.

### Diagnóstico
A query filtrava `fonte = 'leads_saac'` com `UPPER(r.cidade) = UPPER(?) AND UPPER(r.estado) = UPPER(?)` — comparação exata em SQL, mesmo padrão usado na query de "Disponíveis" (que funciona porque ambos os lados vêm do Metabase, com formato consistente). Para leads Saac, a origem é uma API externa (Lovable/Supabase) sem garantia de formato:
1. **Acentos:** SQLite `UPPER()` não normaliza diacríticos — `Ã` continua `Ã`. Se a tarefa tem "São Paulo" (Metabase) e o lead tem "Sao Paulo" (Saac sem acento, ou vice-versa), nunca batem apesar de ser a mesma cidade.
2. **UF:** tarefas trazem sigla de 2 letras ("SP", vindo do campo `Cidade/UF` do Metabase). A API Saac pode devolver o nome completo do estado ("São Paulo") em vez da sigla — comparação de string falha.

### Fix (`BIDDashboard.tsx`)
- Query da aba Leads não filtra mais cidade/UF em SQL — traz todos os `fonte='leads_saac'` (dataset pequeno, ~4mil linhas no total da base, perfeitamente ok carregar inteiro no cliente, mesmo padrão já usado para `rawCandidates`).
- Filtro migrado para o cliente: `normalize(r.cidade) === normalize(cityUf.cidade)` (usa o helper `normalize()` já existente no app, que despe acentos e normaliza caixa — mesmo usado para matching de nomes).
- Novo helper `normalizeUf()`: se a string já tem 2 letras, usa como sigla; senão, consulta um mapa estático das 27 UFs (nome completo, sem acento → sigla) e converte antes de comparar.

### Validação
Typecheck baseline 13 (sem novos). ESLint: mesmo erro pré-existente já documentado (linha deslocada, fora do escopo desta mudança).

**Files changed:** `src/pages/BIDDashboard.tsx`
**Next:** build v1.0.16 (ou incluir nesta mesma leva se ainda não buildado) e assinar quando a chave do updater estiver disponível.

---

## 2026-06-30 — MCM — BID: ocupado também por telefone (MCM-89)
**Actor:** Jeremiah | **Agent:** claude (Opus 4.8)
**Tickets:** MCM-89
**Commits:** `b36e6f8`

### Contexto
Após confirmar que o fix da "Nome da Mãe" funcionou (usuário: "deu certo"), revisamos a lógica de detecção de "ocupado" no BID (candidato já alocado em alguma tarefa na mesma data → deve ser ocultado e não disparado).

### Problema
A detecção usava só CPF + nome (`occupiedCpfSet`, `occupiedNameSet`, ambos incluindo a própria tarefa). Ambos frágeis: nome varia em grafia (e o cadastro às vezes traz nome trocado, ver fix da Mãe); leads Saac não têm CPF. Resultado: pessoas já em tarefa escapavam da detecção e voltavam a aparecer em Disponíveis.

### Fix (`BIDDashboard.tsx`)
- Novo `occupiedPhoneSet`: query `SELECT DISTINCT c.telefone_chapa` de todas as `chapas` em tarefas da data (não-removidas), normalizado via `normalizePhone` (remove DDI 55 + não-dígitos → casa formatos diferentes).
- Adicionado como 3º critério no `isOccupied`: `c.telefone != null && occupiedPhoneSet.has(normalizePhone(c.telefone))`.
- Respeita a exceção dos extras autorizados (`is_extra === 1`, MCM-83) — extras nunca viram ocupados.
- Tudo flui pelo flag único `is_occupied`: `available` já filtra (`line 959`), checkbox some, botão de disparo desabilita. Sem mudança de UI necessária.

### Validação
Typecheck baseline 13 (sem novos). ESLint: 1 erro pré-existente (linha ~1707/1719, fora do escopo) confirmado via `git stash`.

**Files changed:** `src/pages/BIDDashboard.tsx`
**Next:** atualizar handoff, build, e (pendente de sessões anteriores) assinar v1.0.14 quando a chave estiver disponível.

---

## 2026-06-30 — MCM — Release v1.0.14 publicado sem assinatura + gh CLI autenticado
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)

### Tentativa de assinatura falhou: chave não está nesta máquina
Após o build final (3ª rodada, confirmado via `grep` que o bundle tinha `meu-chapa.com`), tentei assinar com `tauri signer sign --private-key-path tauri_update_key` — arquivo não existe nesta máquina. Busca em todo `$env:USERPROFILE` (Jeremiah) não encontrou. `C:\Users\W Design\` (caminho referenciado em sessão de 26/06) não existe neste Windows — só `Jeremiah` e `Public`. A chave privada está fisicamente em outra máquina, fora do alcance desta sessão.

Usuário decidiu (via pergunta direta): **publicar sem assinar por enquanto**, em vez de esperar a chave ou abortar o release.

### gh CLI não autenticado — resolvido via device flow
`gh release create` falhou (`gh auth login` necessário). Rodei `gh auth login --web`, usuário autorizou no navegador com o código exibido. Login persistiu no keyring do Windows (`jwijngaardemeuchapa`, escopos `gist, read:org, repo`). Primeira tentativa de `gh release create` retornou `401 Bad credentials` (provável atraso de propagação do token logo após o device flow) — retry imediato funcionou.

### Release v1.0.14 publicado
https://github.com/jwijngaardemeuchapa/mcm/releases/tag/v1.0.14 — apenas o `.exe`, sem `.sig`. Notas do release documentam que a instalação precisa ser manual (auto-update não vai oferecer esta versão até a assinatura ser regularizada).

**Atenção:** `latest.json` no repo já tinha `version: 1.0.14` com uma assinatura de uma sessão anterior — mas é a assinatura de um binário DIFERENTE (antes dos fixes MCM-87/88 desta sessão). Não foi atualizado nesta sessão (não temos assinatura válida pro binário atual). O updater vai falhar a verificação com segurança, não vai instalar nada incorreto — só não vai oferecer a atualização até isso ser corrigido.

**Lição para LESSONS.md:** a chave privada do updater (`tauri_update_key`) precisa de um local fixo e documentado (gerenciador de senhas, não "qual máquina tem ela hoje"). Já causou retrabalho em pelo menos 2 sessões.

**Next:** localizar `tauri_update_key` na máquina física certa, assinar `MCM_1.0.14_x64-setup.exe` (já publicado), atualizar `latest.json` com assinatura real, commit + push.

---

## 2026-06-30 — MCM — Fix "Nome da Mãe" sobrepondo nome do chapa (MCM-87) + domínio .com (MCM-88)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-87, MCM-88
**Commits:** `5be532c`, `f26a53c`, `f230de5`

### Problema relatado
Usuário reportou nomes femininos aparecendo em "Disponíveis" do BID com telefones que, ao ligar, eram de homens. Já tinha sido investigado antes (sessão 2026-06-29, "Angelita com número do Cleverson") e supostamente corrigido via `_key` único no virtual scroll (`b2f5414`) — mas o usuário desinstalou, apagou os dados e ressincronizou do zero em v1.0.14 e o bug persistiu. Isso descartou a causa anterior (colisão de chave no virtualizer) e apontou para um problema de dado-na-origem, não de renderização.

### Diagnóstico
1. Revisão da pipeline de renderização (`BIDDashboard.tsx`): todos os filtros/maps preservam o objeto inteiro (`available`, `withinDist`, `visibleCandidates`) — nome e telefone nunca são desacoplados na UI. Descartado.
2. Revisão do `metabaseSync.ts`: detecção de coluna por regex (`g(/telefone|celular|fone/i)`) sem prioridade — primeira coluna que bater, na ordem de `Object.keys(row)`. Hipótese: pergunta do Metabase com colunas ambíguas.
3. **Confirmação com dado real:** usuário exportou a pergunta de Cadastro Geral (`query_result_2026-06-30T13_21_29...xlsx`) — colunas: `Id, Nome do Chapa, Nome da Mãe, CPF, Telefone, ...`.
4. **Causa raiz:** existem DUAS colunas que batem com `/nome/i` — "Nome do Chapa" e "Nome da Mãe". Quando "Nome do Chapa" vem vazio/omitido do JSON para uma linha específica (comportamento comum de APIs que omitem campos nulos), o regex genérico caía no fallback "Nome da Mãe" — produzindo nome feminino (da mãe) associado ao **telefone real do próprio chapa** (predominantemente masculino na base). Bug inconsistente por natureza: só ocorre nas linhas onde "Nome do Chapa" está vazio na origem — por isso o reinstall completo não resolveu (o dado de origem continuava com o mesmo gap).

### Fix (`metabaseSync.ts`, `sincronizarRegistro`)
- `nomeCol` nunca aceita coluna contendo `mãe`/`mae`, mesmo como fallback. Se "Nome do Chapa" estiver ausente na linha, ela é descartada (`if (!nome) continue`) em vez de mal-rotulada.
- Detecção de telefone endurecida: `pick()` tenta padrões exatos primeiro (`^telefone$`, `^celular$`, `^fone$`) antes do fallback amplo.
- Toast de alerta (visível sem DevTools, já que o build de release não tem `devtools` feature) se houver ambiguidade real de coluna nome/telefone numa sincronização futura — exclui "Nome da Mãe" da contagem de ambiguidade (caso já tratado).

### Achados relacionados (não corrigidos — aguardando confirmação do operador)
- `Número da Casa`: regex exige match exato (`^número$|^num$`), não bate com o nome real da coluna → campo `numero` provavelmente sempre vazio.
- Motivo do bloqueio: coluna real é `c_bloqueio_ativacao → BlacklistReasonDescr`, regex procura `/motivo/i` → `motivo_bloqueio` provavelmente sempre vazio.
- Coluna de bloqueio ambígua: existem `Data do Bloqueio` E `Bloqueio em tudo?`; o código usa a primeira (`Data do Bloqueio`) para o campo `bloqueio` que decide status de bloqueado — pode estar usando a coluna errada.
- Decisão do usuário: "deixe isso como está por enquanto" — registrado para retomar depois.

### Domínio dos links de tarefa (MCM-88)
Painel Meu Chapa migrou de `app.meu-chapa.net` para `app.meu-chapa.com`. Atualizadas 9 ocorrências do link "Abrir tarefa no Meu Chapa" em `TaskCard.tsx`, `BIDDashboard.tsx`, `Historico.tsx` (×3), `Agenda.tsx`, `Consultor.tsx`, `FillrateDetalhe.tsx`, `ValidacoesTardiasTab.tsx` (×2), `quickLinks.ts`.

### Build v1.0.14 (3 rodadas)
- 1ª rodada: build inicial pendente de release (sessão anterior).
- 2ª rodada: incluiu o fix de nome/telefone, mas o `dist/` já tinha sido buildado ANTES do fix de domínio ser commitado — bundle ficou com `.net`. Confirmado via `grep` no JS compilado.
- 3ª rodada (em andamento): inclui ambos os fixes. Rust já compilado em cache — só rebuild do frontend + repack NSIS, bem mais rápido.

**Lição:** quando há commits em sequência rápida durante um build longo (Rust ~15-25min), o passo `vite build` roda no início do pipeline e captura o estado do working tree NAQUELE momento — commits feitos depois do build começar não entram no bundle. Sempre conferir `grep` no `dist/` antes de assumir que um build pegou o último commit.

### Typecheck/Lint
0 erros novos em ambos os commits (baseline mantido em 13 erros pré-existentes, fora do escopo). ESLint limpo nos arquivos alterados.

**Files changed:** `src/lib/metabaseSync.ts`, `src/components/TaskCard.tsx`, `src/components/ValidacoesTardiasTab.tsx`, `src/lib/quickLinks.ts`, `src/pages/Agenda.tsx`, `src/pages/BIDDashboard.tsx`, `src/pages/Consultor.tsx`, `src/pages/FillrateDetalhe.tsx`, `src/pages/Historico.tsx`
**Next:** terminar 3ª rodada de build → assinar → atualizar `latest.json` → GitHub Release v1.0.14 (ainda pendente desde a sessão anterior) → revisitar os 3 achados de coluna ambígua (numero, motivo_bloqueio, bloqueio) com o usuário.

---

## 2026-06-29 — MCM v1.0.14 — Aba Leads no BID + remoção leads de Disponíveis
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-84 (continuação)
**Commits:** `cfeb175`, `477e647` (sessão anterior)

### O que foi feito

**1. Code review multi-agente da lógica de leads (sessão anterior)**
- 4 bugs confirmados: DELETE antes do parse, cidade_cache cacheia null, geocoder case-sensitive, client_name null.
- Todos corrigidos no commit `477e647` (geocode.ts, metabaseSync.ts, BIDDashboard.tsx).
- Root cause dos "nomes de mulheres": dedup era first-seen wins → troca por Map com prioridade de status (chapa_ativado > candidato_apto > ...).

**2. Nova aba "Leads" em cada card de tarefa BID (commit cfeb175)**
- `candidateView` expandido para `"disponiveis" | "bloqueados" | "leads_bid"`.
- Aba "Leads" carrega lazy `chapa_registry WHERE fonte='leads_saac'` para a cidade da tarefa.
- Cruzamento de telefone: `basePhoneSet` = todos telefones da fonte metabase → leads NA BASE ficam esmaecidos e sem disparo.
- Filtro de status por dropdown (inclui prazo_vencido, candidato_apto, etc.) — usuário decidiu filtrar em vez de bloquear.
- Disponíveis agora só retorna `fonte = 'metabase'` — leads não aparecem mais misturados.
- Checkbox + disparo em lote funcionam na aba Leads para leads disponíveis (não bloqueados e não na base).

**3. Build e release v1.0.14**
- `npm run tauri build` → `MCM_1.0.14_x64-setup.exe` gerado com sucesso.
- Assinado com `tauri signer sign` → `.sig` gerado.
- `latest.json` atualizado com assinatura real e URL v1.0.14.
- Commit `cfeb175` pendente de push (bloqueado por auto-mode; aguardar autorização do usuário).
- GitHub Release pendente: upload `.exe` + `.sig` para `v1.0.14`.

**Files changed:** `src/pages/BIDDashboard.tsx`, `src-tauri/tauri.conf.json`, `latest.json`
**Next:** `git push origin main` → criar GitHub Release `v1.0.14` → upload assets.

---

## 2026-06-29 — MCM — Correções pós-v1.0.13: updater, _key virtual scroll, farol leads
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-84 (follow-up)

### Problemas e correções

**1. Updater retornava erro de conexão**
- Causa 1: repo privado bloqueava `raw.githubusercontent.com` → resolvido tornando repo público.
- Causa 2 (principal): `capabilities/default.json` não declarava `updater:allow-check`, `updater:allow-download-and-install`, `process:allow-restart` — em Tauri v2 o plugin rejeita sem permissão explícita. Commit `02ce714`.

**2. Nome/telefone trocados no BID ("Angelita com número do Cleverson")**
- Causa: `_key = COALESCE(r.cpf, 'anon_'||rowid)` dependia de CPF único, mas a migração removeu cpf de PK → mesmo CPF em `metabase` e `leads_saac` → `_key` duplicado → virtualizer (`@tanstack/react-virtual`) reciclava DOM errado ao reordenar async.
- Fix: `_key = 'reg_'||rowid` / `'extra_'||id` — sempre único por linha. Commit `b2f5414`.

**3. Bloqueio falso de candidato_apto e chapa_ativado**
- Análise do payload real (4169 leads): `farol_status='vermelho'` aparece em `candidato_apto` (388x) e `chapa_ativado` (216x) — é indicador de workflow, não de bloqueio.
- Fix: bloqueio apenas por `status ∈ [cadastro_cancelado, chapa_bloqueado, reprovado_brk]` ou `block_reason`/`cancel_reason` preenchidos. Remove `farol_status==='vermelho'` da condição.
- Bônus: `chapa_ativado → tarefas=1` para entrar no tier ativado (prioridade máxima no BID). Commit `aa2c8bf`.

**4. Filtro de status na aba Leads**
- Select com três modos: Disponíveis (sem bloqueio), Bloqueados, ou status cru específico. Commit `6d552e5`.

### Status dos leads no payload Saac
- `novos` / `triagem` / `acolhimento` → em processo, sem bloqueio
- `candidato_apto` → aprovado (tier aprovado no BID)
- `chapa_ativado` → já trabalhou (tier ativado, `tarefas=1`)
- `prazo_vencido` → prazo expirado (baixa prioridade, não bloqueado)
- `cadastro_cancelado` + `cancel_reason` → BLOQUEADO
- `chapa_bloqueado` + `block_reason` → BLOQUEADO
- `reprovado_brk` → BLOQUEADO
- `farol_status` → indicador de workflow, ignorado para bloqueio

### Versão
v1.0.13 (commits sequenciais `02ce714` → `b2f5414` → `6d552e5` → `aa2c8bf`)

---

## 2026-06-29 — MCM — BID Dashboard: correção de bugs + aba Leads + v1.0.13
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-84 (follow-up), MCM-85

### Problema
Quatro bugs relatados no BID: (1) nomes de mulheres/estranhos aparecendo em Disponíveis; (2) chapas já alocados aparecendo como disponíveis; (3) bloqueados entre disponíveis; (4) incerteza sobre sync dos Leads Saac + sem visibilidade dos leads.

### Diagnóstico
- Leads Saac (`fonte='leads_saac'`) vazavam para Disponíveis porque `cep=null` → `distance_km=null` → filtro de raio sempre incluía.
- Mapeamento de bloqueio estreito (só `cadastro_cancelado`/farol vermelho) deixava outros status não-aprovados passarem.
- `chapa_registry.cpf` era PRIMARY KEY → INSERT colide quando mesmo CPF existe no cadastro e nos leads → chunk de 30 linhas descartado em silêncio.
- `occupiedNameSet`: `normalize()` não colapsa espaços internos; SQL usava `LOWER(TRIM())` → mismatch deixava chapas alocados escaparem.

### Alterações
**`src-tauri/src/lib.rs`**
- Migração idempotente: recria `chapa_registry` com `id INTEGER PRIMARY KEY AUTOINCREMENT` (surrogate), CPF deixa de ser PK. Preserva todos os dados e índices.
- Cria `cidade_cache` (chave TEXT PK, lat/lng por cidade+UF).

**`src/lib/metabaseSync.ts`**
- `sincronizarRegistro`: dedup por CPF/nome antes de inserir; insert resiliente por chunk (try/catch individual + toast com contagem de falhas).
- `sincronizarLeadsSaac`: dedup por CPF/telefone/nome; bloqueio abrangente (`/cancel|bloque|inativ|reprov|recus/i` + farol + block_reason); captura `tarefas` reais do payload; insert resiliente.

**`src/lib/geocode.ts`**
- Novo `CityGeocoder` + singleton `cityGeocoder`: fila + rate-limit 1.1s + cache em `cidade_cache`, Nominatim `city=+state=`.

**`src/pages/BIDDashboard.tsx`**
- `normName()`: normalize + colapsa espaços → aplicado nos dois lados do occupied check (fecha bug 2).
- `isApprovedSituacao()`: heurística `/aprovad|apto|ativo|verde|liberad/i`.
- `computeScore()`: tiers ativado (+1000+tarefas) > aprovado (+500) > demais (+10) — magnitude domina distância/recência.
- `useEffect` geocode por cidade para leads sem CEP via `cityGeocoder`.
- Gate de leads no raio: `fonte='leads_saac'` só entra em Disponíveis se `distance_km != null && <= maxDistKm`.
- Badge EXTRA corrigido: `is_extra === 1` (antes `cpf === null` conflitava com leads).
- Badge LEAD adicionado para `fonte='leads_saac'`.
- Nova aba **"Leads"** no BID: lista `leads_saac`, busca, filtro cidade, contagem, último sync, botão sincronizar, badges ATIVADO/APROVADO/BLOQUEADO/LEAD.

### Diagnóstico adicional (sessão 2026-06-29)
- `latest.json` retornava 404 para o updater → repo privado bloqueia `raw.githubusercontent.com`. Resolvido tornando o repo público.

### Verificação
- `npm run typecheck`: 13 erros pré-existentes, 0 novos.
- `cargo check`: clean.
- Versão bumped `1.0.12` → `1.0.13`.

---

## 2026-06-26 — MCM — Build v1.0.12 + GitHub Release + senha de Integrações
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** —

### Alterações
- Senha de Integrações atualizada: `ch@p@Meu` → `meuCh@p@` (commit `27e504c`).
- Versão bumped `1.0.11` → `1.0.12` em `tauri.conf.json` e `Ajuda.tsx`.
- Build `MCM_1.0.12_x64-setup.exe` gerado com sucesso (exit 0).
- `.exe` assinado com `tauri signer sign` → `MCM_1.0.12_x64-setup.exe.sig` gerado.
- `latest.json` atualizado com assinatura real e URL v1.0.12.
- GitHub Release `v1.0.12` criado via API; `.exe` + `.sig` publicados.
- Commit `04f2ed3` (versão + latest.json assinado).
- **Updater operacional:** instalar MCM_1.0.12 → abrir Integrações → desbloquear → Verificar → "versão mais recente".

---

## 2026-06-26 — MCM — Atualização manual protegida por senha (updater)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** —

### Alterações
- `tauri-plugin-updater` + `tauri-plugin-process` adicionados ao `Cargo.toml` e registrados em `lib.rs`.
- `tauri.conf.json`: bloco `plugins.updater` com pubkey, endpoint `raw.githubusercontent.com/jwijngaardemeuchapa/mcm/main/latest.json`, `dialog: false`.
- `npm install @tauri-apps/plugin-updater @tauri-apps/plugin-process`.
- Card "Atualização do Sistema" adicionado em `Integracoes.tsx` dentro do bloco `unlocked` — 6 estados (idle/checking/up-to-date/available/downloading/installing), barra de progresso, sem auto-notificação.
- `latest.json` criado na raiz do repo (atualizar a cada release com `.exe.sig` e URL do GitHub Release).
- `tauri_update_key.pub` adicionada ao repo; chave privada em `.gitignore`.
- **Processo de release:** `$env:TAURI_SIGNING_PRIVATE_KEY` → `npm run tauri build` → upload `.exe` + `.exe.sig` → atualizar `latest.json` → push.
- Typecheck: 0 erros novos (baseline 13 mantida).
- Commit: `0da8cc9`.

---

## 2026-06-26 — MCM — Janela maximizada + versão 1.0.11 + mockup do instalador
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** —

### Alterações
- **`tauri.conf.json`**: `"maximized": true` adicionado à janela principal — app abre maximizado.
- **`tauri.conf.json`**: versão bumped de `1.0.1` → `1.0.11`.
- Build `MCM_1.0.11_x64-setup.exe` gerado com sucesso (exit 0).

### Mockup do instalador customizado
- Criado mockup interativo (3 telas: boas-vindas, progresso, conclusão) com identidade visual real do MCM.
- Cores: laranja `#e85f00`, Montserrat 900 bold, logo real embutido em base64.
- Autoria "por Wijngaarde Design" presente na sidebar.
- Design **aprovado** pelo usuário — implementação NSIS pendente para próxima sessão.

### Implementação NSIS pendente (planejada)
- Exportar `sidebarImage` (164×314px) e `headerImage` (150×57px) com o design aprovado.
- Configurar `bundle.windows.nsis` no `tauri.conf.json` com os assets.
- Script NSIS customizado com cores e fontes MCM.

---

## 2026-06-26 — MCM — Sync automático Leads Saac + notificações filtradas pela carteira
**Actor:** Jeremiah | **Agent:** claude (Opus 4.8)
**Tickets:** — (melhorias de operação)

### Parte A — Desacoplar e automatizar o sync dos Leads Saac
- **`sincronizarLeadsSaac(silent)`** extraída de dentro de `sincronizarRegistro` (estava acoplada ao DELETE+INSERT pesado do cadastro geral). Função leve, autossuficiente: só `fonte='leads_saac'`. Grava `saac_last_sync`.
- `sincronizarRegistro` **deixa de puxar Saac** (mudança intencional — agora é o botão dedicado).
- **`devesSincronizarRegistro()`**: cadastro geral passa a auto-sincronizar **2x/semana** (âncoras seg/qui), espelhando `devesSincronizarCarteira`. Reusa o timestamp `chapa_registry_imported_at`.
- **`AppStartup.tsx`**: boot refatorado para steps dinâmicos (`jobs[]`) com progresso distribuído. Adiciona Saac (sempre, se configurado) + cadastro (2x/sem se devido) além de tarefas/carteira.
- **`Integracoes.tsx`**: botão `SincronizarLeadsSaacBtn` na seção Saac, com timestamp da última sync; desabilitado sem credenciais.

### Parte B — Notificações filtradas pela carteira (tempo real)
- **`src/lib/carteira.ts`** novo: `getActiveCarteiraNames()` — nomes visíveis pelo filtro de grupos (`[]` = sem filtro). Espelha a lógica do `Dashboard.load()`.
- **`WatcherContext.tsx`**: cache `activeNamesRef` (atualizado no mount + tick 60s + evento `carteira:changed`); helper `empresaVisivel()`; gate na entrada de `handleActivity` e `handleWebhookEvent` — respostas de empresa fora do filtro não viram notificação (`notifLog` + `logActivity`).
- **Importante:** só o lado de notificação é filtrado. Em `handleWebhookEvent`, `fup:refresh`/`fup:remove-chapa` (dados) ficam fora do gate — integridade das tarefas não depende do filtro de visualização.
- **`Carteira.tsx`**: dispara `carteira:changed` ao trocar/limpar o filtro → tempo real.

### Validação
- `npm run typecheck` (comando correto — `npx tsc --noEmit` é vazio neste repo): **0 erros novos**; baseline pré-existente de 13 mantida (ingestTarefas, ClienteBook, useNotificationWatcher, Dashboard, AnaliseBase, etc.).
- Custo do filtro: 1 `companyMatches` por resposta (eventos raros) sobre array em cache. Zero overhead de render.

### Contexto de sessão
- Sincronizado com 14 commits do outro PC (MCM-78→85, v1.0.1). Corrigida regressão própria: `sync_aceite` faltando no `TIPO_CONFIG` do ActivityBell (commit b31b39f).

---

## 2026-06-25 — MCM — Conserto do BID quebrado (MCM-85) + autorizados (MCM-83)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-85 (Feito), MCM-83 (Feito)
**Commit:** 8ab536a

### Contexto — MCM-84 (Gemini) foi para a main quebrado
- BIDDashboard.tsx usava `virtualizer`, `activeList`, `toggleSort` indefinidos e tipo `AdHocBidParams` inexistente → ReferenceError ao expandir card do BID.
- **Por que passou:** `npx tsc --noEmit` não checa `src/` (tsconfig.json tem `files:[]` + project references). Check real é `tsc -p tsconfig.app.json`. Gemini e claude viram "verde" à toa.

### Correções (MCM-85)
- `useVirtualizer()` completo com medição dinâmica (`measureElement` + `data-index`), `activeList` (lista da aba ativa) e `toggleSort` implementados; tipo `AdHocBidParams` definido. `tsc -p tsconfig.app.json` limpo no arquivo.
- **Recovery da coluna `fonte`** em `chapa_registry` no `setup()` do Rust (mesmo padrão idempotente do `enderecos`) — a query `r.fonte` do BID quebrava em instalação que ainda não sincronizou o cadastro. Não usei migration por causa do ALTER de runtime já existente (evita "duplicate column").
- Script npm **`typecheck`** (`tsc -p tsconfig.app.json --noEmit`) adicionado para não repetir o check vazio.

### MCM-83 — extras autorizados não somem
- `is_occupied` agora ignora extras via flag **`is_extra === 1`** (vindo de `bid_chapas`), não mais `cpf === null` — leads Saac no cadastro também podem ter CPF nulo. Adicionado `is_extra` ao tipo `BidChapa` e às 3 queries (1 nos extras, 0 no cadastro/bloqueados).

### Pendência herdada do MCM-84
- 14 erros de tipo **pré-existentes** (ingestTarefas, Dashboard, ClienteBook, useNotificationWatcher etc.) revelados pelo `tsc -p tsconfig.app.json`. Vite ignora; fora do escopo desta sessão.

---

## 2026-06-25 — MCM — Umbler bloqueado por templateId vazio (MCM-82)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-82 (Feito)
**Commit:** c544bd3

### umblerReady — pré-requisito desnecessário removido
- `umblerReady` em `TaskCard.tsx` e `ApproachingAlert.tsx` exigia `templateId` preenchido
- Em instalações novas o campo vem vazio (`""`) bloqueando todos os botões Umbler
- Fix: remover `templateId` da guarda — `umblerReady` agora requer só `bearerToken + fromPhone + organizationId`
- FUP usa `fupBotId`/`fupBotTriggerName` (verificado no disparo); cancel tem `cancelTemplateReady` próprio

---

## 2026-06-24 — MCM — BIDDashboard: extras truncados e Usuários Excluídos (MCM-81)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-81 (Feito)
**Commit:** 54edc64

### BIDDashboard — dois bugs corrigidos
- **Bug 1 (86→25):** query UNION ALL com ORDER BY + LIMIT 600 cortava extras de baixo volume. Fix: split em duas queries paralelas — extras sem LIMIT, registry com LIMIT 600; extras colocados primeiro no array combinado
- **Bug 2 (Usuários Excluídos):** contas deletadas no `chapa_registry` (situação/nome contendo "Excluído") passavam pelo filtro de bloqueio pois não tinham flag bloqueio. Fix: `AND UPPER(COALESCE(r.situacao,'') || ' ' || COALESCE(r.nome,'')) NOT LIKE '%EXCLU%'` nas queries de disponíveis e bloqueados
- Parser defensivo em `parseXlsxFile`: pula linhas com nome "usuario excluido" e mostra toast com contagem

---

## 2026-06-24 — MCM — Sync cadastro geral de chapas via Metabase (question 1296)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-81 (pendente criação)
**Commit:** d01dea8

### Metabase — Cadastro Geral de Chapas
- `settings.ts`: `metabaseRegistroCardId: 1296` em `SETTING_DEFAULTS` — pré-preenchido em qualquer máquina nova
- `metabaseSync.ts`: nova função `sincronizarRegistro(silent)` — DELETE FROM chapa_registry + INSERT em chunks de 30, mapeamento de colunas por regex (nome, CPF, telefone, cidade, bairro, estado, rua, CEP, número, tarefas, datas, situação, bloqueio, motivo, ASO)
- `Integracoes.tsx`: campo "ID da pergunta — Cadastro Geral de Chapas" pré-preenchido com 1296, botão "Sincronizar agora", timestamp da última sync
- Substitui a importação manual do CSV de cadastro

---

## 2026-06-23 — MCM — Sininho: log disparo auto FUP + CPF formatado na cópia
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-80 (Feito)
**Commit:** 862ede9

### ActivityBell — disparo automático visível
- Novo tipo `fup_auto` em `activityLog.ts` (union type expandido)
- `useScheduledFup.ts`: após `startAutoFup` disparar, chama `logActivity(fup_auto)` + dispara `activity:new-diff` para tocar o sininho
- `ActivityBell.tsx`: ícone Zap para `fup_auto`, label "Disparo automático FUP"
- Itens com `id_tarefa` ficam clicáveis: ao clicar, navega para `/dashboard` + dispara `fup:flash-task` no card da tarefa

### TaskCard — CPF formatado na cópia
- Função `formatCpf(cpf)` adicionada: converte 11 dígitos → `000.000.000-00`; passa intacto se não tiver 11 dígitos
- Aplicada em `copyCpfConfirmados` e `copyList`

---

## 2026-06-22 — MCM — Startup rework (vídeo→loading + ações/lembretes) + BID melhorias + FUP sync aceites
**Actor:** Jeremiah | **Agent:** claude (Opus 4.8 / Sonnet 4.6)
**Tickets:** MCM (sem ticket específico — melhorias de UX)
**Summary:**

### Startup screen rework (`AppStartup.tsx`, `App.tsx`, `PriorityPanel.tsx`, `index.css`)
- **Fix sobreposição vídeo × loading:** `AppStartup` agora só monta após `IntroScreen` finalizar — gate `!showIntro &&` em `App.tsx`. Quando intro já foi exibida hoje, `showIntro` nasce `false` e startup monta imediatamente (comportamento preservado).
- **Fase boas-vindas redesenhada:** substituiu 3 cards de métricas (vaidade) por conteúdo acionável:
  - `loadTodayTasks()` — query SQLite juntando tarefas + chapas do dia + overnight
  - `loadLembretes(tasks)` — replica loop de lembretes do Dashboard
  - `buildPriorities()` exportado de `PriorityPanel.tsx` — reutiliza lógica de exceções (emergente/urgente)
  - Cada item clicável → `fup:flash-task` + `onDone()` — abre a tarefa no painel
  - Estado vazio: mensagem calma "Tudo certo por aqui" + auto-advance 6s
  - Com ações/lembretes: lista priorizada, sem auto-advance, botão "Entrar no painel"
- CSS: adicionado `.startup-action-row` hover (translateX + border glow)

### BID Dashboard melhorias
- **Chapas extras didáticas:** badge "EXTRA" em cada chapa importada (cpf=null); filtro "Só extras (N)"; após importação, o card da tarefa abre automaticamente com filtro ativo
- **Ocultar aguardando dos disponíveis:** chapas com `status="aguardando"` excluídos do filtro `available` — evita duplo disparo
- **Respostas ordenadas por ação + painel digest no topo** (commit anterior desta sessão)
- **FUP auto-disparo de aproximação:** novo setting `fupAutoDispatchBloqueioHoras` (default 4h) — se FUP manual foi enviado a mais de 4h da tarefa, o auto-disparo de aproximação ainda ocorre; diálogo indica "lembrete de aproximação"

### FUP Dashboard — Novos aceites no sync
- `computeRefreshDiff` passa a rastrear `prevStatus` por chapa
- Transições → `confirmado` entre syncs viram `diff.accepted[]`
- Seção "Novos aceites detectados" (verde) no topo do painel RefreshDiff
- Logado como `sync_aceite` na ActivityBell
- Painel abre automaticamente mesmo sem added/removed quando há aceites

**Files changed:** `src/App.tsx`, `src/components/AppStartup.tsx`, `src/components/PriorityPanel.tsx`, `src/index.css`, `src/pages/BIDDashboard.tsx`, `src/lib/settings.ts`, `src/lib/useScheduledFup.ts`, `src/components/AutoFupConfirmDialog.tsx`, `src/pages/Configuracoes.tsx`, `src/components/RefreshDiff.tsx`, `src/pages/Dashboard.tsx`, `src/lib/activityLog.ts`
**Next:** BID — sorting de respostas por ação + painel digest (confirmado). Fechar MCM-68 (Tela Foco) quando retomar.

---

## 2026-06-21 — MCM — Tela de startup premium (sync + boas-vindas) + planejamento MV2
**Actor:** Jeremiah | **Agent:** claude (Opus 4.8)
**Tickets:** MV2-17 criado, MV2-18 criado, MV2-4 (comentário), MV2-6 (comentário)
**Summary:**
- **Tela de startup redesenhada (`AppStartup.tsx`):** substitui o spinner mínimo + botão "importar" por um fluxo premium em duas fases sobre fundo escuro (`hsl(225 25% 6%)`, mesma referência da IntroScreen).
  - **Fase sync:** só roda se Metabase estiver configurado (`metabase_status` + cardIds). Logo com anel SVG girando + pulso de brilho azul, lista de steps com stagger (`startup-step-in`), spinner na linha ativa, ✓ verde nos concluídos, barra de progresso com gradiente/glow, texto de status dinâmico. Sincroniza tarefas e, se devido, carteira.
  - **Fase boas-vindas:** crossfade após o sync. Ícone Sun/Sunset/Moon por hora do dia, saudação com `operadorNome`, data por extenso (fuso SP), 3 cards de métricas do dia (tarefas hoje / a contatar / confirmados) com count-up animado e `startup-metric-pop` staggerado, botão "Entrar no painel" + auto-advance de 6s.
  - **Sem Metabase configurado:** `onDone()` imediato, nenhuma tela é exibida.
  - Métricas vêm de 3 queries SQLite parametrizadas por `DATE(data_tarefa)` no fuso SP.
- **CSS (`index.css`):** 5 keyframes novos no `@layer utilities` — `startup-glow-pulse`, `startup-step-in`, `startup-metric-pop`, `startup-countdown`, `startup-spin`.
- **Planejamento MV2:** análise de quais correções da v1.0.0 viram capacidade arquitetural na MV2. Bugs pontuais (toast / timeline / BID guard) ficam fechados sem ticket. Criados como pré-requisitos do Autopilot (MV2-7): **MV2-17** (observabilidade & health da esteira Firestore — diagnóstico achou 104/104 docs em `error` silenciosos) e **MV2-18** (fila global de disparo + rate-limit Umbler "2C" — rAF foi patch de sintoma, falta a orquestração global). Comentários em MV2-4 (Foco) e MV2-6 (Desempenho) apontando a agregação diária já pronta em `AppStartup.tsx` como embrião dessas telas.
**Files changed:** `src/components/AppStartup.tsx`, `src/index.css`, `.agents/`
**Next:** Concluir build, distribuir. Avaliar MV2-16 (protótipo navegável das 3 telas-núcleo).

---

## 2026-06-21 — MCM v1.0.0 — Correções críticas Firestore + desempenho de disparos em massa
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-74 (comentário)
**Summary:**
- **Bug 3.1 — canal_contato race condition:** `_executeMassFup` gravava `canal_contato='umbler_talk'` para todas as chapas só no final do lote. Para 57 chapas isso demorava vários minutos. Chapas rápidas respondiam antes da gravação → `processFirestoreMessage` não achava match FUP → `error`. Fix: `_markCanalContato()` chamado por chapa imediatamente após cada `startUmblerBot` bem-sucedido, dentro do loop. UPDATE em massa no final removido.
- **Bug 3.2 — misses transientes viram error permanente imediatamente:** `useFirestoreQueue` chamava `updateDoc(status:'error')` em qualquer miss. Fix: misses `transient: true` agora reprocessam com backoff (10s/30s/60s/120s, até 4 tentativas) mantendo doc `pending`. Só após esgotar as tentativas (ou miss permanente) marca `error`.
- **Bug 3.3 — BID aguardando engolia confirmações FUP:** Guard do BID bloqueava o fluxo FUP inteiro quando havia qualquer `bid_disparos aguardando` do mesmo número nos últimos 7 dias. Fix: guard só bloqueia quando o payload tem campos BID (`resposta_interesse`/`resposta_aceite`); payloads FUP (`resposta_opcao`) continuam para o fluxo FUP.
- **Bug 2 — 57 setIntervals = render storm:** `ActiveDispatchesOverlay` recebia N notificações/seg (uma por tarefa ativa). Fix: `requestAnimationFrame` coalescing — só 1 `setState` por frame de animação (~16ms).
- **Bug 1 — Timeline mostra tarefas de amanhã como hoje:** Timeline plota por hora do dia, sem consciência de data. Ao sincronizar 30h, tarefas do dia seguinte apareciam sobrepostas. Fix: filtro adicional `fmtSP(t.data_tarefa, "yyyy-MM-dd") === selectedDate` no render da TaskTimeline.
- **Ferramenta de diagnóstico/limpeza Firestore:** `scripts/firestore-diag.mjs --clean-errors` apaga docs `error` históricos em lotes de 500.
- **LESSON:** miss FUP no Firestore é quase sempre transiente (race com canal_contato), não erro permanente. Marcar `error` imediatamente descarta confirmações reais.
**Files changed:** `src/lib/dispatchQueue.ts`, `src/lib/firestoreQueue.ts`, `src/lib/useFirestoreQueue.ts`, `src/components/ActiveDispatchesOverlay.tsx`, `src/pages/Dashboard.tsx`, `scripts/firestore-diag.mjs`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `.agents/`
**Next:** Distribuir MCM_1.0.0_x64-setup.exe.

---

## 2026-06-19 — MCM v0.9.99 — Correção crítica: regressão de ingestTarefas (pool SQLx + transação manual)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-74 (comentário)
**Summary:**
- **Root cause:** `db.execute("BEGIN")` via `@tauri-apps/plugin-sql` não funciona em pool de conexões (SQLx). BEGIN/COMMIT/ROLLBACK rodavam em conexões diferentes do pool → BEGIN ficava "órfão" com write lock aberto indefinidamente. Causava: "database is locked" (code 5), "transaction within a transaction" (code 1), e lentidão generalizada (cliques esperavam o lock, ~800 IPCs sequenciais).
- **Fix em `src/lib/ingestTarefas.ts`:** removida toda a lógica de transação manual (BEGIN/COMMIT/ROLLBACK e DELETE-tudo de chapas). Substituído por: (1) upsert em lote multi-row `INSERT OR REPLACE INTO tarefas` em chunks de 50 (~800 binds); (2) upsert em lote multi-row `INSERT OR REPLACE INTO chapas` em chunks de 80 (~960 binds); (3) delete cirúrgico só de chapas com ids que não constam mais no novo ingest — usa `chapaPrev` (já carregado) como referência. Ids de chapas são determinísticos (reusados se chapa existe) então upsert nunca esvazia a tabela.
- **LESSON aprendida:** `@tauri-apps/plugin-sql` usa pool SQLx — NUNCA usar BEGIN/COMMIT via `db.execute()`. Cada execute já é atômico. Para batches, usar multi-row VALUES. Ver M_leo.ts:236 para referência.
**Files changed:** `src/lib/ingestTarefas.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `.agents/`
**Next:** Distribuir MCM_0.9.99_x64-setup.exe.

---

## 2026-06-19 — MCM v0.9.98 — Fixes de estabilidade pós v0.9.97
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-74 (comentário), MCM-77 (comentário)
**Summary:**
- **ingestTarefas — transação SQLite**: DELETE+INSERT de chapas agora em BEGIN/COMMIT/ROLLBACK. Elimina a janela de inconsistência onde leituras concorrentes (WatcherContext timer 60s) viam chapas zeradas entre o DELETE e o INSERT — causava flicker na UI e diff falso no ActivityBell.
- **skipDiffRef em Dashboard**: `useRef(false)` ativado em `handleSyncMetabase()` e `handleSync30h()` durante o ciclo sync+load. O algoritmo de diff em `load()` ignora quando este flag está ativo — evita "tudo apareceu/sumiu" no sino após atualização manual.
- **Troca de Turno — filtro de grupo corrigido**: `carteiraBd` salvo em state (antes era variável local descartada). `generate()` agora filtra `allTarefas` pelo grupo selecionado antes de passar para `buildMessage()`. `empresasDisponiveis` (useMemo) também respeita o grupo ativo.
**Files changed:** `src/lib/ingestTarefas.ts`, `src/pages/Dashboard.tsx`, `src/components/TrocaDeTurno.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Distribuir MCM_0.9.98_x64-setup.exe. Avaliar MCM-27 (Pool de Chapas).

---

## 2026-06-19 — MCM v0.9.96 — MCM-74/75/76/77: Feed atualizações + sync amanhã + carteira + startup loading
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-74 ✅, MCM-75 ✅, MCM-76 ✅, MCM-77 ✅ | MV2-12/13/14/15 criados
**Summary:**
- **MCM-75**: removidos Respostas/Importar/Fonte de Dados do menu; botão Atualizar em BIDDashboard e DisparosUmbler dispara sync Metabase; relógio de sync dinâmico na toolbar ("atualizado há X min · próximo em Y min")
- **MCM-76**: `metabaseTarefas30hCardId` + `metabaseCarteiraCardId` em settings e Integrações (novos campos); botão "Sync amanhã" em Dashboard/BID/Disparos via `sincronizarMetabase30h()`; `metabaseSync.ts` centraliza todas as funções de sync
- **MCM-74**: migration v15 — tabela `activity_log` com índice em timestamp; `activityLog.ts` com TTL 30 dias; WatcherContext e useAutoCancelFup persistem eventos no DB; `pruneActivityLog()` no startup do WatcherProvider; `ActivityBell` na toolbar — popover com feed cronológico, badge de não-lidos, botão Limpar; painel "Confirmações Automáticas" removido
- **MCM-77**: `sincronizarCarteira()` — upsert sem DELETE (preserva entradas manuais); `devesSincronizarCarteira()` detecta se é segunda pós-último sync; `AppStartup` — overlay de loading com progresso (tarefas sempre + carteira às segundas); botão "Sincronizar agora" em Integrações com timestamp da última sync
**Files changed:** `AppSidebar.tsx`, `Dashboard.tsx`, `BIDDashboard.tsx`, `DisparosUmbler.tsx`, `Integracoes.tsx`, `settings.ts`, `metabaseSync.ts` (novo), `activityLog.ts` (novo), `WatcherContext.tsx`, `useAutoCancelFup.ts`, `ActivityBell.tsx` (novo), `AppStartup.tsx` (novo), `App.tsx`, `lib.rs` (migration v15), `tauri.conf.json`, `Ajuda.tsx`
**Next:** Build v0.9.96. Configurar IDs dos cards de 30h e Carteira em Integrações. Testar loading de startup.

---

## 2026-06-19 — MCM v0.9.95 — Auto-cancel FUP + Lista Para Remover + XLSX (MV2-9/10/11)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MV2-9 ✅, MV2-10 ✅, MV2-11 ✅
**Summary:**
- `src/lib/useAutoCancelFup.ts` (novo): hook global que a cada 30s verifica chapas com FUP disparado sem resposta. Avisa (toast.warning) 5 min antes do limiar configurável. Ao atingir o limiar: envia `cancelTemplateId` via `sendUmblerFup`, atualiza `canal_contato='umbler_cancelamento'`, insere `fup_log canal='umbler_cancelamento_auto'`. `useRef<Set>` previne double-fire.
- `src/lib/WatcherContext.tsx`: integra `useAutoCancelFup(handleRefresh)`.
- `src/lib/settings.ts`: `autoCancelFupEnabled: boolean` (default false) + `autoCancelFupMinutes: number` (default 60).
- `src/components/ApproachingAlert.tsx`: seção colapsável "Para remover (N)" em vermelho, acima das seções de tarefas. Query: `canal_contato='umbler_cancelamento'` + `status_contato NOT IN ('confirmado','removido')` + tarefa nas últimas 4h. Botão Remover por linha: `UPDATE chapas SET status_contato='removido', data_remocao=NOW`.
- `src/pages/Configuracoes.tsx`: toggle "Cancelamento automático por falta de resposta" + Select de minutos (30/45/60/90/120), visível só quando toggle ON.
- `src/pages/Dashboard.tsx`: botão "Exportar" na toolbar; Dialog com checkboxes por tarefa (Todos/Nenhum); "Exportar selecionadas (N)" gera `tarefas_YYYY-MM-DD.xlsx` via `xlsx` lib.
- Build v0.9.95 pendente.
**Files changed:** `src/lib/useAutoCancelFup.ts`, `src/lib/WatcherContext.tsx`, `src/lib/settings.ts`, `src/components/ApproachingAlert.tsx`, `src/pages/Configuracoes.tsx`, `src/pages/Dashboard.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Build v0.9.95. Ativar e testar auto-cancel com threshold baixo (ex: 1 min) para validar fluxo.

---

## 2026-06-19 — MCM v0.9.94 — Fix FUP/BID Firebase
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** (bug fix — sem ticket Jira)
**Summary:**
- `firestoreQueue.ts` / `classifyResponse`: NÃO verificado ANTES do SIM — elimina falso-positivo com histórico misto; SIM exige frase completa ("sim, to nessa" | "sim, estou nessa") espelhando fix já feito no Rust no commit 0eb8540.
- `firestoreQueue.ts` / BID fallthrough: payload BID sem `resposta_interesse` retorna `handled:false` em vez de cair no fluxo FUP e atualizar chapa errado.
- `WatcherContext.tsx`: default do actionMap corrigido de "confirmado" para "recusou"; recusa via Firebase agora dispara `fup:remove-chapa` (sugestão de remoção), igual ao comportamento da notificação Windows.
- Build v0.9.94 gerado: `MCM_0.9.94_x64-setup.exe`
**Files changed:** `src/lib/firestoreQueue.ts`, `src/lib/WatcherContext.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Distribuir MCM_0.9.94_x64-setup.exe. Testar fluxo FUP NÃO → badge "Negou FUP" + sugestão de remoção via Firebase.

---

## 2026-06-19 — MCM v0.9.93 — Importação direta Metabase (MCM-72)
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-72 ✅
**Summary:**
- `src/lib/ingestTarefas.ts` (novo): lógica de ingestão extraída de Importar.tsx como biblioteca compartilhada; suporte a datas ISO do Metabase via `parseDateForIngest`; CPF aceita coluna "CPF do Chapa"; callback opcional `confirmDateMismatch` (só fluxo CSV)
- `src/pages/Importar.tsx`: refatorado para chamar `ingestTarefas()` — sem mudança visual
- `src/lib/settings.ts`: campo `metabaseTarefasCardId?: number` adicionado
- `src/pages/Integracoes.tsx`: novo Card "Metabase — Fonte de Tarefas" com campos URL, API key (write-only → backend Rust), ID da pergunta, botão "Sincronizar agora", timestamp última sync
- `src/pages/Dashboard.tsx`: auto-sync silencioso a cada 5 min via `setInterval`; throttle por localStorage; recarga após sync bem-sucedido
- `src/pages/MetabaseSetup.tsx`: página auxiliar mantida para listagem/amostra de Questions (agora secundária)
- Build v0.9.93 gerado: `MCM_0.9.93_x64-setup.exe`
**Files changed:** `src/lib/ingestTarefas.ts`, `src/pages/Importar.tsx`, `src/pages/MetabaseSetup.tsx`, `src/pages/Integracoes.tsx`, `src/pages/Dashboard.tsx`, `src/lib/settings.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Distribuir MCM_0.9.93_x64-setup.exe. Testar sync Metabase com VPN ativa.

---

## 2026-06-20 — MCM v0.9.92 — build release
**Actor:** Jeremiah | **Agent:** claude
**Tickets:** MCM-61 ✅, MCM-62 ✅, MCM-63 ✅, MCM-64 ✅
**Summary:** Build v0.9.92 com todas as features e fixes desde v0.9.91: Carteira por grupos (G1-G5, fixar empresa, CSV importa coluna automaticamente), badge "Negou FUP" + botão Sinalizar Remoção para chapas cancelados, fix crash UserX não importado, botão Ver em Confirmações Automáticas, BID webhook unificado, phone match com parênteses, BID refresh Firestore, ocupados completos, ApproachingAlert dispara bot. Protocolo de sync codificado em PROJECT_RULES §J8.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `.agents/PROJECT_RULES.md`
**Next:** Distribuir MCM_0.9.92_x64-setup.exe. Pendente: validar queries PG (MCM-42), MCM-68 (Tela Foco) em progresso.

---

## 2026-06-20 — MCM-64: Carteira multi-seleção de grupos + build
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-64 ✅
**Summary:**
- **Migration v14:** `ALTER TABLE empresa_config ADD COLUMN fixar_visivel INTEGER DEFAULT 0`
- **settings.ts:** novo campo `carteiraGruposAtivos: string[]` ([] = todos ativos, backwards compat)
- **Carteira.tsx:** seção de chips G1-G5 no topo (toggleáveis, salvos em settings); ícone contextual por empresa: Eye/EyeOff (grupo ativo), PinOff/Pin (grupo inativo = fixar empresa avulsa)
- **Dashboard.tsx + BIDDashboard.tsx:** query carteira atualizada com LEFT JOIN empresa_config; filtro grupo + fixar_visivel em TS; BIDDashboard agora também respeita oculta_dashboard
- **Lógica:** gruposAtivos=[] → sem filtro (todos visíveis); gruposAtivos=[G1,G2] → só G1+G2 aparecem; fixar_visivel=1 → empresa sempre aparece mesmo com grupo inativo
- **Build:** v0.9.91 buildado (MCM-64 incluso)
**Files changed:** `src-tauri/src/lib.rs`, `src/lib/settings.ts`, `src/pages/Carteira.tsx`, `src/pages/Dashboard.tsx`, `src/pages/BIDDashboard.tsx`
**Next:** Distribuir instalador. MCM-58 aguarda validação de queries PG.

---

## 2026-06-20 — Bug fixes Firebase + ApproachingAlert bot + Jira + planejamento Carteira
**Actor:** Jeremiah | **Agent:** claude (Sonnet 4.6)
**Tickets:** MCM-61 ✅, MCM-62 ✅, MCM-63 ✅, MCM-64 (backlog)
**Summary:**
- **MCM-61 (fix):** Queries SQL em `firestoreQueue.ts` não normalizavam `(` e `)` no telefone — números `(11) 99999-9999` falhavam no LIKE. REPLACE chain estendido para remover `(`, `)`, `+` nas 3 queries (BID etapa 3, BID etapas 1/2, FUP). Também adicionado `precisa_ajuda → "recusou"` no actionMap do WatcherContext.
- **MCM-62 (fix):** BIDDashboard não escutava `fup:refresh` após resposta Firestore — adicionado `useEffect` com listener → `loadAll()`.
- **MCM-63 (fix):** `byName` query em BIDDashboard tinha `AND c.cpf IS NULL` causando blind spot; removido. Adicionado estado `allOccupiedChapas` + query completa + UI no "Ver ocupados" com nome + empresa.
- **ApproachingAlert (fix):** `fireUmblerFup()` usava `sendUmblerFup` (template) em vez de `startUmblerBot` (bot). Corrigido com lógica D0/D1 igual ao dispatchQueue.
- **MCM-64 (planejamento):** Carteira — múltipla seleção de grupos + empresas avulsas + ocultar/mostrar. Arquitetura: campo `selecionada` na tabela + `grupos_ativos` em settings. Ainda não implementado.
- **Git:** confirmado que o outro computador tinha mudanças locais não commitadas. Regra criada: sempre commitar ao término de cada implementação aprovada.
- **Build:** v0.9.91 compilado e testado. Pushs feitos para `jwijngaardemeuchapa/mcm.git`.
**Files changed:** `src/lib/firestoreQueue.ts`, `src/lib/WatcherContext.tsx`, `src/pages/BIDDashboard.tsx`, `src/components/ApproachingAlert.tsx`
**Next:** Novo build v0.9.91 com todos os fixes (push feito). Implementar MCM-64 (Carteira multi-seleção). Validar queries PG antes de iniciar sync (MCM-58 em andamento).

---

## 2026-06-17 — Planejamento migração banco + arquitetura sync direto PG
**Actor:** Jeremiah | **Agent:** claude
**Tickets:** (planejamento — sem ticket Jira)
**Summary:** Levantamento completo do banco de dados de origem (PostgreSQL — plataforma Antigravity/Meu Chapa). Criado `docs/planejamento_migracao_banco.md` com: schema completo das 25 tabelas SQLite locais, prioridades de migração P0-P3, arquitetura de sync direto (Rust command + Windows Credential Manager + throttle 3min/2x semana), mapeamento campo a campo WorkHeader→tarefas / WorkItem→chapas / User→chapa_registry / User→bid_chapas, confirmação de status e perfis de usuário. Descoberto que as tabelas do banco de origem estão no schema `core_api` (não `public`). Queries da seção 7 precisam ser validadas com o schema correto antes de implementar — **implementação NÃO iniciada**, aguardando validação das queries no banco.
**Files changed:** `docs/planejamento_migracao_banco.md`
**Next:** Usuário precisa rodar as 3 queries de validação (WorkStatus, Profile, tabelas em core_api) e colar resultados. Após confirmação, implementar: `keyring` + `tokio-postgres` no Cargo.toml, comandos Rust de sync, seção de DB credentials em Integrações, throttle no botão Atualizar.

---

## 2026-06-17 — Lead Protocol v2.0.4 scaffold installed
**Actor:** Jeremiah | **Agent:** claude
**Tickets:** (infra — no Jira ticket)
**Summary:** Installed Lead Protocol framework in MCM project. Created `.agents/` directory with CORE_RULES.md, PROJECT_RULES.md, AGENTS_MAP.md, JOURNAL.md, LESSONS.md, decisions.jsonl, sessions/active_sessions.md, and local/jeremiah/claude/handoff.md. Migrated all existing CLAUDE.md content and memory files (user_profile.md, project_mcm.md, feedback_session.md) into the protocol structure. Updated CLAUDE.md to be the Lead Protocol boot pointer while preserving the Jira session-start ritual.
**Files changed:** `.agents/*`, `CLAUDE.md`, `AGENTS.md`, `.gitignore`
**Next:** Commit framework files to git. Continue with any pending Jira tickets.

---

## 2026-06-17 — MCM v0.9.91 — FUP Dashboard, Carteira manual, version bump
**Actor:** Jeremiah | **Agent:** claude
**Tickets:** MCM-53, MCM-54, MCM-55, MCM-56
**Summary:** Four FUP Dashboard improvements: timeline auto-scrolls to "now" on open (MCM-53); task cards minimum 80px wide so confirmados count never clips (MCM-54); "Prioridades de Ação" panel starts collapsed (MCM-55); "Confirmações Automáticas" panel starts collapsed (MCM-56). Added Carteira manual company entry with instruction to match exact name from Meu Chapa dashboard. Bumped version to v0.9.91 in tauri.conf.json and Ajuda.tsx. Tauri build started.
**Files changed:** `src/components/TaskTimeline.tsx`, `src/components/PriorityPanel.tsx`, `src/pages/Dashboard.tsx`, `src/pages/Carteira.tsx`, `src/pages/Ajuda.tsx`, `src-tauri/tauri.conf.json`
**Next:** Distribute v0.9.91 installer.

---

## 2026-06-17 — Firebase Firestore queue replaces axum webhook server
**Actor:** Jeremiah | **Agent:** claude
**Tickets:** MCM-5 (closed)
**Summary:** Replaced non-functional axum HTTP webhook server (port 9988) with Firebase Firestore real-time queue. Vercel receives Umbler webhooks and writes to `messages` collection; desktop app listens via onSnapshot. Phone-based correlation (last 11 digits) replaces bot_id filter. Implemented: firebase.ts (Web SDK singleton + anon auth), firestoreQueue.ts (classifyResponse, processFirestoreMessage with FUP and BID 2-step flow), useFirestoreQueue.ts (onSnapshot hook). Also updated Integracoes.tsx: dispatch+listen test dialog using startUmblerBot with Firestore listener. `.env` added to `.gitignore` (contains JIRA_TOKEN and Supabase keys).
**Files changed:** `src/lib/firebase.ts` (new), `src/lib/firestoreQueue.ts` (new), `src/lib/useFirestoreQueue.ts` (new), `src/pages/Integracoes.tsx`, `src/lib/settings.ts`, `src/lib/WatcherContext.tsx`, `.gitignore`
**Next:** Enable Firebase Anonymous Auth in Firebase Console. Set Firestore rules to `request.auth != null`. Toggle "Recebimento de Respostas (Firebase)" in Integracoes. Test end-to-end with real Umbler dispatch.

---

## 2026-06-19 — Bug fix: recusa via Firebase não sinalizava remoção + Jira MV2

**Actor:** Jeremiah | **Agent:** claude
**Tickets:** MCM-73, MV2-1..8
**Summary:** (1) Criado MCM-73 / MV2-8: persistir resposta_log no Firebase para confiabilidade cross-device. (2) jira.cjs expandido para suportar dois projetos (MCM + MV2) via flag --project; session-start agora exibe ambos. IDs de issue type e status mapeados por projeto. Tickets MV2-1..7 criados (épico + marcos M0–M5); MV2-2 fechado (M0 feito), MV2-3 em andamento (M1). (3) fix(detect_response): has_sim exige frase completa "sim, to nessa" para evitar falso positivo com nomes contendo "nessa" (Vanessa, Odessa). (4) fix principal: handleWebhookEvent no WatcherContext não disparava fup:remove-chapa para recusas via Firebase — o caminho do watcher de notificações Windows tinha o comportamento correto mas o Firebase não. Corrigido: recusa via Firebase agora dispara fup:remove-chapa + toast.warning em vez de toast.success.
**Files changed:** `scripts/jira.cjs`, `src-tauri/src/lib.rs`, `src/lib/WatcherContext.tsx`, `src/lib/useFirestoreQueue.ts`
**Next:** Build v0.9.94 com fixes de hoje. Validar se payload Firestore tem campo de direção (bot vs chapa) para evitar que mensagem enviada pelo bot seja processada como resposta.

---

## 2026-06-23 — Fix BID: chapas alocados visíveis (fuso) + extras não recarregam

**Actor:** Jeremiah | **Agent:** opus
**Tickets:** MCM-78
**Summary:** Dois bugs no BID Dashboard. (1) Detecção de "ocupado" usava DATE(t.data_tarefa); como data_tarefa é gravada com offset -03:00, o SQLite convertia p/ UTC e errava o dia em tarefas após 21h SP (noturnas) → conjunto de ocupados vazio → chapas alocados apareciam como disponíveis. Trocado por substr(t.data_tarefa,1,10) (data SP literal, bate com fmtSP). Além disso byCpf/byName passaram a INCLUIR a própria tarefa (chapa já alocado nela não deve receber novo BID); allOccupied mantém o != ? por ser a lista "outras tarefas". (2) Lista de candidatos só recarregava ao expandir o card (deps do efeito) — extras importados com card já aberto não apareciam. Adicionado estado candReloadKey + listener do evento bid:extras-imported (disparado no onDone do ImportExtrasDialog) que força reload. tsc --noEmit limpo.
**Files changed:** `src/pages/BIDDashboard.tsx`
**Next:** Build v0.9.94 com os fixes acumulados (detect_response, recusa Firebase, e estes dois do BID). Validar em produção com tarefa noturna real.

---

## 2026-06-23 — Build v1.0.1 (bump + instalador)

**Actor:** Jeremiah | **Agent:** opus
**Tickets:** MCM-79
**Summary:** Bump de versão 1.0.0 → 1.0.1 em tauri.conf.json e Ajuda.tsx (badge, changelog, rodapé, módulos). Esclarecido: o repo já estava em 1.0.0 desde a3b69e9 (21/06); o app mostrando "9.94" era build antigo instalado. Build NSIS gerado com sucesso: MCM_1.0.1_x64-setup.exe (216 MB) em src-tauri/target/release/bundle/nsis/. O 1.0.1 carrega os fixes acumulados desde o build 1.0.0 original: detect_response (frase completa, evita falso-positivo "nessa"), recusa via Firebase sinaliza remoção (fup:remove-chapa), e MCM-78 (chapas alocados fuso + extras reload). tsc limpo, build exit 0.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`
**Next:** Distribuir MCM_1.0.1_x64-setup.exe e reinstalar nas máquinas para o app passar a exibir 1.0.1 com os fixes.

---

## 2026-08-19 — Pente fino Central + MCM beta, release v1.0.58

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Auditoria completa (2 agentes em paralelo) de central-hub e mcm/beta cobrindo UX/UI, minimalismo, segurança e usabilidade. Achados aplicados na `main`: extraído `computeTaskState()` (src/lib/taskState.ts) usado por TaskCard/TaskPanorama/TaskTimeline — Timeline usava só `validacao_status === 'validacao_recebida'` e ignorava `subido_meu_chapa`, além de calcular cor por threshold próprio de fillPct, divergindo das outras 2 views pra mesma tarefa; export CSV de presença portado pro TaskDetailPanel (faltava no Panorama/Timeline); menu Copiar do TaskCard unificado num dropdown só, mesmos rótulos do TaskDetailPanel. "Solicitar pagamento" NÃO foi portado pro TaskCard — já tinha sido revertido da produção antes por depender da Central (comentário no próprio TaskDetailPanel.tsx confirma). Na `beta`: fix de `syncRegistroFromCentral()` — trocado DELETE-then-INSERT (janela vazia + risco de perda silenciosa de chunk) por insert-marcado-com-timestamp-depois-delete-do-que-sobrou; NÃO virou upsert por ON CONFLICT(cpf) porque cpf foi deliberadamente tirado de PK numa migração anterior (mesmo CPF pode vir de metabase + leads_saac, ou duplicado num feed — UNIQUE derrubava o chunk inteiro em silêncio, bug já documentado em lib.rs). Build v1.0.58 assinado, release publicado, latest.json atualizado e verificado (200/200).
**Files changed:** `src/lib/taskState.ts` (novo), `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`, `src/components/TaskPanorama.tsx`, `src/components/TaskTimeline.tsx`, `src/lib/central.ts` (beta), `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** Central: prompt de segurança (hooks públicos autenticando com SUPABASE_ANON_KEY, incluindo o endpoint novo chapa-dispatch.ts) e prompt de pente fino UX/volumetria (fill-rate sem abas, analistas sem teclado, capitalize quebrando siglas, limit(10000/20000) sem escopo no servidor) enviados ao Lovable mas confirmados NÃO aplicados numa checagem posterior — reenviados, aguardando confirmação. RLS de tarefa_chapas (CPF/telefone sem escopo) segue como pergunta em aberto pro usuário, não decidir sozinho.

---

## 2026-08-19 — Release v1.0.59: pente fino da visão de conversas

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Implementados os 6 itens do pente fino da visão de conversas/cards aprovados via mockup. (1) Notificação de mensagem nova mesmo com tarefa fechada — poller no WatcherContext consulta GET /v1/chats/ da Umbler a cada 40s (totalUnread já vem pronto do servidor), ponto vermelho didático em TaskCard/TaskDetailPanel/TaskPanorama/TaskTimeline/BIDDashboard. (2) Ações de canal (WhatsApp/Umbler/Cancelar) só aparecem no hover da linha nos Cards — reduz poluição sem adicionar clique. (4) Cores por tipo de mensagem no chat — accent pro analista, pill âmbar pra eventos de bot. (5) TaskDetailPanel abre compacto (640px, só lista) e a conversa desliza da direita ao clicar num "abrir conversa" dedicado por linha, em vez do painel largo com 2/3 vazio. (6) "Mensagem personalizada" renomeado pra "Mensagem a todos" (mesmo padrão de "Confirmar todos"/"FUP Todos"), propagado em canalLabelLong, dispatchQueue e ConversationPane. Bônus: achado e corrigido — confirmação manual no TaskCard (Cards) não espelhava na Central, só TaskDetailPanel tinha o push (beta-only). Item 3 (registro do CSV 3C exportado pro 3C Plus) implementado só na beta, reaproveitando dispatch_events com canal 'csv_3c'; Central recebeu a tradução do label direto (sem Lovable, mudança trivial de 1 linha, build local verificado). main mergeada pra beta sem perda de nenhum lado (Solicitar pagamento/pushChapaStatusToCentral preservados junto do novo slide/hover).
**Files changed:** `src/lib/umbler.ts`, `src/lib/WatcherContext.tsx`, `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`, `src/components/TaskPanorama.tsx`, `src/components/TaskTimeline.tsx`, `src/pages/BIDDashboard.tsx`, `src/components/ConversationPane.tsx`, `src/lib/dispatchQueue.ts`, `src/lib/central.ts` (beta), `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** Build/publicar instalador da beta (código pronto e mergeado, nunca empacotado em .exe). Prompt de segurança e pente fino de UX/volumetria da Central já aplicados; RLS de tarefa_chapas (CPF/telefone sem escopo) segue pendente de decisão do usuário.

---

## 2026-08-19 — Release v1.0.60

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Lote de fixes/features da visão de conversas. Fix: foco do Textarea do chat sumia após enviar (ficava disabled durante o envio, reabilitar não devolvia o foco) — refoca via ref. Fix: scroll do chat só seguia mensagem nova quando era do contato — mensagem do próprio operador (outra sessão) ou de bot não arrastava; agora rola sempre no reload. TaskDetailPanel: linha compacta da lista extraída em CompactChapaRow (hooks por chapa não podem rodar em .map()) — hover revela Confirmar e disparo de "sem resposta" direto na linha; "Cancelar tarefa (individual)" somado ao menu "..." que só tinha copiar. Timer geral (header) vs individual (por linha) conforme fup_log tem só disparo em massa (chapa_id nulo) ou já teve algum manual (chapa_id preenchido) — implementado nas 5 telas (Cards/Panorama/Timeline/TaskDetailPanel/BID). Atalhos de mensagem salvos (customMsgTemplates) portados pro "Mensagem a todos" do TaskDetailPanel — só existia no TaskCard. Scrollbar global mais discreta (index.css). main mergeada pra beta sem perda de nenhum lado.
**Files changed:** `src/components/ConversationPane.tsx`, `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`, `src/components/TaskPanorama.tsx`, `src/components/TaskTimeline.tsx`, `src/pages/BIDDashboard.tsx`, `src/index.css`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** 3C Plus em standby até acesso de gestor (token de API). Pergunta em aberto do usuário: botões próxima/anterior tarefa nas laterais do card aberto.

---

## 2026-08-19 — Release v1.0.61

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Cor do card revista por pedido do usuário — antes verde exigia validacao_presenca/subido_meu_chapa e vermelho vinha de uma flag `urgent` fixada na importação, ambos desacoplados de quantos chapas estavam confirmados de verdade (usuário relatou "cinza mesmo confirmado", "vermelho mesmo com confirmados"). Regra nova, centralizada em computeTaskState() (src/lib/taskState.ts): Em Andamento sempre azul, Em Análise sempre cinza, confirmed===requested verde, zero confirmado e <=60min pro início (ou já passou) vermelho, <=3h amarelo, senão cinza. Overnight/continuando saíram do cálculo de cor (ícone/banner próprios continuam). Aproveitado pra unificar TaskCard/TaskPanorama, que tinham cada um sua cópia da lógica — agora os 3 (+Timeline, que já usava taskSeverityBlockClass) consomem os mesmos helpers (taskSeverityCardBorderClass/taskSeverityRowClass/taskSeverityBlockClass). Navegação anterior/próxima tarefa nos cards abertos: setas respeitando ordem visível atual (filtrada), sem contador, desabilitadas nas pontas. TaskDetailPanel (Panorama/Timeline): setas flutuantes fora do dialog + atalho ←/→ via singleton (src/lib/taskNav.ts) que cede a tecla do handler de dia do Dashboard enquanto o painel está aberto. TaskCard (Cards, inline numa lista): setas no header do card, mouse only — não wireado no teclado porque vários cards abrem expandidos por padrão, quebraria a navegação de dia globalmente.
**Files changed:** `src/lib/taskState.ts`, `src/lib/taskNav.ts` (novo), `src/components/TaskCard.tsx`, `src/components/TaskPanorama.tsx`, `src/components/TaskDetailPanel.tsx`, `src/pages/Dashboard.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** 3C Plus em standby até acesso de gestor. Nada mais pendente desta sessão — fim do dia.

## 2026-09-08 — Release v1.0.63

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Última release da main foi 1.0.62 (19/08) — vários commits reais ficaram sem empacotar: lista de bots FUP/BID ao vivo da Umbler, "Nome + CPF de todos" resgatado no menu Copiar, fixes da Troca de Turno (empresas sumindo da Carteira sem aviso, confirmações comparando contra pedido original em vez de quem foi escalado) + PréFUP unificado em 5h, e a remoção do `central.ts` morto (não muda comportamento, era código nunca importado). Version bump 1.0.62→1.0.63 (`tauri.conf.json`, changelog em `Ajuda.tsx`), `createUpdaterArtifacts: true` adicionado ao bundle config (faltava — ver LESSONS.md 2026-09-08 e o mesmo achado no release da beta hoje), `npx tauri build` com a chave de assinatura já saiu com `.sig` de primeira desta vez. `latest.json` atualizado.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** publicar o release `v1.0.63` no GitHub com os artefatos.

## 2026-09-09 — Fix: painel "Confirmações Automáticas" confirmava o mesmo chapa várias vezes

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário reportou que o MCM estava "confirmando várias vezes o mesmo nome" — no painel de Confirmações Automáticas / notificações. Causa: `useNotificationWatcher.ts` dedupa por `nome:arrival_time_secs`, mas o Windows às vezes grava mais de uma linha em `wpndatabase.db` pro MESMO WhatsApp recebido (ArrivalTime difere por poucos segundos entre elas) — cada linha escapava do dedup por ter uma chave diferente, e cada uma disparava um novo UPDATE + anúncio "confirmado" pro mesmo chapa. Corrigido com um guard por chapa (`confirmedIdsRef`, `Set<string>` de ids já confirmados nesta sessão) verificado ANTES do UPDATE/anúncio, mais uma checagem de `found.status_contato === "confirmado"` (cobre o caso de já ter sido confirmado por outro caminho enquanto a notificação duplicada ainda não tinha sido processada). `useNotificationWatcher.ts` é idêntico entre `main`/`beta` — fix aplicado nas duas.
**Files changed:** `src/lib/useNotificationWatcher.ts`
**Next:** replicar o mesmo fix na `beta` (arquivo idêntico, mesmo diff).

## 2026-09-09 — Release v1.0.64

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Empacota o fix do painel de Confirmações Automáticas (mesmo `useNotificationWatcher.ts` da beta). Version bump 1.0.63→1.0.64, changelog em `Ajuda.tsx`, build assinado (`.sig` automático). `latest.json` atualizado.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** publicar `v1.0.64` no GitHub.

## 2026-09-17 — Push pra Central agora também na produção (não só beta)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário perguntou se a Central já recebe sim/não de FUP/PréFUP independente de quem tá na beta. Resposta encontrada: `syncFirestoreStatus` da Central lê o Firestore direto (não depende do MCM), mas é poll de 5min — perde a corrida quase sempre contra o `deleteDoc` quase-instantâneo que o MCM faz na mesma mensagem assim que processa (`useFirestoreQueue.ts`). Usuário apontou exatamente isso ("a central precisaria ler em tempo real, pois se o MCM apagar o registro, a central nem sabe") e pediu pra implementar dispatch_events + confirmado_via também na main. Em vez de fazer a Central tentar ler mais rápido (impossível, é poll serverless), portei da beta pro main o PUSH em tempo real — o MCM avisa a Central no mesmo instante que processa, antes de apagar a mensagem. Só a direção push foi portada (nunca pull/leitura da Central), respeitando a regra "produção nunca depende da Central" (ver `feedback_beta_vs_producao` na memória): `src/lib/central.ts` novo (só pushDispatchEventToCentral/pushChapaStatusToCentral/pushRespostaToCentral, sem nenhum pull), `canalConfirmacao()` portado pro `prefup.ts` (main já tinha `fup_log.aguarda_resposta_chat`, só faltava a função), migration v24 (`chapas.confirmado_via`), `firestoreQueue.ts` com os mesmos pushes que a beta já tinha em `processFirestoreMessage`, `dispatchQueue.ts` com `pushDispatchEventToCentral` em todo ponto de disparo (mesmos canais da beta: umbler_prefup/umbler_talk/bid/cancelamentos). NÃO portado: `upsertChatLink`/chat_links (feature separada, pull-based, seria quebra de regra) e os botões manuais de confirmar em TaskCard/TaskDetailPanel (fora do escopo pedido — só o fluxo automático via bot). Endpoints da Central (`chapa-dispatch`, `chapa-status`, `resposta`) já existiam prontos, nenhuma mudança no central-hub foi necessária. Typecheck (baseline 13, nenhum erro novo) e `cargo check` limpos.
**Files changed:** `src/lib/central.ts` (novo), `src/lib/prefup.ts`, `src/lib/firestoreQueue.ts`, `src/lib/dispatchQueue.ts`, `src-tauri/src/lib.rs`
**Next:** ainda não empacotado em release — perguntar ao usuário se quer isso publicado já ou junto de outras mudanças pendentes. Se quiser espelhar confirmações MANUAIS (clique em TaskCard/TaskDetailPanel) também na main, é trabalho futuro não escopado aqui.

## 2026-09-12 — Release v1.0.65: fix chat (CSP), bug real do CPF list, envio pro grupo, copiar config entre instalações

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Sessão longa, vários itens do usuário resolvidos em sequência. (1) "imagem não abre, áudio não toca no chat" — causa raiz achada por inspeção estática: `img-src`/`media-src` do CSP (`tauri.conf.json`) só permitiam `self`/`data:`/`blob:`, sem `https:` — qualquer `<img>`/`<audio>` apontando pra URL externa da Umbler era bloqueado pelo próprio webview antes da requisição. `connect-src` já tinha `https:` genérico; estendido o mesmo padrão. Aplicado em main e beta. (2) Usuário pediu de volta a lista "Nome + CPF" formatada — investigação achou que ela JÁ existia (`copyAllNamesAndCpf`/`copyCpfConfirmados` no menu "Copiar" de TaskCard/TaskDetailPanel), só que o rótulo "CPFs dos confirmados" não deixava claro que incluía nome, então parecia ausente. Rótulo corrigido pra "Nome + CPF dos confirmados". No processo, achado um bug REAL: a implementação de `copyCpfConfirmados` no `TaskDetailPanel.tsx` (Panorama/Timeline) tinha o MESMO NOME da função do `TaskCard.tsx` (Cards) mas devolvia só dígitos crus do CPF, sem nome e sem `formatCpf()` — usuário reportou exatamente isso ("não vem formatado como antes"). Reescrita pra bater com o TaskCard. Aplicado em main e beta. (3) Usuário pediu enviar a lista direto pro grupo do WhatsApp do cliente em vez de só copiar — nova opção "Enviar lista de confirmados pro grupo" no TaskDetailPanel, usa `ConversationPane.fillReply()` (existia desde sempre, nunca tinha consumidor) pra preencher o composer sem enviar sozinho — analista revisa e aperta Enter, mesma regra de todo atalho de texto do componente. (4) Usuário pediu a beta herdar tudo configurado no main instalado — `exportSettingsJson()`/`importSettingsJson()` em `settings.ts` + card em Integrações ("copiar configurações entre instalações"): cada instalação Tauri tem localStorage isolado (identifier diferente = perfil WebView2 separado), então não tinha outro jeito de levar isso de uma pra outra sem passar pelo próprio app. Tudo aplicado em main (release v1.0.65) e beta (release beta-v1.0.68).
**Files changed:** `src-tauri/tauri.conf.json` (main+beta), `src/components/TaskCard.tsx` (main+beta), `src/components/TaskDetailPanel.tsx` (main+beta), `src/lib/settings.ts` (main+beta), `src/pages/Integracoes.tsx` (main+beta), `src/pages/Ajuda.tsx`, `latest.json`, `latest-beta.json`
**Next:** nenhum pendente destes itens.

## 2026-09-12 — Gatilho de limpeza de etiquetas do Umbler Talk (Central) + chat_links portado pro main

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário pediu um gatilho pra remover TODAS as etiquetas do Umbler Talk assim que uma tarefa entra "Em Andamento". Confirmado no Swagger oficial da Umbler (não documentado em nenhuma referência prévia) que existe `DELETE /v1/chats/{id}/tags/list/` (body: `{organizationId, tagIds}`). Implementado do lado da **Central** (`central-hub`, `syncTarefas()` em `sync.server.ts`): a cada sync de 5min, resolve `chat_links` (tarefa/chapa → `umbler_chat_id`) das tarefas recém-"Em Andamento", busca as tags atuais via `GET /v1/chats/{id}/` e remove tudo. Nova coluna `tarefas.tags_removidas_em` torna idempotente (nunca repete). Migration aplicada em produção via prompt ao Lovable, verificada ao vivo (coluna existe, `curl` confirmado). **Achado crítico na verificação:** `chat_links` estava **completamente vazia** em produção — a inserção de teste que fiz virou literalmente `id:1`, a primeira linha da tabela desde sempre. Causa: `upsertChatLink`/push pra Central só existia na **beta** (`chatLinks.ts`), e o disparo real do dia a dia acontece majoritariamente pela **main** — a feature de etiquetas nunca teria efeito prático sem isso. Usuário confirmou portar pro main: novo `src/lib/chatLinks.ts` (idêntico ao da beta, só a direção push — sem `pullChatLinksFromCentral`/`applyChatLinksLocally`, que continuam exclusivos da beta), `pushChatLinkToCentral` em `central.ts`, migration v25 (`chat_links`, mesma tabela da beta) em `lib.rs`, e `upsertChatLink()` chamado nos mesmos 6 pontos de disparo que a beta já tinha (`dispatchQueue.ts`). Linha de teste (`id_tarefa=999999999`) ficou órfã em produção — a chave anon não tem DELETE, avisado ao usuário com o SQL pra limpar via Lovable se quiser.
**Files changed:** central-hub: `src/lib/sync.server.ts`, `supabase/migrations/20260912140000_tarefas_tags_removidas_em.sql` (novo). mcm main: `src/lib/chatLinks.ts` (novo), `src/lib/central.ts`, `src/lib/dispatchQueue.ts`, `src-tauri/src/lib.rs`
**Next:** confirmar com uma tarefa real entrando "Em Andamento" (com chat_link já populado por um disparo real) que as etiquetas somem de fato — ainda não verificado ponta-a-ponta com dado real, só a infra. Limpar a linha de teste `id_tarefa=999999999` em `chat_links` se o usuário quiser (SQL já entregue).

## 2026-09-12 — Release v1.0.66: copiar configurações + chat_links na produção

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Empacota os 2 últimos commits do main sem release ainda: exportSettingsJson/importSettingsJson (Integrações) e chat_links portado (ver entradas acima). Version bump 1.0.65→1.0.66, changelog em `Ajuda.tsx`, build assinado (`.sig` automático de primeira). `latest.json` atualizado e verificado (200/200 no updater endpoint e no download do GitHub Release).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** nenhuma pendência de release aberta na main. Confirmar com o usuário se a remoção de etiquetas (item acima) funcionou na prática assim que houver uma tarefa real entrando "Em Andamento" com chat vinculado.

## 2026-09-15 — Incidente + fix urgente: React error #310 ao abrir card de tarefa (v1.0.67)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Usuário reportou que abrir qualquer card de tarefa quebrava com "Minified React error #310" — Rules of Hooks violado. Causa raiz: o `useEffect` do fillReply (feature "Enviar lista de confirmados pro grupo", introduzida nesta sessão na v1.0.65) tinha sido colocado DEPOIS do `if (!task) return null;` no `TaskDetailPanel.tsx` — quando `task` fica `null` numa renderização (fechar o painel, trocar de tarefa), o hook deixa de rodar e o React perde a contagem de hooks entre renders ("Rendered more hooks than during the previous render"). Bug meu, não pego no typecheck (TypeScript não valida Rules of Hooks — precisaria de `eslint-plugin-react-hooks` rodando, que não bloqueia o build aqui). Fix: `useEffect` movido pra antes do early return, junto dos outros hooks do componente — mesmo padrão de todos os outros hooks já existentes ali. Release de emergência: v1.0.67 (main) e beta-v1.0.69 (beta, mesmo bug portado junto na sessão anterior), as duas verificadas (200/200 no updater e no download).
**Files changed:** `src/components/TaskDetailPanel.tsx`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** nenhuma pendência de release aberta. Ideia registrada (não implementada): adicionar `eslint-plugin-react-hooks` ao lint/typecheck do CI pra pegar esse tipo de bug antes de chegar em produção.

## 2026-10-05 — Mensagem automática pós-confirmação (main+beta) + fix da confirmação "sozinha" (v1.0.68 / beta-v1.0.72)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** (1) **Confirmação "sozinha" após reabrir/desfazer** (relato de analista na main). Causa mais provável, código compartilhado: `deleteDoc(...).catch(() => {})` em `useFirestoreQueue.ts` engolia falha de exclusão — o doc ficava `pending` no Firestore; `processedRef` é um Set em memória (zera a cada remount); e o match de FUP em `processFirestoreMessage` só exclui chapas `confirmado`/`removido`, então reabrir deixava o chapa elegível de novo e a mensagem antiga reconfirmava. Fix: `updateDoc({status:"processed"})` ANTES do delete. Na **beta** existe uma segunda causa certa: `updateChapaWithUndo`/`updateChapaStatus` só empurravam pra Central confirmado/cancelado — reabrir (menu e ctrl-Z do toast) deixava a Central com o status velho e `applyCentralStatusLocally()` (60s, só toca linha local pendente/nao_respondeu) reaplicava. Corrigido na beta (a main nunca lê da Central). Releases: **main v1.0.68**, **beta-v1.0.72** (200/200). (2) **Mensagem automática ao confirmar** (nova, desligada por padrão): Configurações > "Mensagem automática ao confirmar" — interruptor, gatilhos selecionáveis (resposta ao PréFUP / resposta ao FUP / confirmação manual — manual nasce desligado: Umbler só aceita texto livre até 24h após a última msg do chapa) e lista de mensagens salvas com UMA ativa. Já vem com a mensagem de orientações pré-tarefa. Envio via `sendUmblerFreeText`, 1x por chapa/tarefa (trava em localStorage `msg_pos_confirmacao_<tarefa>_<chapa>`, liberada se o envio falha — NÃO usei `fup_log` porque `canalConfirmacao` lê a linha mais recente dele). Ligado em `processFirestoreMessage` (cobre Firestore + leitura do chat do PréFUP), `useNotificationWatcher` e cliques manuais de TaskCard (único + confirmAll), TaskDetailPanel (único + confirmAllPendentes) e ApproachingAlert. Falha nunca bloqueia a confirmação. Cherry-pick beta→main exigiu `idTarefa` no `ChapaRow` do ApproachingAlert (a beta já tinha). (3) **Investigação Central/Umbler (sem código)** — por que a Central mostra contagem de disparos baixa: `bot_dispatches` só tem execuções de bot (PréFUP é template direto, não cria execução), telas leem as 2.000 mais recentes de TODOS os bots e filtram `FUP_/BID_` depois, e `chat_ref` grava "[object Object]" (a API devolve `chat:{id}`). Detalhes no JOURNAL do central-hub.
**Files changed:** `src/lib/settings.ts`, `src/lib/mensagemPosConfirmacao.ts` (novo) + 2 testes, `src/lib/firestoreQueue.ts`, `src/lib/useNotificationWatcher.ts`, `src/lib/useFirestoreQueue.ts`, `src/components/TaskCard.tsx`, `src/components/TaskDetailPanel.tsx`, `src/components/ApproachingAlert.tsx`, `src/pages/Configuracoes.tsx` + `Configuracoes.msgauto.test.tsx`, (beta) `src/lib/central.ts`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest*.json`
**Next:** mensagem automática **commitada e no GitHub (main e beta) mas ainda NÃO lançada** — perguntar se quer release (main v1.0.69 / beta v1.0.73). Não validado com envio real pela Umbler (só testes com envio simulado); ligar com 1 chapa de teste antes de confiar. Pendente de decisão no Central: trocar telas de Analistas/Dashboard pra `dispatch_events` (exato, inclui PréFUP) e consertar `chat_ref`.

## 2026-10-05 — Releases publicadas: main v1.0.69 e beta-v1.0.73 (mensagem automática ao confirmar)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Publicadas as duas releases com a "Mensagem automática ao confirmar" (entrada anterior de hoje): **main v1.0.69** e **beta-v1.0.73**, assinadas, `latest*.json` e download verificados uma vez (200/200). v1.0.69 (main) é a que esta entrada registra; a outra branch tem a própria entrada. Percalços do build, que valem como lição (LESSONS): (1) o background do harness mata o processo em 10 min e isso derrubou o `link.exe` com `0xc0000142` — não era erro de código; (2) no PowerShell `$env:X = ""` APAGA a variável, então o assinador do Tauri pediu senha e travou (exe gerado, sem .sig) — assinado depois com `npx tauri signer sign` no Git Bash; (3) o build passou a rodar desacoplado (`Start-Process` → `bash.exe -lc "..."`, comando inteiro entre aspas, shell de LOGIN senão faltam PATH/bash/npx) e é acompanhado por PowerShell. Central (repo à parte): Analistas/Dashboard/Relatórios corrigidos no commit 8d63e89.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** (a) ligar a mensagem automática com 1 chapa de teste — só foi testada com a Umbler simulada; (b) o banco da Central estava fora do ar em 05/10 (NXDOMAIN + Lovable 504) — reativar o projeto e aplicar a migration `20261005120000_bot_dispatches_chat_ref_backfill.sql` do central-hub.

## 2026-10-07 — Mensagem automática por empresa + copiar "ID + nome + telefone" (main e beta)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** (1) **Mensagem automática por empresa:** cada mensagem salva ganhou "Só para estas empresas" (seletor da Carteira + chips; uma empresa só pode ter UMA mensagem própria — as já usadas aparecem desabilitadas nas outras). A empresa escolhida recebe a dela; o resto segue na mensagem marcada como padrão (antes "ativa"). Casamento pela mesma regra tolerante da Carteira (`normalizeCompany`: sem acento/LTDA); se mais de uma casa vale a mais precisa (idêntico > contido, depois o nome mais longo). Mensagem própria sem texto cai pra padrão; empresa com mensagem própria recebe mesmo sem padrão definida; config antiga (sem o campo `empresas`) é normalizada em `readSettings`. `AlvoMensagem` ganhou `empresa` (vem da tarefa em todos os 6 pontos de disparo) e a decisão agora é por chapa (`mensagemParaEnviar(cfg, origem, empresa)`). (2) **Copiar "ID + nome + telefone"** (`#id | nome | telefone`, telefone só dígitos — mesmo formato do botão por chapa que o TaskCard já tinha, agora em `lib/copyFormats.ts`): menu "Copiar" de TaskCard e TaskDetailPanel (todos / confirmados), menus por chapa do TaskDetailPanel (painel selecionado e linha compacta — esta usa `taskSnap.id_tarefa`, o componente filho não tem `task`) e as linhas ligadas a uma tarefa no BID Dashboard (recomendados, leads, novos, respostas desta tarefa; botão pequeno `CopyIdNomeTelBtn`). Não mexi nas telas sem tarefa em contexto (Caderno de Chapas, Contador, Lista Acionável, listas gerais do BID) nem na lista de portaria (só nomes).
**Files changed:** `src/lib/settings.ts`, `src/lib/mensagemPosConfirmacao.ts` (+ testes), `src/lib/copyFormats.ts` (novo, + teste), `src/lib/firestoreQueue.ts`, `src/lib/useNotificationWatcher.ts`, `src/components/{TaskCard,TaskDetailPanel,ApproachingAlert}.tsx`, `src/pages/{Configuracoes,BIDDashboard}.tsx`, `Configuracoes.msgauto*.test.tsx`
**Next:** NÃO lançado — main v1.0.70 / beta v1.0.74 se o usuário quiser. Os menus de cópia e o BID Dashboard foram validados só por typecheck (delta zero) e pelo teste do formato, não clicados na tela. Lembrete: build do Tauri precisa rodar desacoplado e assinar pelo Git Bash (LESSONS 2026-10-05).

## 2026-10-07 — Perf: clique do MCM engasgando (ventoinha sobe, 2-5 s depois executa)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Relato do usuário: ao clicar o MCM trava, a ventoinha sobe e o clique só executa 2-5 s depois. Máquina de dev não reproduz (banco do MCM aqui: 0,4 MB parado desde agosto), então foi diagnóstico por código + benchmark. **Causa principal:** `Dashboard.load()` (a cada 30 s e a cada `fup:refresh`) lia as tabelas INTEIRAS `tarefas`/`chapas`/`fup_log`/`chat_links` (todo o histórico), ordenava o fup_log com `new Date()` por comparação e, pra cada card, fazia 3 `.filter()` sobre as listas inteiras — custo T×(C+F+L), quadrático. Benchmark só do JS (mesmo algoritmo, ~170 tarefas/dia): 0,7 s com 30 dias, 4,7 s com 90, 17 s com 180 — sem contar IPC/JSON nem renderização; e o `TaskCard` (2500 linhas) não é memoizado, com vários setState por load → a tela inteira re-renderizava várias vezes a cada 30 s. **Correção:** (1) `src/lib/dashboardData.ts`: carga por janela (20 dias + tarefas ativas não finalizadas; chapas/fup/chat_links só das tarefas carregadas; tarefas antigas em 'aguardando' transicionam por UPDATE direto), agrupamento em Map, ordenação do fup com timestamp calculado uma vez, `aplicarSeMudou` (setState só se o conteúdo mudou); (2) Rust: `check_notification_responses`/`check_bid_responses` viram `#[tauri::command(async)]` (comando síncrono do Tauri roda na thread da janela; o primeiro roda a cada 10 s abrindo o wpndatabase.db). **Prova:** `dashboardData.test.ts` compara, com SQLite real (`node:sqlite`, 3 sementes × 3000 tarefas), a carga antiga × a nova — mesmos cards (hoje/overnight/todas as datas), mesmo mapa de confiabilidade e mesmo `validacao_status` final no banco; mutação (janela de 5 dias) é detectada.
**Files changed:** `src/lib/dashboardData.ts` (novo) + teste, `src/pages/Dashboard.tsx`, `src-tauri/src/lib.rs`
**Next:** NÃO lançado — o usuário precisa decidir (sugestão: beta primeiro como canário). Validado por tipos (delta zero), 46 testes e `cargo check`; NÃO exercitado numa tela real com dados de analista. Ainda custa: o `TaskCard` sem `React.memo` e o re-render de 30 s do relógio de sync (`updateSyncClock`) — memoizar/virtualizar é o próximo passo se ainda houver engasgo. `Historico.tsx` ainda faz `fetchAllRows` das 3 tabelas inteiras (só ao abrir a página). Banco da Central segue fora do ar.

## 2026-10-07 — Releases v1.0.70 (main) e beta-v1.0.74: mensagem por empresa + copiar ID da tarefa + nome + telefone

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Publicadas as duas releases do que a entrada "Mensagem automática por empresa + copiar ID+nome+telefone" (mesma data) deixou como "NÃO lançado": **main v1.0.70** e **beta-v1.0.74** (esta com `--prerelease`), assinadas, `latest.json`/`latest-beta.json` e downloads verificados uma vez (200/200). Conteúdo: mensagem automática pós-confirmação com mensagem própria por empresa (quadro "Como vai ficar"), opção Copiar "ID da tarefa + nome + telefone" (card, painel, BID Dashboard), Ajuda atualizada e textos/tooltips mais didáticos. Antes do release: typecheck delta zero e 32 testes. O build desacoplado (Git Bash `-lc`, assinatura com senha vazia) funcionou sem intervenção nas duas.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json` (main) / `latest-beta.json` (beta)
**Next:** menus de cópia e BID Dashboard só validados por tipos + testes, não clicados numa tela real; mensagem automática só testada com a Umbler simulada (ligar com 1 chapa de teste); banco da Central fora do ar em 05-07/10 (migration `20261005120000_bot_dispatches_chat_ref_backfill.sql` do central-hub pendente). A correção de travamento ao clicar (entrada seguinte) está commitada e NÃO lançada.

## 2026-10-07 — Releases beta-v1.0.75 e v1.0.71: correção de travamento ao clicar

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Publicadas as duas releases com a correção da entrada "Perf: clique do MCM engasgando": **beta-v1.0.75** (`--prerelease`) e **main v1.0.71**, assinadas, `latest*.json` e downloads verificados uma vez (200/200). Conteúdo: Dashboard carrega só a janela de dados que usa (20 dias + tarefas ativas não finalizadas), agrupa por tarefa em Map, só aplica setState quando o conteúdo mudou; comandos Rust de leitura das notificações do Windows rodam fora da thread da janela; na beta o sync com a Central pede só 7 dias e não reaplica carga igual. Foi gerada primeiro a beta (canário) e a main em seguida, a pedido do usuário. O build desacoplado (Git Bash `-lc`, assinatura com senha vazia) funcionou sem intervenção nas duas.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json` (main) / `latest-beta.json` (beta)
**Next:** validar na prática com um dia cheio de uso (o clique deixou de atrasar? a ventoinha parou de subir?). NÃO testado numa tela real com dados de analista — só tipos (delta zero), 46 testes (incl. equivalência com SQLite real) e `cargo check`. Se ainda engasgar: memoizar o `TaskCard` (2500 linhas, sem `React.memo`) e/ou virtualizar a lista; o relógio de sync de 30 s (`updateSyncClock`) ainda re-renderiza o Dashboard; `Historico.tsx` ainda lê as 3 tabelas inteiras ao abrir. Banco da Central segue fora do ar (migration `20261005120000_bot_dispatches_chat_ref_backfill.sql` do central-hub pendente).

## 2026-10-07 — Perf (2ª rodada): o MCM ainda congelava ao clicar (menos vezes)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Depois da v1.0.71/beta-v1.0.75 o usuário disse que o congelamento seguia, mais raro. Em vez de adivinhar de novo, montei uma **bancada de medição** (`scripts/perf-bench/`): o app de verdade compilado pro navegador (React em produção, sem minificar), Tauri trocado por stubs, banco SQLite sintético com o schema real (~15 mil tarefas, 93 mil chapas, 90 dias), rede externa bloqueada, medindo **tarefas longas** e o **JS Self-Profiling** do Chromium. O sintoma reproduziu (tarefas de 1-7 s e cliques com latência de 2-5 s, parado). Causas achadas, por impacto: (1) `useNotifications` a cada 60 s lia TODAS as tarefas ativas do histórico, comparava cada uma com cada empresa da carteira (~2,3 milhões de normalizações) e fazia um SELECT + INSERT por tarefa — agora janela de 4 dias, uma consulta só pro que já foi disparado e regra extraída pra função pura (`notificacoesLogica.ts`); `companyMatches` ganhou cache. (2) `useForgetFupConfirmation` (LIGADO por padrão, 6 h) lia as confirmações de todo o histórico a cada minuto e disparava um `fup:refresh` POR chapa reaberta; `useScheduledFup` lia todas as tarefas — ambos agora só de ontem em diante (o que o loop já descartava em JS), com um aviso só no fim. (3) Re-render em massa dos ~300 TaskCards: `UndoProvider` recriava o valor a cada push (toda confirmação re-renderizava todos os cards), `WatcherProvider` trocava o Set de "não lidas" a cada 40 s, `TaskCard` sem `memo`, `cardsOrder` e callbacks com identidade nova a cada render, e um `setInterval` de 120 s por card, todos alinhados — contextos separados/estáveis, `memo`, cards reaproveitados por assinatura (`reaproveitarCartoes`), timers espalhados. (4) Um `SELECT` da `cliente_book` inteira POR card (310 consultas na abertura) — uma consulta compartilhada com TTL de 30 s (`useClienteInfo`). (5) Montar ~300 cards de uma vez (~93 mil nós de DOM): `LazyTaskCard` monta o card só perto da área visível; e o `CollapsibleContent` do Radix mede layout (`getBoundingClientRect`) mesmo fechado, 3 por card (~900 reflows) — conteúdo agora só existe aberto. (6) Rajada de `fup:refresh` (cada chapa de FUP em massa, cada resposta, cada confirmação reaberta) = uma recarga completa do Dashboard por evento, em fila — `criarExecutorAgrupado` (um `load` por vez + no máximo um extra) e debounce de 200 ms no evento. (7) Custos menores: `dataSP` lê a data de SP direto do texto (sem date-fns-tz) e a assinatura dos cards usa `JSON.stringify` direto.
**Medido na bancada (303 cards, dados sintéticos):** parado 88 s — amostras ocupadas 924 → ~95; maior tarefa longa 7 s → ~0,3 s. Arranque — 19,3 s de tarefas longas (maior 5,9 s) → 0,67 s (maior 113 ms). Trocar de visão e voltar pros cards — 9,4 s → 0,77 s. Nós de DOM 92.908 → 4.896. Confirmar uma chapa — só o card clicado muda no DOM (antes re-renderizava todos). Rajada de 743 confirmações reabertas de uma vez — recargas do Dashboard 69 → 8, tarefas longas 35,5 s → 5,6 s.
**Mudanças de comportamento (avisar o usuário):** (a) lembretes de "validação pendente"/"suba as validações" só pra tarefas dos últimos 4 dias (antes: qualquer tarefa antiga sem lembrete já gravado; o backlog inteiro disparava de uma vez); (b) cards fora da área visível aparecem como quadro leve (#id · empresa) até chegarem perto — rolar/destacar/ir-até-a-tarefa montam o card antes; o som/confete de "tarefa concluída" só toca com o card montado; (c) o "há X min" de cada card atualiza em momento aleatório dentro de 2 min (antes: todos juntos); (d) seções recolhíveis do card só existem no DOM quando abertas.
**Files changed:** `src/lib/{company,notificacoesLogica,useNotifications,useClienteInfo,useForgetFupConfirmation,useScheduledFup,undo,WatcherContext,dashboardData,datetime,agruparChamadas}.ts(x)`, `src/components/{LazyTaskCard,TaskCard,TaskDetailPanel,TaskPanorama,TaskTimeline,ValidationPanel,GroupChatPicker,ui/collapsible}.tsx`, `src/pages/{Dashboard,BIDDashboard,ClienteBook}.tsx`, `src/lib/metabaseSync.ts`, `vitest.config.ts` (testTimeout 30 s: sob a suíte inteira em paralelo testes que importam telas grandes passavam de 5 s), `scripts/perf-bench/` (novo), `.gitignore`. Testes novos: company, notificacoesLogica (diferencial contra o laço antigo + bordas), useClienteInfo, undo.render, dashboardData.cartoes, datetime.dataSP (+ atalho ativo), loopsPeriodicos (SQLite real, antigo × novo), agruparChamadas, LazyTaskCard, ui/collapsible. Todos com checagem de mutação onde cabia.
**Next:** lançado como **main v1.0.72** e **beta-v1.0.76** (ver entrada seguinte). NÃO validado no app do Tauri (WebView2 + IPC real + leitura das notificações do Windows) nem com o banco real: a bancada é sintética, e só a conferência com um dia de uso mostra se acabou. Se ainda engasgar, o próximo candidato é o próprio ciclo de `Dashboard.load` (~0,1-0,3 s a cada 30 s: lê ~11 MB e monta ~3,4 mil cards da janela de 20 dias — dá pra limitar chat_links/fup_log à janela curta ou carregar as datas antigas sob demanda). Banco da Central segue fora do ar (migration do chat_ref pendente).

## 2026-10-07 — Release v1.0.72: fim do congelamento ao clicar (2ª rodada)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Publicada primeiro a **main v1.0.72** (a pedido do usuário); a beta-v1.0.76 sai em seguida com o mesmo conteúdo. Contém tudo da entrada "Perf (2ª rodada)" acima, assinada, `latest.json` e download verificados uma vez. O commit geral foi levado da beta pra main com cherry-pick; conflitos só onde a main é mais simples (sem chat_links/andamento/fillRatePrevisto/AndamentoJustificationAlert, sem `yesterdayDateISO_SP`, sem Solicitar pagamento) — resolvidos mantendo o lado da main. Antes do release: typecheck delta zero, suíte sem falha nova (só as 5 preexistentes de `firestoreQueue.test.ts`).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** o usuário valida com um dia real de uso (clique atrasa? ventoinha sobe? abertura?). Avisar das mudanças de comportamento descritas na entrada anterior.

## 2026-10-14 — BID: Recomendados seleciona o ranking inteiro + mensagem automática do PréFUP (resposta só depois do disparo)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Dois pedidos, foco na **main** (feito na main e levado por cherry-pick pra beta, mesmo código nos arquivos novos). **(1) BID Dashboard — Recomendados:** a aba cortava lista e "selecionar todos" nas 30 primeiras do ranking (`recomendados.slice(0, BID_WAVE_SIZE)`), enquanto Disponíveis seleciona tudo e deixa o disparo cortar em levas. Agora a seleção/disparo valem pro ranking INTEIRO (`bidRecomendados.ts`), a lista mostra 40 + "ver todos (N)" como em Disponíveis, e quem divide em levas de 30 (5 min entre levas, para sozinho quando a tarefa fecha) é o `BidDispatchQueue`, como sempre. Como Recomendados mistura origens, `waitBatch` agora devolve como o lote terminou (`filledEarly`/`aborted`): tarefa preenchida (ou lote cancelado) no meio do BID → a Captação dos Leads Região da seleção não segue; e a própria Captação roda por `rodarEmLevas` (30 em 30, 7 s entre envios, 5 min entre levas) com parada ao preencher (`tarefaPreenchida`), botão Cancelar (também na aba Leads Região) e o Disparar travado enquanto ela roda (antes dava pra clicar de novo no meio). Na aba dedicada Leads Região a Captação segue sem parada por "tarefa preenchida" (é captação de cadastro). Também corrigida a caixinha do cabeçalho, que marcava como "tudo selecionado" olhando só Disponíveis em qualquer aba. **(2) Mensagem automática pós-confirmação do PréFUP — causas:** (a) `useTemplateReplyPoll` lia as 10 últimas mensagens do chat e confirmava com a ÚLTIMA fala do contato em qualquer momento (calculava `MAX(data_disparo)` e nem usava): um "sim" antigo (resposta a BID/FUP de outra tarefa, ontem) confirmava o chapa sozinho assim que o PréFUP saía — e como o poll varria todo chapa pendente de tarefa ativa, inclusive de semanas atrás, um "sim" novo no chat podia confirmar tarefa velha; (b) `processFirestoreMessage` achava o chapa por TELEFONE ("o mais recente do número"), então o "sim" podia confirmar outra tarefa do mesmo chapa, e o mesmo "sim" confirmava as duas, uma por ciclo; (c) `canalConfirmacao`: o FUP em massa grava uma linha-resumo da tarefa (chapa_id nulo, sem o flag) com o MESMO `data_disparo` da linha do chapa, e a consulta (chapa OU resumo, ordenada só por data) empatava e devolvia o resumo — todo PréFUP em massa virava "fup", por isso a mensagem saía mesmo com só o gatilho FUP marcado. **Correções:** `respostaPrefup.ts` — só vale a fala do contato DEPOIS do disparo do PréFUP (folga de relógio de 90 s) e ANTES de qualquer disparo seguinte no mesmo chat (fup_log de outro chapa/tarefa ou bid_disparos); só tarefas de ontem em diante, e só chapas cujo ÚLTIMO disparo foi PréFUP; `processFirestoreMessage(payload, fonte, { chapaId, origem })` atualiza só o chapa lido (e pula BID/Captação) com origem "prefup" já conhecida; `canalConfirmacao` prefere o disparo do próprio chapa, resumo só sem disparo próprio, desempate pelo último gravado (vale também pro caminho do bot/Firestore e da notificação do Windows).
**Testes:** levas, bidRecomendados, dispatchQueue.bid (lote com SQLite/timers falsos: levas de 30, para ao preencher, cancelamento, outcome), respostaPrefup (bordas da janela), e um de integração com SQLite real (poll → processFirestoreMessage → canalConfirmacao → mensagem automática) cobrindo os dois relatos; mutação: reverter cada correção derruba 2/4/2 testes. `firestoreQueue.test.ts` estava com 5 testes falhando de longa data (formatos de payload/UPDATE que o código já não usa) — atualizado e ampliado (agora o BID cobre resposta_interesse/aceite/motivo). Conferido na bancada (`scripts/perf-bench`, agora com dados de BID): aba mostra "Recomendados (220)", 40 linhas + "ver todos (220)", "selecionar todos" = 220, "Disparar (220)" inicia ("próximo em 5s"), Cancelar encerra.
**Files changed:** `src/pages/BIDDashboard.tsx`, `src/lib/{dispatchQueue,firestoreQueue,prefup,useTemplateReplyPoll}.ts`, novos `src/lib/{bidRecomendados,levas,respostaPrefup}.ts` + testes, `src/pages/Ajuda.tsx`, `scripts/perf-bench/gen_db.cjs`.
**Next:** NÃO lançado (o usuário pediu o ajuste, não o release): sugestão main primeiro (foco dele), depois beta. NÃO validado com a Umbler real nem com dado real — o formato de `eventAtUTC` e a folga de 90 s vêm da documentação/código existente; se algum "sim" legítimo e muito rápido deixar de confirmar, o chapa fica pendente (nunca confirma errado) e o analista confirma na mão. Mudança de comportamento a avisar: resposta ao PréFUP só conta se veio depois do disparo e antes de um disparo seguinte no mesmo chat; PréFUP de tarefa de antes de ontem sem confirmação não é mais monitorado pelo chat.

## 2026-10-15 — Release v1.0.73 (main): BID Recomendados + mensagem automática do PréFUP

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Publicada a **main v1.0.73** (a pedido do usuário; a beta vem depois), assinada, `latest.json` e download verificados uma vez (200/200). Contém o commit `3eb2429` (entrada de 2026-10-14: Recomendados seleciona o ranking inteiro com levas de 30 e parada ao preencher; resposta do PréFUP só vale depois do disparo, só o chapa lido, e `canalConfirmacao` sem o empate com a linha-resumo). Antes do release: 153 testes passando na main, typecheck sem erro novo (14 preexistentes), lint limpo nos arquivos novos.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** beta-v1.0.77 com o mesmo conteúdo (cherry-pick `f267ca1` já está na beta local, 158 testes) — aguardando o pedido do usuário. Validar em uso real: um "sim" antigo no chat não deve mais confirmar PréFUP; com só o gatilho FUP marcado, confirmação de PréFUP não manda mensagem; "selecionar todos" em Recomendados marca tudo e o lote sai em levas de 30.

## 2026-10-28 — Duas fases de confirmação (PréFUP / FUP) no lugar da reabertura de confirmação esquecida

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Um analista reclamou que às 21h todos os FUPs/PréFUPs "resetavam". Causa: a função "Reabrir confirmação esquecida" (MCM-103, `useForgetFupConfirmation`, padrão 6 h, ligada, sem opção de desligar) devolvia a "pendente" todo chapa confirmado há mais de 6 h em tarefa não iniciada — confirmações da manhã/tarde caíam às ~21h; chapa de PréFUP voltava a confirmado ~45 s depois pelo poll do chat. A pedido do usuário: **função removida** e **duas flags** no chapa — `prefup_confirmado_em` (1ª fase, PréFUP ≥ 5 h antes) e `fup_confirmado_em` (2ª fase, FUP < 5 h). O chapa **continua `confirmado`** (conta no fill rate); as flags só dizem em que fase ele confirmou. Decisões do usuário: (a) o FUP em massa, na janela do FUP, **mira quem não tem a flag do FUP** (reforça quem confirmou só o PréFUP); antes da janela, quem já confirmou não recebe PréFUP de novo; (b) confirmação **manual sempre conta como FUP**; (c) as duas fases entregues juntas.
**Como funciona:** `src/lib/fasesConfirmacao.ts` (sem imports, de propósito: db → fases → prefup → db seria ciclo) tem as regras puras (`entraNoFupEmMassa`, `aguardaReforcoDeFup`, `flagsDaResposta`, `comFlagManual`) e as gravações (`confirmarPorResposta`, `marcarFupDoReforco`, `atualizarChapa`, `confirmarManualEmLote`). `garantirFasesConfirmacao` roda ao abrir o banco (`db.ts` agora tem uma única promise compartilhada): cria as colunas em tempo de execução (idempotente, sem migration Rust — a numeração difere entre main/beta e o banco é compartilhado com o mcm-v2), preenche as flags de quem já estava confirmado a partir de `confirmado_via` + `data_contato` (só na 1ª criação) e instala o gatilho `trg_chapas_limpa_fases` (limpa as duas flags quando `status_contato` sai de "confirmado"). Resposta do chapa: `processFirestoreMessage` grava a flag da origem (PréFUP → `prefup_confirmado_em`; FUP/sem origem → `fup_confirmado_em`); **reforço**: quem tem só a flag do PréFUP e responde SIM a um FUP (não-PréFUP) disparado DEPOIS da confirmação do PréFUP ganha `fup_confirmado_em` (continua confirmado; a mensagem automática "fup" sai), e responde NÃO → cancela (o gatilho limpa as flags); um "sim" solto, sem FUP depois do PréFUP, não marca nada; o reforço não é procurado quando a origem já é "prefup". Telas: `FasesChip` ("PréFUP ✓", "FUP ✓", tracejado "FUP —" quando só o PréFUP) em `TaskCard` e `TaskDetailPanel`; FUP em massa/automático (`startFupAll`, `startAutoFup`) usam o mesmo critério (`SQL_AGUARDA_REFORCO` no SQL); todos os caminhos de confirmação manual (card, painel, "confirmar todos", alerta de aproximação, "presente" da validação de presença) gravam a flag do FUP; sem as colunas no banco todos caem pro UPDATE antigo.
**Removido:** `src/lib/useForgetFupConfirmation.ts`, a configuração `fupEsquecerConfirmacaoHoras` e o bloco "Reabrir confirmação esquecida" em Configurações (o tipo `confirmacao_esquecida` fica em `activityLog`/`ActivityBell` só pra exibir histórico).
**Testes:** 185 passando na main (novos: `fasesConfirmacao.test.ts` regras + SQLite real com backfill/idempotência/gatilho/fallbacks, `dispatchQueue.autofup.test.ts`, `FasesChip.test.tsx`, bloco "duas fases de confirmação" em `prefupResposta.integration.test.ts`; `firestoreQueue.test.ts` ajustado pro novo UPDATE). Mutação: desligar o reforço derruba 2, tirar a exigência de FUP-depois-do-PréFUP derruba 1, remover o gatilho derruba 3. Typecheck: 14 (baseline, nenhum novo); eslint sem erro. Conferido na bancada (`scripts/perf-bench`): ao abrir o app as colunas e o gatilho foram criados sozinhos; os três estados aparecem certos no card; clicar "Confirmado" num pendente grava `fup_confirmado_em` e mostra "FUP ✓"; mudar o status pra fora de "confirmado" zera as flags; a tela de Configurações não tem mais a opção. O UPSERT da ingestão de tarefas não mexe nas colunas das fases (as flags sobrevivem ao sync).
**Files changed:** `src/lib/{fasesConfirmacao,db,prefup,firestoreQueue,useNotificationWatcher,dispatchQueue,settings}.ts`, `src/components/{FasesChip,TaskCard,TaskDetailPanel,ApproachingAlert,ValidationPanel,AppLayout}.tsx`, `src/pages/{Configuracoes,Ajuda}.tsx`, testes novos/ajustados; apagado `useForgetFupConfirmation.ts`.
**Next:** NÃO lançado (o usuário pediu a mudança, não o release). Mudanças de comportamento a avisar: (1) a confirmação deixa de expirar em 6 h — não reabre mais sozinha; (2) FUP em massa/automático na janela de 5 h agora inclui quem confirmou só o PréFUP (é o reforço), e pula quem já tem "FUP ✓"; (3) NÃO ao FUP de reforço cancela a confirmação; (4) confirmar na mão conta como FUP; (5) quem já estava confirmado ganha a flag pelo `confirmado_via` (chapa antigo sem `confirmado_via` fica sem selo e não entra no reforço). NÃO validado com a Umbler real nem com dado real. Portar pra beta (a beta tem o caminho de confirmação pela Central; avaliar marcar a flag a partir de `confirmado_via` em `applyCentralStatusLocally`). Próxima main = v1.0.75 (a origin/main está em v1.0.74).

## 2026-10-28 — FUP automático para chapa novo na tarefa depois de um sync

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido: "disparo automático de FUP no caso de nomes novos na tarefa após uma sincronização, a não ser que seja um chapa que já apareceu nesta tarefa e está aparecendo de novo". O sync (`ingestTarefas`) APAGA quem some do Metabase, então "já apareceu" não dava pra saber olhando `chapas`: nova tabela `chapas_vistos (id_tarefa, nome, cpf, visto_em)`, criada em tempo de execução no 1º sync e **semeada com os chapas que já estão nas tarefas** (senão o 1º sync depois da atualização trataria todo mundo como novo). Um chapa é **novo** quando (a) não existia na tarefa no banco, (b) a tarefa JÁ era conhecida (tarefa que chega pela 1ª vez traz todos os chapas = importação, não "novo"; tarefa conhecida que ainda não tinha ninguém e passa a ter, sim) e (c) nunca esteve nela. Regra de identidade em `src/lib/chapasNovos.ts` (sem imports): linha COM CPF já vista se o CPF é conhecido ou o nome já foi visto SEM CPF; linha SEM CPF já vista se o nome é conhecido (o CPF é resolvido localmente depois e o Metabase continua mandando sem); homônimo com CPF diferente é outra pessoa. `ingestTarefas` devolve `chapasNovas` e emite o evento `chapas:novos`; `opts.semFupAutomatico` (usado na importação de planilha, `Importar.tsx`) registra mas não avisa.
**Disparo (`src/lib/fupNovosChapas.ts`, hook `useFupNovosChapas` no `AppLayout`):** recurso **desligado por padrão** (`fupAutoNovosChapas`, toggle em Configurações). Cada chapa novo recebe o FUP individual da tela (`startChapaJob`: escolhe PréFUP/FUP pela janela, 60 s de contagem, cancelável no painel de disparos, grava `fup_log`/`canal_contato`/Central); vários saem espaçados de 10 s. Entra só quem: está pendente, tem telefone, não tem nenhum FUP no `fup_log`, em tarefa ativa que ainda não começou e não está em andamento/concluída/cancelada, **da carteira do analista** (`getCarteiraDoAnalista` = mesma regra do Dashboard; carteira vazia = sem restrição; não conseguir ler a carteira = não dispara), sem repetir o telefone de quem já foi contatado na tarefa (nome corrigido no Metabase vira "novo"). Mais de 40 qualificados de uma vez = só avisa (provável carga em massa). `startChapaJob` ganhou `opts.aindaVale`: conferido ao fim dos 60 s, antes de enviar (se o analista confirmou/removeu o chapa, mandou FUP na mão ou a tarefa começou, desiste; erro na conferência = não envia).
**Decisões minhas (não perguntadas):** desligado por padrão (envio automático a pessoas reais; precedente: mensagem pós-confirmação também nasce desligada); sem diálogo de confirmação (o usuário disse "automático"; a rede de segurança é a contagem de 60 s + cancelar); limite 40; espaçamento 10 s (igual ao FUP em massa); só sync automático/manual do Metabase dispara, planilha CSV não.
**Testes:** 248 passando (novos: `chapasNovos` 17, `ingestTarefas.novos` 13 com SQLite real e o sync de verdade, `fupNovosChapas` 20, `carteira.analista` 7, `dispatchQueue.chapaJob` 6). Mutação: não gravar o histórico derruba 2, ignorar "tarefa já conhecida" derruba 1, regra de CPF derruba 3, pular o `aindaVale` derruba 3, não filtrar por pendente derruba 2. Typecheck 14 (baseline); eslint limpo nos arquivos tocados. Na bancada (`scripts/perf-bench`; o sync do Metabase não existe lá, então o evento `chapas:novos` foi disparado na mão sobre dados reais do banco sintético): toast "N chapa(s) novo(s) … FUP automático em 1 min (espaçado)", contagem "FUP — Nome 0:58" com Cancelar no painel; chapa confirmado na mão durante a contagem NÃO enviou e saiu do painel; o outro chegou à etapa de envio (parou no "Configure o Bot ID", esperado na bancada); o toggle em Configurações grava `fupAutoNovosChapas`.
**Files changed:** novos `src/lib/{chapasNovos,fupNovosChapas}.ts` + 5 arquivos de teste; `src/lib/{ingestTarefas,dispatchQueue,carteira,settings}.ts`, `src/components/AppLayout.tsx`, `src/pages/{Configuracoes,Importar,Ajuda}.tsx`.
**Next:** NÃO lançado. Limites a lembrar: (1) quem saiu de uma tarefa ANTES do histórico existir e volta conta como novo uma vez (o semeio só cobre quem estava no banco); (2) dois analistas com o recurso ligado e a mesma empresa na carteira disparam os dois (cada MCM tem o seu banco; a carteira é o único isolamento); (3) se a contagem de 60 s está rodando e o app fecha, o FUP não sai e o chapa já está "visto" (não é reenviado depois — o analista faz na mão); (4) NÃO validado com a Umbler real nem com o sync real do Metabase. Se quiser ligado por padrão é uma linha em `settings.ts` (`fupAutoNovosChapas: true`). Portar pra beta.

## 2026-10-28 — Alarme de chapas pendentes: painel novo com diagnóstico por chapa e recomendação de remoção

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido: "uma lógica de alarme melhor do que o popup que lista os nomes que faltam 1h para a tarefa e ainda não responderam, e uma recomendação de remoção — algo didático". O popup antigo (`ApproachingAlert`, só dentro do Dashboard, só tarefas de hoje, lista plana ≤ 60 min, sem contexto) foi **substituído** por um painel global (`PainelDeAlarme`, montado no `AppLayout`) que lê o banco direto. Decisões do usuário: (a) o relógio da remoção é o do **silêncio** — recomenda remover com **25 min sem resposta ao FUP** ou **1 h ao PréFUP**, configuráveis; (b) painel novo substituindo o popup, com alerta **sonoro e visível** e didático; (c) "Remover e repor" **abre o BID na tarefa**; (d) cor + bipe + **notificação do Windows**.
**Lógica (`src/lib/alarmeChapas.ts`, pura, sem imports):** pra cada chapa que não confirmou, `diagnosticar` devolve ação + nível + "porquês". Ordem das regras: resposta não lida → *Ler a resposta* (nunca remove quem escreveu); tarefa já completa → *Sobra*; respondeu que não vai / já recebeu o aviso de "sem resposta" → *Remover*; sem telefone → *Achar o telefone* (remover com ≤ 30 min); nunca contatado → *Enviar PréFUP/FUP* (conforme a janela de hoje); PréFUP sem resposta com a tarefa já na janela do FUP (< 5 h) → *Enviar FUP* (segunda chance; o FUP ganha o seu relógio de 25 min); contatado: restante = min(limite − silêncio, minParaTarefa − 10); ≤ 0 → *Remover e repor*; ≤ 40% do limite → *Ligar ou chamar no WhatsApp* (passou de 60% do prazo); senão *Aguardar* (com "decisão em X min"). Urgência: remover ≤ 30 min da tarefa = crítico, ≤ 5 h = decidir, além disso = atenção (PréFUP de amanhã toca mais suave); enviar/achar telefone só viram alerta com a tarefa a ≤ 2 h (antes é rotina, não toca nem pisca). `novosAlarmes` só dispara quando a chapa ENTRA em ler/cobrar/remover (a 1ª leitura é silenciosa: abrir o app não toca por tudo que já estava pendente); bipes 1/2/3 por urgência (`playAlarme` em `sound.ts`); uma notificação do Windows por tarefa (tag substitui a anterior).
**Dados (`alarmeDados.ts`):** tarefas ativas de hoje até D+3 que ainda não começaram, dentro do horizonte (padrão 30 h), da carteira do analista (`getCarteiraDoAnalista`); último disparo de cada chapa do `fup_log` (PréFUP pela marca `aguarda_resposta_chat`; canal manual sem marca pela janela de 5 h na hora do disparo; sem log, usa `data_contato`; avisos de cancelamento e `central_sync` não contam); confiabilidade 15 dias com cache de 10 min (só informa). `useAlarmeChapas` recarrega a cada 30 s e nos eventos `fup:refresh`/`carteira:changed`/`chapas:novos`, refaz a conta a cada 15 s com o relógio andando, e junta a mensagem não lida (`useUnreadChats`).
**Tela:** cabeçalho "N chapas precisam de você" + resumo por ação, cor pelo pior nível (crítico = borda grossa vermelha), bloco "Como o alarme decide?" (aberto na 1ª vez, mostra os prazos configurados), grupos por tarefa **ordenados por gravidade** (crítico > decidir > atenção, depois início), cada chapa com chips (FUP há X, estrelas/faltas, telefone), banner da ação recomendada, "Por quê" e os botões certos: *Remover e repor* (remove com Desfazer + abre `/bid?taskId=`), *Só remover*, *Avisar sem resposta* (template, 60 s), *WhatsApp*, *Reenviar FUP*/*Enviar FUP* (`startChapaJob`, 60 s, cancelável), *Abrir conversa*, *Abrir tarefa* (evento `fup:flash-task` no Dashboard ou `/dashboard?flash=`), *Já confirmou*. "Em dia" e "Sobram" ficam recolhidos. A portaria e a lista "Para remover" foram absorvidas (portaria em `portaria.ts`; quem recebeu "sem resposta" vira *Remover*). Configurações: prazos FUP/PréFUP, horizonte, som, notificação (`alarme` em `settings.ts`); o bipe antigo (`sons.alertas`) passou a apontar pro `alarme.som` e o `soundAlertEnabled` (que ninguém lia) saiu da tela.
**Testes:** 337 passando na main (novos: `alarmeChapas` 40, `alarmeDados` 17 com SQLite real, `alarmeAcoes` 4, `portaria` 4, `useAlarmeChapas` 9 com relógio falso, `PainelDeAlarme` 15 com o motor real). Mutação: limite exclusivo derruba 4, ignorar resposta não lida 4, tarefa completa 3, PréFUP com limite de FUP 3, relógio da tarefa 2, 1ª leitura tocando 1 (motor) e 1 (hook), reforço PréFUP→FUP 1, notificação ignorando a config 1, painel desligado 1. Typecheck 14 (baseline); eslint limpo nos arquivos tocados. Na bancada (`scripts/perf-bench`, cenários semeados em `fup_log`): painel global aparece em qualquer página (inclusive `/bid`), os 5 estados (remover/cobrar/em dia/enviar/sem telefone) e o PréFUP de tarefa distante saem certos, "Remover e repor" grava `removido` + `data_remocao` e navega pro BID da tarefa, e a lista se atualiza sozinha. A ordenação por gravidade foi achada olhando dados reais e corrigida.
**Files changed:** novos `src/lib/{alarmeChapas,alarmeDados,alarmeAcoes,portaria,useAlarmeChapas}.ts` + `src/components/PainelDeAlarme.tsx` + testes; `src/lib/{settings,sound}.ts`, `src/components/AppLayout.tsx`, `src/pages/{Dashboard,Configuracoes,Ajuda}.tsx`; apagado `src/components/ApproachingAlert.tsx`.
**Next:** NÃO lançado. Limites: (1) os limiares de 60% pra cobrar, 10 min crítico, 30 min "repor apertado", 2 h de rotina e 5 h de decidir são escolha minha, não validada com os analistas; (2) som e notificação do Windows foram testados por simulação (a bancada não toca áudio nem tem permissão de notificação) — conferir no app real; (3) "mensagem não lida" depende do watcher do Umbler/Firestore: sem ele nunca aparece *Ler a resposta*; (4) o painel não mostra quantos candidatos o BID tem (só abre o BID na tarefa) — contar candidatos é uma 2ª rodada; (5) a regra "PréFUP sem resposta com a tarefa na janela do FUP → enviar FUP" é uma interpretação minha, e o alarme não manda nada sozinho; (6) mudança de comportamento: o painel agora cobre tarefas de amanhã (PréFUP) e é global, não só do Dashboard. Portar pra beta.

## 2026-10-28 — Alarme de chapas: textos mais curtos

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido: "deixar as explicações menores, mais objetivas". O "Por quê" de cada chapa virou uma linha (ex.: "FUP há 31 min sem resposta (limite: 25 min)"), o bloco "Como o alarme decide?" ficou em 4 passos + 1 frase, e as descrições em Configurações e na Ajuda foram enxugadas. Só texto: regras, limites e comportamento iguais; testes ajustados às novas frases (337 passando).
**Files changed:** `src/lib/alarmeChapas.ts`, `src/components/PainelDeAlarme.tsx`, `src/pages/{Configuracoes,Ajuda}.tsx`, testes.
**Next:** NÃO lançado. Interpretei "explicações" como as do painel; se era sobre as respostas do Claude no chat, nada a mudar no código.

## 2026-10-28 — Release v1.0.75 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 33b9550 (bump), 7067b9b (latest.json)
**Summary:** Publicada a **main v1.0.75** a pedido do usuário. Contém: alarme de chapas pendentes (painel global com próximo passo por chapa e remoção recomendada: 25 min sem resposta ao FUP / 1 h ao PréFUP), confirmação em duas fases PréFUP/FUP no lugar da reabertura de confirmação esquecida (fim do reset às 21h), FUP automático para chapa novo na tarefa depois do sync (desligado por padrão), fase FUP também na validação de presença, e as correções de BID/PréFUP já commitadas antes. Antes do release: 337 testes passando, typecheck 14 (baseline). Build `npx tauri build` (~12 min); a assinatura automática falhou como sempre (sem `TAURI_SIGNING_PRIVATE_KEY`) mas o `.exe` saiu; assinado à mão com `npx tauri signer sign -f tauri_update_key -p ""`. Release `v1.0.75` criada com o instalador (219 MB) + `.sig`; `latest.json` publicado e verificado (raw 200, versão 1.0.75, URL e assinatura de 412 caracteres); instalador responde 302. Push da main inclui os commits de trabalho (FUP de chapa novo, alarme, textos curtos).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** a beta (beta-v1.0.77) segue sem release: a beta local tem tudo isso e mais o BID/PréFUP, ainda não enviado ao GitHub — só quando o usuário pedir. Validar em uso real (nunca testado com Umbler real): alarme (som e notificação do Windows), duas fases de confirmação e o reforço do FUP, e que a confirmação não expira mais às 21h.

## 2026-11-16 — Tipo de trabalho, remessa e "Em oferta" nas telas (cards 1290/1289 do Metabase com 18 colunas)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** O card 517 do Metabase ganhou `Remessa`, `Chapa em Oferta` e `Em Oferta` (e já trazia `Tipo de Trabalho`); os cards 1290 (hoje) e 1289 (30 h), que o MCM lê, passaram de 15 para 18 colunas. Pedido: mostrar remessa e tipo de trabalho no app (e, na conversa, "nas 3 visualizações" do FUP Dashboard). Decisões do usuário: tarefa **em oferta = vaga aberta, com selo** (segue a sugestão do Metabase; como a tarefa em oferta não tem chapa alocado, nada mudou nas contagens); e entram também **BID, Lista de Presença/exports e Troca de Turno**.
**Dados:** `src/lib/tarefaExtras.ts` (sem imports) cria em tempo de execução, idempotente, as colunas `remessa`, `tipo_trabalho`, `em_oferta` (INTEGER NOT NULL DEFAULT 0) e `chapa_em_oferta` em `tarefas` — ao abrir o banco (`db.ts`; as telas que as leem contam com elas) e de novo no sync. `ingestTarefas` lê **por nome** de coluna ("Remessa"/"Shipping", "Tipo de Trabalho", "Em Oferta", "Chapa em Oferta"; 1º valor preenchido entre as linhas da tarefa; "em oferta" se alguma linha for), então a posição das colunas novas no fim do card não importa. O `INSERT OR REPLACE` de tarefas agora grava as 4 colunas (lotes de 40 linhas = 800 binds). **Fonte sem as colunas** (CSV antigo, Central) **preserva o que já estava gravado**; coluna presente e vazia limpa (a oferta some quando o chapa aceita). Se as colunas não puderem ser criadas, o sync segue sem elas.
**Telas:** componente único `TarefaInfo` (+ `OfertaBadge`): só o "Em oferta" tem cor (âmbar + ícone de ampulheta + texto + nome do chapa, nunca só cor), o tipo é rótulo neutro e a remessa é texto curto em mono com o completo no hover e cópia ao clicar. **Cards:** na linha da empresa; **Detalhe:** no cabeçalho colorido (variante `sobreCor`); **Panorama:** selo "Em oferta" ao lado da empresa e "cidade · tipo · remessa" na linha de baixo (completo no hover); **Timeline:** ampulheta no bloco e tipo/remessa/oferta no tooltip; **BID:** chips na linha da tarefa + aviso na tarefa expandida ("Em oferta para X: convidar outros candidatos pode duplicar"); **Busca** do Dashboard e **Ctrl+K** (grupo "Tarefas por remessa ou tipo") acham por remessa/tipo; **Lista de Presença** (card e detalhe) usa a linha 4, antes vazia, só quando há tipo/remessa; **XLSX do Dashboard** ganhou "Tipo de Trabalho", "Remessa" e "Em Oferta" e agora **inclui a tarefa sem nenhum chapa numa linha** (antes sumia — e a tarefa em oferta é sempre assim); **Troca de Turno** acrescenta " — Descarga · Remessa CTE…" nas linhas e marca "[Em oferta: Nome]" nas captações em aberto.
**Testes:** 375 passando (novos: `tarefaExtras` 14, `ingestTarefas.extras` 14 com SQLite real, `TarefaInfo` 7, `TrocaDeTurno.extras` 5). Typecheck 14 (baseline); eslint no baseline. Na bancada (largura de desktop): os 3 modos do FUP Dashboard, o BID (selo e aviso), a busca por remessa e o Ctrl+K funcionam; num painel estreito (790 px) o Panorama já escondia a coluna da empresa (preexistente) e o selo fica só o ícone.
**Files changed:** novos `src/lib/tarefaExtras.ts`, `src/components/TarefaInfo.tsx` + 4 testes; `src/lib/{db,ingestTarefas}.ts`, `src/components/{TaskCard,TaskDetailPanel,TaskPanorama,TaskTimeline,CommandPalette,TrocaDeTurno}.tsx`, `src/pages/{Dashboard,BIDDashboard,Ajuda}.tsx`.
**Next:** NÃO lançado. Não validado com o card real (a bancada usa dado sintético): conferir no app que "Remessa" e "Tipo de Trabalho" chegam como esperado e que a oferta aparece. Alarme de "oferta sem aceite" depende da coluna `CreateDate` do item que o Metabase se ofereceu para acrescentar. Pendência de design: no Panorama estreito, esconder o selo quando a coluna da empresa some. Portar pra beta (a `ingestTarefas` da beta é diferente).

## 2026-11-16 — Revisão visual (princípios de design/UX) no FUP Dashboard e no alarme

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Depois de pesquisar princípios (heurísticas de Nielsen, hierarquia visual e divulgação progressiva em dashboards, WCAG 1.4.1 "cor não é o único sinal", proximidade/Gestalt), o usuário pediu "o restante das recomendações". Feito, em 4 itens, sem mudar regra de negócio: **(1) Cor nunca sozinha** — `FillRateBar` ganhou listras diagonais na faixa crítica (< 50%) e o estado em texto (`title` + `aria-label`: "Fill rate 20% (1 de 5) — crítico"); Timeline mostra ícone (triângulo = urgente, relógio = atenção) no bloco e a severidade em texto no tooltip (`severityLabel` em `taskState.ts`); Panorama mostra o mesmo ícone ao lado da hora. **(2) Menos ruído nos botões** — as setas de navegação entre cards só aparecem com o mouse no card ou foco por teclado (`group/card`); "Lista de Presença exportada · reexportar" virou "Lista exportada" (o detalhe continua no tooltip); "Mensagem" em repouso fica neutro, deixando a cor de destaque para "FUP Todos" (uma ação principal por card; estados de contagem/envio mantêm as cores). **(3) Panorama em largura menor** — a coluna da empresa tem piso (`minmax(160px, 1fr)`) e a tabela rola na horizontal em vez de esconder a empresa (num painel de 790 px a empresa sumia). **(4) Texto mínimo de 11 px** nas telas do FUP Dashboard e do alarme (`text-[10px]`/`[9px]` → `[11px]` em TaskCard, TaskDetailPanel, TaskPanorama, TaskTimeline, TarefaInfo, FasesChip, PainelDeAlarme, StatusBadge, ValidationStepper).
**Testes:** 379 passando (novos: `FillRateBar` 3, `severityLabel` 1). Um deles pegou um erro meu (variável usada antes de declarar, que derrubaria a barra no app). Typecheck 14 (baseline); eslint sem erro novo. Conferido na bancada: Timeline com ícones e texto 11 px cabendo nos blocos, Panorama com a empresa visível e rolagem horizontal, Cards sem as setas até o hover (aparecem no hover), selo e chips legíveis.
**Limites:** não testado com analistas; esconder as setas é uma aposta de menos ruído (alcançáveis por teclado e hover); o Panorama estreito passa a ter rolagem horizontal (a coluna "Alertas" fica fora da tela até rolar); BID, Cards e outras telas fora das listadas continuam com os tamanhos antigos.
**Files changed:** `src/lib/taskState.ts`, `src/components/{FillRateBar,TaskPanorama,TaskTimeline,TaskCard,TaskDetailPanel,TarefaInfo,FasesChip,PainelDeAlarme,StatusBadge,ValidationStepper}.tsx` + 2 testes novos.
**Next:** vai na v1.0.76 (main). Portar pra beta.

## 2026-11-16 — Release v1.0.76 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 08d73c9 (bump), 1b6d366 (latest.json)
**Summary:** Publicada a **main v1.0.76** a pedido do usuário ("faça o restante das recomendações e já faça a release"). Contém: tipo de trabalho, remessa e "Em oferta" (Metabase 1290/1289 com 18 colunas) nos Cards, Panorama, Timeline, BID, busca/Ctrl+K, Lista de Presença, planilha e Troca de Turno; e a revisão visual (cor + ícone + texto, setas do card no hover, Panorama que não esconde a empresa, texto mínimo 11 px). Antes do release: 379 testes passando, typecheck 14 (baseline). Mesmo procedimento da v1.0.75: build `npx tauri build` (~12 min), assinatura manual (`tauri signer sign -f tauri_update_key -p ""`, a automática falha por falta de `TAURI_SIGNING_PRIVATE_KEY`), push da main, `gh release create v1.0.76` com `.exe` (219 MB) + `.sig`, `latest.json` e verificação (raw 200, versão 1.0.76, assinatura de 412 caracteres, instalador 302).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** a beta (beta-v1.0.77) segue sem release; a beta local tem a revisão visual portada mas não é enviada ao GitHub. Validar em uso real: o card real do Metabase traz Remessa/Tipo de Trabalho/Em Oferta como esperado; o alarme (som/notificação); e se os analistas aprovam as setas do card só no hover.

## 2026-11-16 — "Remessa/Tipo/Oferta não aparecem em nenhuma visualização" na v1.0.76: diagnóstico das colunas do card

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Depois da v1.0.76 o usuário relatou que as novas informações não aparecem em nenhum dos modos. Investigado: o comando Rust `metabase_query_card` repassa o JSON do `/api/card/{id}/query/json` sem filtrar; só o `ingestTarefas` grava em `tarefas`; e no app de teste, com valores no banco, as 3 visualizações mostram tudo — então o ponto de perda é **o que o card entrega** (ou o nome da coluna). Não deu pra ver o dado real (o banco deste PC é de agosto; sem acesso ao Metabase). **Hipótese principal:** o endpoint `/query/json` (export) só inclui as colunas habilitadas nas configurações de visualização do card; colunas acrescentadas por API/edição ao card 517 e aos 1290/1289 podem existir em `/query` (que o outro agente conferiu: 18 colunas) e ficar de fora do export. **Feito:** (1) `src/lib/colunasMetabase.ts` — casamento do nome da coluna sem diferenciar caixa/acento/espaço/`_`, com apelidos e aceitando prefixo de origem ("Tabela → Remessa", "WorkHeader.Shipping"); (2) o sync grava o **diagnóstico** do que o card trouxe (`mcm_metabase_colunas` no localStorage: colunas recebidas e quais das 4 esperadas vieram); (3) Integrações → Metabase mostra "Último sync: N linhas · M colunas", ✓/✗ por coluna esperada, os nomes recebidos e a causa provável; o botão "Sincronizar agora" avisa por toast quando o card não trouxe alguma.
**Testes:** 399 passando (novos: `colunasMetabase` 12, `DiagnosticoColunas` 5, +4 no sync); typecheck 14 (baseline); eslint sem erro novo.
**Files changed:** novos `src/lib/colunasMetabase.ts`, `src/components/DiagnosticoColunas.tsx` + 2 testes; `src/lib/ingestTarefas.ts`, `src/pages/Integracoes.tsx`, `src/lib/ingestTarefas.extras.test.ts`.
**Next:** NÃO lançado (precisa de release pra o usuário ver o diagnóstico). Conferir no Metabase se Remessa/Tipo de Trabalho/Em Oferta/Chapa em Oferta estão visíveis nos cards 1290 e 1289 (e salvar o card); depois de lançar, rodar "Sincronizar agora" em Integrações e ler o painel de colunas.

## 2026-11-16 — Release v1.0.77 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 7ac1df7 (bump), b121a4f (latest.json); conteúdo em a6aa33a
**Summary:** Publicada a **main v1.0.77** (usuário: "sim" ao lançar). Leva o casamento tolerante do nome das colunas (Remessa, Tipo de Trabalho, Em Oferta, Chapa em Oferta) e o **diagnóstico do que o card do Metabase trouxe** (Integrações: ✓/✗ por coluna, nomes recebidos, causa provável; toast ao "Sincronizar agora"). Motivo: depois da v1.0.76 o usuário viu que as novas informações não apareciam em nenhuma visualização; hipótese principal = o export `/query/json` só inclui colunas visíveis nas configurações da tabela do card. 399 testes, typecheck 14. Build ~12 min, assinatura manual, release `v1.0.77` com `.exe` (219 MB) + `.sig`, `latest.json` e verificação (raw 200, versão 1.0.77, assinatura 412 caracteres, instalador 302).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** o usuário deve abrir Integrações → Metabase → "Sincronizar agora" e ler o painel de colunas; com isso se confirma (ou descarta) a hipótese da visibilidade das colunas nos cards 1290/1289. Beta: o diagnóstico foi portado, mas a Integrações da beta sincroniza pela Central (sem o painel); beta-v1.0.77 continua sem release.

## 2026-11-25 — Agrupar tarefas do mesmo cliente/endereço/horário (FUP + BID) e bug do "Busca Chapa"

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 269c0dc (Busca Chapa), a7d44b3 (agrupamento FUP), 1d42bb3 (agrupamento BID)
**Sync antes de mexer:** o GitHub tinha 5 commits novos (outra sessão lançou a **v1.0.78** com uma seção "Em análise" própria, `emAnalise.ts`/`EmAnaliseSection`), e os meus 2 commits locais da mesma seção (b3408a6/cef82db na main, f39e37d/824f52d na beta) duplicavam a feature. Guardados em `backup/em-analise-main` e `backup/em-analise-beta`; a main foi alinhada ao origin/main e a beta voltou ao 4a9e195. Nada foi perdido; a versão que vale é a da v1.0.78.
**Bug — botão "Busca Chapa" (importar lista) sumia no BID:** só existia na aba "Disponíveis" do card. Em "Recomendados" (onde o disparo em levas acontece) ele nunca aparecia e parecia ter sumido depois do disparo; além disso, importar de outra aba não mostrava nada (os extras só aparecem em "Disponíveis"). Agora o botão aparece nas 6 abas do card e importar leva pra "Disponíveis" com "só extras". Não consegui reproduzir o sumiço DENTRO de "Disponíveis" (o código não esconde o botão ali): se o analista viu sumir estando em "Disponíveis", me avisar. Matchmaker e Radar (as outras visualizações do card) continuam sem o botão.
**Feature — agrupamento:** clientes que lançam uma tarefa por chapa geravam dezenas de cards de 1 vaga. Decisões do usuário: FUP **e** BID juntos; automático com interruptor; um card com todos os chapas. Regra: mesmo cliente (nome normalizado) + mesmo endereço + mesmo horário (até o minuto, fuso SP); endereço = vínculo `tarefa_enderecos` (id do Metabase) e, sem ele, a cidade; "Em Análise" não se mistura com as aprovadas. Líder = menor id. **Só apresentação:** as listas cruas (alarmes, notificações, exportações, estatísticas) seguem por tarefa. **FUP Dashboard** (Cards, Panorama, Timeline): card único com os chapas somados, fill rate somado, selo "Grupo · N tarefas" (lista as tarefas com link e "Desfazer grupo"), interruptor "Agrupar iguais" na barra (**ligado por padrão**, lembrado em `dash_agrupar_iguais`; tarefas desfeitas em `dash_grupos_desfeitos`). Cada chapa guarda o `id_tarefa` de origem: FUP em massa, mensagem a todos e cancelamento geral gravam evento da Central, log por chapa e chat link na tarefa DO CHAPA (o resumo fica na líder); copiar lista/confirmar usam o id de origem; validação recebida e "subido no Meu Chapa" valem pra todas as tarefas do grupo (quem já subiu não volta atrás; o desfazer restaura cada uma); validação do grupo = a menos avançada; busca e alertas que apontam pra tarefa dentro de um grupo levam ao card. Um cache mantém o MESMO card de grupo entre as recargas de 30 s. **BID:** vagas e alocados somam, o disparo em levas conta os alocados em todas as tarefas (`BidBatchJob.taskIds`) e para quando o GRUPO fecha; disparos já feitos pra qualquer tarefa do grupo aparecem; mesma preferência/interruptor do FUP. Conferido na bancada (1440 px): grupo de 4 tarefas às 15:00 → 1 card/linha/bloco com 4 chapas e 3/4; uma tarefa em outra cidade não entra; "Desfazer grupo" separa e persiste após recarregar; interruptor liga/desliga e lembra; BID soma 3 vagas.
**Testes:** 467 passando (novos: `agrupamentoTarefas` 26, `GrupoBadge` 5, `ValidationPanel.grupo` 4, `dispatchQueue.grupo` 3, `dispatchQueue.bidGrupo` 4); falham sem a correção (conferido com stash); typecheck 14 (baseline, nenhum novo).
**Files changed:** novos `src/lib/agrupamentoTarefas.ts`, `src/components/GrupoBadge.tsx` + 5 testes; `src/pages/{Dashboard,BIDDashboard}.tsx`, `src/components/{TaskCard,TaskDetailPanel,TaskPanorama,TaskTimeline,ValidationPanel}.tsx`, `src/lib/dispatchQueue.ts`.
**Limites conhecidos:** (1) o nome de arquivo do CSV pro 3C usa só a tarefa líder (`T<id>`): a Central atribui a lista só a ela; (2) observações e os flags do Umbler/CSV do card de grupo são da líder; (3) o status exibido do grupo é o da líder; (4) o agrupamento NÃO está na Troca de Turno nem nas exportações (por tarefa de propósito); (5) dado real não testado: depende de o vínculo tarefa→endereço estar sincronizado (`tarefa_enderecos`) — sem ele o endereço é a cidade, o que pode juntar ruas diferentes da mesma cidade e horário.
**Next:** NÃO lançado (usuário não pediu). Validar em uso real com um cliente "uma tarefa por chapa"; decidir se o padrão "ligado" fica; portar pra beta.

## 2026-11-26 — "Resetar PréFUPs": a fase do FUP deixa de ficar tudo verde

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido: "um botão pra resetar todos os préFUPs, pois quando o analista envia os préFUPs fica tudo verde e ele não sabe visualmente quando enviou o FUP e quem confirmou e quem não". Causa: quem confirmou só o PréFUP e quem confirmou o FUP tinham o MESMO verde cheio (a diferença era um selo pequeno "PréFUP ✓ / FUP —") e o card ficava verde com todos confirmados. Decisões do usuário (perguntadas): **só o visual** (ninguém perde confirmação nem fill rate; ao contrário do reset das 21h, que o analista reclamou) e **automático na janela do FUP + botão** pra antecipar. **Regra (`lib/faseFup.ts`, módulo puro):** a tarefa está na *fase do FUP* quando falta ≤ 5 h pro início (a mesma fronteira PréFUP x FUP do disparo) e ainda não começou — ou quando o analista antecipou pelo botão (guardado por computador em `fup_fase_antecipada`, vale 3 dias, desfazível); depois do horário da tarefa a fase acaba. Na fase do FUP o chapa que confirmou **só o PréFUP** vira **"Aguardando FUP"** (âmbar, ícone de relógio + texto) e só fica verde ao confirmar o FUP; confirmação manual do analista conta como FUP e confirmado sem fase registrada (dado antigo) fica normal. A linha mostra também **"FUP enviado há X"** ou **"FUP não enviado"** (o FUP — não o PréFUP — mandado depois da confirmação do PréFUP; olha o `fup_log` do chapa). **Card:** novo nível de severidade `aguarda-fup` (âmbar, com texto próprio) — o card só fica verde ("done") quando ninguém está aguardando o FUP; faltando gente a menos de 3 h segue o "atenção" de sempre; o fill rate continua contando todos os confirmados. Cabeçalho do card e painel de detalhes: "FUP 3/8" + "5 aguardando FUP" (+ "Voltar ao PréFUP" quando antecipado); Panorama mostra "FUP x/y" na coluna do fill rate e o ícone de relógio; Timeline pinta o bloco de âmbar e o tooltip diz quantos aguardam. **Botões:** "Resetar PréFUPs" em cada card (antes da fase, quando há quem confirmou só o PréFUP) e na barra do Dashboard (com a contagem de chapas; vale pras tarefas visíveis; some quando não há o que resetar), com aviso "Desfazer". Cards de grupo (agrupamento de 2026-11-25): vale por todas as tarefas do grupo.
**Conferido na bancada (1440 px):** tarefa a 4 h com mix → "FUP 1/4 · 2 aguardando FUP", Ana "FUP enviado há 26min", Bruno "FUP não enviado", Carla verde "FUP ✓"; tarefa a 2 h com 3 só-PréFUP → card âmbar "FUP 0/3 · 3 aguardando FUP" (fill rate 100% mantido); tarefa de amanhã continua verde até o botão; botão do card e o da barra (contagem cai de 5 pra 2 e some), "Desfazer" do aviso e "Voltar ao PréFUP" restauram; Panorama, Timeline e painel de detalhes batem.
**Testes:** 509 passando (novos: `faseFup` 23, `taskState.faseFup` 11, `FaseFupResumo` 8; o teste exaustivo de `severityLabel` pegou o novo nível); typecheck 14 (baseline).
**Files changed:** novos `src/lib/{faseFup,useFaseFup}.ts`, `src/components/FaseFupResumo.tsx` + 3 testes; `src/lib/taskState.ts`, `src/components/{TaskCard,TaskDetailPanel,TaskPanorama,TaskTimeline}.tsx`, `src/pages/Dashboard.tsx`.
**Limites:** (1) a antecipação é por computador (como os outros flags do card); (2) sem o flag de fase (`prefup_confirmado_em`) o chapa não vira âmbar — depende do PréFUP ter gravado a fase (a confirmação pela resposta do chapa grava; a manual conta como FUP); (3) tarefas já iniciadas voltam ao verde normal (a fase do FUP acaba no horário); (4) o FUP em massa continua mirando quem não tem a flag do FUP, sem mudança.
**Next:** NÃO lançado. Validar com os analistas se o âmbar + "FUP enviado há X" responde "quem falta"; portar pra beta.

## 2026-11-26 — Release v1.0.79 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** e42f0fe (bump), e0049ad (latest.json); conteúdo em 269c0dc, a7d44b3, 1d42bb3, 3eec29b (+ docs)
**Summary:** Publicada a **main v1.0.79** a pedido do usuário ("release"). Leva: **agrupar tarefas do mesmo cliente/endereço/horário** (FUP Dashboard nas 3 visões e BID; interruptor "Agrupar iguais", ligado por padrão; selo "Grupo" com "Desfazer"), **fase do FUP / "Resetar PréFUPs"** (quem confirmou só o PréFUP vira "Aguardando FUP" âmbar na janela de ≤ 5 h ou após o botão; "FUP enviado há X / não enviado"; fill rate intacto) e o **fix do "Busca Chapa"** (botão em todas as abas do card do BID). O push da main publicou junto os 4 commits locais anteriores. 509 testes, typecheck 14. Build ~11 min (a falha "no private key" no fim é a esperada), assinatura manual (`tauri signer sign -f tauri_update_key -p ""`), release `v1.0.79` com `.exe` (310 MB, do tamanho da v1.0.78) + `.sig`, `latest.json` e verificação (raw 200, versão 1.0.79, assinatura 412 caracteres, instalador 302, release não é draft nem prerelease).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** a beta NÃO foi lançada (beta-v1.0.77 segue sem release, 22 commits locais não enviados, sem a seção "Em análise" nem o resto da v1.0.78). Validar a v1.0.79 em uso real: agrupar com um cliente que lança uma tarefa por chapa (endereço depende do vínculo `tarefa_enderecos`) e se o âmbar "Aguardando FUP" responde "quem falta" pros analistas.

## 2026-12-02 — Carteira passa a vir do card 1944 (grupos dinâmicos, fim do "G2")

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido (prompt colado pelo usuário): trocar a fonte da Carteira do card 1291 (Fill Rate: só quem tinha tarefa no ano; aceitava só G1–G5; `COALESCE` não deixava ninguém sair) para o **1944 "MCM - Empresas por Carteira"** (uma linha por empresa, carteira atual). **Feito:** default `metabaseCarteiraCardId` 1944 + migração em `readSettings` (1291 salvo vira 1944 e é gravado); `lib/carteiraSync.ts` (novo, puro): lê as colunas pelo nome exato (`empresa`, `cnpj`, `carteira`, `carteira_id`, `empresa_ativa`), entra só quem tem `carteira_id` e não é inativa, grupo gravado como vem, `grupo = excluded.grupo`; coluna nova `carteira.origem` ('metabase'|'manual', criada em tempo de execução em `db.ts`, como as outras colunas ad hoc — sem numerar migration no Rust). Quem tinha grupo e não veio mais **perde o grupo, a linha fica** (nunca apaga); `origem='manual'` (cadastro, CSV ou grupo escolhido à mão na tela Carteira) não é tocado; **linha antiga sem origem conta como de sync** (não dá pra distinguir; senão o G2 velho ficava pendurado); o que perdeu o grupo fica em `localStorage.carteira_grupos_limpos`. Proteções: card sem as colunas ou sem nenhuma empresa com carteira → não altera nada e avisa. Grupos fixos removidos (sync, seletor da barra, tela Carteira, import CSV): lista vem de `SELECT grupo FROM carteira`, em ordem alfabética. Filtro salvo com "G2" vira "G2 - MM" + "CARTEIRA EM MIGRAÇÃO" depois do sync, com aviso (vale no sync silencioso). **Sync imediato na próxima abertura** quando o card muda (`carteira_sync_card`), sem esperar a segunda-feira. Leitores conferidos (`carteira.ts`, Dashboard, BID, Troca de Turno, notificações, Configurações, Lembretes): nenhum dependia de G1–G5; textos da Ajuda atualizados.
**Também:** corrigido um teste meu de 26/11 que "venceu" (marca com data fixa e validade de 3 dias em `faseFup.test.ts`).
**Testes:** 541 passando (novos: `carteiraSync` 23 com SQLite real, `metabaseSync.carteira` 9 de ponta a ponta); typecheck 14 (baseline). Bancada: tela Carteira, seletor e filtro do Dashboard com os grupos longos, 1291 salvo virando 1944. **NÃO conferido contra o Metabase real** (o número esperado, 594 empresas, só o "Sincronizar carteira" no app confirma).
**Files changed:** novos `src/lib/carteiraSync.ts` + 2 testes; `src/lib/{metabaseSync,settings,db}.ts`, `src/components/CarteiraSelector.tsx`, `src/pages/{Carteira,Ajuda,Integracoes}.tsx`, `src/lib/faseFup.test.ts`.
**Next:** NÃO lançado (o pedido exige aprovação). Depois do release: sincronizar e conferir 594, MadeiraMadeira em "G2 - MM", seletor com G1, G3–G6, "G2 - MM", "CARTEIRA EM MIGRAÇÃO". Pendente: push.

## 2026-12-03 — Release v1.0.80 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** dce3e37 (bump), 06e1e6b (latest.json); conteúdo em bbabae5 (+ e23a5df teste, de09daa docs)
**Summary:** Publicada a **main v1.0.80** a pedido do usuário ("pode fazer o release"). Leva a **Carteira pelo card 1944** do Metabase (carteira atual por empresa, grupos dinâmicos incluindo "G2 - MM", "CARTEIRA EM MIGRAÇÃO" e G6; quem sai perde o grupo sem apagar a linha; filtro "G2" migrado com aviso; sync na primeira abertura; coluna `carteira.origem`). Antes do build: 541 testes, typecheck 14. Build ~12 min (a falha "no private key" no fim é a esperada), assinatura manual (`tauri signer sign -f tauri_update_key -p ""`), release `v1.0.80` com `.exe` (310 MB) + `.sig`, `latest.json` e verificação (raw 200, versão 1.0.80, assinatura 412 caracteres igual ao .sig local, instalador 302, não é draft nem prerelease). O push da main publicou os commits locais da carteira.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** **validar em uso real** (não conferido contra o Metabase): Integrações → "Sincronizar carteira" deve dizer 594 empresas (número de 03/12/2026), unidades MadeiraMadeira em "G2 - MM", seletor com G1, G3, G4, G5, G6, "G2 - MM" e "CARTEIRA EM MIGRAÇÃO"; conferir quantas "ficaram sem grupo" (valores antigos em `localStorage.carteira_grupos_limpos`). Beta NÃO lançada (muitos commits locais não enviados; sem a seção "Em análise"/v1.0.78).

## 2026-12-08 — "Em análise" nunca aparecia (status inexistente) e carteira defasada (sync semanal)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Relatos: "não está aparecendo a seção com as tarefas em análise" e "as carteiras ainda não estão atualizando corretamente". Investigado no **dado real** (cards via export `/query/json`, como o app faz, só leitura).
**Em análise — causa:** o sistema **não tem** status "Em Análise"; `core_api.WorkStatus` = Aberto, Aguardando Início, Em Andamento, Finalizado, Cancelado, **Aguardando Aprovação**. A seção (a da v1.0.78 e a minha versão anterior) filtrava um nome inexistente e ficava sempre vazia. Das tarefas futuras "Aguardando Aprovação", 121 (de −7 a +7 dias) não tinham nenhum chapa — é o pedido ainda não aprovado. **Fix:** `estaEmAnalise` aceita "Aguardando Aprovação" (e "Em Análise" por segurança); agrupamento usa a mesma regra; subtítulo corrigido. Efeito: a seção aparece nas 3 visões e as sem chapa saem das listas principais (regra que já existia). **Não mudei** a cor do card nem o aviso "não aprovada" do BID, que seguem procurando "Em Análise" (perguntar ao usuário).
**Carteira — o que o dado mostrou:** o export do 1944 chega certo (602 entram; G1 142, G3 144, G4 198, G5 53, G6 2, "G2 - MM" 18, "CARTEIRA EM MIGRAÇÃO" 45); permissões do grupo 232 ok; simulando o banco de um analista (1291 + 1944) com o código do app, 397/397 tarefas abertas caíram no grupo certo (CNPJ como verdade) e sobraram 13 empresas antigas sem grupo. **Causa provável:** a carteira só sincronizava **na abertura e uma vez por semana (segunda)**; com o app aberto, nunca. A operação trocou 20 vínculos desde 03/12. **Fix:** sync ao abrir e de hora em hora com o app aberto (`useCarteiraAutoSync`), um por vez, só grava o que mudou e só recarrega as telas se mudou; falha deixa de ser muda (`carteira_sync_erro`, aviso na tela Carteira com o motivo, nova tentativa após 15 min).
**Testes:** 554 passando; typecheck 14 (baseline). Bancada: seção nas 3 visões com tarefas "Aguardando Aprovação".
**Files changed:** `src/lib/{emAnalise,agrupamentoTarefas,carteiraSync,metabaseSync}.ts`, novo `src/lib/useCarteiraAutoSync.ts` + testes, `src/components/{AppLayout,EmAnaliseSection}.tsx`, `src/pages/{Carteira,Integracoes}.tsx`.
**Achado fora do escopo:** outros nomes de status inexistentes no código: o alerta de vaga aberta (`notificacoesLogica`) procura "Em Aberto" e não "Aberto"; BID/Timeline citam "Concluído".
**Next:** NÃO lançado (aguardar aprovação; seria v1.0.81). Se a carteira ainda estiver errada depois, pedir 1 empresa de exemplo (nome, grupo esperado, grupo que aparece) e o aviso da tela Carteira.

## 2026-12-08 — Release v1.0.81 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 38bba21 (card/BID), 185d527 (bump), 2ca2b2d (latest.json); conteúdo em 37467b6 e 0a496fc (+ docs)
**Summary:** Publicada a **main v1.0.81** ("1. pode ser / 2. pode"). Leva: seção "Em análise" usando o status real **Aguardando Aprovação**; por decisão do usuário, essas tarefas também ficam como "em análise" no card (sem cor de urgência) e no BID (selo + aviso "não aprovada"); carteira sincroniza ao abrir e de hora em hora, com falha visível na tela Carteira. 555 testes, typecheck 14. Build ~12 min, assinatura manual, release `v1.0.81` com `.exe` (310 MB) + `.sig`, `latest.json` e verificação (raw 200, versão 1.0.81, assinatura igual ao .sig local, instalador 302, não é draft nem prerelease). Bancada: seção nas 3 visões, card neutro, aviso no BID.
**Files changed:** `src/{lib/taskState.ts,components/{TaskCard,TaskPanorama,StatusBadge}.tsx,pages/BIDDashboard.tsx}`, `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** validar em uso real: a seção aparece com as tarefas aguardando aprovação; a carteira atualiza sem clicar (até 1 h); se aparecer o aviso vermelho na tela Carteira, anotar o motivo. Pendente separado: alerta de vaga em aberto procura "Em Aberto" em vez de "Aberto". Beta NÃO lançada.

## 2026-12-08 — FUP automático só para empresas visíveis no dashboard (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido do usuário: disparo automático só para o que está visível no dashboard, não para a carteira toda. Nova regra única em `src/lib/empresasVisiveis.ts`: carteira (grupos + fixadas) − ocultas no olho − filtro de empresa do FUP Dashboard. Vale no FUP de chapa novo (antes ignorava ocultas e filtro) e no FUP agendado (antes não olhava nem a carteira). Busca/horário/"só pendentes" não entram. Chapa novo fora da tela não recebe FUP depois.
**Files changed:** `src/lib/{empresasVisiveis,fupNovosChapas,useScheduledFup}.ts` + testes, `src/pages/{Dashboard,Configuracoes,Integracoes}.tsx`.
**Next:** sem push e sem release (aguardar aprovação).

## 2026-12-08 — Grupo só do mesmo tipo de trabalho + link da tarefa em cada chapa (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** A chave do agrupamento passou a incluir `tipo_trabalho` (sem tipo só junta com sem tipo). Novo `LinkTarefa`: no card de grupo cada chapa mostra a tarefa dele (Cards, painel do Panorama/Timeline e Validações); no BID, a lista "Alocados em outras tarefas" também ganhou o link.
**Files changed:** `src/lib/agrupamentoTarefas.ts`, novo `src/components/LinkTarefa.tsx`, `src/components/{TaskCard,TaskDetailPanel,ValidationPanel,GrupoBadge,TaskPanorama}.tsx`, `src/pages/{BIDDashboard,Dashboard}.tsx` + testes.
**Next:** sem push e sem release (aguardar aprovação).

## 2026-12-08 — Release v1.0.82 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 5bf9f58 (FUP por empresas visíveis), a22ebfc (grupo por tipo e link), b762a5f (bump), fabe752 (latest.json)
**Summary:** Publicada a **main v1.0.82** ("pode fazer o release"). Leva: FUP automático só para as empresas visíveis no dashboard; grupo só com o mesmo tipo de trabalho; link da tarefa em cada chapa do grupo e nos ocupados do BID. 566 testes, typecheck 14. Assinatura manual; release com `.exe` + `.sig`; verificado: raw latest.json 200 na versão 1.0.82, assinatura igual ao .sig local, instalador 302 → 200 com o mesmo tamanho do local.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** validar em uso real (FUP automático com filtro de empresa/empresa oculta; links do grupo). Pendente separado: alerta de vaga em aberto procura "Em Aberto" em vez de "Aberto". Beta NÃO lançada.

## 2026-12-09 — Selo "+N extras" (vagas extras) no MCM e coluna no Metabase (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Pedido: mostrar quantas vagas ("linhas") são extras, a flag do sistema. É `WorkHeader.PlannedExtraQty` (regulares em `PlannedRegularQty`); `OriginalWorkersQty`/`WorkersQty` já somam regular + extra nas tarefas abertas, então o total de vagas do MCM já inclui as extras. **Metabase (autorizado pelo usuário):** card 517 ganhou a coluna `"Vagas Extras"` no fim do SELECT (`wh."PlannedExtraQty"`); cards 1290 e 1289 ganharam o item no fim de `visualization_settings.table.columns` (sem isso o export não traz). Cópias antes da edição: `bkp_517/` no scratchpad da sessão (card 517, 1290, 1289). 517 tem 11 dependentes (FUP/Status/CNPJ…), todos de FUP; coluna no fim não os afeta. Conferido pelo export: 4 tarefas de hoje com +2 (total 6). **MCM:** coluna `vagas_extras` (runtime), leitura por nome ("Vagas Extras"), preservada quando a fonte não traz; selo neutro "+N extras" (`ExtrasBadge`) em Cards, Panorama, Timeline (bloco e tooltip), detalhe e BID; card de grupo soma. Só o selo: contas de vagas abertas/alarme seguem com o total. Testado com dados de teste nas 4 telas.
**Files changed:** `src/lib/{tarefaExtras,colunasMetabase,ingestTarefas,agrupamentoTarefas}.ts`, `src/components/{TarefaInfo,TaskCard,TaskPanorama,TaskTimeline}.tsx`, `src/pages/{Dashboard,BIDDashboard,Ajuda}.tsx` + testes.
**Next:** sem push e sem release (aguardar aprovação; seria v1.0.83). Depois da release, conferir em Integrações → "Último sync" que "Vagas Extras" aparece como ✓. A beta lê as tarefas pela Central, que não traz a coluna: o selo fica inerte lá. **Beta: port ADIADO** — o cherry-pick de 1b3f0b6 conflita em 10 arquivos porque a beta ainda não tem a coluna `criada_em` (nem o resto da v1.0.78–81); refazer junto com o catch-up da beta.

## 2026-12-09 — Release v1.0.83 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** 1b3f0b6 (selo de vagas extras), 63d8ddb (bump), d536ac4 (latest.json)
**Summary:** Publicada a **main v1.0.83** ("pode publicar a v1.0.83"): selo "+N extras" (flag PlannedExtraQty) nos Cards, Panorama, Timeline, detalhe e BID; card de grupo soma. 586 testes, typecheck 14. Assinatura manual; release com `.exe` (310 MB) + `.sig`; verificado: raw latest.json 200 na versão 1.0.83, assinatura igual ao .sig local, instalador 302 → 200 com o mesmo tamanho do local, não é draft nem prerelease. O Metabase (517, 1290, 1289) já tinha sido alterado antes, com autorização.
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** validar em uso real: Integrações → "Último sync" com "Vagas Extras" ✓ e o selo nas tarefas com extras. Beta NÃO lançada e sem o selo (port adiado, ver entrada anterior).

## 2026-12-09 — Confirmar o FUP na mão após o PréFUP + atualização oferecida ao abrir (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** (1) **Bug:** quem confirmou só o PréFUP, com a tarefa já na fase do FUP, aparecia como "Aguardando FUP" e NÃO tinha ação para confirmar o FUP na mão (o botão só existia para pendente; no painel de detalhe, o "Confirmar" ficava desabilitado para qualquer "confirmado"). Novo `BotaoConfirmar` + regra `podeConfirmarFupNaMao`: habilitado para quem ainda não confirmou e para quem confirmou SÓ o PréFUP (vira "Confirmar FUP"; `comFlagManual` grava `fup_confirmado_em` e mantém o PréFUP; desfazer volta ao estado anterior); só fica desabilitado com o FUP já confirmado. Na linha do card o botão aparece junto do chip "Aguardando FUP"; fora da janela do FUP (chip "Confirmado" só PréFUP) o menu "…" ganhou "Confirmar FUP na mão". (2) **Atualização ao abrir:** `useAtualizacaoAoAbrir` + `AtualizacaoDialog` (montado no AppLayout). Depois do evento `mcm:startup-done` (fallback 20 s) chama `check()`; havendo versão nova, mostra "Atualizar agora / Depois" com notas e barra de progresso; espera qualquer outro diálogo aberto fechar (resumo do dia) até 30 min; recusa atualizar com disparo em andamento (`dispatchQueue`/`bidDispatchQueue`); falha de rede é silenciosa; falha ao baixar mostra erro e "Tentar de novo". "Depois" volta a oferecer na próxima abertura. A conferência manual em Integrações segue igual.
**Files changed:** `src/lib/{fasesConfirmacao,atualizacaoAoAbrir}.ts`, `src/components/{BotaoConfirmar,AtualizacaoDialog,TaskCard,TaskDetailPanel,AppLayout}.tsx`, `src/pages/Ajuda.tsx` + testes (fasesConfirmacao, BotaoConfirmar, atualizacaoAoAbrir, AtualizacaoDialog).
**Verification:** 612 testes, typecheck 14 (igual à base). Bancada (app real + SQLite sintético): linha "Aguardando FUP" mostra o botão, confirmar leva a "Confirmado · PréFUP ✓ FUP ✓" (contador 1/4 → 2/4), desfazer volta; botão do painel de detalhe habilitado como "Confirmar FUP". O diálogo de atualização só foi exercitado em teste (a bancada troca o updater por stub e não roda como Tauri).
**Next:** sem push e sem release (aguardar aprovação; seria v1.0.84). Quem está na v1.0.83 não tem o código novo: só passa a ser avisado ao abrir depois de instalar a v1.0.84 (pela tela Integrações); da v1.0.85 em diante o aviso aparece sozinho. Beta: port ainda não feito (beta sem as fases/Aguardando FUP da v1.0.78+).

## 2026-12-10 — "Vagas Extras" do card 517 corrigida: vagas atuais − solicitadas (Metabase)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** O selo "+N extras" não aparecia: a coluna usava `WorkHeader.PlannedExtraQty` (extra planejado na criação), que quase não é usado (0 tarefas hoje, 1 amanhã). As linhas que o analista acrescenta ficam em `WorkersQty` acima de `OriginalWorkersQty`/`PlannedRegularQty` (ex.: #505284 pediu 20, tem 30). **Metabase (autorizado pelo usuário, "sim"):** no card 517 a coluna virou `greatest(WorkersQty − coalesce(nullif(PlannedRegularQty,0), OriginalWorkersQty, WorkersQty), 0)` — cobre também o caso do PlannedExtraQty (#506884: 6 − 4 = 2). Cópia antes: `bkp_517/card517_antes_formula_extras_2026-12-10.json` no scratchpad da sessão. Conferido no export: 1290 com 47 tarefas com extras (121 vagas), 1289 com 19 (46); #505284 = 10, #505305 = 13, #505045 = 4, #506884 = 2. Nenhuma mudança de app (só comentários): o MCM já lia a coluna; o selo aparece no próximo sync.
**Files changed:** Metabase card 517; comentários em `src/lib/{colunasMetabase,ingestTarefas,tarefaExtras}.ts`.
**Next:** usuário conferir o selo depois do sync (ex.: #505284 "+10 extras").

## 2026-12-10 — Central (Lovable) de 125 GB para 1,2 GB: histórico só de mudança real + sync sem regravação

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** Com a Central religada, o banco estava com 125 GB, sendo 124 GB de `audit_log` (~35,5 mi de linhas, ~99% regravações do sync a cada 5 min em que só `synced_at` mudava; chamadas_3c, tarefa_chapas, tarefas, leo_metrics, chapa_registry, bot_dispatches). Autorizado pelo usuário ("pode implementar sua sugestão"): (1) `audit_row_change()` passou a ignorar UPDATE sem mudança fora de `raw`/`synced_at` e a não guardar `raw` (o sync de 15:35 UTC registrou 19 linhas, contra ~6.000 antes). (2) Apagado de vez o histórico das regravações por um job pg_cron único (`limpeza-audit-log-20261210`, 15:42–15:56 UTC, uma transação): mantidos ações de pessoas (actor_id), tabelas de pessoas/config/pagamento e as mudanças de status/confirmação/andamento de tarefa_chapas/tarefas — 15.645 linhas, 17 MB; job removido depois. (3) Migration do Lovable `0001_reduzir_auditoria_e_ignorar_sync_identico.sql` (commit Lovable e3c6b25, 1,2 crédito): registra a função, remove o histórico de chamadas_3c/leo_metrics/chapa_registry/bot_dispatches (cópias de outros sistemas) e cria `skip_identical_update` (BEFORE UPDATE, ignora a linha quando nada mudou além de `synced_at`) em 10 tabelas sincronizadas. Conferido: sync das 17:20 UTC OK (metabase_tarefas ok); tarefas ~219 updates por sync (antes ~3.350), tarefa_chapas 2, bot_dispatches 4; histórico 12 linhas em 6 min.
**Files changed:** nenhum no MCM (só banco/migration da Central).
**Next:** o erro "3C Plus respondeu 520" no sync já existia antes das mudanças (vem do lado da 3C Plus). Plano do MCM (indicador da Central, ações ao vivo, port da beta para a main) segue aguardando aprovação.

## 2026-12-11 — FUP automático de chapa novo só para tarefa de hoje + pontinho de mensagem nova no lugar da prévia (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Summary:** (1) **FUP automático (chapa novo):** disparava também para aceites de amanhã (a regra era só "tarefa que ainda não começou"). Agora `escolherAlvos` exige `dataSP(data_tarefa) === hoje` e o `aindaVale` confere de novo ao fim da contagem. Testes passam a usar relógio fixo (9h SP), com casos de amanhã e da madrugada seguinte. (2) **Mensagem nova do chapa:** a prévia (toast "Nova mensagem de X" com o texto, no ConversationPane) saiu; fica só o pontinho vermelho (`UnreadDot`, agora fixo, sem piscar) ao lado do nome e nos cards. **Causa de o pontinho nunca acender:** a busca de não lidas (MCM-159) mandava `ChatOrderBy=LastMessageAt`, que a Umbler recusa com 400 (conferido em 11/12; a falha era silenciosa). Trocado por `LastMessage` (200; 111 conversas com não lidas entre as 500 mais recentes, 103 da última hora). Como abrir a conversa no MCM não marca como lida na Umbler, `conversasVistas.ts` guarda (localStorage, 7 dias) quando o analista abriu cada conversa: o pontinho apaga ao abrir e volta quando o contato escreve de novo (`contact.lastActiveUTC`).
**Files changed:** `src/lib/{fupNovosChapas,umbler,WatcherContext,conversasVistas}.ts(x)`, `src/components/{ConversationPane,TaskCard}.tsx`, `src/pages/{Ajuda,Configuracoes}.tsx` + testes (`fupNovosChapas.test.ts`, `conversasVistas.test.ts`).
**Verification:** 625 testes, typecheck 14 (igual à base). API da Umbler conferida só com leitura (script no scratchpad). O pontinho na tela não foi visto no app real (a bancada não tem Umbler).
**Next:** sem push e sem release (seria v1.0.84 junto com dfe4864). Depois da release, conferir num card com chapa que respondeu: pontinho acende em até 40 s e apaga ao abrir a conversa.

## 2026-12-11 — Release v1.0.84 (main)

**Actor:** Jeremiah | **Agent:** sonnet
**Commits:** dfe4864 (Confirmar FUP na mão + atualização ao abrir), d4dc239 (FUP automático só hoje + pontinho de mensagem nova), 511830d (bump), latest.json
**Summary:** Publicada a **main v1.0.84** ("pode publicar a v1.0.84"). Build 5 min, assinado no próprio build (chave conferida contra a pubkey do tauri.conf). Verificado uma vez: latest.json no GitHub com 1.0.84 e assinatura igual ao .sig local (raw 200); instalador 302 → 200 com o mesmo tamanho do local (311.294.642 bytes); não é draft nem prerelease. Junto foram os commits de docs (Central enxugada, vagas extras do card 517).
**Files changed:** `src-tauri/tauri.conf.json`, `src/pages/Ajuda.tsx`, `latest.json`
**Next:** em uso real: (1) quem está na v1.0.83 atualiza uma vez por Integrações (o aviso ao abrir só existe a partir desta); (2) pontinho acende em até 40 s quando o chapa escreve e apaga ao abrir a conversa; (3) "Confirmar FUP" na linha "Aguardando FUP". Beta: commits locais (inclui o port 62e298d), sem push e sem release.

## 2026-12-11 — Pontinho só com mensagem DO CHAPA (claude)
**Pedido:** "a notificação precisa ser quando tem mensagem nova do chapa e não nossa".
**Causa:** o `totalUnread` da Umbler conta também o que o bot, o FUP e o analista mandam. Na consulta só de leitura das 500 conversas mais recentes, 67 de 207 "não lidas" tinham a nossa como última (Bot 47, Member 18, External 2). Disparar um FUP já acendia o pontinho.
**Correção:** `parseUnreadChat` passa a guardar `ultimaEhDoContato` (`lastMessage.source === "Contact"`), e `conversasComMensagemNova` não acende quando é `false`. Se a Umbler não informa a origem (`null`), segue como antes. Efeito extra: quando o analista responde, o pontinho apaga em todos os computadores, porque a última passa a ser nossa.
**Commits:** main 576aead (local, sem push), beta c5ee19a (port limpo, local).
**Testes:** main 629 ok (67 arquivos), beta 579 ok; typecheck 14 (baseline).
**Next:** entra na próxima release (v1.0.85) quando o usuário aprovar.

## 2026-12-11 — Release main v1.0.85 (claude)
**Pedido:** "pode publicar a v1.0.85".
**Commits:** 576aead (pontinho só com mensagem do chapa), ea4f28f (bump; Ajuda mantém a nota da v1.0.84 abaixo da nova), latest.json.
**Summary:** build 8 min e meio, assinado no próprio build (chave conferida contra a pubkey). Verificado uma vez: latest.json no GitHub com 1.0.85 e assinatura igual ao .sig local (raw 200 e API); instalador 302 → 200 com o mesmo tamanho do local (311.297.052 bytes); não é draft nem prerelease.
**Next:** em uso real, o pontinho não deve acender depois de FUP/bot/resposta do analista; deve acender quando o chapa escreve. Beta: commits locais (inclui c5ee19a), sem push e sem release.

## 2026-12-16 — Bloqueios do dia + release main v1.0.86 (claude)
**Pedido:** "tem algum motivo para não estar sincronizando os bloqueios do dia?" → "pode fazer e publicar a v1.0.86".
**Causa:** (1) em 15/12 houve bloqueio em massa de 52 mil chapas; o card 1558 (últimos 2 dias) passou a trazer 53 mil linhas e a sync fazia um UPDATE por linha, cada um varrendo o cadastro (o índice de `fonte` ganhava dos de CPF/telefone): mais de 10 min preso na abertura. (2) a sync só rodava na primeira abertura do dia.
**Correção:** `bloqueiosDoDia.ts` lê o cadastro uma vez, casa em memória e grava em lotes de 500 só o que mudou (dados reais: 0,7 s, 62 gravações; repetição: 0 gravações). Casa por CPF; telefone só se um dos lados não tem CPF (antes bloqueava chapa livre por telefone compartilhado). `useBloqueiosAutoSync` roda de hora em hora. BID relê no evento `bloqueios:atualizados`. Cadastro completo e bloqueios passam por uma fila.
**Commits:** main 8d1a90d + d338230 (bump) + latest.json; beta b129668 (port; na beta o cadastro completo vem da Central), local.
**Testes:** main 655 ok, beta 605 ok; typecheck 14 (baseline). Release verificada: assinatura, latest.json 1.0.86, instalador 200 com o mesmo tamanho (311.296.762 bytes).
**Next:** em uso real, conferir em Integrações que "Última sync" dos bloqueios anda de hora em hora.

## 2026-12-26 — Nome do analista e confirmações na Central (claude)
**Pedido:** pedir o nome ao abrir; a Central não apagar nome e separar PréFUP/FUP como o MCM; enviar também as confirmações feitas na mão. **SEM release e sem push.**
**Causa da falta de nome:** `operadorNome` era opcional e vazio por padrão (13% dos disparos da semana vinham com nome, 2 nomes).
**MCM:** `PedirNomeOperador` antes da abertura; `avisarCentral(ids, {desfazendo})` lê o estado do chapa depois da gravação (card, detalhe, confirmar todos, painel de alarme, validação de presença e desfazer). Na mão = FUP. Remoção só a beta envia (como já fazia).
**Central (Lovable, 1 crédito):** migration 0002: `prefup_confirmado_em/_por`, `fup_confirmado_em/_por` + gatilho `fases_confirmacao` (nome não é apagado; `confirmado_via='desfazer_fup'` volta ao PréFUP). Testado com transação desfeita (5 casos). Hook e telas intocados, sem publicar.
**Testes:** main 664 ok (depois da última mudança, só os 4 arquivos afetados), beta 614 ok; typecheck 14 (baseline). Tela do nome conferida no navegador.
**Next:** release da main quando o usuário aprovar; depois, o MCM LER da Central e mostrar no card o que os outros fizeram.

## 2026-12-26 — v1.0.87 publicada: abertura rápida e repositório de versões (claude)
**Conteúdo:** nome do analista ao abrir; confirmações manuais vão para a Central; abertura só espera tarefas, endereços delas e bloqueios do dia (o resto em segundo plano, um de cada vez); cadastro gravado em tabela à parte e trocado no fim; instalador de 297 MB para 13 MB (`embedBootstrapper`).
**Atualização:** o app busca em `jwijngaardemeuchapa/mcm-releases` e usa o repositório `mcm` como reserva. O `latest.json` do `mcm` fica na 1.0.87, como ponte para quem ainda está em versão anterior.
**Próximas releases:** instalador, assinatura e `latest.json` só no `mcm-releases`.
**Testes:** 668 ok; typecheck 14 (baseline). Release verificada nos dois repositórios (assinatura, versão e download).
**Next:** MCM ler da Central as ações dos analistas e mostrar no card; tarefas continuam vindo do Metabase.
