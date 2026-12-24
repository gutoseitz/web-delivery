import { z } from 'zod'
import { CATEGORIAS } from '../../comum/cardapio.ts'
import { Recusa } from './seguranca.ts'

const texto = (max: number) => z.string().trim().min(1).max(max)
const centavos = z.int().min(0).max(10_000_000)
const email = z.string().trim().toLowerCase().max(200).pipe(z.email('Escreva um e-mail válido.'))
const codigo = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{3,15}$/, 'O código precisa ter de 3 a 15 letras ou números, sem espaço nem acento.')
const entrega = z.enum(['entrega', 'retirada'])
const foto = z.url({ protocol: /^https$/, error: 'O endereço da foto precisa começar com https://.' }).max(500)

const itensPedido = z.array(z.object({
  id: z.string().max(60),
  produtoId: z.string().max(60),
  quantidade: z.int().min(1).max(50),
  semIngredientes: z.array(z.string().max(60)).max(20),
  adicionais: z.array(z.string().max(60)).max(20),
  escolhas: z.record(z.string().max(60), z.array(z.string().max(60)).max(20)).default({}),
  observacao: z.string().trim().max(140),
})).min(1, 'Seu carrinho está vazio.').max(40)
const senhaEquipe = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(200)
const forma = z.enum(['pix', 'cartao', 'dinheiro'])
const positivo = centavos.min(1, 'O valor precisa ser maior que zero.')

export const esquemas = {
  cadastro: z.object({
    nome: texto(80), email,
    telefone: z.string().trim().max(20).refine((t) => /^\d{10,13}$/.test(t.replace(/\D/g, '')), 'Informe o telefone com DDD.'),
    senha: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(200),
  }),
  entrar: z.object({ email: z.string().trim().toLowerCase().max(200), senha: z.string().max(200) }),
  consultaCupom: z.object({ codigo: z.string().trim().toUpperCase().max(30), subtotal: centavos, entrega }),
  pedido: z.object({
    itens: itensPedido,
    entrega,
    endereco: z.object({ rua: texto(120), numero: texto(20), bairro: texto(80), complemento: z.string().trim().max(80) }).optional(),
    pagamento: z.enum(['pix', 'cartao', 'dinheiro']),
    trocoPara: centavos.optional(),
    codigoCupom: z.string().trim().toUpperCase().max(30).optional(),
    totalEsperado: centavos,
  }).refine((p) => p.entrega === 'retirada' || p.endereco, 'Informe o endereço da entrega.'),
  avancar: z.object({ de: z.enum(['recebido', 'producao', 'saiu']) }),
  loja: z.object({
    nome: texto(40), chamada: texto(60), apresentacao: texto(160), fotoCapa: foto,
    frete: centavos, tempoEntrega: texto(20), tempoRetirada: texto(20),
    modulos: z.object({ delivery: z.boolean(), salao: z.boolean() }), taxaServico: z.int().min(0).max(30),
  }),
  aberta: z.object({ aberta: z.boolean() }),
  produto: z.object({
    nome: texto(60), descricao: texto(160), preco: centavos.min(1, 'O preço precisa ser maior que zero.'), foto: foto.optional(),
    grupos: z.array(z.string().max(60)).max(20).default([]),
    categoria: z.string().refine((id) => CATEGORIAS.some((c) => c.id === id), 'Escolha uma categoria.'),
  }),
  grupo: z.object({
    nome: texto(40), minimo: z.int().min(0).max(20), maximo: z.int().min(1).max(20),
    opcoes: z.array(z.object({ id: z.string().min(1).max(60), nome: texto(60), preco: centavos })).min(1, 'Escreva pelo menos uma opção.').max(30),
  }).refine((g) => g.minimo <= g.maximo && g.minimo <= g.opcoes.length, 'O mínimo de escolhas não pode passar do máximo nem do número de opções.')
    .refine((g) => new Set(g.opcoes.map((o) => o.id)).size === g.opcoes.length, 'Escolha nomes diferentes para as opções.'),
  mudancaProduto: z.object({ preco: centavos.min(1, 'O preço precisa ser maior que zero.'), disponivel: z.boolean() }).partial(),
  cupom: z.object({
    codigo, tipo: z.enum(['percentual', 'valor', 'frete']), valor: centavos, minimo: centavos,
    soPrimeiroPedido: z.boolean(), validade: z.iso.date().optional(),
  }).refine((c) => c.tipo !== 'percentual' || (c.valor >= 1 && c.valor <= 100), 'O percentual vai de 1 a 100.')
    .refine((c) => c.tipo !== 'valor' || c.valor > 0, 'O desconto precisa ser maior que zero.'),
  ativo: z.object({ ativo: z.boolean() }),
  funcionario: z.object({ nome: texto(80), email, senha: senhaEquipe, papel: z.enum(['caixa', 'garcom']) }),
  mudancaFuncionario: z.object({ ativo: z.boolean(), senha: senhaEquipe }).partial(),
  mesa: z.object({ nome: texto(30) }),
  lancamento: z.object({
    destino: z.union([z.strictObject({ comandaId: z.uuid() }), z.strictObject({ mesaId: z.uuid() }), z.strictObject({ balcao: z.string().trim().max(40) })]),
    itens: itensPedido, totalEsperado: centavos,
  }),
  ajusteConta: z.object({ desconto: centavos, descontoPercentual: z.int().min(0).max(100), taxaPercentual: z.int().min(0).max(30) }).partial()
    .refine((a) => a.desconto === undefined || a.descontoPercentual === undefined, 'Escolha desconto em reais ou em percentual.'),
  mover: z.object({ mesaId: z.uuid() }),
  pagamento: z.object({ forma, valor: positivo }),
  abrirCaixa: z.object({ fundo: centavos }),
  movimento: z.object({ tipo: z.enum(['sangria', 'suprimento']), valor: positivo, descricao: texto(80) }),
  fecharCaixa: z.object({ contado: centavos }),
  periodo: z.object({ de: z.iso.date(), ate: z.iso.date() }).refine((p) => p.de <= p.ate, 'A data inicial precisa vir antes da final.'),
}

export function validar<T extends z.ZodType>(esquema: T, corpo: unknown): z.infer<T> {
  const r = esquema.safeParse(corpo)
  if (r.success) return r.data
  const problema = r.error.issues[0]
  // As mensagens escritas acima vão para a tela; as automáticas do zod são técnicas e em inglês.
  const nossa = /^(Escreva|O |A |Informe|Seu|Escolha)/.test(problema.message)
  throw new Recusa(400, nossa ? problema.message : `Confira o campo ${problema.path.join('.') || 'enviado'}.`)
}

const uuid = z.uuid()
export function validarId(id: unknown, erro: string): string {
  const r = uuid.safeParse(id)
  if (!r.success) throw new Recusa(404, erro)
  return r.data
}
