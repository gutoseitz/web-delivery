# Web Delivery

Demonstração: https://gutoseitz.github.io/web-delivery/ (acesso do dono pelo botão **Dono da loja**, ou em [/painel](https://gutoseitz.github.io/web-delivery/painel))

Versão completa, com API e banco: https://web-delivery-mygi.onrender.com/ (o primeiro acesso pode levar cerca de um minuto, porque o servidor gratuito desliga sem uso)

Sistema de pedidos online para qualquer estabelecimento. O cardápio de exemplo é de uma hamburgueria.

Um sistema só, com módulos que cada loja liga ou desliga em Painel > Loja:

- **Site (delivery):** cadastro, cardápio, personalização do produto, cupom, entrega ou retirada e acompanhamento do pedido.
- **Consumo no local:** mesas, venda no balcão, conta com desconto e taxa de serviço, pagamento dividido, histórico das contas fechadas, abertura e fechamento de caixa e relatório de vendas.

Quem trabalha na loja entra em `/painel`, cada um com seu acesso:

| | Garçom | Caixa | Dono |
|---|---|---|---|
| Lançar pedidos, trocar de mesa, servir | sim | sim | sim |
| Mudar etapa dos pedidos, cancelar, receber, caixa, histórico de contas | | sim | sim |
| Cardápio, cupons, vendas, equipe, mesas, loja | | | sim |

A demonstração sem servidor tem só a parte de delivery.

## Rodar

Precisa do Node 24 ou mais novo.

**Só a demonstração**, com dados no navegador:

```
cd web
npm install
npm run dev
```

Abre em http://localhost:5610.

**Com a API**, em dois terminais:

```
cd api
npm install
cp .env.example .env
npm run dev
```

```
cd web
npm run dev:api
```

Abre em http://localhost:5611. O e-mail e a senha do dono estão em `api/.env`. Sem `DATABASE_URL`, a API usa um PostgreSQL embutido e grava em `api/.dados`.

Testes: `npm test` em `api` e em `web`.

## Como está organizado

- `web`: loja e painel. `src/store` tem duas versões dos dados: `local` (demonstração) e `remota` (API).
- `api`: servidor Express com PostgreSQL. As tabelas ficam em `migracoes` e são criadas quando a API sobe.
- `comum`: tipos, preços, cupons e etapas, usados pelos dois lados. O servidor recalcula tudo e não confia nos valores enviados pela tela.

## Publicar com a API

O `render.yaml` publica site e API juntos no Render, com o banco no Neon. No painel do Render, preencha:

- `DATABASE_URL`: endereço do banco.
- `DONO_EMAIL` e `DONO_SENHA`: conta do dono, criada na primeira vez que a API sobe. Para trocar a senha depois, rode `npm run dono` em `api` com as três variáveis definidas.

Para vender de verdade, tire `VITE_LOJA_DE_TESTE` do `render.yaml`: é ela que mostra o aviso de demonstração.

## Impressão

A comanda e a conta saem em formato de bobina, pela impressão do navegador. Em Pedidos, a opção de imprimir pedidos novos sozinho vale só para o aparelho em que foi ligada.

Para não abrir a janela de impressão a cada pedido, defina a impressora térmica como padrão no Windows e abra o painel por um atalho do Chrome com `--kiosk-printing`.

## Adaptar para outra loja

- Nome, textos, capa, frete, prazos, produtos, cupons e opções dos produtos (ponto da carne, molhos, acompanhamentos): pelo painel.
- Categorias, adicionais e cardápio inicial: `comum/cardapio.ts` e `comum/loja.ts`.
- Cores e fontes: bloco `@theme` de `web/src/index.css`.

As fotos de exemplo são do Unsplash (uso livre) e carregam direto do site deles; troque pelas fotos reais.

## O que falta

- Nota fiscal (NFC-e): as contas daqui são controle interno e não substituem o documento fiscal.
- Controle de estoque.
- Pagamento online: hoje é combinado na entrega ou na retirada.
- Recuperação de senha por e-mail.
- Envio de fotos pelo painel: por enquanto, é o endereço de uma imagem na internet.

## Tecnologias

React, TypeScript, Tailwind CSS, Vite, Zustand, Node.js, Express e PostgreSQL.
