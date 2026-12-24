import { useEffect, useState, type FormEvent } from 'react'
import { NOME_PAPEL } from '@comum/salao.ts'
import type { Funcionario } from '@comum/tipos.ts'
import { Aviso, Campo } from '../../components/Campo'
import { criarFuncionario, lerEquipe, mudarFuncionario } from '../../store/salao'

function Pessoa({ f, aoMudar }: { f: Funcionario; aoMudar: () => void }) {
  const [trocando, setTrocando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  async function mudar(m: { ativo?: boolean; senha?: string }) {
    const r = await mudarFuncionario(f.id, m)
    setAviso(r.ok ? null : r.erro)
    if (r.ok) { setTrocando(false); aoMudar() }
  }
  return (
    <li className="border-b border-linha py-4 last:border-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className={`min-w-44 flex-1 break-words ${f.ativo ? '' : 'text-tinta-suave'}`}><p className="font-semibold">{f.nome}{!f.ativo && ' (sem acesso)'}</p><p>{NOME_PAPEL[f.papel]}, {f.email}</p></div>
        <button className="botao botao-contorno" onClick={() => setTrocando(!trocando)}>Trocar senha</button>
        <button className="botao botao-contorno" onClick={() => void mudar({ ativo: !f.ativo })}>{f.ativo ? 'Tirar acesso' : 'Devolver acesso'}</button>
      </div>
      {trocando && (
        <form className="mt-3 flex items-end gap-3" onSubmit={(e) => { e.preventDefault(); void mudar({ senha: String(new FormData(e.currentTarget).get('senha')) }) }}>
          <Campo rotulo={`Senha nova de ${f.nome}`} name="senha" type="password" autoComplete="new-password" required minLength={8} className="flex-1" />
          <button className="botao botao-escuro">Salvar</button>
        </form>
      )}
      {aviso && <div className="mt-3"><Aviso>{aviso}</Aviso></div>}
    </li>
  )
}

export function PainelEquipe() {
  const [equipe, setEquipe] = useState<Funcionario[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const receber = (r: Awaited<ReturnType<typeof lerEquipe>>) => {
    if (r.ok) setEquipe(r.valor)
    else setErro(r.erro)
  }
  const ler = async () => receber(await lerEquipe())
  useEffect(() => { void lerEquipe().then(receber) }, [])

  async function criar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const dados = new FormData(form)
    const l = (n: string) => String(dados.get(n) ?? '')
    const r = await criarFuncionario({ nome: l('nome'), email: l('email'), senha: l('senha'), papel: l('papel') === 'caixa' ? 'caixa' : 'garcom' })
    setErro(r.ok ? null : r.erro)
    if (r.ok) { form.reset(); void ler() }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">Equipe</h1>
      <p className="mt-1 mb-6 max-w-2xl text-tinta-suave">O garçom lança pedidos e leva à mesa. O caixa também recebe, cancela itens e cuida da gaveta. Só você vê vendas, cardápio, cupons e equipe.</p>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <section className="rounded-2xl bg-white px-5">
          {equipe?.length ? <ul>{equipe.map((f) => <Pessoa key={f.id} f={f} aoMudar={() => void ler()} />)}</ul> : <p className="py-5 text-tinta-suave">{equipe ? 'Ninguém cadastrado ainda.' : 'Carregando...'}</p>}
        </section>
        <form onSubmit={criar} className="grid gap-4 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-bold">Nova pessoa</h2>
          <Campo rotulo="Nome" name="nome" required maxLength={80} autoComplete="off" />
          <label><span className="mb-1 block text-sm font-semibold">Função</span><select name="papel" className="campo"><option value="garcom">Garçom</option><option value="caixa">Caixa</option></select></label>
          <Campo rotulo="E-mail para entrar" name="email" type="email" required autoComplete="off" />
          <Campo rotulo="Senha" name="senha" type="password" required minLength={8} autoComplete="new-password" dica="Pelo menos 8 caracteres. Passe para a pessoa em particular." />
          {erro && <Aviso>{erro}</Aviso>}
          <button className="botao botao-primario">Cadastrar</button>
        </form>
      </div>
    </>
  )
}
