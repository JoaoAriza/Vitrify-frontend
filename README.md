# Vitrify — Frontend

Interface do Vitrify, um dashboard pessoal de prospecção que roda **só em localhost**.
API e especificação completa (HANDOFF.md):
[Vitrify-backend](https://github.com/JoaoAriza/Vitrify-backend).

## Stack

React 19 · TypeScript · Vite 8 · React Router · TanStack Query · axios ·
CSS Modules + variáveis CSS · Vitest + Testing Library.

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
| `/clientes` | lista com busca (nome, cidade, telefone), filtro por status e paginação |
| `/clientes/novo`, `/clientes/:id` | cadastro: telefone com checagem ao vivo (celular/fixo), idioma e fuso automáticos, serviços, horário, tema com paletas por categoria e aviso de contraste (WCAG AA), foto opcional |
| `/clientes/:id/vitrines` | gerar os 3 modelos, prévias lado a lado (desktop/celular), versões anteriores, abrir em nova aba, PNG e ZIP; no modelo preferido, o vídeo (status com atualização automática, player, baixar `envio.mp4`, tentar de novo) |
| `/configuracoes` | troca de senha |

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
