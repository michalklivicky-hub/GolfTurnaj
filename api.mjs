import { getStore } from '@netlify/blobs';
import { randomUUID, randomBytes, createHash, createHmac, timingSafeEqual, scryptSync } from 'node:crypto';

const headers = { 'content-type':'application/json; charset=utf-8', 'cache-control':'no-store', 'x-content-type-options':'nosniff' };
const respond=(obj,status=200,extra={})=>new Response(JSON.stringify(obj),{status,headers:{...headers,...extra}});
const fail=(message,status=400)=>respond({error:message},status);
const nameKey=email=>createHash('sha256').update(email).digest('hex');
const secret=()=>process.env.GOLF_SESSION_SECRET;
const initial=()=>({version:1,players:[],events:[]});
function passwordHash(password,salt){return scryptSync(password,salt,64).toString('hex')}
function sign(uid){const p=Buffer.from(JSON.stringify({uid,exp:Date.now()+7*864e5})).toString('base64url');return p+'.'+createHmac('sha256',secret()).update(p).digest('base64url')}
function cookie(token){return `golf_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`}
function clearCookie(){return 'golf_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'}
function identity(req){const raw=req.headers.get('cookie')||'';const token=raw.match(/(?:^|;\s*)golf_session=([^;]+)/)?.[1];if(!token)return null;const [p,s,...extra]=token.split('.');if(!p||!s||extra.length)return null;const mac=createHmac('sha256',secret()).update(p).digest();let received;try{received=Buffer.from(s,'base64url')}catch{return null}if(received.length!==mac.length||!timingSafeEqual(mac,received))return null;try{const data=JSON.parse(Buffer.from(p,'base64url').toString());return typeof data.uid==='string'&&/^[a-f0-9-]{36}$/.test(data.uid)&&data.exp>Date.now()?data.uid:null}catch{return null}}
function isValidData(data){return data&&data.version===1&&Array.isArray(data.players)&&Array.isArray(data.events)&&data.players.length<=5000&&data.events.length<=3000&&data.players.every(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&typeof p.hcp==='number')&&data.events.every(e=>e&&typeof e.id==='string'&&typeof e.name==='string'&&Array.isArray(e.playerIds)&&Array.isArray(e.rounds))}
async function parseBody(req,max=700000){const raw=await req.text();if(raw.length>max)throw Error('Příliš velká data.');return JSON.parse(raw)}
export default async function handler(req){
  if(!secret()||secret().length<32)return fail('Server není nakonfigurovaný: nastav GOLF_SESSION_SECRET (minimálně 32 znaků).',503);
  const url=new URL(req.url),path=url.pathname.split('/').pop();
  try{
    const accounts=getStore({name:'golf-accounts',consistency:'strong'});
    const dataStore=getStore({name:'golf-user-data',consistency:'strong'});
    if(req.method==='POST'&&(path==='register'||path==='login')){
      const body=await parseBody(req,10000),email=String(body.email||'').trim().toLowerCase(),pass=String(body.password||'');
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>180)return fail('Zadej platný e-mail.');
      if(path==='register'&&(pass.length<10||pass.length>128))return fail('Heslo musí mít 10 až 128 znaků.');
      const key=nameKey(email),saved=await accounts.get(key,{type:'json'});
      if(path==='register'){
        if(saved)return fail('Účet s tímto e-mailem už existuje.',409);
        const uid=randomUUID(),salt=randomBytes(24).toString('hex');
        const inserted=await accounts.setJSON(key,{uid,email,salt,hash:passwordHash(pass,salt)},{onlyIfNew:true});
        if(!inserted.modified)return fail('Účet s tímto e-mailem už existuje.',409);
        const created=await dataStore.setJSON(uid,initial(),{onlyIfNew:true});
        return respond({email,data:initial(),etag:created.etag||null},200, {'set-cookie':cookie(sign(uid))});
      }
      if(!saved||!pass||pass.length>128)return fail('Nesprávný e-mail nebo heslo.',401);
      const computed=Buffer.from(passwordHash(pass,saved.salt),'hex'),expected=Buffer.from(saved.hash,'hex');
      if(computed.length!==expected.length||!timingSafeEqual(computed,expected))return fail('Nesprávný e-mail nebo heslo.',401);
      const entry=await dataStore.getWithMetadata(saved.uid,{type:'json'});
      return respond({email,data:entry?.data||initial(),etag:entry?.etag||null},200,{'set-cookie':cookie(sign(saved.uid))});
    }
    if(req.method==='POST'&&path==='logout')return respond({ok:true},200,{'set-cookie':clearCookie()});
    const uid=identity(req);if(!uid)return fail('Nejprve se přihlas.',401);
    if(req.method==='GET'&&path==='data'){
      const entry=await dataStore.getWithMetadata(uid,{type:'json'});
      return respond({data:entry?.data||initial(),etag:entry?.etag||null});
    }
    if(req.method==='PUT'&&path==='data'){
      const body=await parseBody(req);if(!isValidData(body.data))return fail('Neplatná struktura turnajových dat.');
      const expected=body.etag;
      if(expected!==null&&typeof expected!=='string')return fail('Neplatná verze dat.');
      const current=await dataStore.getWithMetadata(uid,{type:'json'});
      if((current?.etag||null)!==expected)return fail('Data byla změněna na jiném zařízení. Nejprve je načti znovu.',409);
      const result=await dataStore.setJSON(uid,body.data,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
      if(!result.modified)return fail('Mezitím byla data změněna jinde. Obnov stránku až po uložení zálohy.',409);
      return respond({ok:true,etag:result.etag});
    }
    return fail('Neznámá operace.',404);
  }catch(err){console.error('Golf API error:',err);return fail('Serverová operace se nezdařila. Zkus to znovu.',500)}
}
export const config={path:['/api/register','/api/login','/api/logout','/api/data']};
