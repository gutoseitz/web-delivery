import { useState } from 'react'
import type { Produto } from '../types'
import { Figura } from './Figura'

/** Pede ao Unsplash a imagem já no tamanho certo; outros endereços passam direto. */
function endereco(url: string, largura: number) {
  return url.startsWith('https://images.unsplash.com/') ? `${url}?auto=format&fit=crop&w=${largura}&q=75` : url
}

interface PropsImagem { src: string; largura: number; className?: string; prioridade?: boolean; aoFalhar?: () => void }

export function Imagem({ src, largura, className = '', prioridade = false, aoFalhar }: PropsImagem) {
  return (
    <img src={endereco(src, largura)} srcSet={`${endereco(src, largura)} 1x, ${endereco(src, largura * 2)} 2x`} alt=""
      loading={prioridade ? 'eager' : 'lazy'} fetchPriority={prioridade ? 'high' : undefined} onError={aoFalhar}
      className={`bg-linha object-cover ${className}`} />
  )
}

/** Foto do produto. Sem foto, ou se ela não carregar, mostra o desenho. */
export function Foto({ produto, largura, className = '' }: { produto: Produto; largura: number; className?: string }) {
  const [falhou, setFalhou] = useState<string>()
  if (!produto.foto || falhou === produto.foto) {
    return <span className={`flex items-center justify-center bg-fundo p-[8%] ${className}`}><Figura produto={produto} className="h-full w-full" /></span>
  }
  return <Imagem src={produto.foto} largura={largura} className={className} aoFalhar={() => setFalhou(produto.foto)} />
}
