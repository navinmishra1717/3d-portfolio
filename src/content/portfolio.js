// ─────────────────────────────────────────────────────────────────────────────
//  EDIT THIS FILE to make the castle yours.
//  Every word shown in the rooms (DOM panels and in-world 3D labels) comes from here.
//  The entries below are sample content: replace them with your own.
// ─────────────────────────────────────────────────────────────────────────────

export const profile = {
  name: 'Navin Mishra',
  role: 'Software Engineer',
  location: 'Kathmandu · Remote',
  tagline: 'I build products that feel like places.',
  intro:
    'A software engineer who enjoys the whole journey, from database schema to the last pixel of a transition. I like systems that are calm under load and interfaces that feel crafted.',
  paragraphs: [
    'Over the last several years I have shipped web platforms, internal tools and real-time interfaces for teams of every size. I care about clear architecture, honest performance budgets and the small details that make software feel considered.',
    'Lately I have been exploring immersive interfaces with WebGL and Three.js, which is how this castle came to exist.',
  ],
  principles: [
    { title: 'Clarity over cleverness', text: 'Readable code outlives clever code.' },
    { title: 'Performance is a feature', text: 'Every millisecond is a design decision.' },
    { title: 'Craft the edges', text: 'Loading, empty and error states are part of the product.' },
  ],
  facts: [
    { label: 'Experience', value: '5+ years' },
    { label: 'Focus', value: 'Full-stack · Creative web' },
    { label: 'Currently', value: 'Open to interesting work' },
  ],
};

export const skills = [
  {
    category: 'Languages',
    items: [
      { name: 'JavaScript', level: 0.95 },
      { name: 'TypeScript', level: 0.9 },
      { name: 'Python', level: 0.7 },
      { name: 'SQL', level: 0.75 },
    ],
  },
  {
    category: 'Frontend',
    items: [
      { name: 'React', level: 0.95 },
      { name: 'Next.js', level: 0.85 },
      { name: 'CSS / Motion', level: 0.85 },
      { name: 'Accessibility', level: 0.75 },
    ],
  },
  {
    category: 'Backend',
    items: [
      { name: 'Node.js', level: 0.9 },
      { name: 'REST & GraphQL', level: 0.85 },
      { name: 'PostgreSQL', level: 0.8 },
      { name: 'Redis / Queues', level: 0.7 },
    ],
  },
  {
    category: 'Creative & 3D',
    items: [
      { name: 'Three.js', level: 0.85 },
      { name: 'React Three Fiber', level: 0.85 },
      { name: 'GLSL Shaders', level: 0.65 },
      { name: 'GSAP', level: 0.8 },
    ],
  },
  {
    category: 'Infrastructure',
    items: [
      { name: 'Docker', level: 0.8 },
      { name: 'AWS', level: 0.7 },
      { name: 'CI / CD', level: 0.8 },
      { name: 'Observability', level: 0.65 },
    ],
  },
];

export const projects = [
  {
    id: 'endless-castle',
    title: 'The Endless Castle',
    year: '2026',
    kind: 'Creative Development',
    summary:
      'This portfolio: a procedurally generated vertical castle with first-person falling, rotating architecture and cinematic transitions.',
    stack: ['React', 'Three.js', 'R3F', 'GSAP', 'Web Audio'],
    links: [{ label: 'Source', href: 'https://github.com/' }],
    // Optional: a GLB shown on this project's pedestal instead of the procedural artifact,
    // e.g. model: '/models/endless-castle.glb', modelScale: 0.5
  },
  {
    id: 'ledger',
    title: 'Ledger Flow',
    year: '2025',
    kind: 'Fintech Platform',
    summary:
      'Real-time reconciliation dashboard that processes millions of transactions per day with streaming updates and audit trails.',
    stack: ['TypeScript', 'Node.js', 'PostgreSQL', 'Kafka'],
    links: [{ label: 'Case study', href: '#' }],
  },
  {
    id: 'atlas',
    title: 'Atlas Maps',
    year: '2024',
    kind: 'Geospatial Product',
    summary:
      'An interactive mapping tool with vector tiles, offline caching and collaborative annotations for field teams.',
    stack: ['React', 'MapLibre', 'Service Workers', 'Go'],
    links: [{ label: 'Live', href: '#' }],
  },
  {
    id: 'sora-design',
    title: 'Sora Design System',
    year: '2023',
    kind: 'Design System',
    summary:
      'Token-driven component library with accessibility baked in, documented in Storybook and adopted across six product teams.',
    stack: ['React', 'Storybook', 'Style Dictionary'],
    links: [{ label: 'Docs', href: '#' }],
  },
  {
    id: 'pulse',
    title: 'Pulse Monitor',
    year: '2022',
    kind: 'Developer Tooling',
    summary:
      'Lightweight uptime and performance monitoring with synthetic checks, alert routing and status pages.',
    stack: ['Node.js', 'Redis', 'Grafana', 'Docker'],
    links: [{ label: 'Repository', href: '#' }],
  },
  {
    id: 'kumo',
    title: 'Kumo Chat',
    year: '2021',
    kind: 'Real-time App',
    summary: 'End-to-end encrypted team chat with presence, threads and file sharing over WebSockets.',
    stack: ['React', 'WebSockets', 'Node.js', 'MongoDB'],
    links: [{ label: 'Demo', href: '#' }],
  },
];

export const experience = [
  {
    id: 'exp-1',
    period: '2024 — Now',
    year: '2024',
    role: 'Senior Software Engineer',
    company: 'Your Company',
    summary: 'Leading frontend architecture and performance for a large product surface.',
    highlights: ['Cut page load time by 45%', 'Introduced a shared component platform', 'Mentored four engineers'],
  },
  {
    id: 'exp-2',
    period: '2022 — 2024',
    year: '2022',
    role: 'Software Engineer',
    company: 'Previous Company',
    summary: 'Built real-time features and the services behind them.',
    highlights: ['Shipped a streaming analytics pipeline', 'Owned the notification platform'],
  },
  {
    id: 'exp-3',
    period: '2020 — 2022',
    year: '2020',
    role: 'Full-stack Developer',
    company: 'Studio / Agency',
    summary: 'Delivered web products for clients across commerce, media and education.',
    highlights: ['Launched 12+ client products', 'Set up CI/CD and testing practice'],
  },
  {
    id: 'exp-4',
    period: '2019 — 2020',
    year: '2019',
    role: 'Junior Developer',
    company: 'First Company',
    summary: 'Learned the craft: shipping features, reading code, owning bugs.',
    highlights: ['First production deployment', 'Built internal tools used daily'],
  },
  {
    id: 'exp-5',
    period: '2015 — 2019',
    year: '2015',
    role: 'B.E. Computer Engineering',
    company: 'University',
    summary: 'Foundations in algorithms, systems and software design.',
    highlights: ['Graduated with distinction'],
  },
];

export const contact = {
  heading: 'Every corridor ends somewhere.',
  text: 'Have an idea, a role or a strange project? Send word and I will answer.',
  email: 'hello@example.com',
  links: [
    { label: 'GitHub', href: 'https://github.com/' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/' },
    { label: 'X / Twitter', href: 'https://x.com/' },
  ],
  // Put your resume at public/resume.pdf (or change this path).
  resume: '/resume.pdf',
};

// Room identities. Geometry and placement live in src/rooms/roomDefs.js.
export const roomMeta = [
  { id: 'about', numeral: 'I', kanji: '主', title: 'The Keeper’s Hall', subtitle: 'About Me', accent: '#ffb35c' },
  { id: 'skills', numeral: 'II', kanji: '術', title: 'The Hall of Arts', subtitle: 'Technical Skills', accent: '#a98bff' },
  { id: 'projects', numeral: 'III', kanji: '作', title: 'The Gallery of Works', subtitle: 'Projects', accent: '#ff6a4d' },
  { id: 'experience', numeral: 'IV', kanji: '歴', title: 'The Corridor of Years', subtitle: 'Experience', accent: '#ffd27a' },
  { id: 'contact', numeral: 'V', kanji: '門', title: 'The Last Gate', subtitle: 'Contact', accent: '#ff8fb0' },
];
