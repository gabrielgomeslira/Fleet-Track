/**
 * Cenas ilustradas do site do Levaí, desenhadas em SVG no próprio código (sem fotos nem pedidos a
 * terceiros). Todas decorativas: o texto da página diz o que importa.
 */

const AZUL = '#4A5BE0'
const AZUL_ESCURO = '#3442B8'
const LARANJA = '#FF8A3D'
const PAPELAO = '#E7B37C'
const PAPELAO_ESCURO = '#C98D52'
const PELE = '#F2C29B'
const TINTA = '#1B2140'
const VIDRO = '#CFE3FF'

function Caixa({ x, y, l, a }: { x: number; y: number; l: number; a: number }) {
  return (
    <g>
      <rect x={x} y={y} width={l} height={a} rx={3} fill={PAPELAO} />
      <rect x={x + l / 2 - 5} y={y} width={10} height={a} fill={PAPELAO_ESCURO} opacity={0.45} />
      <rect x={x} y={y} width={l} height={5} rx={2} fill={PAPELAO_ESCURO} opacity={0.35} />
    </g>
  )
}

/** Topo da home: van aberta com caixas, entregador levando uma caixa e o trajeto até o destino. */
export function CenaEntrega() {
  return (
    <svg viewBox="0 0 520 400" width="100%" height="auto" aria-hidden="true" focusable="false">
      <circle cx={300} cy={190} r={176} fill="#EEF1FF" />
      <circle cx={430} cy={70} r={46} fill="#FFE6D3" />

      {/* trajeto pontilhado até o pino de destino */}
      <path
        d="M120 300 C 200 250, 250 150, 380 120"
        fill="none"
        stroke={AZUL}
        strokeWidth={4}
        strokeDasharray="2 12"
        strokeLinecap="round"
      />
      <g transform="translate(380 84)">
        <path d="M0 0 C -20 0 -26 22 0 46 C 26 22 20 0 0 0 Z" fill={LARANJA} />
        <circle cx={0} cy={14} r={8} fill="#FFFFFF" />
      </g>

      {/* chão */}
      <ellipse cx={270} cy={350} rx={230} ry={16} fill={TINTA} opacity={0.07} />

      {/* van com a traseira aberta */}
      <g transform="translate(150 200)">
        <path
          d="M0 140 L0 30 Q0 16 14 16 L210 16 Q232 16 244 34 L272 82 Q282 86 282 98 L282 140 Z"
          fill={AZUL}
        />
        <path d="M216 28 Q228 28 236 40 L256 78 L216 78 Z" fill={VIDRO} />
        <rect x={150} y={30} width={50} height={36} rx={6} fill={VIDRO} />
        <rect x={272} y={102} width={9} height={7} rx={2} fill="#FFD27A" />
        {/* porta traseira aberta e carga */}
        <rect x={-46} y={16} width={40} height={118} rx={6} fill={AZUL_ESCURO} />
        <rect x={6} y={26} width={128} height={104} rx={6} fill="#1E2A6E" />
        <Caixa x={14} y={88} l={52} a={40} />
        <Caixa x={70} y={96} l={40} a={32} />
        <Caixa x={24} y={52} l={40} a={34} />
        <Caixa x={72} y={64} l={34} a={30} />
        <g>
          <circle cx={64} cy={140} r={21} fill="#2A2F45" />
          <circle cx={64} cy={140} r={8} fill="#C9CEDB" />
          <circle cx={226} cy={140} r={21} fill="#2A2F45" />
          <circle cx={226} cy={140} r={8} fill="#C9CEDB" />
        </g>
      </g>

      {/* entregador com uma caixa */}
      <g transform="translate(58 196)">
        <rect x={22} y={92} width={16} height={56} rx={7} fill={TINTA} />
        <rect x={42} y={92} width={16} height={56} rx={7} fill={TINTA} />
        <rect x={20} y={146} width={20} height={8} rx={4} fill="#2A2F45" />
        <rect x={40} y={146} width={20} height={8} rx={4} fill="#2A2F45" />
        <rect x={16} y={34} width={48} height={66} rx={18} fill={LARANJA} />
        <circle cx={40} cy={16} r={16} fill={PELE} />
        <path d="M24 12 Q26 -2 40 -2 Q56 -2 58 12 L58 8 Q50 4 24 8 Z" fill={TINTA} />
        <rect x={20} y={2} width={40} height={8} rx={4} fill={AZUL} />
        <Caixa x={30} y={46} l={54} a={42} />
        <circle cx={34} cy={74} r={7} fill={PELE} />
        <circle cx={80} cy={74} r={7} fill={PELE} />
      </g>
    </svg>
  )
}

/** Faixa dos motoristas: pessoa ao lado de um utilitário, com moedas subindo. */
export function CenaMotorista() {
  return (
    <svg viewBox="0 0 360 260" width="100%" height="auto" aria-hidden="true" focusable="false">
      <circle cx={190} cy={130} r={120} fill="#FFFFFF" opacity={0.16} />
      <ellipse cx={180} cy={232} rx={150} ry={10} fill={TINTA} opacity={0.12} />
      <g transform="translate(110 112)">
        <path d="M0 116 L0 30 Q0 22 8 22 L120 22 L120 116 Z" fill="#FFFFFF" />
        <path
          d="M120 116 L120 34 L158 34 Q168 34 174 44 L190 70 Q198 72 198 82 L198 116 Z"
          fill="#FFFFFF"
        />
        <path d="M128 42 L156 42 Q163 42 167 49 L178 66 L128 66 Z" fill={VIDRO} />
        <rect x={14} y={40} width={92} height={30} rx={6} fill={AZUL} opacity={0.15} />
        <circle cx={40} cy={116} r={17} fill="#2A2F45" />
        <circle cx={40} cy={116} r={6} fill="#C9CEDB" />
        <circle cx={162} cy={116} r={17} fill="#2A2F45" />
        <circle cx={162} cy={116} r={6} fill="#C9CEDB" />
      </g>
      <g transform="translate(46 82)">
        <rect x={20} y={88} width={14} height={58} rx={6} fill={TINTA} />
        <rect x={38} y={88} width={14} height={58} rx={6} fill={TINTA} />
        <rect x={14} y={34} width={44} height={62} rx={16} fill={LARANJA} />
        <circle cx={36} cy={18} r={15} fill={PELE} />
        <path d="M21 14 Q22 2 36 2 Q50 2 52 14 L52 10 Q44 6 21 10 Z" fill={TINTA} />
        <rect
          x={52}
          y={44}
          width={30}
          height={12}
          rx={6}
          fill={PELE}
          transform="rotate(-30 52 50)"
        />
      </g>
      <g fill="#FFD27A" stroke="#E0A93A" strokeWidth={2}>
        <circle cx={118} cy={52} r={13} />
        <circle cx={146} cy={28} r={10} />
        <circle cx={96} cy={22} r={8} />
      </g>
    </svg>
  )
}

/** Ícones redondos dos quatro passos de "Como funciona". */
export function IconePasso({ passo }: { passo: 1 | 2 | 3 | 4 }) {
  const cores = ['#E9ECFF', '#FFE6D3', '#DDF5E9', '#FFF1C9'] as const
  return (
    <svg viewBox="0 0 64 64" width={56} height={56} aria-hidden="true" focusable="false">
      <circle cx={32} cy={32} r={32} fill={cores[passo - 1]} />
      {passo === 1 && (
        <g>
          <path d="M32 14 C 22 14 18 26 32 44 C 46 26 42 14 32 14 Z" fill={LARANJA} />
          <circle cx={32} cy={25} r={5} fill="#FFFFFF" />
          <ellipse cx={32} cy={48} rx={10} ry={3} fill={TINTA} opacity={0.15} />
        </g>
      )}
      {passo === 2 && (
        <g>
          <Caixa x={17} y={28} l={30} a={20} />
          <Caixa x={22} y={14} l={20} a={15} />
        </g>
      )}
      {passo === 3 && (
        <g>
          <rect x={16} y={18} width={32} height={28} rx={6} fill="#2BB673" />
          <path
            d="M24 32 L30 38 L41 26"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {passo === 4 && (
        <g>
          <path d="M14 40 L14 24 Q14 20 18 20 L38 20 L38 40 Z" fill={AZUL} />
          <path d="M38 40 L38 26 L46 26 Q49 26 51 29 L54 34 L54 40 Z" fill={AZUL} />
          <circle cx={22} cy={42} r={5} fill={TINTA} />
          <circle cx={46} cy={42} r={5} fill={TINTA} />
        </g>
      )}
    </svg>
  )
}

/** Ilustração lateral das telas de login e cadastro. */
export function CenaConta() {
  return (
    <svg viewBox="0 0 360 300" width="100%" height="auto" aria-hidden="true" focusable="false">
      <circle cx={180} cy={150} r={130} fill="#EEF1FF" />
      <rect x={110} y={40} width={140} height={230} rx={22} fill={TINTA} />
      <rect x={120} y={56} width={120} height={196} rx={12} fill="#FFFFFF" />
      <rect x={132} y={70} width={96} height={64} rx={8} fill="#E9ECFF" />
      <path
        d="M140 120 C 160 100, 180 110, 200 86"
        fill="none"
        stroke={AZUL}
        strokeWidth={3}
        strokeDasharray="2 7"
        strokeLinecap="round"
      />
      <path d="M206 78 C 198 78 196 88 206 98 C 216 88 214 78 206 78 Z" fill={LARANJA} />
      <rect x={132} y={146} width={96} height={12} rx={6} fill="#E4E7F0" />
      <rect x={132} y={166} width={70} height={12} rx={6} fill="#E4E7F0" />
      <rect x={132} y={196} width={96} height={30} rx={15} fill={AZUL} />
      <Caixa x={252} y={210} l={56} a={44} />
      <Caixa x={262} y={174} l={38} a={32} />
    </svg>
  )
}

/** Cartão "Para você": sofá e caixas de mudança esperando o frete. */
export function CenaPessoa() {
  return (
    <svg viewBox="0 0 240 150" width="100%" height="auto" aria-hidden="true" focusable="false">
      <circle cx={170} cy={60} r={52} fill="#FFFFFF" opacity={0.6} />
      <ellipse cx={120} cy={134} rx={104} ry={7} fill={TINTA} opacity={0.08} />
      <g transform="translate(26 62)">
        <rect x={0} y={22} width={118} height={40} rx={12} fill={AZUL} />
        <rect x={10} y={0} width={98} height={36} rx={12} fill={AZUL_ESCURO} />
        <rect x={-6} y={18} width={22} height={46} rx={10} fill={AZUL_ESCURO} />
        <rect x={102} y={18} width={22} height={46} rx={10} fill={AZUL_ESCURO} />
        <rect x={8} y={62} width={8} height={10} rx={2} fill={TINTA} />
        <rect x={102} y={62} width={8} height={10} rx={2} fill={TINTA} />
      </g>
      <Caixa x={160} y={92} l={48} a={40} />
      <Caixa x={168} y={58} l={34} a={34} />
      <Caixa x={206} y={106} l={24} a={26} />
    </svg>
  )
}

/** Cartão "Para lojas": fachada com toldo e pacotes prontos para sair. */
export function CenaLoja() {
  return (
    <svg viewBox="0 0 240 150" width="100%" height="auto" aria-hidden="true" focusable="false">
      <circle cx={70} cy={56} r={50} fill="#FFFFFF" opacity={0.6} />
      <ellipse cx={120} cy={134} rx={104} ry={7} fill={TINTA} opacity={0.08} />
      <rect x={34} y={42} width={130} height={90} rx={6} fill="#FFFFFF" />
      <path d="M28 30 H170 L164 54 H34 Z" fill={LARANJA} />
      <g fill="#FFFFFF" opacity={0.85}>
        <path d="M48 30 L44 54 H58 L60 30 Z" />
        <path d="M84 30 L82 54 H96 L96 30 Z" />
        <path d="M120 30 L120 54 H134 L132 30 Z" />
        <path d="M156 30 L158 54 H164 L170 30 Z" />
      </g>
      <rect x={48} y={68} width={50} height={40} rx={4} fill={VIDRO} />
      <rect x={110} y={68} width={38} height={64} rx={4} fill={AZUL} opacity={0.85} />
      <circle cx={140} cy={102} r={2.5} fill="#FFFFFF" />
      <Caixa x={176} y={98} l={38} a={34} />
      <Caixa x={184} y={70} l={26} a={28} />
    </svg>
  )
}
