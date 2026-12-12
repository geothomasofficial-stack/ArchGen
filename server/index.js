import app from './app.js';

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`ArchGen 3D server listening on http://localhost:${PORT}`);
});
