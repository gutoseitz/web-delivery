-- O contador automático do PostgreSQL pula números quando o banco reinicia.
-- A API passa a usar o último número mais um, com a linha da loja travada.
alter table pedidos alter column numero drop identity;
