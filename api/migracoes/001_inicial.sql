create table loja (
  id smallint primary key default 1 check (id = 1),
  dados jsonb not null,
  aberta boolean not null default true
);

create table produtos (
  id text primary key,
  nome text not null,
  descricao text not null,
  categoria text not null,
  preco integer not null check (preco > 0),
  disponivel boolean not null default true,
  foto text,
  figura text,
  ingredientes jsonb,
  ordem integer generated always as identity
);

create table cupons (
  codigo text primary key,
  tipo text not null check (tipo in ('percentual', 'valor', 'frete')),
  valor integer not null check (valor >= 0),
  minimo integer not null check (minimo >= 0),
  so_primeiro_pedido boolean not null,
  validade date,
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

create table usuarios (
  id uuid primary key default gen_random_uuid(),
  papel text not null check (papel in ('cliente', 'dono')),
  nome text not null,
  email text not null,
  telefone text not null default '',
  senha_hash text not null,
  endereco jsonb,
  criado_em timestamptz not null default now(),
  unique (papel, email)
);

create table sessoes (
  token_hash text primary key,
  usuario_id uuid not null references usuarios (id) on delete cascade,
  expira_em timestamptz not null
);

create table pedidos (
  id uuid primary key default gen_random_uuid(),
  numero integer not null unique generated always as identity (start with 101),
  cliente_id uuid not null references usuarios (id),
  cliente_nome text not null,
  cliente_telefone text not null,
  itens jsonb not null,
  entrega text not null check (entrega in ('entrega', 'retirada')),
  endereco jsonb,
  pagamento text not null check (pagamento in ('pix', 'cartao', 'dinheiro')),
  troco_para integer,
  cupom text,
  subtotal integer not null,
  frete integer not null,
  desconto integer not null,
  total integer not null check (total >= 0),
  status text not null default 'recebido'
    check (status in ('recebido', 'producao', 'saiu', 'concluido', 'cancelado')),
  historico jsonb not null
);

create index pedidos_cliente on pedidos (cliente_id, numero desc);
create index pedidos_status on pedidos (status);
