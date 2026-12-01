import { useEffect, useState, useCallback, lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Sidebar from './components/Sidebar'
import StatsCards from './components/StatsCards'
import { SkeletonText } from '@carbon/react'
import DeliveryChart from './components/DeliveryChart'
import StatusChart from './components/StatusChart'
import VehicleTable from './components/VehicleTable'
import DeliveryTable from './components/DeliveryTable'
import VehiclesPage from './components/VehiclesPage'
import DeliveriesPage from './components/DeliveriesPage'
import TelemetryPage from './components/TelemetryPage'
import { api, marketplace } from './api'
import { AuthProvider, RequireRole } from './auth'
import { useAuth } from './sessao'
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
import FilaMotoristas from './components/FilaMotoristas'
import type { Vehicle, Delivery, DashboardStats, OperationsOverview } from './types'

const FleetMap = lazy(() => import('./components/FleetMap'))

/**
 * Painel de operação (o antigo dashboard do FleetTrack), montado em `/operacao/*`. As rotas aqui são
 * relativas a esse prefixo.
 */
export function AppContent({
  vehicles,
  deliveries,
  stats,
  contas,
  onSair,
}: {
  vehicles: Vehicle[]
  deliveries: Delivery[]
  stats: DashboardStats
  contas?: OperationsOverview | null
  onSair?: () => void
}) {
  return (
    <div className="layout">
      <Sidebar onSair={onSair} />
      <main className="main">
        <Routes>
          <Route
            index
            element={
              <>
                <h1>Dashboard de Frota</h1>
                <p className="subtitle">Monitoramento em tempo real da frota logística</p>
                {contas && (
                  <p className="lv-contas" aria-label="Contas no Levaí">
                    {contas.customers} cliente(s) · {contas.drivers} motorista(s)
                    {contas.driversPending > 0 && `, ${contas.driversPending} em análise`} ·{' '}
                    {contas.operators} na operação
                  </p>
                )}
                <StatsCards stats={stats} />
                <Suspense
                  fallback={
                    <div className="fleet-map fleet-map-loading" data-testid="fleet-map-loading">
                      <h3>Mapa da Frota</h3>
                      <div
                        className="map-container"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          padding: '24px',
                        }}
                      >
                        <SkeletonText paragraph lineCount={3} />
                      </div>
                    </div>
                  }
                >
                  <FleetMap vehicles={vehicles} deliveries={deliveries} />
                </Suspense>
                <div className="charts-row">
                  <DeliveryChart stats={stats} />
                  <StatusChart stats={stats} />
                </div>
                <div className="tables-row">
                  <VehicleTable vehicles={vehicles} />
                  <DeliveryTable deliveries={deliveries} />
                </div>
              </>
            }
          />
          <Route path="veiculos" element={<VehiclesPage vehicles={vehicles} />} />
          <Route path="entregas" element={<DeliveriesPage />} />
          <Route path="telemetria" element={<TelemetryPage vehicles={vehicles} />} />
          <Route path="motoristas" element={<FilaMotoristas />} />
          <Route path="*" element={<Navigate to="/operacao" replace />} />
        </Routes>
      </main>
    </div>
  )
}

/** Dados do painel de operação, recarregados a cada 5 s enquanto ele está aberto. */
export function Operacao() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [deliveries, setDeliveries] = useState<Delivery[]>([])
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [contas, setContas] = useState<OperationsOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const { sair } = useAuth()
  const navegar = useNavigate()

  const fetchData = useCallback(async () => {
    try {
      const [v, d, s] = await Promise.all([api.getVehicles(), api.getDeliveries(), api.getStats()])
      setVehicles(v)
      setDeliveries(d)
      setStats(s)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
    marketplace
      .operationsOverview()
      .then(setContas)
      .catch(() => setContas(null))
  }, [fetchData])

  useEffect(() => {
    const interval = setInterval(() => {
      fetchData()
    }, 5000)
    return () => clearInterval(interval)
  }, [fetchData])

  if (loading || !stats) {
    return <div className="loading">Carregando dashboard...</div>
  }

  return (
    <AppContent
      vehicles={vehicles}
      deliveries={deliveries}
      stats={stats}
      contas={contas}
      onSair={async () => {
        // Primeiro sai da área protegida; senão o guarda de rota manda para o login.
        navegar('/')
        await sair()
      }}
    />
  )
}

/** Rotas do Levaí: site público, contas e uma área por papel (ADR-0022). */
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
          path="/operacao/*"
          element={
            <RequireRole papel="operacao">
              <Operacao />
            </RequireRole>
          }
        />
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
