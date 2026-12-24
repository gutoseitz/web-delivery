import { useState, type FormEvent } from 'react'
import { Aviso, Campo } from '../../components/Campo'
import { lerReais } from '@comum/dinheiro.ts'
import { COM_API } from '../../config/modo'
import { useLoja } from '../../store/loja'

export function PainelLoja() {
  const { loja, salvarLoja } = useLoja()
  const [erro, setErro] = useState<string | null>(null)
  const [salvo, setSalvo] = useState(false)

  async function salvar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    const ler = (n: string) => String(dados.get(n) ?? '').trim()
    const frete = lerReais(ler('frete'))
    if (frete === null) return setErro('Escreva o frete assim: 7,90. Use 0 para entrega grátis.')
    const nova = {
      nome: ler('nome'), chamada: ler('chamada'), apresentacao: ler('apresentacao'),
      tempoEntrega: ler('tempoEntrega'), tempoRetirada: ler('tempoRetirada'), fotoCapa: ler('fotoCapa'), frete,
      modulos: { delivery: dados.has('delivery'), salao: dados.has('salao') }, taxaServico: COM_API ? Number(ler('taxaServico')) : loja.taxaServico,
    }
    if (Object.values(nova).some((v) => v === '')) return setErro('Preencha todos os campos.')
    const r = await salvarLoja(nova)
    if (!r.ok) return setErro(r.erro)
    setErro(null)
    setSalvo(true)
  }

  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">Loja</h1>
      <form onSubmit={salvar} onChange={() => setSalvo(false)} className="grid max-w-2xl gap-4 rounded-2xl bg-white p-5 sm:grid-cols-3">
        <Campo rotulo="Nome da loja" name="nome" required maxLength={40} defaultValue={loja.nome} className="sm:col-span-3" />
        <Campo rotulo="Chamada da página inicial" name="chamada" required maxLength={60} defaultValue={loja.chamada} className="sm:col-span-3" />
        <Campo rotulo="Apresentação" name="apresentacao" required maxLength={160} defaultValue={loja.apresentacao} className="sm:col-span-3" />
        <Campo rotulo="Endereço da foto de capa" name="fotoCapa" type="url" pattern="https://.*" required maxLength={500} defaultValue={loja.fotoCapa} className="sm:col-span-3" />
        <Campo rotulo="Frete (R$)" name="frete" required inputMode="decimal" defaultValue={(loja.frete / 100).toFixed(2).replace('.', ',')} />
        <Campo rotulo="Tempo de entrega" name="tempoEntrega" required maxLength={20} defaultValue={loja.tempoEntrega} />
        <Campo rotulo="Tempo de retirada" name="tempoRetirada" required maxLength={20} defaultValue={loja.tempoRetirada} />
        <fieldset className="sm:col-span-3">
          <legend className="text-sm font-semibold">O que esta loja usa</legend>
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input type="checkbox" name="delivery" defaultChecked={loja.modulos.delivery} className="size-5 accent-tomate" />Pedidos pelo site (entrega e retirada)
          </label>
          {COM_API && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2">
              <input type="checkbox" name="salao" defaultChecked={loja.modulos.salao} className="size-5 accent-tomate" />Consumo no local (mesas, balcão e caixa)
            </label>
          )}
        </fieldset>
        {COM_API && <Campo rotulo="Taxa de serviço (%)" name="taxaServico" type="number" min={0} max={30} required defaultValue={loja.taxaServico} dica="Sugerida nas mesas. O cliente pode recusar." className="sm:col-span-3 sm:max-w-60" />}
        {erro && <div className="sm:col-span-3"><Aviso>{erro}</Aviso></div>}
        <div className="flex items-center gap-4 sm:col-span-3">
          <button className="botao botao-primario">Salvar</button>
          <span role="status" className="font-medium text-alface">{salvo && 'Salvo. Já aparece na loja.'}</span>
        </div>
      </form>
    </>
  )
}
