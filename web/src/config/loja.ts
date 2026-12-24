import type { ConfigLoja } from '../types'

/** Mostra os avisos de que o site é um teste. Desligue quando a loja for de verdade. */
export const DEMONSTRACAO = true

/** Valores iniciais da loja. O dono muda tudo isso depois em Painel > Loja. */
export const LOJA_INICIAL: ConfigLoja = {
  nome: 'Web Delivery',
  chamada: 'Tire o picles. Dobre o bacon.',
  apresentacao: 'Escolha um hambúrguer e mexa camada por camada. A gente leva quentinho até você.',
  fotoCapa: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd',
  frete: 790,
  tempoEntrega: '35 a 50 min',
  tempoRetirada: '20 a 30 min',
}
