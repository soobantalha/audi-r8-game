import { createElement as h, useState } from 'react'
import { createRoot, Root } from 'react-dom/client'
import { locations, local } from './route'
import { entries, homeAt, coast, river, district } from './places'
import { data } from './state'

const sites = [
  ...locations.map(([s, name, kind], i) => ({ s, name, kind, id: 'loc-' + i })),
  ...entries.map(([s, name, kind], i) => ({ s, name, kind, id: 'site-' + i })),
].sort((a, b) => a.s - b.s)
const homeFor = (p: (typeof sites)[number]) => (p.id.startsWith('site') ? homeAt(p.s) : undefined)
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
const distance = (m: number) => (m > 999 ? (m / 1000).toFixed(1) + ' km' : Math.round(m) + ' m')
function Directory({ here }: { here: number }) {
  const [query, search] = useState('')
  const [chosen, select] = useState('')
  const list = sites.filter((p) =>
    fold(
      [
        p.name,
        p.kind,
        district(p.s)?.[1],
        homeFor(p) ? 'home house driveway' : '',
        homeFor(p)?.summit ? 'summit mountain' : '',
        coast(p.s) ? 'seaside coast beach' : '',
        river(p.s) ? 'river' : '',
        p.id.startsWith('site') ? ' parking' : '',
        p.kind === 'Expressway' || p.kind === 'Ramp'
          ? 'highway bypass motorway'
          : p.kind === 'Trail' || p.kind === 'Camp'
            ? 'dirt gravel mud offroad forest mountain camp'
            : '',
      ].join(' '),
    ).includes(fold(query)),
  )
  return h(
    'div',
    { className: 'directory' },
    h('input', {
      type: 'search',
      placeholder: 'Find a place',
      value: query,
      'aria-label': 'Find a place',
      onChange: (e: { target: HTMLInputElement }) => search(e.target.value),
    }),
    h(
      'div',
      { className: 'stops' },
      list.length
        ? list.map((p) =>
            h(
              'button',
              {
                key: p.id,
                'data-act': p.id,
                'aria-pressed': chosen === p.id,
                onClick: () => select(p.id),
              },
              h(
                'span',
                { className: 'poi' },
                homeFor(p)
                  ? '⌂'
                  : p.id.startsWith('site')
                    ? 'P'
                    : data.discovered.includes(locations.findIndex((l) => l[0] === p.s))
                      ? '✓'
                      : '◆',
              ),
              h(
                'span',
                null,
                p.name,
                h(
                  'small',
                  null,
                  (homeFor(p)?.summit ? 'Summit · ' : '') +
                    p.kind +
                    '  ·  ' +
                    distance(Math.abs(p.s - local(here))),
                ),
              ),
            ),
          )
        : h('span', null, 'No matches'),
    ),
  )
}
let root: Root | undefined
export function closeDirectory() {
  root?.unmount()
  root = undefined
}
export function showDirectory(here: number) {
  root = createRoot(document.querySelector('.places')!)
  root.render(h(Directory, { here }))
}
