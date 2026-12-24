import type { StoreApi, UseBoundStore } from 'zustand'
import type { Pedido } from '@comum/tipos.ts'
import { COM_API } from '../config/modo'
import type { Loja } from './contrato'
import { criarLojaLocal } from './local'
import { criarLojaRemota } from './remota'

export const useLoja = (COM_API ? criarLojaRemota() : criarLojaLocal()) as UseBoundStore<StoreApi<Loja>>

export const normalizarCodigo = (c: string) => c.trim().toUpperCase()

export const pedidosValidos = (pedidos: Pedido[], clienteId: string) =>
  pedidos.filter((p) => p.clienteId === clienteId && p.status !== 'cancelado').length
