import { hojeISO } from '@comum/precos.ts'

const diasAtras = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return hojeISO(d) }
const PERIODOS = [{ nome: 'Hoje', dias: 0 }, { nome: '7 dias', dias: 6 }, { nome: '30 dias', dias: 29 }]

export function Periodo({ de, ate, aoMudar }: { de: string; ate: string; aoMudar: (de: string, ate: string) => void }) {
  const data = 'campo mt-1 px-2 font-normal sm:px-3.5'
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3">
      {PERIODOS.map((p) => {
        const ativo = ate === hojeISO() && de === diasAtras(p.dias)
        return <button key={p.nome} aria-pressed={ativo} onClick={() => aoMudar(diasAtras(p.dias), hojeISO())} className={`botao ${ativo ? 'botao-escuro' : 'botao-contorno bg-white'}`}>{p.nome}</button>
      })}
      <div className="grid w-full grid-cols-2 gap-3 sm:w-auto">
        <label className="min-w-0 text-sm font-semibold">De<input type="date" className={data} value={de} max={ate} onChange={(e) => aoMudar(e.target.value, ate)} /></label>
        <label className="min-w-0 text-sm font-semibold">Até<input type="date" className={data} value={ate} min={de} onChange={(e) => aoMudar(de, e.target.value)} /></label>
      </div>
    </div>
  )
}
