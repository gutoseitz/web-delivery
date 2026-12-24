-- Consumo no local: equipe com papéis, mesas, contas, caixa e movimentos.
alter table usuarios drop constraint usuarios_papel_check;
alter table usuarios add constraint usuarios_papel_check check (papel in ('cliente', 'dono', 'caixa', 'garcom'));
alter table usuarios add column ativo boolean not null default true;
create unique index equipe_email on usuarios (email) where papel <> 'cliente';

create table mesas (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ordem integer generated always as identity
);
insert into mesas (nome) select 'Mesa ' || n from generate_series(1, 8) n order by n;

create table comandas (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('mesa', 'balcao')),
  mesa_id uuid references mesas (id) on delete set null,
  nome text not null,
  status text not null default 'aberta' check (status in ('aberta', 'fechada', 'cancelada')),
  desconto integer not null default 0 check (desconto >= 0),
  taxa_percentual integer not null default 0 check (taxa_percentual between 0 and 100),
  aberta_por text not null,
  aberta_em timestamptz not null default now(),
  fechada_em timestamptz,
  -- Valores congelados no fechamento.
  taxa integer,
  total integer
);
create unique index mesa_ocupada on comandas (mesa_id) where status = 'aberta';

create table caixas (
  id uuid primary key default gen_random_uuid(),
  aberto_por text not null,
  aberto_em timestamptz not null default now(),
  fundo integer not null check (fundo >= 0),
  fechado_por text,
  fechado_em timestamptz,
  esperado integer,
  contado integer
);
create unique index um_caixa_aberto on caixas ((true)) where fechado_em is null;

create table movimentos (
  id uuid primary key default gen_random_uuid(),
  caixa_id uuid not null references caixas (id),
  tipo text not null check (tipo in ('venda', 'sangria', 'suprimento')),
  forma text not null check (forma in ('pix', 'cartao', 'dinheiro')),
  valor integer not null check (valor > 0),
  descricao text not null,
  comanda_id uuid references comandas (id),
  por text not null,
  em timestamptz not null default now()
);
create index movimentos_caixa on movimentos (caixa_id);
create index movimentos_comanda on movimentos (comanda_id);

-- Cada envio da mesa para a cozinha é um pedido com entrega 'local', ligado à conta.
alter table pedidos alter column cliente_id drop not null;
alter table pedidos alter column pagamento drop not null;
alter table pedidos drop constraint pedidos_entrega_check;
alter table pedidos add constraint pedidos_entrega_check check (entrega in ('entrega', 'retirada', 'local'));
alter table pedidos add column comanda_id uuid references comandas (id);
alter table pedidos add constraint pedidos_dono_check check (
  (entrega = 'local' and comanda_id is not null) or (entrega <> 'local' and cliente_id is not null and pagamento is not null));
create index pedidos_comanda on pedidos (comanda_id);

update loja set dados = dados || '{"modulos": {"delivery": true, "salao": true}, "taxaServico": 10}';
