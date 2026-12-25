// Shows the daily notification and opens the switchboard when it is tapped.
const GOOD=/^https:\/\/script\.google\.com\/(a\/[^\/?#]+\/)?macros\/s\/[\w-]+\/exec$/;
const home=()=>new Promise(ok=>{const r=indexedDB.open('ring',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onerror=()=>ok(null);r.onsuccess=()=>{const q=r.result.transaction('s').objectStore('s').get('url');q.onsuccess=()=>ok(q.result);q.onerror=()=>ok(null)}});
self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let m={};try{m=e.data.json()}catch(x){}e.waitUntil(self.registration.showNotification(m.t||'four04',{body:m.b||'Tap to open the switchboard.',icon:'icon-192.png',badge:'badge.png',tag:'daily',renotify:!m.s,silent:!!m.s}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(home().then(u=>self.clients.openWindow(u&&GOOD.test(u)?u:'./')))});
