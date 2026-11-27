# 🍔 Cantina App

**Seu intervalo, mais prático.**

Sistema web full-stack para digitalização e gerenciamento de cantinas escolares e universitárias. Permite que clientes consultem o cardápio, realizem pedidos e agendem a retirada, enquanto a administração gerencia produtos, estoque, pagamentos e o andamento dos pedidos em uma interface própria.

O projeto tem como objetivo reduzir filas, organizar a demanda nos intervalos e tornar a experiência de compra mais prática.

![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![.NET 10](https://img.shields.io/badge/.NET%2010-512BD4?style=flat-square&logo=dotnet&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)
![Status](https://img.shields.io/badge/Status-Desenvolvimento%20e%20testes-E7A23B?style=flat-square)

## Sumário

- [Funcionalidades](#funcionalidades)
- [Tecnologias](#tecnologias)
- [Arquitetura](#arquitetura)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Como executar localmente](#como-executar-localmente)
- [Acesso de demonstração](#acesso-de-demonstração)
- [Regras de negócio](#regras-de-negócio)
- [API](#api)
- [Segurança](#segurança)
- [Testes](#testes)
- [PWA e publicação](#pwa-e-publicação)
- [Evolução do projeto](#evolução-do-projeto)
- [Limitações e próximos passos](#limitações-e-próximos-passos)

## Funcionalidades

### Área do cliente

- Cadastro, login, logout e gerenciamento de sessão.
- Cardápio digital com pesquisa, categorias e produtos em destaque.
- Carrinho com controle de quantidades e cálculo do total.
- Agendamento de retirada por data e horário disponível.
- Escolha da forma de pagamento: Pix, dinheiro ou cartão, conforme configuração da cantina.
- Histórico individual de pedidos e acompanhamento do andamento em tempo real, com atualização periódica como alternativa à conexão SSE.
- Cancelamento de pedidos antes do início do preparo.
- Notificações dentro do aplicativo e código exclusivo de retirada para novos pedidos.
- Interface responsiva, com navegação adaptada a dispositivos móveis.

### Área administrativa

- Dashboard com indicadores de pedidos, valores e produtos vendidos.
- Consulta e gerenciamento de pedidos, com filtros e alteração de status.
- Cadastro e edição de produtos, preços, imagens por URL, categorias e destaques.
- Controle de estoque, disponibilidade, baixa na compra e reposição no cancelamento.
- Configuração de dias e horários de funcionamento e capacidade por horário de retirada.
- Habilitação de formas de pagamento, confirmação manual de recebimentos e estornos.
- Validação do código de retirada antes da entrega.
- Controle de acesso por perfil de usuário, aplicado também no servidor.

> **Nota:** os pagamentos são registrados e confirmados manualmente. Não há integração com bancos, gateways de pagamento ou estornos automáticos.

## Tecnologias

| Camada | Tecnologias | Responsabilidade |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite | Interface, componentes, tipagem e compilação |
| Navegação | React Router | Rotas e páginas da aplicação |
| Estilização | CSS, Lucide React | Identidade visual, responsividade e ícones |
| Backend | C#, .NET 10, ASP.NET Core Minimal APIs | API HTTP, autenticação e regras de negócio |
| Persistência | Entity Framework Core, Npgsql, PostgreSQL | Acesso e armazenamento de dados |
| Comunicação | HTTP, JSON, Server-Sent Events (SSE) | Integração entre interface e servidor e atualizações em tempo real |
| Segurança | Cookies de sessão, autorização por perfil, hash de senhas | Autenticação e proteção de operações restritas |
| Infraestrutura | Docker, Docker Compose, Caddy | Empacotamento, serviços e HTTPS em produção |
| Testes | Node.js 22 | Testes automatizados da API |
| Mobile (atualização V10) | Web App Manifest, ícones PWA | Instalação do aplicativo pelo navegador |

## Arquitetura

```mermaid
flowchart TD
    U[Cliente ou administrador] --> F[Frontend React + TypeScript]
    F -->|HTTP / JSON| A[API ASP.NET Core]
    A -->|Entity Framework Core / Npgsql| B[(PostgreSQL)]
    A -->|SSE: atualizações| F
```

Em desenvolvimento, o Vite disponibiliza o frontend na porta `5173` e encaminha as chamadas de API para o backend na porta `5080`. Em produção, a SPA compilada e a API podem ser servidas pelo ASP.NET Core no mesmo domínio, com HTTPS através do proxy Caddy na configuração Docker fornecida.

O servidor é responsável por validar permissões, preços, estoque, capacidade de retirada e transições de status. O navegador não é a fonte de verdade para essas regras.

## Estrutura do projeto

```text
cantina-app/
├── backend/
│   ├── Data/                 # Contexto do banco e dados iniciais
│   ├── Models/               # Entidades do domínio
│   ├── Cantina.Api.csproj    # Projeto .NET e dependências
│   └── Program.cs            # Configuração da API e endpoints
├── src/
│   ├── components/           # Componentes reutilizáveis
│   ├── context/              # Estados compartilhados (sessão, carrinho etc.)
│   ├── data/                 # Dados auxiliares da interface
│   ├── pages/                # Telas do cliente e da administração
│   ├── services/             # Comunicação com a API
│   ├── types/                # Tipos TypeScript
│   ├── utils/                # Funções auxiliares
│   ├── App.tsx               # Rotas e estrutura da aplicação
│   ├── main.tsx              # Inicialização do React
│   └── index.css             # Estilos globais
├── public/                   # Manifesto e ícones (se aplicada a atualização PWA)
├── deploy/
│   ├── Caddyfile             # Proxy e HTTPS
│   └── PUBLICACAO.md         # Guia de publicação
├── tests/
│   └── smoke.mjs             # Testes automatizados
├── Dockerfile
├── compose.yaml
├── .env.example
├── package.json
├── vite.config.ts
└── README.md
```

## Como executar localmente

Instruções para Windows, PowerShell e VS Code. Execute os comandos a partir da pasta raiz do projeto, salvo indicação em contrário.

### 1. Pré-requisitos

- [Node.js 22 LTS](https://nodejs.org/) — preferencialmente a revisão 22.x mais recente.
- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0) — instale o SDK, não apenas o Runtime.
- [PostgreSQL](https://www.postgresql.org/download/) e, opcionalmente, pgAdmin 4.
- [Git](https://git-scm.com/) — para clonar o repositório.
- [Visual Studio Code](https://code.visualstudio.com/) — editor recomendado.

Docker não é necessário para a execução local descrita abaixo.

### 2. Obter o código

No GitHub, use **Code → Download ZIP** e extraia o arquivo, ou copie a URL HTTPS em **Code** e execute:

```powershell
git clone URL_DO_REPOSITORIO
```

Abra a pasta do projeto (a que contém `package.json`) no VS Code.

**Se estiver atualizando uma versão anterior:** encerre os servidores com `Ctrl+C`, guarde uma cópia da aplicação e faça backup de `cantina_db` pelo pgAdmin, preferencialmente no formato Custom. Não execute versões diferentes sobre o mesmo banco simultaneamente.

### 3. Preparar o PostgreSQL

Na primeira instalação, abra o pgAdmin, conecte-se ao servidor local e crie um banco chamado `cantina_db` (Databases → Create → Database). Se preferir, execute o SQL abaixo conectado a outro banco, como `postgres`:

```sql
CREATE DATABASE cantina_db;
```

A aplicação prepara as tabelas e os dados iniciais na primeira execução. Em uma atualização, reutilize o banco existente após realizar o backup; não o exclua.

### 4. Configurar e iniciar o backend

No primeiro terminal:

```powershell
cd backend
$env:ASPNETCORE_ENVIRONMENT = "Development"
dotnet user-secrets set "ConnectionStrings:Cantina" "Host=localhost;Port=5432;Database=cantina_db;Username=postgres;Password=SUA_SENHA_DO_POSTGRES"
```

Substitua `SUA_SENHA_DO_POSTGRES` pela senha definida na instalação do PostgreSQL. O `user-secrets` armazena configurações locais fora do repositório. Ele não é um cofre criptografado para produção.

Para criar o administrador inicial **em um ambiente exclusivamente de demonstração**, configure as credenciais da seção seguinte antes de iniciar o backend:

```powershell
dotnet user-secrets set "Admin:Email" "admin@cantina.local"
dotnet user-secrets set "Admin:Password" "012345678901"
```

Depois execute:

```powershell
dotnet restore
dotnet build
dotnet run --urls http://localhost:5080
```

Teste a conexão: <http://localhost:5080/api/health>. Na V9, a rota identifica a versão do backend e informa o estado da conexão com o banco.

Se a conta administrativa já existir, a configuração de inicialização não deve ser tratada como mecanismo de redefinição de senha. Utilize a senha existente. Depois de confirmar a criação da conta de demonstração, é possível remover a senha de inicialização dos segredos locais com `dotnet user-secrets remove "Admin:Password"`.

### 5. Configurar e iniciar o frontend

Mantenha o primeiro terminal aberto. Em um segundo terminal, na raiz:

```powershell
npm install
npm run build
npm run dev
```

Acesse **<http://localhost:5173>** (ou o endereço indicado pelo Vite).

`npm run build` verifica os tipos e gera a pasta `dist/`. Se ocorrer o erro `TS2882` nas importações CSS, confira se existe `src/vite-env.d.ts` com o seguinte conteúdo:

```ts
/// <reference types="vite/client" />
```

Não prossiga com a publicação se a compilação apresentar erros. Se necessário, use `Ctrl+Shift+R` para atualizar a página sem cache.

| Serviço | Endereço local |
| --- | --- |
| Frontend | <http://localhost:5173> |
| Login | <http://localhost:5173/login> |
| Painel administrativo | <http://localhost:5173/admin> |
| Health check | <http://localhost:5080/api/health> |
| API de produtos | <http://localhost:5080/api/products> |

## Acesso de demonstração

Para fins de avaliação acadêmica e testes locais, utilize o administrador configurado no passo anterior:

| Campo | Credencial de teste |
| --- | --- |
| E-mail | `admin@cantina.local` |
| Senha | `012345678901` |
| Perfil | Administrador |

Acesse a tela de login normalmente. O sistema identifica o perfil da conta e direciona o administrador para sua área restrita. Para testar a experiência de cliente, crie uma conta pela tela de cadastro: cadastros públicos não concedem privilégios administrativos.

> **Atenção:** essas credenciais são públicas, previsíveis e destinadas exclusivamente a uma base fictícia de demonstração. Não são uma conta universal criada automaticamente em todo ambiente. Nunca as utilize em produção ou em uma instância pública com acesso administrativo. Configure uma senha forte e exclusiva antes de expor a aplicação na internet; não versione senhas reais, arquivos `.env` ou strings de conexão.

## Regras de negócio

### Ciclo de vida do pedido

```mermaid
stateDiagram-v2
    [*] --> Recebido
    Recebido --> Em_preparo
    Em_preparo --> Pronto
    Pronto --> Entregue
    Recebido --> Cancelado
    Em_preparo --> Cancelado
    Pronto --> Cancelado
    Entregue --> [*]
    Cancelado --> [*]
```

| Status | Identificação visual | Cancelamento pelo cliente |
| --- | --- | --- |
| Recebido | Azul | Permitido |
| Em preparo | Amarelo | Bloqueado |
| Pronto | Verde | Bloqueado |
| Entregue | Cinza | Bloqueado |
| Cancelado | Vermelho | Bloqueado |

O administrador pode cancelar pedidos antes da entrega, conforme as regras do servidor. O cancelamento libera a vaga de retirada e repõe estoque conforme as regras implementadas. As transições inválidas são rejeitadas pela API.

### Estoque e agendamento

- O backend calcula os valores usando os preços do banco, verifica a disponibilidade e impede compras acima do estoque disponível.
- A administração configura dias de funcionamento, abertura, encerramento exclusivo, intervalo de 5 a 120 minutos e capacidade de 1 a 500 pedidos por horário. Não são aceitos períodos que cruzam a meia-noite.
- Padrão inicial: segunda a sexta, das 20h30 às 20h55, intervalos de 5 minutos e 10 pedidos por horário.
- O servidor utiliza `America/Sao_Paulo`, disponibilizando horários futuros para o dia atual e os seis dias seguintes.
- A capacidade é calculada por horário exato. Reservas concorrentes são serializadas por lock transacional no PostgreSQL.
- Pausar novos pedidos ou alterar a agenda não cancela nem desloca reservas existentes; revise-as antes de alterar configurações.

### Pagamentos e retirada

| Status financeiro | Significado |
| --- | --- |
| `Pending` | Aguardando confirmação manual |
| `Paid` | Pagamento confirmado pela administração |
| `Cancelled` | Pedido não pago cancelado |
| `RefundPending` | Estorno pendente após cancelamento de pedido pago |
| `Refunded` | Devolução confirmada manualmente |

É necessário manter pelo menos uma forma de pagamento habilitada. Confirme pagamentos ou estornos apenas depois de realizar a operação financeira fora do sistema.

Novos pedidos recebem um código aleatório de oito caracteres hexadecimais, único no banco. O cliente encontra o código em **Meus pedidos**. Para confirmar a entrega, a administração deve marcar o pedido como pronto, confirmar o pagamento e informar o código apresentado pelo cliente. Na V9, o código não é retornado na consulta administrativa; o servidor verifica sua validade.

Pedidos antigos (anteriores à V8) preservam seu fluxo original e não são considerados retroativamente pagos nem recebem códigos fictícios.

## API

Principais endpoints documentados (lista não exaustiva):

| Método | Endpoint | Finalidade / acesso |
| --- | --- | --- |
| GET | `/api/health` | Diagnóstico da API |
| GET | `/api/products` | Consulta de produtos |
| GET | `/api/pickup` | Agenda e formas de pagamento públicas |
| POST | `/api/orders` | Criação de pedido autenticado |
| GET | `/api/orders/events` | Atualizações autenticadas por SSE |
| PATCH | `/api/orders/{id}/cancel` | Cancelamento de pedido pelo próprio cliente |
| GET | `/api/admin/settings` | Consulta de configurações — administrador |
| PUT | `/api/admin/settings` | Alteração de configurações — administrador |
| PATCH | `/api/admin/orders/{id}/payment` | Confirmação de pagamento ou estorno — administrador |
| PATCH | `/api/admin/orders/{id}/status` | Alteração do andamento — administrador |

A criação de novos pedidos exige `pickupDate` no formato `yyyy-MM-dd` e `pickupTime` no formato `HH:mm`. A entrega de pedidos com código exige `pickupCode` e pagamento confirmado. Operações de escrita e rotas privadas devem respeitar a autenticação, autorização e os cabeçalhos exigidos pela API.

## Segurança

A V9 reforça as proteções do sistema:

- Autenticação com hash de senha, cookies de sessão `HttpOnly`, `SameSite` e `Secure` em produção, além de revalidação da conta e de suas permissões no servidor.
- Controle de acesso por perfil, isolamento do histórico entre clientes e proteção dos códigos de retirada.
- Proteção contra requisições indevidas: cabeçalho customizado nas mutações e validação da origem em produção, quando enviada; sem CORS aberto.
- HTTPS e host oficial obrigatórios em produção, chaves de proteção de dados persistentes, cabeçalhos de segurança e Content Security Policy (CSP).
- Limites de tamanho de corpo, tentativas de login, criação de pedidos e conexões SSE por conta.
- Erros 500 com identificador de atendimento, respostas JSON 404 para rotas inexistentes da API e tratamento de falhas de renderização e sessão na interface.
- Foco visível e respeito à preferência por redução de animações.

A aplicação deve ser revisada antes de um uso comercial real. O modo `Development` é reservado ao ambiente local. A presença dessas proteções não constitui garantia de segurança absoluta.

## Testes

### Verificação automatizada básica

Com o backend V9 em execução e Node.js 22 instalado, abra um terminal na raiz:

```powershell
node tests/smoke.mjs
```

Verifica versão, produtos, agenda, bloqueio de acesso anônimo, exigência do cabeçalho CSRF e resposta 404 real. Não altera pedidos ou produtos.

Para testar uma instância HTTPS autorizada:

```powershell
$env:CANTINA_URL = "https://SEU_DOMINIO"
node tests/smoke.mjs
```

### Teste de integração com escrita

> Execute **somente em um banco separado e descartável**, nunca na base real. O teste cria duas contas, três pedidos e consome uma unidade de um produto entregue.

Crie o banco `cantina_test` pelo pgAdmin, encerre a API normal e configure as variáveis temporárias em um terminal dentro de `backend/`:

```powershell
$env:ASPNETCORE_ENVIRONMENT = "Development"
$env:ConnectionStrings__Cantina = "Host=localhost;Port=5432;Database=cantina_test;Username=postgres;Password=SUA_SENHA_DO_POSTGRES"
$env:Admin__Email = "admin@cantina.local"
$env:Admin__Password = "012345678901"
dotnet run --urls http://localhost:5080
```

Confirme que está utilizando o banco de teste, configure horários futuros com vagas e garanta que exista um produto com pelo menos três unidades. Em outro terminal, na raiz:

```powershell
$env:CANTINA_URL = "http://localhost:5080"
$env:CANTINA_ADMIN_EMAIL = "admin@cantina.local"
$env:CANTINA_ADMIN_PASSWORD = "012345678901"
node tests/smoke.mjs --test-db
Remove-Item Env:CANTINA_ADMIN_PASSWORD
```

As credenciais acima são apenas para a base descartável. Se utilizar outra senha de teste, ajuste as duas variáveis correspondentes. Encerre a API e feche os terminais com as variáveis temporárias ao terminar. Reinicie o backend normal em um terminal novo. Em caso de falha, revise os dados antes de reutilizar a base de teste.

O teste cobre isolamento entre clientes, papel de cadastro, bloqueio administrativo, estoque e idempotência, cancelamento, pagamento, validação de código e estorno. Não substitui testes de concorrência, SSE no navegador ou testes visuais.

### Checklist de testes manuais

Utilize duas sessões de navegador, uma como cliente e outra como administrador.

- [ ] Cadastrar cliente, realizar login e logout, validar acesso administrativo bloqueado para clientes.
- [ ] Cadastrar e editar produtos, conferir preços, disponibilidade e imagens no cardápio.
- [ ] Configurar capacidade de uma reserva por horário e verificar bloqueio de horários lotados, inclusive em tentativas simultâneas.
- [ ] Realizar um pedido e conferir a baixa no estoque.
- [ ] Cancelar antes do preparo e confirmar a reposição de estoque e liberação da vaga.
- [ ] Verificar bloqueio de cancelamento pelo cliente após início do preparo.
- [ ] Confirmar pagamento, iniciar preparo e verificar cores e atualização de status nas duas sessões.
- [ ] Marcar como pronto; testar código incorreto e depois código correto para entrega.
- [ ] Cancelar um pedido pago e confirmar estorno manual; testar também pedido não pago.
- [ ] Pausar novos pedidos, desabilitar uma forma de pagamento e conferir o checkout.
- [ ] Reiniciar a API e conferir persistência, histórico antigo e dashboard.
- [ ] Conferir a interface no computador e no celular.

## PWA e publicação

### Aplicativo instalável (atualização V10)

Quando a atualização PWA estiver aplicada, a aplicação inclui manifesto web e ícones personalizados. Pode ser instalada pelo navegador em dispositivos compatíveis, sem necessidade de distribuição pela Play Store ou App Store.

Em um endereço HTTPS, abra o site pelo Chrome no Android e selecione **Instalar aplicativo** ou **Adicionar à tela inicial**. No iPhone, utilize Safari → Compartilhar → Adicionar à Tela de Início. Para desenvolvimento no computador, `localhost` é uma exceção ao requisito de HTTPS.

A PWA básica continua dependendo de conexão com o backend. Não oferece funcionamento offline nem notificações push com o aplicativo fechado.

### Publicação em produção

A configuração da V9 inclui Docker, Docker Compose, PostgreSQL e proxy Caddy. Consulte o guia [deploy/PUBLICACAO.md](deploy/PUBLICACAO.md) para configurar servidor, domínio, DNS, HTTPS e variáveis de ambiente.

Nenhum serviço de hospedagem é provisionado automaticamente. Antes de publicar, valide as dependências, a compilação, a configuração de segurança, a restauração de backups e as regras de privacidade. Não utilize a senha pública de demonstração em uma instância exposta à internet.

### Atualização de banco e backups

A atualização SQL do esquema original V7 para V8 é aditiva e idempotente: cria `CantinaSettings` e novas colunas e índices em `Orders`, preservando os dados. Para reverter integralmente uma atualização, restaure o backup compatível do banco e da aplicação. Evite executar versões diferentes simultaneamente.

## Evolução do projeto

| Versão | Entrega |
| --- | --- |
| V1 | Estrutura inicial do frontend |
| V2 | Refinamento visual, carrinho e persistência local |
| V3 | API ASP.NET Core e PostgreSQL |
| V4 | Cadastro, login e perfis de acesso |
| V5 | Dashboard e gerenciamento administrativo de pedidos |
| V6 | Identidade visual, catálogo e estoque |
| V7 | Acompanhamento em tempo real e cancelamento pelo cliente |
| V8 | Agenda, capacidade, pagamentos manuais e código de retirada |
| V9 | Segurança, testes e preparação para publicação |
| V10 (atualização opcional) | Manifesto e ícones para instalação como PWA |

## Limitações e próximos passos

- Integração com serviços de pagamento e geração de QR Code Pix.
- Recuperação de senha, verificação de e-mail e autenticação administrativa em dois fatores.
- Hospedagem permanente e monitoramento operacional.
- Notificações push, experiência offline e eventual distribuição como aplicativo nativo.
- Ampliação da cobertura de testes, incluindo concorrência, interface e segurança.

A execução local foi validada pelo responsável pelo projeto. Os testes automatizados incluídos devem ser executados no ambiente de destino; este README não certifica resultados de uma suíte completa, auditoria de segurança ou publicação em produção.

---

**Cantina App** — Projeto de desenvolvimento full-stack voltado à gestão de cantinas e à aplicação prática de engenharia de software, arquitetura web, persistência de dados e segurança.
