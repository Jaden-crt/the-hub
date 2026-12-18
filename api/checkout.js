export default function handler(_req, res) {
  return res.status(410).json({ error: 'This feature has been discontinued.' });
}
