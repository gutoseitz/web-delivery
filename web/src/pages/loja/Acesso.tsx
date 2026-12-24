import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Aviso, Campo } from '../../components/Campo'
import { DEMONSTRACAO, LOJA_DE_TESTE } from '../../config/modo'
import { useLoja } from '../../store/loja'

/** Uma tela para os dois acessos: cliente (entrar ou criar conta) e dono da loja, em /entrar?como=dono. */
export function Acesso({ modo }: { modo: 'entrar' | 'cadastro' }) {
  const [params] = useSearchParams()
  const { cliente, donoLogado, entrar, entrarDono, cadastrar } = useLoja()
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const cadastro = modo === 'cadastro'
  const dono = !cadastro && params.get('como') === 'dono'

  // Só aceita destinos conhecidos, para o parâmetro não virar um redirecionamento aberto.
  const voltar = params.get('voltar') === '/finalizar' ? '/finalizar' : '/'
  if (dono && donoLogado) return <Navigate to="/painel" replace />
  if (!dono && cliente) return <Navigate to={voltar} replace />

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
      : await (dono ? entrarDono : entrar)(ler('email'), ler('senha'))
    setEnviando(false)
    if (!r.ok) setErro(r.erro)
  }

  const sufixo = voltar === '/' ? '' : `?voltar=${voltar}`
  const aba = (ativa: boolean) =>
    `flex min-h-11 flex-1 items-center justify-center rounded-full px-3 text-center font-semibold ${ativa ? 'bg-tinta text-white' : 'hover:bg-linha'}`
  const semSenha = dono && DEMONSTRACAO

  return (
    <div className="mx-auto max-w-md px-4 pt-10">
      <nav aria-label="Tipo de acesso" className="mb-9 flex gap-1 rounded-full bg-fundo p-1" onClick={() => setErro(null)}>
        <Link to={`/entrar${sufixo}`} aria-current={dono ? undefined : 'page'} className={aba(!dono)}>Sou cliente</Link>
        <Link to="/entrar?como=dono" aria-current={dono ? 'page' : undefined} className={aba(dono)}>Sou o dono da loja</Link>
      </nav>
      <h1 className="font-display text-4xl">{cadastro ? 'Criar conta' : dono ? 'Painel da loja' : 'Entrar'}</h1>
      <p className="mt-2 text-tinta-suave">
        {cadastro ? 'Leva um minuto. Depois é só pedir.'
          : semSenha ? 'Nesta demonstração o painel abre sem senha e mostra só os pedidos feitos neste navegador.'
            : dono ? 'Entre para cuidar dos pedidos, do cardápio e dos cupons.'
              : 'Entre para fechar e acompanhar seus pedidos.'}
      </p>
      {LOJA_DE_TESTE && !dono && <p className="mt-4 rounded-xl bg-fundo px-4 py-3">Demonstração: use dados inventados{DEMONSTRACAO && ', que ficam só neste navegador'}.</p>}
      <form key={dono ? 'dono' : modo} onSubmit={enviar} className="mt-7 grid gap-4">
        {cadastro && <Campo rotulo="Nome" name="nome" autoComplete="name" required pattern=".*\S.*" maxLength={80} />}
        {!semSenha && <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" required />}
        {cadastro && <Campo rotulo="Telefone com DDD" name="telefone" type="tel" autoComplete="tel-national" required maxLength={20} />}
        {!semSenha && (
          <Campo rotulo="Senha" name="senha" type="password" required minLength={cadastro ? 8 : undefined}
            autoComplete={cadastro ? 'new-password' : 'current-password'} dica={cadastro ? 'Pelo menos 8 caracteres.' : undefined} />
        )}
        {erro && <Aviso>{erro}</Aviso>}
        <button className="botao botao-primario" disabled={enviando}>{cadastro ? 'Criar conta' : semSenha ? 'Abrir painel' : dono ? 'Entrar no painel' : 'Entrar'}</button>
      </form>
      {!dono && (
        <p className="mt-6">
          {cadastro ? 'Já tem conta? ' : 'Primeira vez aqui? '}
          <Link to={(cadastro ? '/entrar' : '/cadastro') + sufixo} className="font-semibold underline underline-offset-4">{cadastro ? 'Entrar' : 'Criar conta'}</Link>
        </p>
      )}
    </div>
  )
}
