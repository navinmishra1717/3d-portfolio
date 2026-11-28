// ─────────────────────────────────────────────────────────────────────────────
//  Characters on the "Choose who falls" screen.
//
//  - `portrait`: image shown on the left of the information card (from /public).
//  - `theme`:    audio that plays when the character is selected and keeps looping
//                through the fall (from /public). null = the castle theme.
//  - The 3D figure uses procedural body parts:
//      outfit 'robe' (robe + open coat) | 'martial' (martial-arts jacket, wrapped forearms) | 'tailcoat' (frock coat + cloak)
//      hair 'spiky' | 'topknot' | 'short' | 'cropped' | 'slick'
//      hat 'straw-hat' | null, prop 'sword' | 'cane' | 'lantern' | null, plus colours.
//    Set `model` to a GLB (with `modelScale` / `modelOffsetY`) to use your own model instead.
//  - `motion`:   flight speeds in m/s — rise (hold Space), fall, dive (hold Shift), agility (sideways).
//  Missing files fall back gracefully (no image / castle theme / procedural body).
// ─────────────────────────────────────────────────────────────────────────────

const img = (id) => `${import.meta.env.BASE_URL}images/${id}.webp`;
const sfx = (id) => `${import.meta.env.BASE_URL}audio/${id}.mp3`;

export const characters = [
  {
    id: 'you',
    name: 'You',
    title: 'The Visitor',
    blurb: 'Fall into the castle as yourself, carrying a lantern through the endless halls.',
    accent: '#ffb35c',
    portrait: null,
    theme: null,
    outfit: 'robe',
    hat: 'straw-hat',
    hair: null,
    prop: 'lantern',
    coatLength: 1,
    colors: { inner: '#232a4a', coat: '#161a30', trim: '#a3241a', trousers: '#2b2230', sash: '#a3241a', skin: '#d7a985', hair: '#17110f', scarf: '#b22a1e' },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 7, fall: 11, dive: 21, agility: 7.5 },
    model: null,
  },
  {
    id: 'tanjiro',
    name: 'Tanjiro',
    title: 'Demon Slayer',
    blurb: 'A kind-hearted swordsman with a sharp sense of smell, fighting to protect his sister.',
    accent: '#e8553a',
    portrait: img('tanjiro'),
    theme: sfx('tanjiro'),
    outfit: 'robe',
    hair: 'spiky',
    prop: 'sword',
    coatLength: 1.2,
    colors: { inner: '#1b1517', coat: '#8e2612', trim: '#d9a441', trousers: '#241a17', sash: '#d9a441', skin: '#d7a985', hair: '#1c1110', scarf: null },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 9, fall: 11, dive: 22, agility: 8.5 },
    model: null,
  },
  {
    id: 'giyu',
    name: 'Giyu',
    title: 'Water Pillar',
    blurb: 'A calm, reserved swordsman whose movements flow like water.',
    accent: '#4f8fd6',
    portrait: img('giyu'),
    theme: sfx('giyu'),
    outfit: 'robe',
    hair: 'topknot',
    prop: 'sword',
    coatLength: 1.35,
    colors: { inner: '#141a22', coat: '#1f4a5a', trim: '#9fc7d1', trousers: '#1a2230', sash: '#9fc7d1', skin: '#d9b08e', hair: '#0f1216', scarf: null },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 9.5, fall: 10, dive: 21, agility: 9 },
    model: null,
  },
  {
    id: 'muzan',
    name: 'Muzan',
    title: 'The First Demon',
    blurb: 'Ancient, cold and calculating, the master of the castle and everything that dwells in it.',
    accent: '#d23a4a',
    portrait: img('muzan'),
    theme: sfx('muzan'),
    outfit: 'tailcoat',
    hair: 'slick',
    prop: 'cane',
    coatLength: 1.3,
    colors: { inner: '#d9d4cc', coat: '#2a1830', trim: '#b5852f', trousers: '#1a1218', sash: '#1a1218', skin: '#e2c7b4', hair: '#1a1416', scarf: null, cloak: '#120a14' },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 11, fall: 12, dive: 24, agility: 8 },
    model: null,
  },
  {
    id: 'zenitsu',
    name: 'Zenitsu',
    title: 'Thunder Breathing',
    blurb: 'Fearful until the moment he draws his blade, then gone in a single flash.',
    accent: '#f2b632',
    portrait: img('zenitsu'),
    theme: sfx('zenitsu'),
    outfit: 'robe',
    hair: 'short',
    prop: 'sword',
    coatLength: 1.1,
    colors: { inner: '#121018', coat: '#3a2a5e', trim: '#c9b8ff', trousers: '#1b1726', sash: '#c9b8ff', skin: '#dcb48f', hair: '#cfd2d8', scarf: '#c9b8ff' },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 16, fall: 10, dive: 23, agility: 10 },
    model: null,
  },
  {
    id: 'inosuke',
    name: 'Inosuke',
    title: 'Beast Breathing',
    blurb: 'Wild, reckless and raised in the mountains, always charging toward the next fight.',
    accent: '#7da0c4',
    portrait: img('inosuke'),
    theme: sfx('inosuke'),
    outfit: 'robe',
    hair: 'topknot',
    prop: 'sword',
    coatLength: 1.35,
    colors: { inner: '#2a2826', coat: '#3b3936', trim: '#b9832c', trousers: '#cfc6b4', sash: '#b9832c', skin: '#d7a985', hair: '#141012', scarf: '#e6dfd1' },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 7.5, fall: 15, dive: 32, agility: 8.5 },
    model: null,
  },
  {
    id: 'akaza',
    name: 'Akaza',
    title: 'Upper Rank Three',
    blurb: 'A martial artist who fights with bare fists and respects only strength.',
    accent: '#e04f8f',
    portrait: img('akaza'),
    theme: sfx('akaza'),
    outfit: 'martial',
    hair: 'cropped',
    prop: null,
    coatLength: 0.4,
    colors: { inner: '#6b3a2a', coat: '#6b3a2a', trim: '#efe6d6', trousers: '#2a2522', sash: '#141010', skin: '#c99872', hair: '#141010', scarf: null },
    // Flight speeds in m/s: rise (Space), normal fall, dive (Shift), and sideways agility.
    motion: { rise: 12, fall: 12.5, dive: 26, agility: 9.5 },
    model: null,
  },
];

export const characterById = Object.fromEntries(characters.map((c) => [c.id, c]));
