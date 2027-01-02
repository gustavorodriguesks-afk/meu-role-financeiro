// Rede primeiro (pega atualizações); sem internet, usa a cópia guardada.
const CACHE = 'meucaixa-45';
const ARQS = ['./', 'index.html', 'style.css', 'app.js', 'nota.js', 'sync.js', 'ajustes.js', 'extras.js', 'novas.js', 'manifest.webmanifest', 'calendario.html', 'calendario.webmanifest', 'icon-cal-192.png', 'icon-cal-512.png', 'icon-192.png', 'icon-512.png', 'som-entrada.mp3', 'som-saida.mp3', 'som-clique.mp3', 'som-abertura.mp3', 'som-pagamento.mp3', 'som-fechamento.mp3'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQS.map(a => new Request(a, { cache: 'reload' }))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  // 'no-cache' confere com o servidor: sem isso o navegador segura a versão antiga por 10 minutos.
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
