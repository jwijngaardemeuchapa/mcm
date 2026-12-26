# LESSONS.md — MCM Project Lessons
# Append-only. Never edit past entries. Tag liberally for grep.

---

## 2026-06-29 [leads, farol_status, bloqueio, payload-analysis]
**Rule:** Nunca usar campos de workflow/operacional como proxy de bloqueio sem validar contra dados reais. `farol_status='vermelho'` na API Saac NÃO é bloqueio — aparece em `candidato_apto` e `chapa_ativado`. Bloquear apenas por campos semânticos explícitos: `status ∈ [cadastro_cancelado, chapa_bloqueado, reprovado_brk]` ou `block_reason`/`cancel_reason` preenchidos.
**Why:** Análise de 4169 leads reais mostrou que 604 leads bons (388 `candidato_apto` + 216 `chapa_ativado`) tinham `farol=vermelho` e eram bloqueados erroneamente. O campo `farol_status` é um indicador de ação pendente no workflow, não impedimento de uso.
**How to apply:** Ao integrar APIs externas, sempre pedir (ou analisar) um payload de exemplo antes de codificar heurísticas de bloqueio. Preferir lista explícita de status bloqueantes a regex/flag genérico. Documentar os status conhecidos (ver JOURNAL 2026-06-29).

---

## 2026-06-29 [bid, virtual-scroll, react-key, sqlite-pk, dados-trocados]
**Rule:** A `key` de qualquer lista virtualizada (`@tanstack/react-virtual`) no BID DEVE ser globalmente única e estável por linha — usar `rowid`/`id` da tabela, NUNCA `cpf` ou outro campo que possa repetir.
**Why:** O `_key` do BID era `COALESCE(r.cpf, 'anon_'||rowid)`. Enquanto `cpf` era PRIMARY KEY de `chapa_registry`, era único por acidente. Ao migrar para surrogate `id` (removendo a PK de cpf), a mesma pessoa passou a poder existir em `metabase` e `leads_saac` com o mesmo cpf → `_key` duplicado. Como a lista reordena async (geocode chega depois e muda `distance_km`→`score`→ordem), o React + virtualizer reciclavam o nó DOM errado e exibiam **nome de um registro com telefone de outro** ("Angelita com número do Cleverson"). Também corrompia `selectedIds` e o alvo do disparo.
**How to apply:** Em qualquer `SELECT` que alimenta lista virtualizada, projetar `_key` a partir do `rowid`/`id` com prefixo por fonte (`'reg_'||rowid`, `'extra_'||id`) para garantir unicidade entre UNIONs/fontes. Ao remover uma PK/UNIQUE, auditar todo lugar que assumia aquela unicidade implícita (keys de UI, dedup, Sets).

---

## 2026-06-21 [firestore, fup, dispatchQueue, canal_contato, race-condition]
**Rule:** Gravar `canal_contato='umbler_talk'` POR CHAPA, imediatamente após cada `startUmblerBot` bem-sucedido — nunca em lote no final do loop.
**Why:** Com 57 chapas no lote, o delay entre o primeiro envio e o `UPDATE` final era de vários minutos. Chapas rápidas respondiam nessa janela; `processFirestoreMessage` não achava `canal_contato='umbler_talk'` no SQLite e descartava a mensagem como `error`.
**How to apply:** Em qualquer loop de disparo em massa, chamar `_markCanalContato(chapa.id)` imediatamente após confirmar que o envio foi bem-sucedido. Nunca acumular ids para gravar depois.

---

## 2026-06-21 [firestore, useFirestoreQueue, retry, transient]
**Rule:** Miss de FUP no Firestore é TRANSIENTE por default — não marcar `error` imediatamente. Reprocessar com backoff antes de desistir.
**Why:** O caso mais comum de miss é a corrida com `canal_contato` (chapa respondeu antes do write). Marcar `error` imediatamente jogava fora confirmações reais — 100% das mensagens viraram `error` em produção.
**How to apply:** `processFirestoreMessage` retorna `{ handled: false, transient: true }` para misses FUP. O listener tenta novamente em 10s/30s/60s/120s (4× MAX_RETRIES), mantendo doc `pending`. Só marca `error` após esgotar tentativas ou se a miss for permanente (payload sem telefone, sem body, etc.).

---

## 2026-06-21 [firestore, bid, fup, guard, payload-type]
**Rule:** O guard do BID em `processFirestoreMessage` deve checar o TIPO do payload antes de bloquear o fluxo FUP.
**Why:** A lógica original bloqueava qualquer mensagem quando havia `bid_disparos aguardando` do mesmo número, mesmo que o payload fosse de FUP. Um único BID histórico em `aguardando` cortava todas as confirmações FUP futuras daquele número.
**How to apply:** Só bloquear com `return { handled: false }` quando `extractRespostaInteresse(payload) != null || extractRespostaAceite(payload) != null`. Payloads FUP (`resposta_opcao`) não têm esses campos e devem cair no fluxo FUP normalmente.

---

## 2026-06-21 [radix-ui, select, scroll, wheel, mouse]
**Rule:** Radix UI `<Select>` bloqueia scroll nativo do mouse — corrigir no componente base, não em cada uso.
**Why:** O `SelectContent` tem `overflow-hidden` e usa botões virtuais ▲▼ em vez de scroll nativo. O `wheel` event nunca chega ao `SelectPrimitive.Viewport`. Afeta todos os Selects do app (16 arquivos).
**How to apply:** Em `src/components/ui/select.tsx`, adicionar `onWheel` no `SelectContent` que faz `querySelector('[data-radix-select-viewport]')` e incrementa `scrollTop += e.deltaY`. Um fix no componente base conserta todos os usos automaticamente.

---

## 2026-06-21 [react, performance, requestAnimationFrame, dispatchQueue]
**Rule:** Quando N fontes de eventos notificam o mesmo subscriber ao mesmo tempo, usar `requestAnimationFrame` coalescing — nunca `setState` por notificação.
**Why:** 57 disparos ativos × 1 notificação/seg = 57 re-renders/seg no `ActiveDispatchesOverlay`, causando lentidão visível em todos os cliques durante disparos em massa.
**How to apply:** `rafRef = useRef<number|null>(null)`. `scheduleRefresh`: se `rafRef.current != null`, return. Caso contrário, `rafRef.current = requestAnimationFrame(() => { rafRef.current = null; refresh(); })`. Cancela no cleanup do useEffect.

---

## 2026-06-19 [sqlite, tauri, plugin-sql, performance]
**Rule:** NUNCA usar `db.execute("BEGIN")` / `COMMIT` / `ROLLBACK` com `@tauri-apps/plugin-sql`. O plugin usa pool de conexões SQLx — cada `db.execute/select` pega uma conexão aleatória do pool, então BEGIN e COMMIT rodam em conexões diferentes. O BEGIN fica "órfão" com write lock aberto → "database is locked" (code 5) + "transaction within a transaction" (code 1) + lentidão em todos os cliques.
**Why:** Descoberto após regressão em v0.9.98: transação manual deixou o pool corrompido causando 3 sintomas distintos que pareciam problemas separados.
**How to apply:** Para atomicidade em batch: usar `INSERT OR REPLACE` (upsert) com multi-row VALUES em chunks (tarefas: 50×16col=800 binds; chapas: 80×12col=960 binds; limite SQLite=999). Para "nunca esvaziar tabela durante sync": usar upsert + delete cirúrgico só dos ids que sumiram. Referência padrão correto: `src/pages/AnaliseBase/modules/M_leo.ts:236`.

---

## 2026-06-20 [git, workflow, commits]
**Rule:** Commitar E pushar para o GitHub imediatamente após cada implementação aprovada — sem esperar o usuário pedir. Isso inclui alterações na aplicação E atualizações do Lead Protocol (.agents/).
**Why:** Usuário trabalha em múltiplos computadores; GitHub é a única fonte de verdade. Commit local sem push não protege o trabalho. Regra anterior (push só quando solicitado) foi revogada explicitamente.
**How to apply:** `git add <arquivos> && git commit && git push origin main` logo após qualquer alteração aprovada. Sempre `git fetch origin` e checar divergência antes de começar a implementar.

---

## 2026-06-20 [firestore, phone, sql]
**Rule:** Queries SQLite que fazem LIKE em telefone precisam normalizar `(`, `)`, `+` além de `-` e espaço.
**Why:** Números importados no formato `(11) 99999-9999` falhavam silenciosamente no LIKE — BID funcionava (telefones limpos no CSV), FUP não (telefones com parênteses vindos do dashboard).
**How to apply:** Template: `REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(col,'(',''),')',''),'-',''),' ',''),'+','') LIKE ?`

---

## 2026-06-20 [dispatch, umbler, bots]
**Rule:** Todo disparo de FUP para chapas deve usar `startUmblerBot`, nunca `sendUmblerFup`. `sendUmblerFup` (template) é reservado para notificações sem interação (sem-resposta, cancelamento de tarefa).
**Why:** ApproachingAlert usava template silenciosamente — chapa recebia mensagem estática, não iniciava fluxo de bot interativo.
**How to apply:** Ao adicionar qualquer novo ponto de disparo FUP, verificar que chama `startUmblerBot` com `botIdOverride` + `triggerNameOverride` e lógica D0/D1.

---

## 2026-06-17 [postgres, schema, discovery]
**Rule:** Antes de rodar qualquer query no banco de origem (Antigravity/Meu Chapa), sempre confirmar o schema. As tabelas NÃO estão em `public` — estão em `core_api`. Usar prefixo `core_api."NomeTabela"` em todas as queries.
**Why:** A primeira query com `"Profile"` sem schema retornou `ERROR: relation "Profile" does not exist`. O banco tem múltiplos schemas: `core_api`, `chapa_driver_api`, `finance_api`, `mc_ia`. `WorkHeader` existe em 3 deles.
**How to apply:** Sempre prefixar com `core_api.` ao construir queries para sync. Ex: `SELECT * FROM core_api."WorkHeader"`. Validar tabelas com `SELECT table_name FROM information_schema.tables WHERE table_schema = 'core_api'` antes de implementar qualquer comando Rust.

---

## 2026-06-17 [postgres, implementation, sequence]
**Rule:** Não iniciar implementação Rust/React do sync com banco de origem sem antes validar as 3 queries pendentes: (1) lista de tabelas em core_api, (2) valores de WorkStatus, (3) valores de Profile.
**Why:** O usuário interrompeu a implementação porque as queries ainda estavam com erros. Implementar com queries erradas gera retrabalho na camada Rust.
**How to apply:** Sequência obrigatória: validar queries no banco → confirmar mapeamento de status/perfis → só então adicionar dependências Cargo.toml e escrever comandos Rust.

---

## 2026-06-17 [jira, permissions, external-write]
**Rule:** Never close a pre-existing Jira ticket (not created in this session) without explicit user authorization.
**Why:** The auto-mode classifier blocks writes to external systems for tickets it didn't create. Silently retrying fails and wastes time. Asking the user ("posso fechar?") and waiting for "sim" is the correct path.
**How to apply:** Whenever `node scripts/jira.cjs done MCM-X` fails with a permissions/authorization error, show the command verbatim and ask "posso tentar fechar este ticket com autorização explícita?" before retrying.

---

## 2026-06-17 [umbler, api, payload]
**Rule:** Never add extra fields to Umbler Talk API payloads without explicit API error evidence they are required.
**Why:** Adding `model: 0` to a dispatch payload broke working dispatches in a previous session — field caused validation failure server-side.
**How to apply:** Trust existing payload shape in `sendUmblerFup` and `startUmblerBot`. Only add fields when an API error response explicitly names a missing field.

---

## 2026-06-17 [ux, responses, verbosity]
**Rule:** End every turn in 1–2 sentences max. Do not summarize what was just done.
**Why:** User reads diffs and terminal output directly and finds post-action summaries redundant.
**How to apply:** After tool calls, write only what changed and what's next. No bullet-point recap of completed steps.

---

## 2026-06-17 [firebase, security, keys]
**Rule:** Firebase Web SDK apiKey is public by design — safe to hardcode in desktop app. Firebase-admin service account private_key must NEVER be in the desktop app or git.
**Why:** Firebase Web SDK keys are scoped by Firestore rules + Anonymous Auth. The service account private_key was accidentally exposed in this session and had to be rotated in Firebase Console (IAM → Service Accounts).
**How to apply:** Config values in `firebase.ts` (apiKey, projectId, etc.) may be committed. Any file containing `private_key`, `client_secret`, or `JIRA_TOKEN` must be in `.gitignore`.

---

## 2026-06-17 [sqlite, migrations, backwards-compat]
**Rule:** SQLite schema changes must be additive only — ALTER TABLE ADD COLUMN in try/catch, never rename or remove.
**Why:** Installed instances run older DB versions. Any destructive migration breaks them silently on next launch.
**How to apply:** New columns → new `ALTER TABLE ADD COLUMN` in a migration block. Removing a column → mark it deprecated in a comment in `lib.rs` but leave it in the schema.

---

## 2026-06-17 [company-matching, carteira]
**Rule:** Never compare company names with raw string equality against `nome_fantasia`. Always use `companyMatches()`.
**Why:** Umbler dashboard names often differ from how they were imported (LTDA suffix, accent variations, spacing). `companyMatches()` in `src/lib/company.ts` handles all of this.
**How to apply:** Any feature that filters tasks or chapas by company must go through `companyMatches(empresa, carteira)`. When instructing users to add companies manually, tell them to use the exact name from the Meu Chapa dashboard column "Empresa".

---

## 2026-06-30 [build, updater, signing-key]
**Rule:** Never assume `tauri_update_key` (private updater signing key) is on the current machine. Check before promising a signed build.
**Why:** The key lives offline on a specific physical machine (referenced once as `C:\Users\W Design\task-flow-hub\tauri_update_key`), never committed (correctly gitignored). Two separate sessions assumed it would be present and only discovered otherwise mid-build, after already generating the .exe. Caused a release to go out unsigned.
**How to apply:** Before running `tauri signer sign`, verify the key file exists at the expected path first. If missing, ask the user where it lives or whether to publish unsigned (auto-update will safely fail verification, not install anything broken — but won't update existing installs either). Long-term: move the key to a password manager with a documented retrieval path instead of "whichever machine has it".

**Atualização 2026-08-19:** a chave APARECE no repo `mcm` (`mcm/tauri_update_key` + `.pub`, corretamente gitignored) — não está "em outra máquina" desta vez, só numa profundidade que uma busca rasa (`maxdepth 3` a partir de `$USERPROFILE`) não alcança (`Downloads/meuchapa/mcm/` já é 3 níveis, o arquivo é o 4º). Antes de perguntar "onde está a chave", buscar com profundidade generosa tanto em `$USERPROFILE` quanto direto na raiz do repo do projeto. (Senha da chave: perguntar ao usuário quando for assinar — não registrar aqui.)

---

## 2026-06-30 [build, vite, timing]
**Rule:** When making code changes during a long `tauri build` (Rust compile takes 10-25min), verify the compiled `dist/` actually contains the latest commit before assuming a rebuild picked it up.
**Why:** `vite build` runs early in the `tauri build` pipeline (~1min) and snapshots the working tree at that moment. Commits made *after* kicking off the build do NOT make it into that build's bundle, even though Rust keeps compiling for many more minutes afterward — easy to miss since there's no error, just stale content.
**How to apply:** After any build where edits landed mid-build, `grep` the compiled `dist/assets/*.js` for a string unique to the new change before trusting the output. If stale, rebuild (fast — Rust stays cached, only `vite build` + NSIS repack reruns).

---

## 2026-07-16 [migrations, cross-repo, shared-db, sqlx]
**Rule:** `mcm` (v1) e `mcm-v2` compartilham o MESMO banco físico (`fupmanager.db`, resolvido via pasta irmã), mas cada repo tem sua PRÓPRIA lista de migrations Rust, numeradas independentemente. NUNCA escolher um número de `version` para uma migration nova sem antes checar `grep "version: " src-tauri/src/lib.rs` no OUTRO repo.
**Why:** Colisão real encontrada (não hipotética): v1 tem `version: 15` = `activity_log` com colunas `descricao/chapa_nome/empresa/timestamp`; mcm-v2 tem `version: 16` = `activity_log` com colunas DIFERENTES `mensagem/created_at`. Mesmo nome de tabela, schemas incompatíveis. Com `CREATE TABLE IF NOT EXISTS`, quem rodar primeiro numa máquina "vence" — o outro app marca a migration como aplicada em `_sqlx_migrations` mas a tabela real não tem as colunas que seu código espera. Provável erro silencioso na feature de activity feed da MV2 se ela já rodou numa máquina com o v1 instalado.
**How to apply:** Antes de adicionar uma migration em qualquer um dos dois repos, rodar `grep "version: " src-tauri/src/lib.rs` NO OUTRO repo e escolher um número que não colida com nenhum dos dois (ex.: MCM-97 usou `version: 19` porque v1 estava em 15 e mcm-v2 já tinha ido até 18). Ainda não corrigido: reconciliar o `activity_log` que já colidiu, e definir uma regra permanente (faixas reservadas por repo, ou um único ponto de coordenação) — decisão pendente do usuário.

---

## 2026-08-19 [sqlite, tauri-plugin-sql, transactions, locking]
**Rule:** NUNCA envolver múltiplos `db.execute()` sequenciais num `BEGIN`/`COMMIT` manual via `@tauri-apps/plugin-sql`. Esse plugin usa um pool de conexões (`sqlx::Pool`) por baixo do `Database.execute()`/`select()` — não há garantia documentada (confirmado via docs.rs e o source em `tauri-apps/plugins-workspace`) de que chamadas sequenciais caem na MESMA conexão. Um `BEGIN IMMEDIATE` pode nem proteger o que vem depois (outra conexão do pool pode rodar o INSERT seguinte), e ainda assim segura um lock de escrita capaz de travar QUALQUER outra conexão do pool tentando ler/escrever ao mesmo tempo.
**Why:** Corrigi um bug real (MCM-151 — `DELETE`+`INSERT` sem transação deixava a tabela `chapas` momentaneamente vazia durante o resync) envolvendo tudo num `BEGIN IMMEDIATE`/`COMMIT` (v1.0.52) — pareceu certo, passou no `tsc`, mas causou um bug PIOR em produção: `database is locked` (code 5), travando inclusive o próprio sync do Metabase (v1.0.54/55). Troquei `PRAGMA journal_mode=WAL` primeiro (v1.0.55) — não resolveu, porque a causa não era contenção leitor-vs-escritor comum, era o pool de conexões em si.
**How to apply:** Pra reconciliar "resync completo preservando estado local" (o padrão comum aqui: trocar tudo de uma tabela por dado fresco de uma API externa, sem perder status editado localmente), usar `INSERT ... ON CONFLICT(id) DO UPDATE` (upsert) em vez de `DELETE`+`INSERT`. Upsert nunca cria um gap (a linha nunca deixa de existir), não precisa de transação nenhuma, e é o mesmo padrão que a Central (repo `central-hub`, Supabase/Postgres) já usa nos próprios syncs dela. Só fazer `DELETE` escopado (por chave estrangeira E pelos ids que sobreviveram no upsert) pra remover o que genuinamente saiu — nunca "apaga tudo primeiro".

## 2026-08-19 — rate-limit em raw.githubusercontent.com por verificação excessiva

Verificar `latest.json` via `curl raw.githubusercontent.com/.../latest.json`
repetidas vezes na mesma sessão (4 releases num único dia, cada uma checada
2x+) disparou rate-limit (HTTP 429) do CDN do GitHub pro IP da máquina —
isso derrubou o updater real do app pro usuário ("cannot fetch json from
the remote"), não porque o latest.json estava errado, mas porque o próprio
IP ficou bloqueado temporariamente.

Lição: verificar o `latest.json` **uma vez por release**, não em loop/retry.
Se precisar reconfirmar depois, usar `gh api repos/.../contents/latest.json`
(API autenticada do GitHub, não sofre esse limite) em vez de bater direto
no raw.githubusercontent.com de novo.

## 2026-10-05 — `npx tsc --noEmit` na raiz NÃO verifica nada neste repo

`tsconfig.json` da raiz tem `"files": []` + `references` — o comando passa
sempre, mesmo com erro de tipo real. Declarei "typecheck limpo" várias vezes
com isso (inclusive em fixes de produção). O check real é `npm run typecheck`
(`tsconfig.app.json`) e ele tem ~14 erros ANTIGOS em main/beta — então a
conta é: rodar antes/depois e olhar só o que é novo:
`npm run typecheck | grep "error TS" | sed -E 's/\([0-9]+,[0-9]+\)//' | sort > a.txt`
(no HEAD limpo e depois com a mudança) e `comm -13 antes.txt depois.txt`.
Também: `src/lib/firestoreQueue.test.ts` tem 5 falhas antigas (espera UPDATE sem
`confirmado_via`) — não confundir com regressão. E cherry-pick beta→main
quebra tipo fácil quando o tipo local difere (ex.: `ChapaRow` do
ApproachingAlert não tinha `idTarefa` na main) — sempre rodar o delta na main.

## 2026-10-05 — Build do Tauri: o harness mata o processo em 10 min e o PowerShell apaga a senha vazia

Build assinado do Tauri (~20-35 min aqui) rodado como "background" do harness
é encerrado no limite de 10 min; o processo pai morto no meio do link
derrubou o `link.exe` (`0xc0000142`, parece falha de toolchain mas não é) e
o `cargo` nativo às vezes sobrevive e conflita com o reinício ("Blocking
waiting for file lock"). Receita que funcionou:
- Lançar DESACOPLADO: `Start-Process "C:\Program Files\Git\usr\bin\bash.exe" -ArgumentList '-lc "<comando inteiro>"'`
  — o comando precisa ir ENTRE ASPAS dentro do argumento (sem aspas o bash
  recebe só `-c cd` e nada roda) e o shell tem que ser de login (`-l`),
  senão o filho não acha `bash`/`node`/`npx`. Redirecionar saída pra
  `tauri_build_*.log` e acompanhar por PowerShell (`Get-CimInstance
  Win32_Process`: o `ps` do git-bash não enxerga cargo/rustc).
- Chave de assinatura: `export TAURI_SIGNING_PRIVATE_KEY="$(cat tauri_update_key)"
  TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""` no GIT BASH. No PowerShell
  `$env:X = ""` apaga a variável → o assinador pede senha e trava (exe sai,
  .sig não). Se travar: matar os node.exe presos e rodar
  `npx tauri signer sign "<exe>"` no Git Bash.
- Não trocar de branch com o build rodando (o empacotamento ainda lê
  `tauri.conf.json`).

## 2026-10-07 — Rotina periódica nunca lê tabela inteira (nem filtra a lista inteira por item)

`Dashboard.load()` rodava a cada 30 s com `SELECT *` das tabelas inteiras + `.filter()` das listas inteiras por card: custo quadrático no histórico, imperceptível nas primeiras semanas e, depois, segundos de CPU na thread da interface (clique atrasa, ventoinha sobe). Regras: (1) toda leitura em loop/intervalo precisa de janela (data/status) feita no SQL; (2) casar linhas de N listas por chave = agrupar em `Map` uma vez, nunca `.filter()` dentro de `.map()`; (3) ordenar por data = calcular o timestamp uma vez, não `new Date()` no comparador; (4) `setState` com array novo a cada ciclo re-renderiza tudo quando o componente filho não é memoizado — comparar conteúdo antes de aplicar; (5) comando Tauri síncrono roda na thread da janela — I/O periódico vai com `#[tauri::command(async)]`. Pra provar que uma janela de dados não muda o resultado: teste diferencial com SQLite real (`createRequire(import.meta.url)("node:sqlite")` funciona no vitest) comparando carga antiga × nova, e uma mutação (encolher a janela) pra ver o teste falhar. Teste que contém o algoritmo antigo (lento de propósito) precisa de timeout explícito — o padrão do vitest é 5 s.

## 2026-10-07 — Travamento de tela: meça com o perfil, audite TODOS os loops e desconfie de contexto/timer/evento em massa

A 1ª correção do "clica e congela" (só o `Dashboard.load`) melhorou e não resolveu: eu tinha achado UMA causa e parado. Regras que ficam:
(1) **Reproduza antes de consertar.** Máquina de dev vazia não reproduz; `scripts/perf-bench/` roda o app real no Chromium com banco sintético e mede tarefas longas + `new Profiler()` (JS Self-Profiling). Com isso cada hipótese vira número em minutos.
(2) **Audite todos os `setInterval`/efeitos periódicos de uma vez** (`grep setInterval`), não só o que apareceu primeiro: eram 5 loops lendo o histórico inteiro (notificações, "esquecer confirmação" — ligado por padrão —, FUP agendado, Dashboard, sync da Central). Pergunta fixa: "isso lê tabela inteira / filtra lista inteira por item / faz uma consulta por item?"
(3) **Contexto React: valor estável e separado por frequência de mudança.** `value={{ ... }}` novo a cada render + estado que muda toda hora (pilha de desfazer, Set de "não lidas" recriado a cada 40 s) re-renderiza TODO consumidor — com 300 cards pesados são segundos. Separe o que muda raro do que muda sempre, `useMemo` no valor, e `setState(new Set(...))` periódico só se o conteúdo mudou.
(4) **Lista de componentes pesados:** `React.memo` só vale com props estáveis (array `cardsOrder` novo a cada load anulava tudo; callback inline idem); reaproveite o objeto de cada item por assinatura; nunca um timer por item todos alinhados (jitter); e **não monte o que está fora da tela** (`LazyTaskCard`) — 300 cards = 93 mil nós de DOM.
(5) **Evento de "recarregar" em rajada precisa de single-flight** (`criarExecutorAgrupado`) e quem produz o evento em laço manda UM no fim — um `fup:refresh` por chapa virava uma recarga completa por chapa.
(6) **Radix `CollapsibleContent` sempre monta e mede o layout** (`getBoundingClientRect` num layout effect, o `Presence` com função como filho força o mount) mesmo fechado: 3 por card × 300 = ~900 reflows forçados. `ui/collapsible.tsx` agora só monta aberto.
(7) **Teste que passa com o caminho lento não prova o rápido:** o regex de `dataSP` perdeu as barras invertidas ao ser gravado por script e o atalho nunca casava — o teste de equivalência passou porque o caminho completo dá o mesmo resultado. Só o perfil mostrou. Teste de atalho precisa de espião (`datetime.dataSP.atalho.test.ts`). Dica: escrever código com `\\d` via heredoc/`node -e` é perigoso; use a ferramenta de edição de arquivo.
(8) **Dado sintético tem que ter os campos reais preenchidos.** Com `data_contato` nulo o loop de "confirmação esquecida" parecia leve; preenchido, reabriu 743 chapas de uma vez e escancarou a rajada de recargas. E criar no banco sintético as colunas que o app cria sozinho em tempo de execução (`ALTER TABLE ... try/catch`), senão o clique de confirmar falha em silêncio.
(9) **Sempre mutação:** encolher a janela / trocar o limite / remover o atalho e ver o teste falhar. Duas vezes o teste diferencial "passava" sem cobrir a borda (faixa de 6 minutos entre -0,5 h e -0,4 h) — por isso as tarefas coladas nos limites.

## 2026-10-14 — Resposta lida de chat precisa estar ancorada no disparo que ela responde (e no chapa certo)

(1) **Ler "a última fala do contato" sem olhar a hora** é confirmar com a resposta de OUTRA conversa: o chat do chapa é um só pra todas as tarefas, BIDs e FUPs. Toda resposta lida direto do chat vale só dentro da janela [disparo que ela responde, próximo disparo no mesmo chat) — `respostaDoPrefup`. (2) **Achar o alvo por telefone é ambíguo** quando a pessoa tem mais de uma tarefa: o poll sabe QUAL chapa está lendo, então passa o id (`chapaId`) em vez de deixar a busca escolher "o mais recente". (3) **Linhas gravadas no mesmo `now` empatam em ORDER BY data**: o FUP em massa grava resumo + uma linha por chapa com o mesmo timestamp, e o resumo (sem o flag) ganhava o empate — prefira a linha do próprio chapa e desempate por `rowid DESC`. Sintoma enganoso: "a mensagem sai pro PréFUP mesmo com só FUP marcado" era classificação errada da origem, não o gatilho. (4) **Varredura periódica de "pendentes" precisa de limite de idade** (tarefas de ontem em diante): pendente de semanas atrás ficava sendo consultado pra sempre e qualquer "sim" novo no chat podia confirmá-lo. (5) **"Selecionar todos" vale sobre o conjunto; quem fatia em levas é o disparo** — limitar a lista/seleção ao tamanho da leva escondia candidatos e quebrava a expectativa; o disparo em levas precisa devolver COMO terminou (preenchida/cancelada) pra quem encadeia outra etapa (Captação) não seguir adiante. (6) **Teste vermelho antigo que ninguém olha é regressão escondida**: 5 testes de `firestoreQueue` estavam desatualizados havia meses; ao mexer na função, atualizei e ampliei — e o teste de integração com SQLite real (poll → confirmação → mensagem) foi o que provou os dois relatos.

## 2026-10-28 — "Desfazer sozinho" por tempo é perigoso; marcar a fase é melhor que apagar o estado

(1) **Um processo periódico que reverte estado por idade vira bug de relógio**: a "reabertura de confirmação esquecida" (6 h) fazia todo chapa confirmado de manhã voltar a pendente à noite — o analista viu isso como "resetou tudo". Se a intenção é "reforçar quem confirmou cedo", guarde a FASE (flag com data) e deixe quem dispara decidir; não mexa no status. (2) **Estado derivado que só vale junto de outro precisa de gatilho no banco, não de disciplina nos callers**: as flags só fazem sentido com `status_contato='confirmado'`; o `TRIGGER trg_chapas_limpa_fases` limpa as duas quando o status sai de confirmado, então nenhum dos ~10 caminhos que mudam o status (manual, bot, notificação, Central, remoção) precisa lembrar. (3) **Coluna nova num banco compartilhado entre branches/apps: criar em tempo de execução, idempotente** (`PRAGMA table_info` + `ALTER TABLE ADD COLUMN` + backfill só na 1ª criação), com fallback pro UPDATE antigo se a coluna não existir — sem depender de numeração de migration. O módulo que o `db.ts` importa tem que ser sem imports (senão db → fases → prefup → db vira ciclo). (4) **"Sim" solto não é resposta ao reforço**: só conta se existe um FUP (não-PréFUP) disparado DEPOIS da confirmação do PréFUP; e uma resposta lida do chat de PréFUP (origem "prefup") nunca deve procurar reforço. (5) **Ao mudar o formato de um UPDATE, o grep pelos testes que comparam a string do SQL** (`firestoreQueue.test.ts` tinha 2) — apareceram só na suíte completa, não nos arquivos novos. (6) **Gravação por UPSERT com lista explícita de colunas preserva colunas novas** (`ON CONFLICT DO UPDATE SET a=..., b=...`); conferir isso antes de temer que o sync apague flags — e `INSERT OR REPLACE` seria o inverso (zera o que não está na lista).

## 2026-10-28 — "Novo" exige memória; automático que envia mensagem exige trava de última hora

(1) **Detectar "apareceu" não funciona se o sync apaga quem some**: quem sai e volta parece novo. Guarde o histórico numa tabela que o sync não toca e **semeie com o estado atual no primeiro uso** — sem o semeio, a atualização trata todo mundo como novo e dispara uma enxurrada. (2) **Identidade de chapa tem três formas** (CPF, nome, CPF resolvido localmente depois): defina a regra de "mesmo chapa" explicitamente e teste os cruzamentos (com CPF volta sem CPF, sem CPF volta com CPF, homônimo com CPF diferente). (3) **Tarefa que chega pela primeira vez traz todos os chapas: isso é importação, não "novo"** — o requisito "tarefa já conhecida" evita o disparo em massa na 1ª carga. (4) **Envio automático a pessoas reais precisa de rede de segurança em camadas**: desligado por padrão, contagem cancelável, conferência de última hora ao fim da contagem (`aindaVale`: o analista pode ter confirmado/removido nesse meio tempo), limite por sync, e **filtro da carteira** — o sync traz a tarefa de TODO mundo, então sem filtro cada analista dispararia pelas tarefas dos outros. Erro ao ler a carteira/conferência = não envia. (5) **Reutilize o caminho de envio existente** (`startChapaJob`) em vez de um novo: herda escolha PréFUP/FUP pela janela, `fup_log`, canal, Central e o painel de cancelar. (6) **Testes que passam de primeira não provam nada**: as mutações (não gravar histórico, ignorar "tarefa conhecida", trocar a regra de CPF, pular o `aindaVale`, não filtrar por pendente) mostraram que cada regra tem teste que a derruba. (7) **Tipo inferido de um `.map` com objetos de formatos diferentes vira união estreita** e gera erro de TS ao acessar campo comum — tipar o bloco novo como `Record<string, unknown>` em vez de aumentar os 5 erros preexistentes do arquivo. (8) **Ferramenta**: script Node de edição com template literals aninhados dentro de heredoc quebra fácil; pra trechos com crases/`${}` use a ferramenta Edit.

## 2026-10-28 — Alarme bom tem dois relógios, uma escada e um "por quê"

(1) **Separe o relógio do SILÊNCIO (o que decide) do relógio da TAREFA (o que encurta e dá urgência)**: "faltam 60 min" não diz nada sobre a chapa; "FUP há 31 min sem resposta" diz. O usuário pediu exatamente isso (25 min no FUP, 1 h no PréFUP) — a pergunta de design certa era "o que dispara a remoção", e não "quando o popup aparece". (2) **Rotina não é alarme**: "enviar PréFUP" pra todas as chapas de amanhã apareceria o dia inteiro; urgência tem que ser função da distância da tarefa, senão o analista aprende a ignorar o painel. (3) **Quem acabou de escrever nunca é "sem resposta"** e quem sobra em tarefa completa não gera alarme — as exceções que protegem de falso alarme valem mais que o limite certo. (4) **Recomendação sem motivo não ensina**: cada ação carrega os porquês em português simples, e o painel explica a escada na 1ª vez ("Como o alarme decide?" mostrando os prazos configurados). (5) **Componente global lê o banco, não a tela**: o popup antigo só existia dentro do Dashboard e só via hoje; o PréFUP vale pra amanhã e o analista fica em outras páginas — alarme precisa de dado próprio (consulta com carteira) e de montagem no layout. (6) **Som/notificação testáveis**: motor puro (`novosAlarmes`) + hook com relógio falso; a regra "1ª leitura é silenciosa" e "só toca ao ENTRAR numa ação" tem teste e mutação — é o que evita o alarme que toca toda hora. (7) **Olhar dado real muda o desenho**: na bancada a tarefa com remoção recomendada aparecia depois de outra só com "contatar"; ordenar por gravidade antes do horário. (8) **Tipos genéricos no motor** (`<C extends EntradaChapa, T>`) deixam a tela carregar campos extras (id da conversa) sem cast; e **script Node com template literal e `\n` dentro de heredoc quebra o arquivo** (a quebra de linha virou literal) — pra texto com escapes use a ferramenta Edit.

## 2026-10-28 — Release da main: o que repetir

(1) O build do Tauri leva ~12 min: lance-o solto (`( npx tauri build > log 2>&1; echo "EXIT $?" >> log ) &` dentro de um `run_in_background`) e espere num laço limitado até aparecer a linha `EXIT` — o wrapper termina logo e o build segue. (2) A falha "no private key" no fim é esperada; confira que o `MCM_<versão>_x64-setup.exe` existe e assine com `tauri signer sign -f tauri_update_key -p ""`. Ignore o `MCM Beta_*` antigo na mesma pasta. (3) Ordem que funciona: bump (tauri.conf + Ajuda) → push da main → `gh release create vX --target main` com `.exe` e `.sig` → `latest.json` (versão, notas, pub_date, assinatura, URL) → push → verificar `raw.githubusercontent` 200 e asset 302. O push da main publica TAMBÉM tudo que estava local: o `latest.json` só vira "oficial" no último push. (4) Script de conferência com `/tmp` no Git Bash: o `node` não enxerga o mesmo caminho — leia por pipe (`curl | node`).

## 2026-11-16 — Campo novo do Metabase: ler por nome, preservar quando a fonte não traz, e uma peça só pra todas as telas

(1) **Ler o card por NOME de coluna** (como o `pick` já fazia) é o que torna seguro o Metabase acrescentar colunas no fim — nenhuma posição fixa. (2) **`INSERT OR REPLACE` apaga o que não está na lista de colunas**: campo novo precisa entrar no INSERT, e fonte que não traz a coluna (CSV antigo, Central) tem que preservar o valor gravado — distinga "coluna ausente" (preserva) de "coluna presente e vazia" (limpa). (3) **Coluna criada em tempo de execução precisa existir ANTES de qualquer tela que a selecione**: garanta na abertura do banco, não só no sync, senão o BID quebra num banco recém-atualizado. (4) **Uma peça só (`TarefaInfo`) em todas as visualizações** mantém a mesma cara e a mesma regra: só o item que pede atenção tem cor; o resto é neutro e curto, com o completo no hover (hierarquia, proximidade, divulgação progressiva). (5) **Cabeçalho colorido pede variante própria** (texto claro) — verificar no app, não só no código. (6) **Ao incluir campo nas exportações, olhe quem some**: o XLSX do Dashboard só gerava linhas por chapa, então a tarefa sem chapa (a em oferta!) não saía; passou a sair numa linha. (7) **Verifique em largura de desktop**: o painel de 790 px escondia a coluna da empresa do Panorama (preexistente) e enganava a avaliação do selo. (8) **Teste de truncagem: conte os caracteres** (limite 24 = 23 + reticências) — dois testes meus falharam por contar errado.

## 2026-11-16 — Revisão visual: cor + forma + texto, e teste de componente pega o que o typecheck não pega

(1) **Estado crítico precisa de um sinal além da cor**: padrão (listras) na barra, ícone de forma diferente (triângulo x relógio) e o estado em texto no tooltip/`aria-label` — barato e testável. (2) **O teste de renderização achou um `ReferenceError`** (variável usada antes do `useState` que a declara): o typecheck não vê ordem de declaração dentro de função; todo componente alterado ganha pelo menos um teste de render. (3) **jsdom ignora `repeating-linear-gradient` em `style`**: use classe do Tailwind (`[background-image:...]`) e teste a classe. (4) **Ação principal única por card**: a cor de destaque fica só com a ação que importa; as demais ficam neutras em repouso (e coloridas quando há estado: contagem, envio). (5) **Esconder controle secundário** (setas) com `group-hover` + `focus-within`: continua alcançável por teclado; ainda assim é uma aposta — confirmar com os analistas. (6) **Coluna com piso + rolagem horizontal** é melhor que coluna que some: informação principal (empresa) nunca desaparece em tela estreita. (7) **11 px é o piso**; trocar `10px`→`11px` por sed é seguro, mas confira os blocos densos (Timeline) no app.

## 2026-11-16 — Release v1.0.76: a conferência do `git log` logo depois do commit pode enganar

(1) Num comando lançado em background, `git log` de OUTRO shell pode rodar antes do commit existir — confira `git status`/`git log` de novo antes de concluir que o commit falhou (aqui o bump estava lá). (2) Não troque de branch com o `tauri build` rodando: o vite lê os arquivos do disco. (3) O ciclo continua: bump → push → release com `.exe`+`.sig` → `latest.json` → push → verificar 200/302.

## 2026-11-16 — Coluna nova do Metabase "não aparece": veja o que o EXPORT entrega, não o que a consulta devolve

(1) O MCM lê `/api/card/{id}/query/json` (export); conferir o card pelo endpoint `/query` ou pela tela mostra colunas que o export pode omitir (colunas escondidas/ausentes nas configurações de visualização). Quando a informação some, o primeiro passo é um **diagnóstico dentro do app** do que chegou — sem ele, é chute. (2) Casar nome de coluna sem caixa/acento/espaço/`_` e aceitar prefixo de origem custa pouco e elimina uma classe de falhas silenciosas. (3) Falha silenciosa por "fonte sem a coluna preserva o valor" é segura pro dado, mas esconde o problema: sempre registre o motivo em algum lugar visível. (4) Escapes de regex dentro de template literal de script de edição se perdem (`\.` virou `.`): cheque o arquivo gerado e prefira a ferramenta Edit pra linhas com regex.

## 2026-11-16 — Release de correção: o ciclo continua o mesmo

(1) Bump → push → `gh release create` com `.exe` + `.sig` → `latest.json` → push → verificar 200/302. (2) Um release de diagnóstico vale a pena quando o problema só se vê no ambiente do usuário: o app passa a mostrar a evidência (colunas recebidas) em vez de eu adivinhar.

## 2026-11-25 — Antes de mexer, `git fetch`: outra sessão pode ter feito a mesma feature

Comecei o dia com 2 commits locais da seção "Em análise" e o GitHub já tinha uma versão diferente da MESMA feature lançada (v1.0.78). Deu pra alinhar sem perda porque os commits ficaram em branches de backup — antes de `reset --hard`, sempre crie `backup/...`. Regra: fetch/pull no começo de TODA sessão (já era regra), e se local e origin divergirem, compare as duas versões antes de integrar.

## 2026-11-25 — Agrupar itens na tela: não funda o dado, funda a apresentação

(1) Mantenha as listas cruas (alarmes, exportações, notificações) por tarefa e agrupe só o que vai pra tela — o raio de impacto fica em poucas funções. (2) O que cada linha filha grava no banco (FUP, log, chat link, evento da Central) precisa carregar o id da tarefa DE ORIGEM; na hora do disparo em massa a tarefa "dona" do card é só a líder. (3) Ações por tarefa (validação, subir no Meu Chapa) viram um loop sobre os membros, e o desfazer restaura o estado anterior de CADA um. (4) Card sintético novo a cada recarga de 30 s derruba o memo de centenas de cards: cache por conjunto de membros devolve o mesmo objeto. (5) Botão dentro de botão é HTML inválido: onde o cabeçalho inteiro é um botão (BID), o selo é só texto e a ação "Desfazer" vai no corpo. (6) Teste de atribuição só vale se falhar sem a correção: confira com `git stash` do arquivo.

## 2026-11-25 — "O botão sumiu depois de X" pode ser "ele nunca existiu onde eu estou"

O "Busca Chapa" só existia numa aba do card; o analista trocou de aba pra disparar e achou que sumiu. Quando um controle é ação da tarefa (e não da aba), ele não deve depender da aba. E uma ação que só tem efeito visível numa aba precisa levar o usuário pra lá (aqui: importar → ir pra "Disponíveis").

## 2026-11-26 — "Está tudo verde": o problema é a falta de uma segunda cor, não o botão

O pedido veio como "botão de resetar", mas o que o analista precisava era enxergar DUAS fases (PréFUP x FUP). Reset de verdade (voltar a pendente) tinha sido tirado antes por derrubar o fill rate; o desenho que serviu foi separar confirmação (conta) de fase (cor), com a mudança automática na janela do FUP e o botão só pra antecipar. Quando o pedido vier como "um botão pra X", pergunte o que o usuário quer VER depois do clique. Regras de cor num ponto só (`computeTaskState`) fazem Cards, Panorama e Timeline mudarem juntos — e o teste exaustivo de severidades pegou o nível novo antes de eu esquecer um `switch`.

## 2026-12-02 [carteira, metabase, sync]
**Rule:** Sync que espelha um sistema precisa saber (a) o que é dele e (b) tirar o que sumiu — sem apagar o que é manual; grave a origem da linha desde o começo.
**Why:** `grupo = COALESCE(excluded.grupo, ...)` + lista fixa G1–G5 deixou empresas presas numa carteira que deixou de existir; sem coluna de origem não há como distinguir cadastro manual de sync antigo.
**How to apply:** sync com limpeza: nunca limpar com retorno vazio ou card sem as colunas; limpar o campo em vez de apagar a linha; guardar o valor antigo; ler colunas do export pelo nome exato (regex "empresa" casa `empresa_ativa`/`empresa_id`); lista de categorias vem do dado, não do código.

## 2026-12-02 [testes, datas]
**Rule:** Teste que grava marca com validade não pode usar data fixa no passado como "agora".
**Why:** `faseFup.test.ts` passou no dia em que foi escrito e quebrou 3 dias depois.
**How to apply:** use `Date.now()` ou `vi.setSystemTime` quando a regra compara com o relógio real.

## 2026-12-08 [status, dados-reais]
**Rule:** Antes de filtrar por um valor de domínio (status, tipo, carteira), confira no banco que ele existe.
**Why:** a seção "Em análise" foi implementada duas vezes (duas sessões), testada com dado inventado, publicada e nunca apareceu: "Em Análise" não é um status do sistema.
**How to apply:** consulte a tabela de domínio (ex.: `core_api.WorkStatus`) ou o export do card; teste com os valores reais; teste visual com dado sintético não prova que o filtro casa com o dado real.

## 2026-12-08 [sync, carteira]
**Rule:** Sync automático precisa rodar com o app aberto e mostrar quando falha.
**Why:** carteira só atualizava na abertura de segunda-feira, e o erro do modo silencioso não aparecia em lugar nenhum.
**How to apply:** temporizador no layout (não numa tela), um por vez, escreve só o que mudou, registra a última falha visível na tela do assunto.

## 2026-12-08 [fup, disparo automático]
**Rule:** Todo disparo automático passa por `carregarEmpresasVisiveis()` — o mesmo recorte de empresas que o analista vê.
**Why:** o FUP agendado não olhava nem a carteira, e o de chapa novo ignorava empresas ocultas e o filtro da tela.
**How to apply:** ao criar um envio sem clique, use o helper; se o Dashboard ganhar outro filtro de EMPRESA, ele entra no helper.

## 2026-12-09 [metabase, coluna nova]
**Rule:** Coluna nova no card 517 só chega ao MCM se também entrar no fim de `visualization_settings.table.columns` dos cards 1290 e 1289 (PUT), e se confere pelo export `/query/json`.
**Why:** o export só traz as colunas habilitadas na lista; o 1290/1289 têm lista explícita (a 517 sozinha não basta, como já tinha acontecido com Remessa/Tipo).
**How to apply:** antes de editar, copie 517/1290/1289; acrescente a coluna no FIM do SELECT; habilite o item nos dois cards; rode o export e leia só os nomes das colunas.

## 2026-12-09 [ui, estados, botões]
**Rule:** Botão de ação nunca fica só "desabilitado" quando o estado intermediário ainda precisa de ação — ofereça a ação certa do estado (aqui: "Confirmar FUP" para quem confirmou só o PréFUP).
**Why:** a v1.0.78 criou o estado "Aguardando FUP" mas só tratou a exibição; o botão de confirmar seguiu travado em "confirmado = fim", e o analista ficou sem como registrar uma confirmação por telefone.
**How to apply:** ao criar um estado novo, liste as ações possíveis em CADA tela onde a linha aparece (card, painel de detalhe, menu "…", alarme) e centralize a regra numa função pura testada (`podeConfirmarFupNaMao`).

## 2026-12-09 [updater, abertura]
**Rule:** Oferta de atualização na abertura espera o boot (`mcm:startup-done`), não empilha com outro diálogo e nunca reinicia com disparo em andamento.
**Why:** diálogo do Radix aberto atrás da tela de boot trava os cliques da página; reiniciar no meio de um FUP em massa/BID interrompe o envio.
**How to apply:** use `useAtualizacaoAoAbrir` (injeção de dependências p/ teste); falha de rede é silenciosa; quem está na versão anterior só recebe o aviso depois de instalar uma versão que já tem o código.

## 2026-12-10 [metabase, vagas extras]
**Rule:** Antes de ligar um campo a um conceito do negócio, confira se ele tem valor nas tarefas de HOJE e compare com um exemplo que o usuário reconhece.
**Why:** escolhi `PlannedExtraQty` pelo nome; ele quase nunca é preenchido. As linhas extras reais são `WorkersQty` acima do solicitado — o selo saiu vazio na v1.0.83.
**How to apply:** ao achar o campo, rode a contagem do dia (quantas tarefas têm valor) e mostre 2–3 tarefas de exemplo ao usuário antes de editar o card.

## 2026-12-10 [central, supabase, auditoria]
**Rule:** Gatilho de histórico em tabela que recebe sync periódico precisa ignorar UPDATE sem mudança real, e o sync não deve regravar linha idêntica.
**Why:** upsert a cada 5 min tocando ~10 mil linhas só para trocar `synced_at` gerou 124 GB de histórico em 5 semanas e deixou a Central lenta/cara.
**How to apply:** compare `to_jsonb(OLD)` e `to_jsonb(NEW)` sem as colunas de controle (`synced_at`, `raw`); tabelas que são cópia de outro sistema não precisam de histórico; limpezas grandes rodam em job pg_cron (a query pelo Lovable cai em 504) numa transação só.

## 2026-12-11 [umbler, falha silenciosa]
**Rule:** Polling "melhor esforço" que engole erro precisa de um teste de vida contra a API real quando o recurso "não aparece".
**Why:** o pontinho de mensagem nova (MCM-159) ficou meses apagado: a Umbler passou a recusar `ChatOrderBy=LastMessageAt` (400) e o `if (!res.ok) break` devolvia lista vazia sem aviso.
**How to apply:** quando o usuário diz que um sinal automático nunca aparece, reproduza a chamada exata com o token real (só leitura) antes de mexer na tela.

## 2026-12-11 [fup automático, datas]
**Rule:** Regra de disparo automático diz o DIA (hoje em São Paulo), não só "ainda não começou".
**Why:** o FUP de chapa novo pegava aceites de amanhã, que são do PréFUP/FUP normal.
**How to apply:** use `dataSP(data_tarefa) === dataSP(agora)` e teste com relógio fixo (incluindo 22h com tarefa de madrugada).

**Rule:** `totalUnread` da Umbler NÃO quer dizer "o contato escreveu": conta também mensagem do Bot, Member e External.
**Why:** o pontinho de mensagem nova acendia quando o FUP/bot mandava algo (11/12/2026).
**How to apply:** para "mensagem nova do contato", exija `lastMessage.source === "Contact"` além do `totalUnread > 0`.

**Rule:** Sync que aplica uma pergunta do Metabase numa tabela local não faz um UPDATE por linha: lê a tabela uma vez, casa em memória e grava em lotes só o que mudou.
**Why:** o volume da pergunta não é garantido. Um bloqueio em massa levou o card 1558 de centenas para 53 mil linhas e travou a abertura do app por mais de 10 min (16/12/2026).
**How to apply:** teste com o pior volume plausível e conte as gravações. Ver `bloqueiosDoDia.ts`.

**Rule:** Telefone só identifica um chapa quando falta o CPF. Telefone igual com CPF diferente é outra conta.
**Why:** contas antigas bloqueadas dividem telefone com a conta atual do chapa e o marcariam como bloqueado.
**How to apply:** case por CPF primeiro; caia para o telefone só se um dos lados não tiver CPF.

## 2026-12-26 — Confirmação enviada a outro sistema precisa levar o desfazer junto
Enviar só o "confirmou" deixa o outro lado com uma confirmação que o analista já desfez. Mandar o estado atual depois de cada gravação (inclusive no revert) resolve com um caminho só (`avisarCentral`). E "na mão" conta como FUP: o `confirmado_via` local pode continuar 'prefup', a fase se decide pelas flags.

## 2026-12-26 — Sync que vai para segundo plano não pode apagar antes de gravar
O cadastro apagava a tabela e depois inseria 32 mil linhas. Com a tela aberta, o BID ficaria vazio.
**How to apply:** gravar numa tabela à parte e trocar no fim; resposta vazia mantém a base anterior.
