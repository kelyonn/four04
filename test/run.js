const {make}=require('./env.js');const crypto=require('crypto');let pass=0,fail=0;
const T=(n,v)=>{if(v)pass++;else{fail++;console.log('FAIL',n)}};
const J=(o,code=200,headers={})=>({code,body:JSON.stringify(o),headers});const b64=s=>Buffer.from(s).toString('base64');
const blobSha=s=>crypto.createHash('sha1').update('blob '+Buffer.byteLength(s)+'\0'+s).digest('hex');
const words=(seed,n)=>Array.from({length:n},(_,i)=>'w'+((i*7919+seed*104729)%9973)).join(' ');
const html=(t,h,body,extra='')=>({code:200,headers:{'Content-Type':'text/html; charset=utf-8'},body:`<html><head><title>${t}</title></head><body><nav><a href="/docs/guide/">Guide</a></nav><h1>${h}</h1><p>${body}</p>${extra}</body></html>`});
// ---------- the pretend world ----------
function world(){
 const W={repos:{},web:{},saved:{},moved:{},prs:[],made:[],issues:0,scopes:'public_repo',limit:false,forbidPr:false};
 W.repo=(n,files,o={})=>W.repos[n]={files,o:{full_name:n,name:n.split('/')[1],owner:{login:n.split('/')[0]},default_branch:'main',stargazers_count:900,archived:false,disabled:false,fork:false,private:false,has_pull_requests:true,pull_request_creation_policy:'all',...o},hist:{},commits:{},branches:{}};
 W.net=(url,o,ctx)=>{const m=(o.method||'get').toLowerCase(),u=new URL(url);if(u.host==='api.github.com'){
   if(o.headers.Authorization!=='Bearer KEY')return J({},401);if(W.limit)return J({},403,{'X-RateLimit-Remaining':'0'});
   const p=u.pathname,q=u.searchParams,body=o.payload?JSON.parse(o.payload):null;let r;
   if(p==='/user')return J({login:'kelyonn'},200,{'X-OAuth-Scopes':W.scopes});
   if(p==='/search/repositories')return J({items:q.get('q').includes('language:python')&&q.get('page')==='1'?Object.values(W.repos).filter(r=>!r.copy).map(r=>r.o):[]});
   if(p==='/search/issues')return J({total_count:W.issues});
   r=p.match(/^\/repos\/([^/]+\/[^/]+)(\/.*)?$/);if(!r)return J({},404);const R=W.repos[r[1]],s=r[2]||'';if(!R)return J({},404);
   if(!s)return J(R.o);const files=ref=>ref&&R.branches[ref]?R.branches[ref]:R.files;
   if(s==='/readme')return R.files['README.md']!==undefined?J({path:'README.md'}):J({},404);
   if(s.startsWith('/contents/')){const f=decodeURIComponent(s.slice(10));
     if(m==='put'){const B=R.branches[body.branch];if(!R.copy)throw Error('wrote to a project that is not ours');if(blobSha(B[f])!==body.sha)return J({},409);B[f]=Buffer.from(body.content,'base64').toString('utf8');W.made.push({commit:r[1],f,body});return J({},200)}
     const F=files(q.get('ref'));if(F[f]!==undefined)return J({path:f,sha:blobSha(F[f]),content:b64(F[f]).replace(/(.{60})/g,'$1\n')});return Object.keys(F).some(k=>k.startsWith(f+'/'))?J([]):J({},404)}
   if(s.startsWith('/git/trees/'))return J({truncated:!!R.trunc,tree:Object.keys(R.files).flatMap(f=>[{path:f,type:'blob'},...f.split('/').slice(0,-1).map((_,i,a)=>({path:a.slice(0,i+1).join('/'),type:'tree'}))])});
   if(s==='/commits')return J(R.hist[q.get('path')]?[{sha:R.hist[q.get('path')]}]:[]);
   if(s.startsWith('/commits/'))return J({files:R.commits[s.slice(9)]});
   if(s==='/forks'&&m==='post'){const n='kelyonn/'+R.o.name;W.repos[n]={copy:1,files:{...R.files},o:{...R.o,full_name:n},branches:{},hist:{},commits:{},wait:1};W.made.push({fork:r[1]});return J({full_name:n},202)}
   if(s.startsWith('/git/ref/heads/'))return J({object:{sha:'HEADSHA'}});
   if(s==='/git/refs'){if(!R.copy)throw Error('branch on a project that is not ours');if(R.wait){R.wait=0;return J({},404)}const b=body.ref.slice(11);if(R.branches[b])return J({message:'Reference already exists'},422);R.branches[b]={...R.files};return J({},201)}
   if(s==='/pulls'&&m==='post'){if(W.forbidPr)return J({},403);W.prs.push({...body,to:r[1]});return J({html_url:`https://github.com/${r[1]}/pull/7`},201)}
   if(s.startsWith('/pulls/'))return J(W.pr||{state:'open'});if(s==='/pulls')return J(W.list||[]);
   return J({},404)}
  if(u.host==='web.archive.org'){if(u.pathname.startsWith('/cdx')){const t=u.searchParams.get('url'),is3=/30\[/.test(u.search)||u.searchParams.getAll('filter').some(f=>f.startsWith('statuscode:30'));const hit=is3?W.moved[t]:W.saved[t];return J(hit?[['timestamp'],[W.savedAt||'20240301000000']]:[['timestamp']])}
   const x=url.match(/id_\/(.*)$/)[1];if(W.moved[x]&&o.followRedirects===false)return{code:302,headers:{Location:'https://web.archive.org/web/20240301000000id_/'+W.moved[x]}};return W.saved[x]||{code:404}}
  if(u.host==='fcm.googleapis.com'){W.push=(W.push||[]);W.push.push(o);return{code:W.pushCode||201}}
  const x=W.web[url];if(x)return typeof x==='string'?{code:301,headers:{Location:x}}:x;if(/^https:\/\/nowhere\./.test(url))return{throw:'DNS error: '+url};if(/^https:\/\/slow\./.test(url))return{throw:'Timeout: '+url};if(/^https:\/\/blocked\./.test(url))return{code:403};if(/^https:\/\/broken\./.test(url))return{code:500};return{code:404,headers:{'Content-Type':'text/html'},body:'<title>404</title>'}};
 const c=make(W.net);c._props.GITHUB_KEY='KEY';W.c=c;return W}
const nights=(c,n)=>{for(let i=0;i<n;i++){c._later(864e5);c.look();c.chase()}};
const docs=W=>{// a docs site that moved one page
 const D='https://docs.site.io',t=words(1,400);W.web[D+'/']=html('Site Docs','Site',words(9,80),'<a href="/guide/install-tool">Install the tool</a><a href="/guide/other">Install other</a>');
 W.web[D+'/guide/install-tool']=html('Install the tool | Site Docs','Install the tool',t+' extra words here now','<h2 id="macos">macOS</h2>');W.web[D+'/guide/other']=html('Install other | Site Docs','Install other',words(4,300));
 W.saved[D+'/old/installation']=html('Install the tool | Site Docs','Install the tool',t);return D};
// ---------- reading links ----------
{const {c}=world(),x=s=>[...c.extract_(s)].map(l=>l.raw);
 T('plain, brackets, title',JSON.stringify(x('[a](https://a.io/x_(y)) and [b](docs/b.md "hi")'))===JSON.stringify(['https://a.io/x_(y)','docs/b.md']));
 T('reference, html, angle',x('[r]: https://r.io/a\n<a href="https://h.io">h</a> <https://z.io>').length===3);
 T('skips code',x('```\n[a](https://a.io)\n```\n`[b](https://b.io)`\n~~~\n[c](https://c.io)\n~~~').length===0);
 T('badge link counted once, picture not',JSON.stringify(x('[![CI](https://img/x.svg)](https://ci.io/run)'))==='["https://ci.io/run"]');
 T('skips anchors, mail, templates',x('[a](#top) [b](mailto:a@b.c) [d](https://x.io/{id})').length===0);
 T('line and words',(l=>l.line===2&&l.label==='The guide')(c.extract_('\n[**The guide**](https://g.io)')[0]));
 T('code in link words',x('[`tool`](https://t.io/a)').length===1);
 for(const [t,w] of[['You must sign our CLA before we merge','signed agreement'],['All commits need Signed-off-by','signed statement'],['Please do not submit PRs that only fix typos','small fixes'],['We do not accept AI-generated pull requests','automated'],['Automated PRs will be closed','automated'],['Please open an issue first before you send a pull request','issue first']])T('rule: '+t,c.rules_(t).includes(w));
 T('friendly rules pass',c.rules_('Fork the repo, make a branch and open a pull request. Documentation fixes are very welcome!')==='');
 T('link inside a link: left alone',x('[a]([https://a.io](https://b.io/x))').every(r=>r==='https://b.io/x'));
 T('GitHub pages that hide from visitors are never judged',['https://github.com/a/b/stargazers','https://github.com/a/b/issues/new','https://github.com/orgs/a/discussions'].every(c.unsure_)&&!['https://github.com/a/b','https://github.com/a/b/','https://github.com/a/b#x','https://github.com/a/b/blob/main/x.md','https://github.com/a','https://docs.site.io/a/b/c'].some(c.unsure_));
 T('relative path',c.rel_('docs/a/README.md','docs/b/x y.md')==='../b/x%20y.md'&&c.rel_('README.md','docs/x.md')==='docs/x.md');T('climbing out of the repo',c.join_('docs','../../x')==='')}
// ---------- a moved website page, start to finish ----------
{const W=world(),c=W.c,D=docs(W),md=`# Lib\r\n\r\nSee [the install guide](${D}/old/installation#macos), again [here](${D}/old/installation#macos) and [longer](${D}/old/installation#macos-2).\r\nAlso [x](https://nowhere.zz/a) [y](https://blocked.io/a) [z](https://slow.io/a) [q](https://broken.io/a) ünï\r\n`;
 W.repo('acme/lib',{'README.md':md});c.setup();T('three timers',c._trig.length===3&&c._trig.map(t=>t.h).join()==='2,4,9');
 c.look();let w=c.rows_('Watch');T('dead ones only: '+w.map(x=>x.raw),w.length===3&&!w.some(x=>/blocked|slow|broken/.test(x.raw)));
 c.chase();T('same day counts once',c.rows_('Watch').every(x=>x.days==='1'));nights(c,1);T('two days: nothing yet',c.fixes_().length===0);nights(c,1);
 let f=c.fixes_('waiting');T('one fix after three days',f.length===1);f=f[0];T('right address: '+(f&&f.neu),f&&f.neu===D+'/guide/install-tool#macos');T('reasons: '+(f&&f.why),/Same title/.test(f.why)&&/% of the old text/.test(f.why)&&/section/.test(f.why));
 T('nothing was sent',W.made.length===0&&W.prs.length===0);
 const b=c.board();T('page data',b.fixes.length===1&&b.fixes[0].line==='3'&&b.ready&&b.week===0);
 c.approve(f.id,'My title','My words');T('approved, not out',c.fix_(f.id).status==='approved'&&W.prs.length===0);c.sendApproved();T('waits ten seconds',W.prs.length===0&&c._trig.some(t=>t.getHandlerFunction()==='sendApproved'));
 c.undo(f.id);c._later(60000);c.sendApproved();T('undo stops it',W.prs.length===0&&c.fix_(f.id).status==='waiting');
 c.approve(f.id,'My title','My words');c._later(20000);c.sendApproved();T('one pull request',W.prs.length===1);const pr=W.prs[0];T('from his copy, his words',pr.head==='kelyonn:fix-link-'+f.id.slice(0,6)&&pr.title==='My title'&&pr.body==='My words'&&pr.to==='acme/lib');
 const cm=W.made.find(x=>x.commit);T('only his copy is written',cm.commit==='kelyonn/lib');T('no author line added',!('author'in cm.body)&&!('committer'in cm.body)&&!/co-authored/i.test(cm.body.message));
 const now=Buffer.from(cm.body.content,'base64').toString();T('both links changed, the longer one and all else untouched',now===md.replace(`installation#macos),`,'@1').replace(`installation#macos) and`,'@2').replace(D+'/old/@1',D+'/guide/install-tool#macos),').replace(D+'/old/@2',D+'/guide/install-tool#macos) and'));
 T('shows as sent',c.board().log[0].status==='sent'&&c.board().week===1);T('no late undo',(()=>{try{c.undo(f.id)}catch(e){return /Too late/.test(e.message)}})());
 c._later(864e5);W.pr={state:'closed',merged_at:'x'};c.chase();T('merged noticed',c.fix_(f.id).status==='merged');nights(c,4);T('never a second fix for that project',c.fixes_().length===1);T('no leftover timers',c._trig.length===3)}
// ---------- not sure means leave it ----------
{const run=(name,edit,want=0)=>{const W=world(),D=docs(W);W.repo('acme/lib',{'README.md':`[the install guide](${D}/old/installation)`});edit(W,D);W.c.setup();W.c.look();nights(W.c,3);T(name+' -> '+W.c.rows_('Watch').map(x=>x.state),W.c.fixes_('waiting').length===want);return W};
 run('control',()=>{},1);
 run('no saved copy',W=>{W.saved={}});
 run('worked for someone last week',W=>{W.savedAt='20270108000000'});
 run('different text and title',(W,D)=>{W.web[D+'/guide/install-tool']=html('Setup | Site Docs','Setup',words(77,400))});
 run('only the title matches',(W,D)=>{W.web[D+'/guide/install-tool']=html('Install the tool | Site Docs','Install the tool',words(77,400))});
 run('two pages fit equally',(W,D)=>{W.web[D+'/guide/other']=W.web[D+'/guide/install-tool']});
 run('site says fine to anything',(W,D)=>{W.web[D+'/four04-no-such-page']=W.web[D+'/guide/install-tool']});
 run('someone is on it',W=>{W.issues=1});
 run('comes back to life',(W,D)=>{const c=W.c,o=c.chase;let n=0;c.chase=()=>{if(++n===2)W.web[D+'/old/installation']=html('a','a','a');o()}});
 run('project started a CLA rule',W=>{W.repos['acme/lib'].files['CONTRIBUTING.md']='Sign the CLA'});
 run('team only',W=>{W.repos['acme/lib'].o.pull_request_creation_policy='collaborators_only'});
 run('pull requests off',W=>{W.repos['acme/lib'].o.has_pull_requests=false});
 run('generated README',W=>{W.repos['acme/lib'].files['README.md']='<!-- auto-generated, do not edit -->\n'+W.repos['acme/lib'].files['README.md']});
 const X=run('site forwarded it',(W,D)=>{W.moved[D+'/old/installation']=D+'/short';W.web[D+'/short']=D+'/guide/install-tool'},1);T('uses the final address',X.c.fixes_()[0].neu==='https://docs.site.io/guide/install-tool'&&/used to send/.test(X.c.fixes_()[0].why));
 run('missing section',(W)=>{W.repos['acme/lib'].files['README.md']='[g](https://docs.site.io/old/installation#gone)'})}
// ---------- files inside GitHub ----------
{const go=(edit,md='[Design notes](docs/design.md#goals)')=>{const W=world(),c=W.c;W.repo('acme/kit',{'README.md':md,'docs/arch/design.md':'# Goals\ntext','docs/arch/other.md':'x'});const R=W.repos['acme/kit'];R.hist['docs/design.md']='c1';R.commits.c1=[{status:'renamed',previous_filename:'docs/design.md',filename:'docs/arch/design.md'}];edit&&edit(R,W);c.setup();c.look();nights(c,2);return[c,c.fixes_('waiting')[0],W]};
 let [c,f,W]=go();T('renamed file, short link kept short: '+(f&&f.rawNeu),f&&f.rawNeu==='docs/arch/design.md#goals'&&f.neu.endsWith('/acme/kit/blob/main/docs/arch/design.md#goals'));T('two reasons',f&&/history/.test(f.why)&&/there now/.test(f.why));
 c.approve(f.id);c._later(20000);c.sendApproved();T('file fix sent',W.prs.length===1&&/docs\/arch\/design\.md#goals/.test(Buffer.from(W.made.find(x=>x.commit).body.content,'base64').toString()));
 T('section gone: left',!go(R=>{R.files['docs/arch/design.md']='# Other'})[1]);T('just deleted: left',!go(R=>{R.commits.c1=[{status:'removed',filename:'docs/design.md',sha:'zz'}]})[1]);
 T('same file moved without a record',!!go(R=>{R.commits.c1=[{status:'removed',filename:'docs/design.md',sha:blobSha(R.files['docs/arch/design.md'])}]})[1]);
 T('huge project list cut short: left',!go(R=>{R.trunc=1})[1]);
 [,f]=go(R=>{R.hist['docs/arch']='c2'},'[Notes](https://github.com/acme/kit/blob/main/docs/design.md)');T('full address: '+(f&&f.neu),f&&f.rawNeu==='https://github.com/acme/kit/blob/main/docs/arch/design.md');
 [c,f,W]=go(R=>{R.files['.github/pull_request_template.md']='- [ ] I have read the rules'});T('boxes: his to finish',f&&f.hand);c.approve(f.id);c._later(2e4);c.sendApproved();f=c.fix_(f.id);T('no pull request, a ready link instead',W.prs.length===0&&f.status==='yours'&&/\/compare\/main\.\.\.kelyonn:fix-link-.*title=/.test(f.pr));W.list=[{html_url:'https://github.com/acme/kit/pull/3',created_at:'2027-01-13T00:00:00Z'}];c._later(864e5);c.chase();T('notices when he finishes it',c.fix_(f.id).status==='sent');
 [c,f,W]=go();W.forbidPr=true;c.approve(f.id);c._later(2e4);c.sendApproved();T('blocked key: ready link',c.fix_(f.id).status==='yours')}
// ---------- weeks later ----------
{const late=(edit,re)=>{const W=world(),D=docs(W),c=W.c;W.repo('acme/lib',{'README.md':`[g](${D}/old/installation)`});c.setup();c.look();nights(c,2);const f=c.fixes_('waiting')[0];c._later(30*864e5);edit(W,D);c.approve(f.id);c._later(2e4);c.sendApproved();const g=c.fix_(f.id);T('weeks later: '+g.status+' '+g.note,g.status==='gone'&&re.test(g.note)&&W.made.length===0);return c};
 late((W,D)=>{W.repos['acme/lib'].files['README.md']='fixed'},/already changed/);late((W,D)=>{W.web[D+'/old/installation']=html('a','a','a')},/works again/);late((W,D)=>{delete W.web[D+'/guide/install-tool']},/new address stopped/);late(W=>{delete W.repos['acme/lib']},/no longer public/);late(W=>{W.repos['acme/lib'].o.archived=true},/closed/);late(W=>{W.repos['acme/lib'].files['CONTRIBUTING.md']='No automated PRs'},/now turns down/)}
// ---------- limits, pauses ----------
{const W=world(),c=W.c,D=docs(W);for(let i=0;i<15;i++)W.repo('acme/r'+i,{'README.md':`[g](${D}/old/installation)`});c.setup();c.look();nights(c,3);T('stops looking at twelve: '+c.fixes_('waiting').length,c.fixes_('waiting').length===12);
 const w=c.fixes_('waiting');w.slice(0,5).forEach(f=>c.approve(f.id));c._later(2e4);c.sendApproved();T('three a week',W.prs.length===3&&c.fixes_('approved').length===2);c._later(3*864e5);c.sendApproved();T('still three',W.prs.length===3);c._later(5*864e5);c.sendApproved();T('the rest go next week',W.prs.length===5);
 W.pr={state:'closed',merged_at:null};c._later(864e5);c.chase();T('pauses after two noes',c.paused_()==='turned down');const g=c.fixes_('waiting')[0];c.approve(g.id);c._later(8*864e5);c.sendApproved();T('paused means nothing goes',W.prs.length===5);c.pause(false);c.sendApproved();T('goes on when he says so',W.prs.length===6);c.pause(true);T('his own pause',c.board().paused==='you');
 W.limit=true;const n=c.fixes_('waiting')[0];c.pause(false);c.approve(n.id);c._later(9*864e5);c.sendApproved();T('GitHub says slow down: keeps it',c.fix_(n.id).status==='approved')}
{const W=world(),c=W.c;W.scopes='gist';T('wrong key refused',(()=>{try{c.setup()}catch(e){return /public_repo/.test(e.message)}})());delete c._props.GITHUB_KEY;const b=c.board();T('page without a key',b.ready===false&&b.fixes.length===0)}
{const W=world(),c=W.c;W.repo('a/b',{'README.md':Buffer.from([0x63,0xe9,0x20]),'ok.md':'caf\u00e9 \ud83d\ude00\r\n'});c._props.LOGIN='kelyonn';T('odd encoding is left alone',c.raw_('a/b','README.md').clean===false&&c.raw_('a/b','ok.md').clean===true&&c.readme_({full_name:'a/b'})===null)}
// ---------- the daily ring ----------
{const W=world(),c=W.c,D=docs(W);W.repo('acme/lib',{'README.md':`[g](${D}/old/installation)`});c.setup();const ua=crypto.createECDH('prime256v1');ua.generateKeys();const au=crypto.randomBytes(16),dev=e=>Buffer.from(JSON.stringify({e,p:ua.getPublicKey().toString('base64url'),a:au.toString('base64url')})).toString('base64url');
 c.addDevice(dev('https://fcm.googleapis.com/fcm/send/abc'));c.addDevice(dev('https://fcm.googleapis.com/fcm/send/abc'));T('one device once',c.board().devices===1);T('strange address refused',(()=>{try{c.addDevice(dev('https://evil.io/x'))}catch(e){return true}})());
 const open=o=>{const b=c._un(o.payload),h=(k,d)=>crypto.createHmac('sha256',k).update(d).digest(),salt=b.subarray(0,16),pk=b.subarray(21,86),ct=b.subarray(86),ikm=h(h(au,ua.computeSecret(pk)),Buffer.concat([Buffer.from('WebPush: info\0'),ua.getPublicKey(),pk,Buffer.from([1])])),prk=h(salt,ikm),d=crypto.createDecipheriv('aes-128-gcm',h(prk,Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0,16),h(prk,Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0,12));d.setAuthTag(ct.subarray(-16));return JSON.parse(Buffer.concat([d.update(ct.subarray(0,-16)),d.final()]).subarray(0,-1))};
 c.ring();let m=open(W.push[0]);T('quiet day still rings, silently: '+JSON.stringify(m),m.s===1&&m.t==='All quiet');c.look();nights(c,2);c.ring();m=open(W.push[1]);T('says how many: '+JSON.stringify(m),m.t==='1 call on hold'&&m.s===0&&/new today/.test(m.b));
 const jwt=W.push[1].headers.Authorization.match(/t=([^,]+), k=(.+)/),[h,p,s]=jwt[1].split('.'),raw=Buffer.from(jwt[2],'base64url'),key=crypto.createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:raw.subarray(1,33).toString('base64url'),y:raw.subarray(33).toString('base64url')}});
 T('signature holds',crypto.verify('sha256',Buffer.from(h+'.'+p),{key,dsaEncoding:'ieee-p1363'},Buffer.from(s,'base64url')));T('names the service, no mail address',JSON.parse(Buffer.from(p,'base64url')).aud==='https://fcm.googleapis.com'&&!/@/.test(Buffer.from(p,'base64url')));
 W.pushCode=410;c.ring();T('forgets a device that is gone',c.board().devices===0)}
console.log(pass+' passed, '+fail+' failed');process.exit(fail?1:0);
