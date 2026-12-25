// Switches the daily notification on for this device. It holds no links and no keys, and sends nothing anywhere by itself.
const $=i=>document.getElementById(i),GOOD=/^https:\/\/script\.google\.com\/(a\/[^\/?#]+\/)?macros\/s\/[\w-]+\/exec$/;
const db=()=>new Promise((ok,no)=>{const r=indexedDB.open('ring',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const get=async k=>{const d=await db();return new Promise(ok=>{const r=d.transaction('s').objectStore('s').get(k);r.onsuccess=()=>ok(r.result)})};
const set=async(k,v)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction('s','readwrite');t.objectStore('s').put(v,k);t.oncomplete=ok;t.onerror=()=>no(t.error)})};
const url64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),raw=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const say=(h,p)=>{$('h').textContent=h;$('p').textContent=p};
(async()=>{
 const q=new URLSearchParams(location.hash.slice(1)),k=q.get('k'),u=q.get('u'),fresh=k&&/^[\w-]{87}$/.test(k)&&u&&GOOD.test(u);let home=await get('url').catch(()=>null);
 if(home&&GOOD.test(home)){$('open').href=home;$('open').hidden=false;$('p').textContent='This device rings every morning.'}
 if(!fresh){if(home&&matchMedia('(display-mode:standalone)').matches)location.replace(home);return}
 if(!('serviceWorker' in navigator)||!('PushManager' in window)){say('Not in this browser','Open this page in Chrome, then try again.');return}
 const reg=await navigator.serviceWorker.register('sw.js');$('open').hidden=true;$('go').hidden=false;$('p').textContent='One notification a day. Tapping it opens your switchboard.';
 $('go').onclick=async()=>{$('go').disabled=true;try{
  if(await Notification.requestPermission()!=='granted'){say('Notifications are blocked','Allow them for this page in your browser settings, then try again.');return}
  await navigator.serviceWorker.ready;const old=await reg.pushManager.getSubscription();if(old&&url64(old.options.applicationServerKey)!==k)await old.unsubscribe();
  const s=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:raw(k)});await set('url',u);
  const code=url64(new TextEncoder().encode(JSON.stringify({e:s.endpoint,p:url64(s.getKey('p256dh')),a:url64(s.getKey('auth'))})));
  document.body.classList.add('on');say('Nearly there','Press the button to finish on your switchboard.');$('go').hidden=true;$('open').href=u+'?add='+code;$('open').textContent='Finish';$('open').hidden=false}
  catch(e){say('That did not work','Reload the page and try once more.')}finally{$('go').disabled=false}}
})();
