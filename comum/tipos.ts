/** Todos os valores em dinheiro são inteiros em centavos. */
export type Centavos = number

export type TipoCamada =
  | 'base' | 'topo' | 'carne' | 'smash' | 'frango' | 'graos' | 'cheddar' | 'queijo'
  | 'alface' | 'tomate' | 'cebola' | 'bacon' | 'picles' | 'ovo' | 'molho'

export type FiguraSimples = 'batata' | 'aneis' | 'lata' | 'copo' | 'milkshake' | 'brownie'

export interface Ingrediente {
  id: string
  nome: string
  camada: TipoCamada
  removivel?: boolean
}

export interface Adicional {
  id: string
  nome: string
  preco: Centavos
  camada: TipoCamada
}

export interface Opcao {
  id: string
  nome: string
  /** Somado ao produto. Zero é grátis. */
  preco: Centavos
}

/** Escolhas oferecidas dentro do produto: ponto da carne, molhos, acompanhamentos... */
export interface GrupoOpcoes {
  id: string
  nome: string
  /** Acima de zero, o cliente é obrigado a escolher. */
  minimo: number
  maximo: number
  opcoes: Opcao[]
}

export interface Categoria {
  id: string
  nome: string
  /** Mostra os produtos em cartões grandes no topo do cardápio. */
  destaque?: boolean
}

export interface ConfigLoja {
  nome: string
  /** Título grande da página inicial. */
  chamada: string
  apresentacao: string
  fotoCapa: string
  frete: Centavos
  tempoEntrega: string
  tempoRetirada: string
  /** Partes do sistema que esta loja usa. */
  modulos: { delivery: boolean; salao: boolean }
  /** Percentual sugerido nas contas de mesa. O cliente pode recusar. */
  taxaServico: number
}

export interface Produto {
  id: string
  nome: string
  descricao: string
  categoria: string
  preco: Centavos
  disponivel: boolean
  /** Endereço da foto. */
  foto?: string
  /** Desenho usado quando não há foto. Sem ele, aparece um prato genérico. */
  figura?: FiguraSimples | 'burger'
  /** De baixo para cima. Só para produtos montados em camadas. */
  ingredientes?: Ingrediente[]
  /** Ids dos grupos de opções. */
  grupos?: string[]
}

/** O que o dono preenche ao criar ou editar um produto. */
export type DadosProduto = Pick<Produto, 'nome' | 'descricao' | 'categoria' | 'preco' | 'foto' | 'grupos'>

export interface ItemCarrinho {
  id: string
  produtoId: string
  quantidade: number
  semIngredientes: string[]
  adicionais: string[]
  /** Opções marcadas, por grupo. */
  escolhas?: Record<string, string[]>
  observacao: string
}

/** Retrato do item no momento da compra: não muda se o cardápio mudar. */
export interface ItemPedido {
  nome: string
  quantidade: number
  precoUnitario: Centavos
  sem: string[]
  com: string[]
  escolhas?: { grupo: string; opcoes: string[] }[]
  /** Item tirado da conta pelo caixa. Continua no registro, sem ser cobrado. */
  cancelado?: boolean
  observacao: string
}

export interface Endereco {
  rua: string
  numero: string
  bairro: string
  complemento: string
}

export interface Cliente {
  id: string
  nome: string
  email: string
  telefone: string
  endereco?: Endereco
}

export type TipoCupom = 'percentual' | 'valor' | 'frete'

export interface Cupom {
  codigo: string
  tipo: TipoCupom
  /** Percentual (0–100) ou centavos, conforme o tipo. Ignorado em 'frete'. */
  valor: number
  minimo: Centavos
  soPrimeiroPedido: boolean
  /** AAAA-MM-DD, inclusive. */
  validade?: string
  ativo: boolean
}

export type StatusPedido = 'recebido' | 'producao' | 'saiu' | 'concluido' | 'cancelado'
/** 'local' é o consumo na mesa ou no balcão. */
export type FormaEntrega = 'entrega' | 'retirada' | 'local'
export type FormaPagamento = 'pix' | 'cartao' | 'dinheiro'

export interface Totais {
  subtotal: Centavos
  frete: Centavos
  desconto: Centavos
  total: Centavos
}

export interface Pedido extends Totais {
  id: string
  numero: number
  /** Só nos pedidos feitos pelo site. */
  clienteId?: string
  clienteNome: string
  clienteTelefone: string
  itens: ItemPedido[]
  entrega: FormaEntrega
  endereco?: Endereco
  /** No consumo local o pagamento fica na conta. */
  pagamento?: FormaPagamento
  trocoPara?: Centavos
  cupom?: string
  comandaId?: string
  status: StatusPedido
  historico: { status: StatusPedido; em: string }[]
}

export interface NovoPedido {
  itens: ItemCarrinho[]
  entrega: FormaEntrega
  endereco?: Endereco
  pagamento: FormaPagamento
  trocoPara?: Centavos
  codigoCupom?: string
  /** Total que o cliente viu na tela. Se o preço mudou nesse meio-tempo, o pedido é recusado. */
  totalEsperado: Centavos
}

export interface NovoCliente { nome: string; email: string; telefone: string; senha: string }

export interface ConsultaCupom { codigo: string; subtotal: Centavos; entrega: FormaEntrega }

export type Resultado<T = undefined> = { ok: true; valor: T } | { ok: false; erro: string }

export type Papel = 'dono' | 'caixa' | 'garcom'
export interface Equipe { nome: string; papel: Papel }
export interface Funcionario extends Equipe { id: string; email: string; ativo: boolean }

export interface Mesa { id: string; nome: string }

export interface Movimento {
  id: string
  tipo: 'venda' | 'sangria' | 'suprimento'
  forma: FormaPagamento
  valor: Centavos
  descricao: string
  por: string
  em: string
}

/** Conta aberta de uma mesa ou de uma venda no balcão. */
export interface Comanda {
  id: string
  mesaId?: string
  nome: string
  abertaEm: string
  abertaPor: string
  taxaPercentual: number
  pedidos: Pedido[]
  pagamentos: Movimento[]
  subtotal: Centavos
  desconto: Centavos
  /** Zero quando o desconto foi dado em reais. */
  descontoPercentual: number
  taxa: Centavos
  total: Centavos
  pago: Centavos
  restante: Centavos
}

/** Conta encerrada, com os valores do fechamento. 'cancelada' é a que ficou sem nenhum item. */
export interface ContaFechada extends Comanda {
  tipo: 'mesa' | 'balcao'
  situacao: 'fechada' | 'cancelada'
  fechadaEm: string
}

/** `incompleto` avisa que o período tem mais contas do que cabe em uma resposta. */
export interface HistoricoContas { contas: ContaFechada[]; incompleto: boolean }

export interface Salao { mesas: Mesa[]; comandas: Comanda[]; caixaAberto: boolean }

export type Destino = { comandaId: string } | { mesaId: string } | { balcao: string }
export interface Lancamento { destino: Destino; itens: ItemCarrinho[]; totalEsperado: Centavos }

export interface Caixa {
  id: string
  abertoPor: string
  abertoEm: string
  fundo: Centavos
  fechadoPor?: string
  fechadoEm?: string
  esperado: Centavos
  contado?: Centavos
  movimentos: Movimento[]
}

export interface Vendas {
  total: Centavos
  quantidade: number
  canais: { canal: 'delivery' | 'mesa' | 'balcao'; quantidade: number; total: Centavos }[]
  formas: Record<FormaPagamento, Centavos>
  /** Descontos das contas e cupons do site, já fora do total. */
  descontos: Centavos
  dias: { dia: string; total: Centavos }[]
  produtos: { nome: string; quantidade: number; total: Centavos }[]
}
