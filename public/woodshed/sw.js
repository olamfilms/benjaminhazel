// Keeps the whole app on the phone so it opens with no signal
const V = 'woodshed-1';
const FILES = ['index.html','songs.js','music.js','audio.js','app.js','manifest.webmanifest','icon-192.png','icon-512.png','fonts/slab.woff2','fonts/figtree.woff2'];
for(let m=40;m<=74;m+=2) FILES.push(`samples/g${m}.mp3`); for(let m=28;m<=52;m+=3) FILES.push(`samples/b${m}.mp3`);
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f,{cache:'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('woodshed-') && x!==V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if(e.request.method!=='GET' || new URL(e.request.url).origin!==location.origin) return;
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r => r || fetch(e.request))); });
