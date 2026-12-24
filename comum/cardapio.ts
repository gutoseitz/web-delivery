// Cardápio de exemplo: uma hamburgueria. Para outro tipo de loja, troque categorias, produtos e adicionais aqui.
import type { Adicional, Categoria, Cupom, GrupoOpcoes, Ingrediente, Produto, TipoCamada } from './tipos.ts'

export const CATEGORIAS: Categoria[] = [
  { id: 'burgers', nome: 'Hambúrgueres', destaque: true },
  { id: 'acompanhamentos', nome: 'Acompanhamentos' },
  { id: 'bebidas', nome: 'Bebidas' },
  { id: 'sobremesas', nome: 'Sobremesas' },
]

export const ADICIONAIS: Adicional[] = [
  { id: 'mais-smash', nome: 'Smash 90 g', preco: 900, camada: 'smash' },
  { id: 'mais-cheddar', nome: 'Cheddar', preco: 450, camada: 'cheddar' },
  { id: 'mais-bacon', nome: 'Bacon', preco: 600, camada: 'bacon' },
  { id: 'mais-ovo', nome: 'Ovo', preco: 350, camada: 'ovo' },
  { id: 'mais-picles', nome: 'Picles', preco: 250, camada: 'picles' },
]

const gratis = (id: string, nome: string) => ({ id, nome, preco: 0 })

export const GRUPOS: GrupoOpcoes[] = [
  { id: 'ponto', nome: 'Ponto da carne', minimo: 1, maximo: 1, opcoes: [
    gratis('mal', 'Mal passada'), gratis('ao-ponto', 'Ao ponto'), gratis('ponto-bem', 'Ao ponto para bem'), gratis('bem', 'Bem passada'),
  ] },
  { id: 'molhos', nome: 'Molhos', minimo: 0, maximo: 2, opcoes: [
    gratis('maionese', 'Maionese da casa'), gratis('barbecue', 'Barbecue'), gratis('mostarda-mel', 'Mostarda e mel'), gratis('pimenta', 'Pimenta da casa'),
  ] },
  { id: 'acompanhamento', nome: 'Acompanhamentos', minimo: 0, maximo: 3, opcoes: [
    { id: 'batata-p', nome: 'Batata pequena', preco: 990 },
    { id: 'aneis-p', nome: 'Anéis de cebola (4 un.)', preco: 1090 },
    { id: 'coleslaw', nome: 'Salada de repolho', preco: 690 },
  ] },
]

/** O smash é fino e sai sempre bem passado; o ponto só vale para os burgers altos. */
const GRUPOS_DO_PRODUTO: Record<string, string[]> = {
  fagulha: ['molhos', 'acompanhamento'],
  labareda: ['molhos', 'acompanhamento'],
  fogueira: ['ponto', 'molhos', 'acompanhamento'],
  madrugada: ['ponto', 'molhos', 'acompanhamento'],
  estalo: ['molhos', 'acompanhamento'],
  horta: ['molhos', 'acompanhamento'],
  batata: ['molhos'],
  aneis: ['molhos'],
}

const ing = (id: string, nome: string, camada: TipoCamada): Ingrediente => ({ id, nome, camada, removivel: true })
const fixo = (id: string, nome: string, camada: TipoCamada): Ingrediente => ({ id, nome, camada })
const base = fixo('base', 'Pão', 'base')
const topo = fixo('topo', 'Pão', 'topo')

/** Fotos de uso livre do Unsplash. Troque pelas fotos reais da loja. */
const FOTOS: Record<string, string> = {
  fagulha: 'https://images.unsplash.com/photo-1607013251379-e6eecfffe234',
  labareda: 'https://images.unsplash.com/photo-1572802419224-296b0aeee0d9',
  fogueira: 'https://images.unsplash.com/photo-1571091718767-18b5b1457add',
  madrugada: 'https://images.unsplash.com/photo-1700835880369-467ebff9d324',
  estalo: 'https://images.unsplash.com/photo-1692737348416-0a4fa4cf1523',
  horta: 'https://images.unsplash.com/photo-1576843776838-032ac46fbb93',
  batata: 'https://images.unsplash.com/photo-1630384060421-cb20d0e0649d',
  aneis: 'https://images.unsplash.com/photo-1639024471283-03518883512d',
  refri: 'https://images.unsplash.com/photo-1773188243488-702914547143',
  limonada: 'https://images.unsplash.com/photo-1575596510825-f748919a2bf7',
  milkshake: 'https://images.unsplash.com/photo-1579954115545-a95591f28bfc',
  brownie: 'https://images.unsplash.com/photo-1636743715220-d8f8dd900b87',
}

const burger = (id: string, nome: string, descricao: string, preco: number, meio: Ingrediente[]): Produto => ({
  id, nome, descricao, preco, categoria: 'burgers', disponivel: true, figura: 'burger',
  ingredientes: [base, ...meio, topo],
})

const produtos: Produto[] = [
  burger('fagulha', 'Fagulha', 'Smash de 90 g, cheddar, picles e molho da casa. O simples que resolve.', 2490, [
    ing('molho', 'Molho da casa', 'molho'), fixo('smash', 'Smash 90 g', 'smash'),
    ing('cheddar', 'Cheddar', 'cheddar'), ing('picles', 'Picles', 'picles'),
  ]),
  burger('labareda', 'Labareda', 'Dois smashes, cheddar em dobro, bacon e cebola roxa.', 3690, [
    fixo('smash1', 'Smash 90 g', 'smash'), ing('cheddar1', 'Cheddar de baixo', 'cheddar'),
    fixo('smash2', 'Smash 90 g', 'smash'), ing('cheddar2', 'Cheddar de cima', 'cheddar'),
    ing('bacon', 'Bacon', 'bacon'), ing('cebola', 'Cebola roxa', 'cebola'),
  ]),
  burger('fogueira', 'Fogueira', 'Burger alto de 160 g, queijo prato, alface, tomate e molho da casa.', 3490, [
    ing('alface', 'Alface', 'alface'), ing('tomate', 'Tomate', 'tomate'),
    fixo('carne', 'Burger 160 g', 'carne'), ing('queijo', 'Queijo prato', 'queijo'),
    ing('molho', 'Molho da casa', 'molho'),
  ]),
  burger('madrugada', 'Madrugada', 'Burger de 160 g, ovo de gema mole, bacon e cheddar.', 3890, [
    fixo('carne', 'Burger 160 g', 'carne'), ing('cheddar', 'Cheddar', 'cheddar'),
    ing('bacon', 'Bacon', 'bacon'), ing('ovo', 'Ovo', 'ovo'),
  ]),
  burger('estalo', 'Estalo', 'Frango empanado crocante, alface, picles e maionese da casa.', 3190, [
    ing('alface', 'Alface', 'alface'), fixo('frango', 'Frango empanado', 'frango'),
    ing('picles', 'Picles', 'picles'), ing('molho', 'Maionese da casa', 'molho'),
  ]),
  burger('horta', 'Horta', 'Burger de feijão-preto e beterraba, queijo prato, tomate, alface e cebola roxa.', 3290, [
    ing('alface', 'Alface', 'alface'), fixo('graos', 'Burger de feijão-preto', 'graos'),
    ing('queijo', 'Queijo prato', 'queijo'), ing('tomate', 'Tomate', 'tomate'), ing('cebola', 'Cebola roxa', 'cebola'),
  ]),
  { id: 'batata', nome: 'Batata da casa', descricao: 'Palito com casca, sal e páprica. Serve dois.', preco: 1890, categoria: 'acompanhamentos', disponivel: true, figura: 'batata' },
  { id: 'aneis', nome: 'Anéis de cebola', descricao: 'Oito anéis empanados com molho da casa.', preco: 2190, categoria: 'acompanhamentos', disponivel: true, figura: 'aneis' },
  { id: 'refri', nome: 'Refrigerante lata', descricao: '350 ml. Escreva o sabor na observação.', preco: 750, categoria: 'bebidas', disponivel: true, figura: 'lata' },
  { id: 'limonada', nome: 'Limonada', descricao: '400 ml, feita na hora com limão-taiti.', preco: 1190, categoria: 'bebidas', disponivel: true, figura: 'copo' },
  { id: 'milkshake', nome: 'Milk-shake de morango', descricao: '400 ml, sorvete de creme e calda de morango.', preco: 1990, categoria: 'sobremesas', disponivel: true, figura: 'milkshake' },
  { id: 'brownie', nome: 'Brownie', descricao: 'Chocolate meio amargo com nozes.', preco: 1490, categoria: 'sobremesas', disponivel: true, figura: 'brownie' },
]

export const PRODUTOS: Produto[] = produtos.map((p) => ({ ...p, foto: FOTOS[p.id], grupos: GRUPOS_DO_PRODUTO[p.id] ?? [] }))

export const CUPONS: Cupom[] = [
  { codigo: 'CHEGUEI', tipo: 'valor', valor: 1500, minimo: 5000, soPrimeiroPedido: true, ativo: true },
  { codigo: 'QUERO10', tipo: 'percentual', valor: 10, minimo: 0, soPrimeiroPedido: false, ativo: true },
  { codigo: 'FRETEZERO', tipo: 'frete', valor: 0, minimo: 6000, soPrimeiroPedido: false, ativo: true },
]
