-- Grupos de opções (ponto da carne, molhos...), usados por vários produtos.
create table grupos (
  id text primary key,
  nome text not null,
  minimo integer not null check (minimo >= 0),
  maximo integer not null check (maximo >= greatest(minimo, 1)),
  opcoes jsonb not null,
  ordem integer generated always as identity
);

alter table produtos add column grupos jsonb not null default '[]';
