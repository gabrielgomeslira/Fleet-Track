/**
 * Ilustrações dos veículos do Levaí, de perfil, em estilo chapado. Decorativas: o nome e a capacidade
 * ficam no texto ao lado, então o SVG sai do leitor de tela (aria-hidden).
 */
export type TipoVeiculo = 'carro' | 'utilitario' | 'van' | 'caminhao_3_4'

const TINTA = '#1B2140'
const VIDRO = '#CFE3FF'
const RODA = '#2A2F45'
const CUBO = '#C9CEDB'

function Roda({ cx, cy = 82 }: { cx: number; cy?: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={11} fill={RODA} />
      <circle cx={cx} cy={cy} r={4.5} fill={CUBO} />
    </g>
  )
}

function Chao() {
  return <ellipse cx={100} cy={93} rx={86} ry={4} fill="#1B2140" opacity={0.08} />
}

export default function Veiculo({ tipo, cor = '#4A5BE0' }: { tipo: TipoVeiculo; cor?: string }) {
  return (
    <svg viewBox="0 0 200 100" width="100%" height="auto" aria-hidden="true" focusable="false">
      <Chao />
      {tipo === 'carro' && (
        <g>
          <path
            d="M22 78 L22 62 Q24 54 34 52 L60 50 L78 36 Q84 32 94 32 L128 32 Q138 32 146 40 L160 52 L172 55 Q180 57 180 66 L180 78 Z"
            fill={cor}
          />
          <path d="M84 40 L96 38 L118 38 L118 52 L72 52 Z" fill={VIDRO} />
          <path d="M124 38 L130 38 Q136 38 141 44 L148 52 L124 52 Z" fill={VIDRO} />
          <rect x={166} y={60} width={10} height={5} rx={2} fill="#FFD27A" />
          <rect x={22} y={62} width={6} height={5} rx={2} fill="#FF7A6B" />
          <Roda cx={56} />
          <Roda cx={150} />
        </g>
      )}
      {tipo === 'utilitario' && (
        <g>
          <path d="M18 78 L18 44 Q18 38 24 38 L118 38 L118 78 Z" fill={cor} />
          <path
            d="M118 78 L118 42 L146 42 Q154 42 160 50 L172 62 Q180 64 180 70 L180 78 Z"
            fill={cor}
          />
          <path d="M124 48 L144 48 Q150 48 154 54 L162 62 L124 62 Z" fill={VIDRO} />
          <rect x={28} y={48} width={80} height={22} rx={4} fill="#FFFFFF" opacity={0.18} />
          <rect x={170} y={66} width={8} height={5} rx={2} fill="#FFD27A" />
          <Roda cx={50} />
          <Roda cx={150} />
        </g>
      )}
      {tipo === 'van' && (
        <g>
          <path
            d="M14 80 L14 26 Q14 18 22 18 L136 18 Q150 18 158 30 L176 56 Q182 58 182 66 L182 80 Z"
            fill={cor}
          />
          <path d="M140 26 Q148 26 153 33 L166 54 L140 54 Z" fill={VIDRO} />
          <rect x={102} y={28} width={30} height={22} rx={4} fill={VIDRO} />
          <line
            x1={96}
            y1={22}
            x2={96}
            y2={78}
            stroke={TINTA}
            strokeOpacity={0.18}
            strokeWidth={2}
          />
          <rect x={24} y={30} width={62} height={34} rx={6} fill="#FFFFFF" opacity={0.18} />
          <rect x={172} y={64} width={8} height={5} rx={2} fill="#FFD27A" />
          <Roda cx={46} />
          <Roda cx={152} />
        </g>
      )}
      {tipo === 'caminhao_3_4' && (
        <g>
          <rect
            x={8}
            y={14}
            width={124}
            height={62}
            rx={6}
            fill="#FFFFFF"
            stroke={cor}
            strokeWidth={4}
          />
          <rect x={18} y={24} width={104} height={8} rx={4} fill={cor} opacity={0.18} />
          <path
            d="M132 34 L162 34 Q170 34 174 42 L186 60 Q190 62 190 70 L190 80 L132 80 Z"
            fill={cor}
          />
          <path d="M140 40 L160 40 Q165 40 168 45 L176 58 L140 58 Z" fill={VIDRO} />
          <rect x={8} y={74} width={182} height={6} rx={3} fill={TINTA} opacity={0.85} />
          <rect x={182} y={66} width={7} height={5} rx={2} fill="#FFD27A" />
          <Roda cx={36} />
          <Roda cx={62} />
          <Roda cx={160} />
        </g>
      )}
    </svg>
  )
}
