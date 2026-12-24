# Web Delivery

Demonstração: https://gutoseitz.github.io/web-delivery/ (painel do dono em [/painel](https://gutoseitz.github.io/web-delivery/painel))

Sistema de pedidos online para qualquer estabelecimento. O cardápio de exemplo é de uma hamburgueria.

**Loja (cliente):** cadastro, cardápio, personalização do produto, carrinho, cupom, entrega ou retirada e acompanhamento do pedido.

**Painel (dono), em `/painel`:** pedidos por etapa (novos, em produção, saiu ou pronto), preços e disponibilidade, cupons, dados da loja e abertura/fechamento.

## Rodar

Precisa do Node 22 ou mais novo.

```
cd web
npm install
npm run dev
```

Abre em http://localhost:5610. Também há `npm test`, `npm run lint` e `npm run build`.

## Adaptar para outra loja

- Nome, textos, frete e prazos: em Painel > Loja, ou nos valores iniciais de `web/src/config/loja.ts`.
- Categorias, produtos, adicionais e cupons iniciais: `web/src/config/cardapio.ts`.
- Fotos: campo `FOTOS` em `cardapio.ts` e `fotoCapa` em `loja.ts`. As de exemplo são do Unsplash (uso livre) e carregam direto do site deles; troque pelas fotos reais antes de publicar.
- Avisos de demonstração: `DEMONSTRACAO` em `loja.ts`.
- Cores e fontes: bloco `@theme` de `web/src/index.css`.

## Situação atual

Só o front-end está pronto. **Não use com clientes reais ainda:**

- Os dados ficam no `localStorage`, então loja e painel só conversam dentro do mesmo navegador.
- O painel abre sem senha.
- O pagamento é combinado na entrega; não há cobrança online.

Próxima etapa: API em Node com banco de dados, login do dono e recálculo de preços e cupons no servidor. O front-end acessa os dados só por `web/src/store/loja.ts`, que é o ponto a ligar na API.

## Tecnologias

React, TypeScript, Tailwind CSS, Vite, React Router e Zustand.
