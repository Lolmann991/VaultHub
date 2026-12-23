import http from 'node:http';

const port = Number(process.env.PORT ?? 3000);
const title = process.env.TITEL ?? 'Node-Uhr';
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

http.createServer((_req, res) => {
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.end(`<!doctype html><title>${esc(title)}</title><meta http-equiv="refresh" content="1"><h1>${esc(title)}: ${new Date().toLocaleTimeString('de-DE')}</h1>`);
}).listen(port, () => console.log(`${title} läuft auf http://localhost:${port}`));
