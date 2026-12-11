// App colors: 4 solid + 4 gradients. Only these presets can be picked (no custom color picker).
// accent = solid color for text, icons and rings; grad = fill for buttons and tiles.
export const ACCENTS = [
  { id: 'orange', accent: '#ff5a36', accent2: '#ff7a4d', grad: 'linear-gradient(135deg, #ff7a4d, #ff5a36)' },
  { id: 'blue', accent: '#3b82f6', accent2: '#60a5fa', grad: 'linear-gradient(135deg, #60a5fa, #3b82f6)' },
  { id: 'green', accent: '#16b364', accent2: '#3ccf7f', grad: 'linear-gradient(135deg, #3ccf7f, #16b364)' },
  { id: 'purple', accent: '#9b5cf6', accent2: '#b388fa', grad: 'linear-gradient(135deg, #b388fa, #9b5cf6)' },
  { id: 'sunset', accent: '#ff6a3d', accent2: '#ffb36b', grad: 'linear-gradient(135deg, #ff4d6d, #ff8a3d 55%, #ffc46b)' },
  { id: 'ocean', accent: '#1e9bd8', accent2: '#06b6d4', grad: 'linear-gradient(135deg, #06b6d4, #3b6ef6)' },
  { id: 'aurora', accent: '#2fb69a', accent2: '#8b5cf6', grad: 'linear-gradient(135deg, #22c55e, #14b8a6 45%, #8b5cf6)' },
  { id: 'fire', accent: '#f05a28', accent2: '#f59e0b', grad: 'linear-gradient(135deg, #e11d48, #f05a28 50%, #f59e0b)' },
];
export const accentOf = (id) => ACCENTS.find((a) => a.id === id) || ACCENTS[0];
export function applyAccent(id) {
  const a = accentOf(id), s = document.documentElement.style;
  s.setProperty('--accent', a.accent); s.setProperty('--accent2', a.accent2); s.setProperty('--grad', a.grad);
}
