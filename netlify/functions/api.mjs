import { getStore } from '@netlify/blobs';
import { randomUUID, randomBytes, createHash, createHmac, timingSafeEqual, scryptSync } from 'node:crypto';

const headers = { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff' };
const respond=(obj,status=200,extra={})=>new Response(JSON.stringify(obj),{status,headers:{...headers,...extra}});
const fail=(message,status=400)=>respond({error:message},status);
const digest=value=>createHash('sha256').update(value).digest('hex');
const secret=()=>process.env.GOLF_SESSION_SECRET;
const initial=()=>({version:1,players:[],events:[]});
const passwordHash=(password,salt)=>scryptSync(password,salt,64).toString('hex');
const newRecovery=()=>randomBytes(24).toString('hex');
const equalHex=(a,b)=>{try {const x=Buffer.from(a,'hex'),y=Buffer.from(b,'hex');return x.length>0&&x.length===y.length&&timingSafeEqual(x,y)}catch{return false}};
function sign(uid,epoch=0){const p=Buffer.from(JSON.stringify({uid,epoch,exp:Date.now()+7*864e5})).toString('base64url');return p+'.'+createHmac('sha256',secret()).update(p).digest('base64url')}
const cookie=token=>`golf_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`;
const clearCookie=()=> 'golf_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0';
function tokenPayload(req){
  const token=(req.headers.get('cookie')||'').match(/(?:^|;\s*)golf_session=([^;]+)/)?.[1];if(!token)return null;
  const [p,s,...extra]=token.split('.');if(!p||!s||extra.length)return null;
  const mac=createHmac('sha256',secret()).update(p).digest();
  let received;try{received=Buffer.from(s,'base64url')}catch{return null}
  if(received.length!==mac.length||!timingSafeEqual(mac,received))return null;
  try{const x=JSON.parse(Buffer.from(p,'base64url').toString());return typeof x.uid==='string'&&/^[a-f0-9-]{36}$/.test(x.uid)&&x.exp>Date.now()?x:null}catch{return null}
}
function validPassword(pass){return typeof pass==='string'&&pass.length>=10&&pass.length<=128}
function validEmail(value){const email=String(value||'').trim().toLowerCase();return email.length<=180&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)?email:null}
function isValidData(data){return data&&data.version===1&&Array.isArray(data.players)&&Array.isArray(data.events)&&data.players.length<=5000&&data.events.length<=3000&&data.players.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.hcp==='number')&&data.events.every(e=>e&&typeof e.id==='string'&&typeof e.name==='string'&&Array.isArray(e.playerIds)&&Array.isArray(e.rounds))}
async function parseBody(req,max=700000){const raw=await req.text();if(raw.length>max)throw Error('Příliš velká data.');return JSON.parse(raw)}
const now=()=>Date.now();
async function throttle(store,key,limit,windowMs){
  // Persistent per-key limit with optimistic concurrency to reduce simultaneous bypass.
  for(let i=0;i<5;i++){
    const entry=await store.getWithMetadata('lim-'+digest(key),{type:'json'}),old=entry?.data;
    const state=old&&old.until>now()?old:{count:0,until:now()+windowMs};
    if(state.count>=limit)return false;
    const result=await store.setJSON('lim-'+digest(key),{count:state.count+1,until:state.until},entry?{onlyIfMatch:entry.etag}:{onlyIfNew:true});
    if(result.modified)return true;
  }
  return false;
}
async function identity(req,security){
  const p=tokenPayload(req);if(!p)return null;
  const state=await security.get('user-'+p.uid,{type:'json'});
  if(state?.deleted)return null;
  if((state?.epoch||0)!==(p.epoch||0))return null;
  return {uid:p.uid,state:state||{epoch:0}};
}
const clientKey=req=>{const ip=(req.headers.get('x-nf-client-connection-ip')||req.headers.get('x-forwarded-for')||'unknown').split(',')[0].trim();return digest(ip)};
export default async function handler(req){
  if(!secret()||secret().length<32)return fail('Server není nakonfigurovaný: nastav GOLF_SESSION_SECRET (minimálně 32 znaků).',503);
  const path=new URL(req.url).pathname.split('/').pop();
  try{
    const accounts=getStore({name:'golf-accounts',consistency:'strong'});
    const dataStore=getStore({name:'golf-user-data',consistency:'strong'});
    const security=getStore({name:'golf-account-security',consistency:'strong'});
    const limits=getStore({name:'golf-auth-limits',consistency:'strong'});
    if(req.method==='POST'&&['register','login','recover'].includes(path)){
      const body=await parseBody(req,10000),email=validEmail(body.email),pass=String(body.password||'');
      if(!email)return fail('Zadej platný e-mail.');
      if(!await throttle(limits,'ip-'+clientKey(req),35,15*60*1000))return fail('Příliš mnoho požadavků. Zkus to později.',429);
      if(!await throttle(limits,'acc-'+digest(email),12,15*60*1000))return fail('Příliš mnoho pokusů. Zkus to za 15 minut.',429);
      const key=digest(email),saved=await accounts.get(key,{type:'json'});
      if(path==='register'){
        if(!validPassword(pass))return fail('Heslo musí mít 10 až 128 znaků.');
        if(saved)return fail('Účet s tímto e-mailem už existuje.',409);
        const uid=randomUUID(),salt=randomBytes(24).toString('hex'),recoveryKey=newRecovery();
        const inserted=await accounts.setJSON(key,{uid,email,salt,hash:passwordHash(pass,salt)},{onlyIfNew:true});
        if(!inserted.modified)return fail('Účet s tímto e-mailem už existuje.',409);
        await security.setJSON('user-'+uid,{epoch:0,recoveryDigest:digest(recoveryKey),email});
        const created=await dataStore.setJSON(uid,initial(),{onlyIfNew:true});
        return respond({email,recoveryKey,data:initial(),etag:created.etag||null},200,{'set-cookie':cookie(sign(uid))});
      }
      if(path==='recover'){
        if(!validPassword(pass))return fail('Nové heslo musí mít 10 až 128 znaků.');
        const code=String(body.recoveryKey||'').trim().replace(/\s/g,'').toLowerCase();
        const state=saved?await security.get('user-'+saved.uid,{type:'json'}):null;
        if(!saved||!state?.recoveryDigest||!equalHex(digest(code),state.recoveryDigest))return fail('Nesprávný e-mail nebo obnovovací klíč.',401);
        const salt=randomBytes(24).toString('hex'),recoveryKey=newRecovery();
        // Rewrite credentials first; then invalidate previously issued sessions.
        await accounts.setJSON(key,{...saved,salt,hash:passwordHash(pass,salt)});
        const epoch=(state.epoch||0)+1;
        await security.setJSON('user-'+saved.uid,{...state,epoch,recoveryDigest:digest(recoveryKey)});
        return respond({ok:true,recoveryKey},200,{'set-cookie':clearCookie()});
      }
      if(!saved||!pass||pass.length>128)return fail('Nesprávný e-mail nebo heslo.',401);
      const computed=passwordHash(pass,saved.salt);
      if(!equalHex(computed,saved.hash))return fail('Nesprávný e-mail nebo heslo.',401);
      let state=await security.get('user-'+saved.uid,{type:'json'});
      if(state?.deleted)return fail('Účet není dostupný.',403);
      if(!state){state={epoch:0,email};await security.setJSON('user-'+saved.uid,state)} // Migration of v1.1 accounts.
      const entry=await dataStore.getWithMetadata(saved.uid,{type:'json'});
      return respond({email,data:entry?.data||initial(),etag:entry?.etag||null},200,{'set-cookie':cookie(sign(saved.uid,state.epoch||0))});
    }
    if(req.method==='POST'&&path==='logout')return respond({ok:true},200,{'set-cookie':clearCookie()});
    const auth=await identity(req,security);if(!auth)return fail('Nejprve se přihlas.',401);
    const uid=auth.uid;
    if(req.method==='GET'&&path==='data'){
      const entry=await dataStore.getWithMetadata(uid,{type:'json'});
      return respond({data:entry?.data||initial(),etag:entry?.etag||null});
    }
    if(req.method==='PUT'&&path==='data'){
      const body=await parseBody(req);if(!isValidData(body.data))return fail('Neplatná struktura turnajových dat.');
      if(body.etag!==null&&typeof body.etag!=='string')return fail('Neplatná verze dat.');
      const current=await dataStore.getWithMetadata(uid,{type:'json'});
      if((current?.etag||null)!==body.etag)return fail('Data byla změněna na jiném zařízení. Nejprve je načti znovu.',409);
      const result=await dataStore.setJSON(uid,body.data,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
      if(!result.modified)return fail('Mezitím byla data změněna jinde. Obnov stránku až po uložení zálohy.',409);
      return respond({ok:true,etag:result.etag});
    }
    if(req.method==='POST'&&path==='clear-data'){
      const body=await parseBody(req,10000);
      const saved=auth.state.email?await accounts.get(digest(auth.state.email),{type:'json'}):null;
      if(!saved||saved.uid!==uid||!equalHex(passwordHash(String(body.password||''),saved.salt),saved.hash))return fail('Nesprávné heslo.',403);
      const entry=await dataStore.getWithMetadata(uid,{type:'json'});
      const result=await dataStore.setJSON(uid,initial(),entry?{onlyIfMatch:entry.etag}:{onlyIfNew:true});
      if(!result.modified)return fail('Mezitím byla data změněna jinde. Obnov stránku.',409);
      return respond({ok:true,data:initial(),etag:result.etag});
    }
    if(req.method==='POST'&&path==='recovery-key'){
      const body=await parseBody(req,10000);
      const saved=auth.state.email?await accounts.get(digest(auth.state.email),{type:'json'}):null;
      if(!saved||saved.uid!==uid||!equalHex(passwordHash(String(body.password||''),saved.salt),saved.hash))return fail('Nesprávné heslo.',403);
      const recoveryKey=newRecovery();
      await security.setJSON('user-'+uid,{...auth.state,recoveryDigest:digest(recoveryKey)});
      return respond({recoveryKey});
    }
    if(req.method==='POST'&&path==='delete-account'){
      const body=await parseBody(req,10000);
      const saved=auth.state.email?await accounts.get(digest(auth.state.email),{type:'json'}):null;
      if(!saved||saved.uid!==uid||!equalHex(passwordHash(String(body.password||''),saved.salt),saved.hash))return fail('Nesprávné heslo.',403);
      // Invalidate all sessions before deleting any personal data.
      await security.setJSON('user-'+uid,{deleted:true,epoch:(auth.state.epoch||0)+1});
      await dataStore.delete(uid);
      await accounts.delete(digest(saved.email));
      return respond({ok:true},200,{'set-cookie':clearCookie()});
    }
    
    return fail('Neznámá operace.',404);
  }catch(err){
    console.error('Golf API error:',err);
    return fail('Serverová operace se nezdařila. Zkus to znovu.',500);
  }
}
export const config={path:['/api/register','/api/login','/api/logout','/api/data','/api/clear-data','/api/delete-account','/api/recovery-key','/api/recover']};

