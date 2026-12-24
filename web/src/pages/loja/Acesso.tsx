import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Aviso, Campo } from '../../components/Campo'
import { DEMONSTRACAO, LOJA_DE_TESTE } from '../../config/modo'
import { useLoja } from '../../store/loja'

export function Acesso({ modo }: { modo: 'entrar' | 'cadastro' }) {
  const [params] = useSearchParams()
  const { cliente, entrar, cadastrar } = useLoja()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const cadastro = modo === 'cadastro'

  // Só aceita destinos conhecidos, para o parâmetro não virar um redirecionamento aberto.
  const voltar = params.get('voltar') === '/finalizar' ? '/finalizar' : '/'
  if (cliente) return <Navigate to={voltar} replace />

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const ler = (nome: string) => String(dados.get(nome) ?? '')
    if (cadastro && ler('telefone').replace(/\D/g, '').length < 10) {
      setErro('Informe o telefone com DDD.')
      return
    }
    setErro(null)
    setEnviando(true)
    const r = cadastro
      ? await cadastrar({ nome: ler('nome'), email: ler('email'), telefone: ler('telefone'), senha: ler('senha') })
      : await entrar(ler('email'), ler('senha'))
    setEnviando(false)
    if (!r.ok) setErro(r.erro)
  }

  const sufixo = voltar === '/' ? '' : `?voltar=${voltar}`
  return (
    <div className="mx-auto max-w-md px-4 pt-12">
      <h1 className="font-display text-4xl">{cadastro ? 'Criar conta' : 'Entrar'}</h1>
      <p className="mt-2 text-tinta-suave">{cadastro ? 'Leva um minuto. Depois é só pedir.' : 'Entre para fechar e acompanhar seus pedidos.'}</p>
      {LOJA_DE_TESTE && <p className="mt-4 rounded-xl bg-fundo px-4 py-3">Demonstração: use dados inventados{DEMONSTRACAO && ', que ficam só neste navegador'}.</p>}
      <form key={modo} onSubmit={enviar} className="mt-7 grid gap-4">
        {cadastro && <Campo rotulo="Nome" name="nome" autoComplete="name" required pattern=".*\S.*" maxLength={80} />}
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />
        {cadastro && <Campo rotulo="Telefone com DDD" name="telefone" type="tel" autoComplete="tel-national" required maxLength={20} />}
        <Campo rotulo="Senha" name="senha" type="password" required minLength={cadastro ? 8 : undefined}
          autoComplete={cadastro ? 'new-password' : 'current-password'} dica={cadastro ? 'Pelo menos 8 caracteres.' : undefined} />
        {erro && <Aviso>{erro}</Aviso>}
        <button className="botao botao-primario" disabled={enviando}>{cadastro ? 'Criar conta' : 'Entrar'}</button>
      </form>
      <p className="mt-6">
        {cadastro ? 'Já tem conta? ' : 'Primeira vez aqui? '}
        <Link to={(cadastro ? '/entrar' : '/cadastro') + sufixo} className="font-semibold underline underline-offset-4">{cadastro ? 'Entrar' : 'Criar conta'}</Link>
      </p>
      {!cadastro && (
        <p className="mt-6 border-t border-linha pt-6">
          Esta entrada é para clientes. É o dono da loja?{' '}
          <Link to="/painel" className="font-semibold underline underline-offset-4">Abrir o painel</Link>
        </p>
      )}
    </div>
  )
}
