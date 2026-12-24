import type {
  Cliente, ConfigLoja, ConsultaCupom, Cupom, DadosProduto, Equipe, GrupoOpcoes, NovoCliente, NovoPedido, Pedido, Produto, Resultado, StatusPedido,
} from '@comum/tipos.ts'

/**
 * O que as telas enxergam. Há duas implementações: `local`, da demonstração,
 * que grava no navegador, e `remota`, que conversa com a API.
 */
export interface Loja {
  /** 'carregando' e 'erro' só acontecem com a API. */
  situacao: 'carregando' | 'pronta' | 'erro'
  /** Última falha de uma ação sem formulário próprio, para mostrar no topo. */
  aviso: string | null

  loja: ConfigLoja
  aberta: boolean
  produtos: Produto[]
  grupos: GrupoOpcoes[]
  /** Só o dono recebe a lista. */
  cupons: Cupom[]
  /** Os do cliente logado e, com o painel aberto, os da loja. */
  pedidos: Pedido[]
  cliente: Cliente | null
  /** Quem está no painel: dono, caixa ou garçom. */
  equipe: Equipe | null

  carregar(): Promise<void>
  /** Busca de novo o cardápio, que pode ter mudado. */
  carregarCardapio(): Promise<void>
  fecharAviso(): void

  cadastrar(d: NovoCliente): Promise<Resultado>
  entrar(email: string, senha: string): Promise<Resultado>
  sair(): Promise<void>
  entrarDono(email: string, senha: string): Promise<Resultado>
  sairDono(): Promise<void>

  consultarCupom(consulta: ConsultaCupom): Promise<Resultado<Cupom>>
  fazerPedido(novo: NovoPedido): Promise<Resultado<Pedido>>
  cancelarMeuPedido(id: string): Promise<void>

  avancarPedido(id: string, de: StatusPedido): Promise<void>
  cancelarPedido(id: string): Promise<void>
  definirAberta(aberta: boolean): Promise<void>
  salvarLoja(loja: ConfigLoja): Promise<Resultado>
  criarProduto(dados: DadosProduto): Promise<Resultado>
  editarProduto(id: string, dados: DadosProduto): Promise<Resultado>
  mudarProduto(id: string, mudanca: Partial<Pick<Produto, 'preco' | 'disponivel'>>): Promise<void>
  excluirProduto(id: string): Promise<void>
  /** Sem id, cria um grupo novo. */
  salvarGrupo(id: string | undefined, grupo: Omit<GrupoOpcoes, 'id'>): Promise<Resultado>
  excluirGrupo(id: string): Promise<void>
  criarCupom(cupom: Omit<Cupom, 'ativo'>): Promise<Resultado>
  alternarCupom(codigo: string, ativo: boolean): Promise<void>
}
