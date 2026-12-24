// Cardápio de exemplo: uma hamburgueria. Para outro tipo de loja, troque categorias, produtos e adicionais aqui.
import type { Adicional, Categoria, Cupom, Ingrediente, Produto, TipoCamada } from '../types'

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

const ing = (id: string, nome: string, camada: TipoCamada): Ingrediente => ({ id, nome, camada, removivel: true })
const fixo = (id: string, nome: string, camada: TipoCamada): Ingrediente => ({ id, nome, camada })
const base = fixo('base', 'Pão', 'base')
const topo = fixo('topo', 'Pão', 'topo')

const burger = (id: string, nome: string, descricao: string, preco: number, meio: Ingrediente[]): Produto => ({
  id, nome, descricao, preco, categoria: 'burgers', disponivel: true, figura: 'burger',
  ingredientes: [base, ...meio, topo],
})

export const PRODUTOS: Produto[] = [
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

export const CUPONS: Cupom[] = [
  { codigo: 'CHEGUEI', tipo: 'valor', valor: 1500, minimo: 5000, soPrimeiroPedido: true, ativo: true },
  { codigo: 'QUERO10', tipo: 'percentual', valor: 10, minimo: 0, soPrimeiroPedido: false, ativo: true },
  { codigo: 'FRETEZERO', tipo: 'frete', valor: 0, minimo: 6000, soPrimeiroPedido: false, ativo: true },
]
