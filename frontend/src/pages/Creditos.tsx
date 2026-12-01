import LayoutPublico from './LayoutPublico'

const FOTOS = [
  { autor: 'Vitaly Gariev', onde: 'Para você', link: 'https://unsplash.com/photos/wS40ELZROLE' },
  { autor: 'Rifki Kurniawan', onde: 'Para lojas', link: 'https://unsplash.com/photos/k63Or81F8-M' },
  {
    autor: 'Polina Kuzovkova',
    onde: 'Para motoristas',
    link: 'https://unsplash.com/photos/zxsh85YyplA',
  },
  {
    autor: 'Claudio Schwarz',
    onde: 'Seja motorista',
    link: 'https://unsplash.com/photos/a85IYeAXgxU',
  },
] as const

/** Créditos de fotos, ilustrações, ícones e dados de mapa usados no site. */
export default function Creditos() {
  return (
    <LayoutPublico>
      <section className="lv-area lv-creditos">
        <h1>Créditos</h1>
        <h2>Fotos</h2>
        <ul>
          {FOTOS.map((f) => (
            <li key={f.link}>
              {f.onde}: foto de <a href={f.link}>{f.autor}</a> no Unsplash (Licença Unsplash).
            </li>
          ))}
        </ul>
        <h2>Ilustrações e ícones</h2>
        <ul>
          <li>
            Ilustrações do <a href="https://undraw.co">unDraw</a>, de Katerina Limpitsouni.
          </li>
          <li>
            Ícones do <a href="https://lucide.dev">Lucide</a> (licença ISC).
          </li>
        </ul>
        <h2>Mapas e endereços</h2>
        <ul>
          <li>
            Mapas com dados do <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>,
            servidos pelo <a href="https://openfreemap.org">OpenFreeMap</a>.
          </li>
          <li>
            Busca de CEP pelo <a href="https://viacep.com.br">ViaCEP</a> e de endereço pelo{' '}
            <a href="https://photon.komoot.io">Photon</a>.
          </li>
        </ul>
      </section>
    </LayoutPublico>
  )
}
