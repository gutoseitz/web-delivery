-- Com percentual, o desconto acompanha a conta se entrar ou sair item antes do fechamento.
alter table comandas add column desconto_percentual integer not null default 0 check (desconto_percentual between 0 and 100);
