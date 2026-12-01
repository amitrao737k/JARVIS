// [HUD-POLISH]: Canonical catalog of all 28 procedural 3D particle formations and context-driven prompt/reply/mood shape inference
export const PARTICLE_SHAPES = [
  { id: 'flock', label: 'Ambient Flock' },
  { id: 'humanoid', label: 'Humanoid Bust' },
  { id: 'brain', label: 'Neural Brain' },
  { id: 'eye', label: 'Iris Eye' },
  { id: 'hand', label: 'Cyber Hand' },
  { id: 'dna', label: 'DNA Helix' },
  { id: 'heart', label: '3D Heart' },
  { id: 'arc_reactor', label: 'Arc Reactor' },
  { id: 'gyroscope', label: 'Gyroscope' },
  { id: 'atom', label: 'Atomic Orbitals' },
  { id: 'globe', label: 'Planetary Globe' },
  { id: 'satellite', label: 'Orbital Satellite' },
  { id: 'shield', label: 'Aegis Shield' },
  { id: 'prism', label: 'Optical Prism' },
  { id: 'crown', label: 'Sovereign Crown' },
  { id: 'hourglass', label: 'Time Hourglass' },
  { id: 'compass', label: 'Azimuth Compass' },
  { id: 'soundwave', label: 'Soundwave Matrix' },
  { id: 'galaxy', label: 'Spiral Galaxy' },
  { id: 'saturn', label: 'Ringed Saturn' },
  { id: 'torus_knot', label: 'Torus Knot' },
  { id: 'tesseract', label: '4D Tesseract' },
  { id: 'mobius', label: 'Mobius Ribbon' },
  { id: 'vortex', label: 'Quantum Vortex' },
  { id: 'infinity', label: 'Infinity Loop' },
  { id: 'wave_grid', label: 'Wave Grid' },
  { id: 'phoenix', label: 'Solar Phoenix' },
  { id: 'supernova', label: 'Supernova Burst' },
];

export function getShapeLabel(shapeId) {
  if (!shapeId || shapeId === 'auto') return 'Auto';
  const match = PARTICLE_SHAPES.find((s) => s.id === shapeId);
  return match ? match.label : shapeId;
}

// [HUD-POLISH]: Analyze prompt + response keywords and AI mood to choose a matching 3D formation
export function inferShapeFromPrompt(prompt = '', reply = '', mood = 'neutral') {
  const text = `${prompt} ${reply}`.toLowerCase();
  if (!text.trim()) return null;

  if (/(crown|best|royal|top|award|champion|king|queen)/.test(text)) return 'crown';
  if (/(movie|cinema|film|sci-fi|entertainment|recommend|watch|netflix|prism)/.test(text)) return 'prism';
  if (/(weather|mausam|climate|rain|temp|temperature|forecast|travel|world|earth|globe|city)/.test(text)) return 'globe';
  if (/(jarvis|reactor|iron man|tony stark|stark)/.test(text)) return 'arc_reactor';
  if (/(code|python|javascript|react|async|algorithm|programming|software|tech|api|sql|bug|tesseract)/.test(text)) return 'tesseract';
  if (/(saturn|rings|jupiter)/.test(text)) return 'saturn';
  if (/(atom|quantum|physics|chemistry|nuclear|particle)/.test(text)) return 'atom';
  if (/(space|star|galaxy|planet|cosmos|universe|astronomy|nasa)/.test(text)) return 'galaxy';
  if (/(dna|gene|genetics|biology|cell|evolution)/.test(text)) return 'dna';
  if (/(heart|love|cardio|pulse|health|medical|doctor)/.test(text)) return 'heart';
  if (/(human|person|robot|android|face|avatar)/.test(text)) return 'humanoid';
  if (/(plan|focus|strategy|compass|direction|roadmap|goal)/.test(text)) return 'compass';
  if (/(think|brain|mind|memory|neural|learn|study)/.test(text)) return 'brain';
  if (/(voice|sound|audio|music|song|listen|speak|hindi)/.test(text)) return 'soundwave';
  if (/(time|clock|hour|schedule|timer|deadline)/.test(text)) return 'hourglass';
  if (/(news|signal|satellite|network|internet|wireless)/.test(text)) return 'satellite';
  if (/(security|password|shield|protect|encrypt|auth|warn|danger|error)/.test(text)) return 'shield';
  if (/(spin|balance|gyro|physics|motion)/.test(text)) return 'gyroscope';

  if (mood === 'alert') return 'shield';
  if (mood === 'happy') return 'supernova';
  return null;
}
