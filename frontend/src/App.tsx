import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { AuthProvider, RequireRole } from './auth'
import Home from './pages/Home'
import Entrar from './pages/Entrar'
import Cadastro from './pages/Cadastro'
import Creditos from './pages/Creditos'
import { AreaCliente, AreaMotorista } from './pages/Areas'
import { PedidoProvider } from './pedido/PedidoProvider'
import BarraDev from './dev/BarraDev'
import { PedidoLayout } from './pages/pedir/Moldura'
import Enderecos from './pages/pedir/Enderecos'
import Carga from './pages/pedir/Carga'
import EscolhaDeVeiculo from './pages/pedir/Veiculo'
import Resumo from './pages/pedir/Resumo'
import ContaDoPedido from './pages/pedir/Conta'
import Pagamento from './pages/pedir/Pagamento'
import Frete from './pages/pedir/Frete'
import LandingMotoristas from './pages/motoristas/Landing'
import CadastroMotorista from './pages/motoristas/CadastroMotorista'
import Painel from './pages/operacao/Painel'
import VisaoGeral from './pages/operacao/VisaoGeral'
import FretesDaOperacao from './pages/operacao/Fretes'
import MotoristasDaOperacao from './pages/operacao/Motoristas'
import Clientes from './pages/operacao/Clientes'

/** Trocar de página (ou de etapa do pedido) começa do topo; âncoras como /#duvidas ficam com o navegador. */
function RolarParaOTopo() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) return
    try {
      window.scrollTo({ top: 0 })
    } catch {
      // jsdom e navegadores antigos
    }
  }, [pathname, hash])
  return null
}

export function Rotas() {
  return (
    <>
      <RolarParaOTopo />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/entrar" element={<Entrar />} />
        <Route path="/cadastro" element={<Cadastro />} />
        <Route path="/creditos" element={<Creditos />} />
        <Route path="/pedir" element={<PedidoLayout />}>
          <Route index element={<Navigate to="/pedir/enderecos" replace />} />
          <Route path="enderecos" element={<Enderecos />} />
          <Route path="carga" element={<Carga />} />
          <Route path="veiculo" element={<EscolhaDeVeiculo />} />
          <Route path="resumo" element={<Resumo />} />
          <Route path="conta" element={<ContaDoPedido />} />
          <Route path="pagamento" element={<Pagamento />} />
        </Route>
        <Route
          path="/frete/:id"
          element={
            <RequireRole papel="cliente">
              <Frete />
            </RequireRole>
          }
        />
        <Route path="/motoristas" element={<LandingMotoristas />} />
        <Route path="/motoristas/cadastro" element={<CadastroMotorista />} />
        <Route
          path="/cliente"
          element={
            <RequireRole papel="cliente">
              <AreaCliente />
            </RequireRole>
          }
        />
        <Route
          path="/motorista"
          element={
            <RequireRole papel="motorista">
              <AreaMotorista />
            </RequireRole>
          }
        />
        <Route
          path="/operacao"
          element={
            <RequireRole papel="operacao">
              <Painel />
            </RequireRole>
          }
        >
          <Route index element={<VisaoGeral />} />
          <Route path="fretes" element={<FretesDaOperacao />} />
          <Route path="motoristas" element={<MotoristasDaOperacao />} />
          <Route path="clientes" element={<Clientes />} />
          <Route path="*" element={<Navigate to="/operacao" replace />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <PedidoProvider>
          <Rotas />
          <BarraDev />
        </PedidoProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
