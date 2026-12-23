# Vitrify — Frontend

Interface do Vitrify, um dashboard pessoal de prospecção que roda **só em localhost**.
API e especificação completa (HANDOFF.md):
[Vitrify-backend](https://github.com/JoaoAriza/Vitrify-backend).

## Stack

React 19 · TypeScript · Vite 8 · React Router · TanStack Query · axios · Recharts (só na tela de
relatórios, carregada sob demanda) · CSS Modules + variáveis CSS · Vitest + Testing Library.

## Pré-requisitos

- Node 22+
- Backend rodando em `127.0.0.1:8081` (ver o repositório do backend)
- gitleaks (o hook de pre-commit exige): `winget install Gitleaks.Gitleaks`

## Primeira vez

```powershell
npm install
git config core.hooksPath .githooks      # pre-commit: gitleaks + bloqueio de .env
```

## Rodando

```powershell
npm run dev     # http://127.0.0.1:5174
```

Entre com o `ADMIN_EMAIL` / `ADMIN_PASSWORD` do `.env` do backend e troque a senha em
**Configurações** (o topo mostra um aviso até a troca).

## Telas

| Rota | O que tem |
|---|---|
| `/` | painel: status do backend, **Vídeos a enviar** (quem aceitou a amostra; "Enviar vídeo" baixa o envio.mp4 e abre a conversa — desabilitado com o motivo se o vídeo não está pronto) e uso do Google no mês (X / 1.000 grátis, limite local, custo estimado; avisa se falta a chave ou se o limite foi atingido), com as linhas dos detalhes do lugar e da verificação na web |
| `/buscas` | buscar estabelecimentos: cobertura (uma busca, até 60, ou a cidade inteira em grade), país, estado (opcional), cidade, bairro (só na busca simples), tipo (lista curada ou texto livre) e filtros; "Buscar" abre a aba nova no próprio clique e manda para os resultados. Na cidade inteira, "Estimar requisições" mostra a grade (área, células, mínimo, máximo sem dividir, quanto sobra no mês, custo além da faixa grátis) com o teto editável, e só "Confirmar e buscar (até N requisições)" cria a busca; mudar a cidade invalida a estimativa; buscas anteriores (requisições usadas / teto) |
| `/buscas/:id` | resultados (polling de 2 s até concluir; na cidade inteira, barra de progresso "Grade: X de Y células · Z divididas · R de N requisições do teto" e o aviso de onde parou): badge Sem site / Só rede social / Site fora do ar / Tem site (com a contagem dos fora do ar no topo), selo e contagem de "Sem horário no Google", telefone e tipo, coluna Website com o endereço do site como no Maps (abre em aba nova; "—" sem site) e o site e os perfis que a verificação na web achou ("na web", ou "Confira" com "É dele" / "Não é"; andamento, "Verificar na web" e o motivo quando está desligada ou sem chave), nota, avaliações, link do Maps, score; aviso de quantos resultados de outra cidade ficaram de fora e de quais cidades (com a lista vazia, sugere buscar pelo nome que o Google usa: "Turim" → "Torino"); filtros e ordenação sem gastar requisição; "Já contatado em 12/11", "Já importado", "Visto em…"; importar (abre o cadastro pré-preenchido), importar em lote (mostra os recusados e o motivo), descartar/restaurar; rodapé "Dados: Google Maps" |
| `/fila` | Fila do dia: gerar / iniciar o dia / pausar / completar; o item liberado em destaque (mensagem + PNG + "Abrir WhatsApp", e a frase de benefícios com "Copiar frase de benefícios" para mandar depois da imagem; no primeiro contato só texto, só a mensagem; no com vídeo, o vídeo no lugar do PNG, "Vídeo sendo gerado…" até ficar pronto, e o envio só libera com ele; para quem tem o site fora do ar, ou a ficha do Google sem horário, só a mensagem própria, com o aviso e o link da ficha para conferir); quem espera, com a janela de cada um no meu horário, para subir/descer, pular, substituir ou enviar agora; enviados, pulados (voltar para a fila) e "revisar" (adiados 3 vezes, fixar hoje); alerta do freio de qualidade; botão para ativar notificações |
| `/respostas` | quem recebeu o primeiro contato e ainda pode responder, do mais recente ao mais antigo: um clique registra "Respondeu", "Sem interesse", "Recebe muitas ofertas" ou "Faz com IA", e "Outra resposta…" tem os demais (amostra aceita, já tem site, preço, sem tempo, não é o dono, bloqueou — que vai para "não contatar" — e WhatsApp não disponível); busca por nome, telefone, cidade ou país (acha também os "sem resposta", escondidos por padrão); "Data da resposta" vale para todos os cliques, para registrar atrasados no dia certo; a linha registrada fica no lugar com "Desfazer", e ao lado ficam as das últimas 24 h; alerta do freio de qualidade |
| `/clientes` | lista com busca (nome, cidade, telefone), filtro por status e paginação |
| `/clientes/novo`, `/clientes/:id` | cadastro: telefone com checagem ao vivo (celular/fixo), idioma e fuso automáticos, site e redes com "Buscar site e redes na web", dados legais opcionais (rodapé e aviso de privacidade da vitrine), serviços/cardápio com a composição de cada item (o que inclui, um por linha) e vários preços separados por "|"; "colar lista" lê a tabela ou o cardápio que o cliente mandou (preço no fim da linha, marcadores e "Inclui:" viram composição), mostra como vai ficar e pode trocar a lista inteira, horário, comodidades por grupo conforme o tipo de negócio da categoria (vindas da aba "Sobre" do Google na importação; trocar a categoria troca a lista e avisa o que sai ao salvar; "Buscar no Google" para quem veio do Maps e ficou sem) e a nota do Google com "mostrar na vitrine", "O que dizem os clientes" (até 6 depoimentos digitados — texto, quem escreveu e nota de 1 a 5 —, com a autorização de quem escreveu; nunca copiados do Google), tema com paletas por categoria e aviso de contraste (WCAG AA), foto opcional, fotos e vídeos da vitrine (caixas "Fundo do topo", "Galeria de fotos" e "Vídeos na galeria", que valem ao salvar; na edição, envio do fundo — foto ou vídeo — e da galeria com miniaturas, contagem 8 fotos / 3 vídeos, remover e progresso do envio e da conversão do vídeo) |
| `/clientes/:id/vitrines` | gerar os 3 modelos, prévias lado a lado (desktop/celular), versões anteriores, abrir em nova aba, PNG e ZIP; **Gerar vídeo** no modelo que você escolher (um por versão; dá para trocar), com o status atualizando sozinho, player (toca o `envio.mp4`; o master não fica guardado), baixar `envio.mp4` e tentar de novo; vídeo apagado pela limpeza (cliente saiu do funil) mostra quando e deixa gerar de novo |
| `/clientes/:id/contato` | primeiro contato: texto no idioma do cliente, amostra (PNG do celular; some no primeiro contato só texto; no com vídeo, o vídeo, ou o aviso de que aparece quando ficar pronto), contador do dia e motivos de bloqueio (inclusive janela fechada, intervalo e limite por hora); "Enviar agora" fixa o cliente na Fila do dia e abre o item (mesma trava; desfazer em 10 s); "Fixar na fila de hoje" para quando a janela ainda não abriu; depois dele, "Abrir conversa" com texto pronto opcional; depois da imagem e do vídeo, "Copiar frase de benefícios" (os motivos para ter o site, em mensagem à parte); depois do aceite, o painel do vídeo ("Enviar vídeo", fora do limite); depois da resposta, o painel **Proposta** (os 5 níveis com a faixa de preço do país e o sugerido pela categoria, criação e mensalidade editáveis, prévia no idioma do cliente e "Enviar proposta", fora do limite); histórico de envios; botão "Não contatar" |
| `/clientes/:id/historico` | situação no funil e quando vira "sem resposta"; "Cliente respondeu" e nota; registrar resultado (amostra aceita / fechou com nível, valor, mensalidade, moeda e modelo, começando pela última proposta / recusou com motivo e opção de "não contatar"); timeline com tudo, do cadastro ao resultado (envios desfeitos riscados, "automático" marcado) |
| `/relatorios` | filtros numa linha (período com atalhos, país, cidade, categoria, modelo, busca — guardados na URL) que valem para tudo; KPIs; funil; aceite por modelo/país/cidade/categoria e resposta por tipo de mensagem (texto + imagem × só texto × texto + vídeo); primeiros contatos × aceites por semana ou mês; motivos de recusa; quando abordar (resposta por dia e hora); Fila do dia por dia (enviados, pulados, adiados, freio); uso do Google por mês × cota grátis; export CSV de cadastros, envios e resultados. Cada cartão tem a versão em tabela |
| `/configuracoes` | remetente e limites (primeiros contatos por dia, até 50; intervalo mínimo; primeiros contatos por hora, 0 = sem limite; dias até "sem resposta"; primeiro contato com imagem, só texto ou com vídeo), troca de senha, limites de consulta por mês (busca, Geocoding e detalhes do Google; verificação na web — 0 desliga —, até os tetos do `.env` do backend), Fila do dia (janela do cliente e minha disponibilidade com dias e faixas, meu fuso, horário de geração, diversificação, freio — bloqueios sempre contam; recusas só com o percentual acima de 0), preços por nível e por país (mínimo e máximo da criação e da mensalidade; um botão calcula os níveis 2 a 5 pelo nível 1), templates de mensagem por idioma e finalidade — primeiro contato com imagem, só texto, com vídeo, do site fora do ar e da ficha sem horário, vídeo, benefícios após a imagem e após o vídeo, proposta (botões de variável e prévia ao vivo), lista de não contatar |

**Contador no topo**: em qualquer tela, "Enviados hoje 7/20 · próximo em 2:13" (ou "liberado:
Padaria X", "envios pausados", "fila às 07:00"), com link para a fila. A consulta roda a cada
15 s; quando um item novo é liberado, sai uma notificação do navegador (se permitida).

**Abrir WhatsApp / Enviar agora**, na ordem: copia o PNG para a área de transferência, abre uma
aba em branco (ainda dentro do clique, senão o navegador bloqueia o pop-up), o backend revalida
a trava e registra o envio, e só então a aba vai para o WhatsApp Web, já na conversa (sem a
página intermediária do `wa.me`) — se o backend recusar, a aba é fechada e o motivo aparece.
No primeiro contato só texto não há PNG para copiar. No com vídeo também não: no lugar da cópia, o
`envio.mp4` é baixado (o navegador não copia vídeo para a área de transferência), e no WhatsApp
Web envio o texto e anexo o vídeo (clipe › Fotos e vídeos); "Baixar o vídeo de novo" fica no aviso.
Se a cópia falhar (sem permissão de clipboard), a tela manda usar "Baixar PNG"; se o pop-up for
bloqueado, o envio continua valendo e aparece o link "Abrir o WhatsApp".

O Vite faz proxy de `/api`, `/preview` e `/actuator` para o backend, então tudo roda na mesma
origem (cookie de sessão + CSRF, sem CORS). Se o backend estiver em outra porta, crie um `.env`
neste repositório com `BACKEND_URL=http://127.0.0.1:PORTA`.

## Scripts

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento em `127.0.0.1:5174` |
| `npm test` | testes (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | checagem de tipos + build de produção |

Os testes de ponta a ponta (Playwright, a jornada completa no navegador) ficam no `..\vitrify-qa`:
ele sobe este frontend na porta 5175 (`npm run dev -- --port 5175`, com `BACKEND_URL` apontando
para o backend de teste) sem encostar no ambiente de desenvolvimento.
