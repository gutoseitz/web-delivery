import { Link, Navigate } from 'react-router'
import { textoEndereco } from '../../lib/textos'
import { useCliente, useLoja } from '../../store/loja'

export function Conta() {
  const cliente = useCliente()
  const sair = useLoja((s) => s.sair)
  if (!cliente) return <Navigate to="/entrar" replace />
  return (
    <div className="mx-auto max-w-md px-4 pt-10">
      <h1 className="font-display text-4xl">{cliente.nome}</h1>
      <dl className="mt-6 grid gap-4 break-words">
        <div><dt className="font-bold">E-mail</dt><dd>{cliente.email}</dd></div>
        <div><dt className="font-bold">Telefone</dt><dd>{cliente.telefone}</dd></div>
        <div><dt className="font-bold">Endereço</dt><dd>{cliente.endereco ? textoEndereco(cliente.endereco) : 'Fica salvo depois da primeira entrega.'}</dd></div>
      </dl>
      <div className="mt-8 flex gap-3">
        <Link to="/pedidos" className="botao botao-escuro">Meus pedidos</Link>
        <button className="botao botao-contorno" onClick={sair}>Sair da conta</button>
      </div>
    </div>
  )
}
