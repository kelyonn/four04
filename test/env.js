// A pretend Google and a pretend internet, so nothing real is ever contacted.
const fs=require('fs'),vm=require('vm'),crypto=require('crypto'),path=require('path');
exports.make=function(net){
 const props={},book={},trig=[],calls=[];let now=Date.parse('2027-01-10T03:00:00Z'),tick=0;
 const sg=b=>[...b].map(x=>x>127?x-256:x),un=b=>Buffer.from([...b].map(x=>x&255));
 const toBuf=x=>typeof x==='string'?Buffer.from(x,'utf8'):un(x);
 const blob=x=>({getBytes:()=>sg(toBuf(x)),getDataAsString:()=>toBuf(x).toString('utf8')});
 class Sheet{constructor(n){this.n=n;this.r=[];this.max=1000}getMaxRows(){return this.max}insertRowsAfter(a,n){this.max+=n}setFrozenRows(){}getLastRow(){return this.r.length}
  getRange(r,c,h=1,w=1){const S=this;const o={setNumberFormat:()=>o,setValues:v=>{if(r+h-1>S.max)throw Error('out of range');v.forEach((q,i)=>{const R=r-1+i;while(S.r.length<=R)S.r.push([]);q.forEach((z,j)=>{if(typeof z!=='string')throw Error('not text '+typeof z);S.r[R][c-1+j]=z})});return o},getValues:()=>S.r.slice(r-1,r-1+h).map(q=>Array.from({length:w},(_,j)=>q[c-1+j]??''))};return o}}
 const B={getId:()=>'SHEETID',getSheetByName:n=>book[n]||null,insertSheet:n=>book[n]=new Sheet(n)};
 const resp=r=>({getResponseCode:()=>r.code,getContentText:()=>r.body||'',getHeaders:()=>r.headers||{}});
 const fetch1=(url,o={})=>{calls.push({url,method:o.method||'get',o});const r=net(url,o,ctx);if(r.throw)throw Error(r.throw);if(r.code>=300&&r.code<400&&o.followRedirects!==false&&r.headers&&r.headers.Location)return fetch1(r.headers.Location,o);return resp(r)};
 class D extends Date{constructor(...a){a.length?super(...a):super(now+tick)}static now(){return now+tick}}
 const ctx={console:{log:(...a)=>ctx._log.push(a.join(' '))},_log:[],Date:D,JSON,Math,BigInt,Object,Array,String,Number,RegExp,Error,encodeURIComponent,decodeURIComponent,encodeURI,decodeURI,parseInt,
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in props?props[k]:null,setProperty:(k,v)=>{props[k]=String(v)},deleteProperty:k=>{delete props[k]}})},
  SpreadsheetApp:{openById:()=>B,create:()=>B,flush(){}},LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  Session:{getActiveUser:()=>({getEmail:()=>ctx._user}),getEffectiveUser:()=>({getEmail:()=>'me@x'})},_user:'me@x',
  ScriptApp:{getProjectTriggers:()=>trig.slice(),deleteTrigger:t=>{const i=trig.indexOf(t);if(i>=0)trig.splice(i,1)},newTrigger:f=>{const t={getHandlerFunction:()=>f,h:null};const b={timeBased:()=>b,everyDays:()=>b,atHour:h=>(t.h=h,b),after:ms=>(t.after=ms,b),create:()=>(trig.push(t),t)};return b},getService:()=>({getUrl:()=>'https://script.google.com/macros/s/ABC/exec'})},
  HtmlService:{createHtmlOutputFromFile:f=>{const o={f,setTitle:()=>o,addMetaTag:()=>o};return o}},
  Utilities:{DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},sleep:ms=>{tick+=ms},getUuid:()=>crypto.randomUUID(),formatDate:(d)=>new Date(d.getTime()+5.5*36e5).toISOString().slice(0,10),
   computeDigest:(a,x)=>sg(crypto.createHash('sha256').update(toBuf(x)).digest()),computeHmacSha256Signature:(v,k)=>sg(crypto.createHmac('sha256',un(k)).update(un(v)).digest()),
   base64Encode:x=>toBuf(x).toString('base64'),base64Decode:s=>sg(Buffer.from(s,'base64')),base64EncodeWebSafe:x=>toBuf(x).toString('base64').replace(/\+/g,'-').replace(/\//g,'_'),base64DecodeWebSafe:s=>sg(Buffer.from(s.replace(/-/g,'+').replace(/_/g,'/'),'base64')),newBlob:blob},
  UrlFetchApp:{fetch:fetch1,fetchAll:l=>l.map(r=>fetch1(r.url,r))}};
 vm.createContext(ctx);for(const f of['Setup','Find','Solve','Send','Page','Ring'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.gs'),'utf8'),ctx,{filename:f+'.gs'});
 Object.assign(ctx,{_props:props,_book:book,_trig:trig,_calls:calls,_later:ms=>{now+=ms},_un:un});return ctx};
