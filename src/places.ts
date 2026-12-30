export const span = 32000
export const wrap = (s: number) => ((s % span) + span) % span
export const coast = (s: number) => wrap(s) >= 18400 && wrap(s) < 26400
export const river = (s: number) => wrap(s) >= 10080 && wrap(s) < 16320
export const riverEdge = (s: number) => 14 + Math.sin(s * 0.017) * 3.6 + Math.sin(s * 0.042) * 1.8
export const strand = (s: number) => 31 + 8 * Math.sin(0.009 * s) + 3 * Math.sin(0.023 * s)
// Pull-offs share the road bank with the highway. A tapered opening replaces the guardrail.
export const overlooks = [
  [10640, 'Les Galets', 'River parking'],
  [11152, 'Cascade Vista', 'River parking'],
  [15040, 'Rive Verte', 'River parking'],
  [18960, 'Les Sables', 'Beach parking'],
  [19648, 'Plage Est', 'Beach parking'],
  [22288, 'Marina', 'Beach parking'],
  [23840, 'Cap Rouge', 'Cliff parking'],
  [25200, 'Soleil Ouest', 'Beach parking'],
] as const
export function turnout(s: number) {
  const station = wrap(s)
  if (station < 10600 || station > 25240) return 0
  const spot = overlooks.find(([a]) => Math.abs(a - station) < 32)
  return spot ? 6.6 * smooth((32 - Math.abs(spot[0] - station)) / 16) : 0
}
export const districts = [
  [6400, 'Val Fleuri'],
  [8320, 'Belvédère'],
  [11840, 'Les Cascades'],
  [14560, 'Pont Neuf'],
  [17440, 'Mont Olive'],
  [19680, 'Anse Dorée'],
  [22240, 'Port Azur'],
  [25120, 'Cap Soleil'],
  [28000, 'Bois Clair'],
  [30400, 'Col des Pins'],
] as const
export const entries = [
  [6140, 'Chalet Lumière', 'Chalet'],
  [6260, 'Maison de Pierre', 'House'],
  [6390, 'Café des Fleurs', 'Café'],
  [6520, 'Place des Arts', 'Square'],
  [6660, 'Le Sapin', 'Hotel'],
  [8050, 'Villa des Cimes', 'Villa'],
  [8180, 'Refuge du Col', 'Cottage'],
  [8320, 'Table du Ciel', 'Restaurant'],
  [8460, 'Clos des Alpes', 'Mansion'],
  [8580, 'Terrasse du Lac', 'Viewpoint'],
  [11480, 'Source Est', 'Petrol'],
  [11650, 'Maison du Lac', 'Villa'],
  [11840, 'Café de la Chute', 'Café'],
  [12000, 'Jardin des Eaux', 'Park'],
  [12140, 'Roches Blanches', 'Chalet'],
  [14280, 'La Passerelle', 'Restaurant'],
  [14420, 'Au Fil de l’Eau', 'Hotel'],
  [14560, 'Quai du Pont', 'Square'],
  [14700, 'Les Saules', 'Cottage'],
  [14850, 'Maison Verte', 'House'],
  [17160, 'Mas du Sud', 'House'],
  [17300, 'Station Olive', 'Petrol'],
  [17440, 'Auberge Olive', 'Restaurant'],
  [17580, 'Les Oliviers', 'Park'],
  [17720, 'Villa Toscana', 'Villa'],
  [19410, 'Villa Corail', 'Villa'],
  [19540, 'Sable Fin', 'Café'],
  [19680, 'Plage Dorée', 'Beach'],
  [19820, 'Hôtel des Dunes', 'Hotel'],
  [19950, 'Casa Bianca', 'House'],
  [21960, 'Hôtel Marina', 'Resort'],
  [22100, 'Café Bleu', 'Café'],
  [22240, 'Esplanade du Port', 'Square'],
  [22380, 'Le Nautile', 'Restaurant'],
  [22520, 'Villa Horizon', 'Mansion'],
  [24840, 'Villa des Rochers', 'Villa'],
  [24980, 'Le Phare', 'Restaurant'],
  [25120, 'Pointe du Soir', 'Viewpoint'],
  [25260, 'Les Voiles', 'Resort'],
  [25400, 'Maison du Cap', 'House'],
  [27720, 'La Clairière', 'Cabin'],
  [27860, 'Maison Sylvestre', 'Cottage'],
  [28000, 'Jardin des Pins', 'Park'],
  [28140, 'Chalet du Bois', 'Chalet'],
  [28280, 'Aire du Bois', 'Petrol'],
  [30120, 'Les Mélèzes', 'Cabin'],
  [30260, 'Les Trois Pics', 'Restaurant'],
  [30400, 'Hameau Perché', 'Chalet'],
  [30540, 'Château Argent', 'Mansion'],
  [30680, 'Col Secret', 'Viewpoint'],
] as const
export type Place = (typeof entries)[number]
export const district = (s: number) => districts.find(([a]) => Math.abs(wrap(s) - a) <= 560)
export function smooth(x: number) {
  x = Math.max(0, Math.min(1, x))
  return x * x * (3 - 2 * x)
}
export function lane(s: number) {
  const u = wrap(s),
    v = district(u)
  if (!v) return 0
  const site = nearby(s, 32)
  const off = site ? u - site[0] : 0
  const t = u - v[0] - off * (1 - smooth((Math.abs(off) - 14) / 18)),
    bend = 4.2 * Math.sin(t * 0.037) + 1.4 * Math.sin(t * 0.081) + 6 * Math.sin(t * 0.016)
  return -(42 + bend) * smooth((560 - Math.abs(t)) / 175)
}
export const villageWidth = (s: number) => 2.52 + 0.23 * Math.sin(s * 0.038)
export const onLane = (s: number, d: number) => lane(s) < -1 && d < lane(s) * 0.5
export const nearby = (s: number, r = 27) => entries.find(([a]) => Math.abs(wrap(s) - a) <= r)
export function pad(s: number) {
  const p = nearby(s)
  return p ? 8.6 * smooth((27 - Math.abs(wrap(s) - p[0])) / 14) : 0
}
export const bay = (s: number) => lane(s) - 7.6
export const bearing = (s: number) => Math.atan((lane(s + 1) - lane(s - 1)) * 0.5)
export function parkingScore(s: number, d: number, angle: number) {
  const p = nearby(s, 4)
  if (!p) return 0
  const center = p[0],
    along = Math.abs(wrap(s) - center),
    across = Math.abs(d - bay(s))
  const turn = Math.abs(Math.sin(angle - bearing(s)))
  return Math.max(0, Math.round(100 - along * 17 - across * 34 - turn * 69))
}
export const bayHeight = (s: number, d: number) => {
  const v = district(s)
  if (!v) return 0
  const grade = coast(s) ? 0.032 : river(s) ? 0.045 : 0.073
  return grade * Math.max(0, -d - 7) * smooth((560 - Math.abs(wrap(s) - v[0])) / 116)
}
export const surfaceKind = (s: number) =>
  district(s) ? (coast(s) ? 'pavers' : wrap(s) > 26500 ? 'gravel' : 'setts') : 'road'
export const markers = [
  [5760, 'Route des Alpes', 'Mountain'],
  [6400, 'Val Fleuri', 'Village'],
  [7340, 'Lac du Col', 'Lake'],
  [8320, 'Belvédère', 'Village'],
  [9660, 'Pas des Aigles', 'Cliffs'],
  [10240, 'Rivière Claire', 'River'],
  [11200, 'Chute Blanche', 'Waterfall'],
  [11840, 'Les Cascades', 'Village'],
  [13360, 'Pont de Roche', 'Bridge'],
  [14560, 'Pont Neuf', 'Village'],
  [15840, 'Gorges du Sud', 'River'],
  [16720, 'Route du Midi', 'Country'],
  [17440, 'Mont Olive', 'Village'],
  [18500, 'Corniche', 'Coast'],
  [19680, 'Anse Dorée', 'Beach'],
  [20960, 'Viaduc Marin', 'Bridge'],
  [22240, 'Port Azur', 'Resort'],
  [23780, 'Falaises Rouges', 'Cliffs'],
  [25120, 'Cap Soleil', 'Coast'],
  [26720, 'Forêt Haute', 'Forest'],
  [28000, 'Bois Clair', 'Village'],
  [29000, 'Galerie des Pins', 'Tunnel'],
  [30400, 'Col des Pins', 'Village'],
  [31500, 'Retour du Val', 'Meadow'],
] as const
