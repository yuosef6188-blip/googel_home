require('dotenv').config();
const express=require('express');
const helmet=require('helmet');
const rateLimit=require('express-rate-limit');
const nodemailer=require('nodemailer');
const Database=require('better-sqlite3');
const crypto=require('crypto');
const jwt=require('jsonwebtoken');
const path=require('path');

const app=express();
const PORT=Number(process.env.PORT||3000);
const production=process.env.NODE_ENV==='production';
const db=new Database(process.env.DB_FILE||'./nova.sqlite');
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS users(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 email TEXT UNIQUE,
 phone TEXT UNIQUE,
 verified_at TEXT NOT NULL,
 created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS otp_codes(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 identity TEXT NOT NULL,
 channel TEXT NOT NULL,
 code_hash TEXT NOT NULL,
 expires_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_identity ON otp_codes(identity,created_at);
`);

const required=['JWT_SECRET','OTP_SECRET'];
for(const k of required) if(!process.env[k]) { console.error('Missing required environment variable:',k); process.exit(1); }
const mailer=process.env.SMTP_HOST?nodemailer.createTransport({
 host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||587),
 secure:process.env.SMTP_SECURE==='true',
 auth:process.env.SMTP_USER?{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}:undefined
}):null;

app.set('trust proxy',1);
app.use(helmet({crossOriginResourcePolicy:{policy:'cross-origin'},contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","https://fonts.googleapis.com"],fontSrc:["'self'","https://fonts.gstatic.com","data:"],imgSrc:["'self'","data:","https://coin-images.coingecko.com","https://assets.coingecko.com"],connectSrc:["'self'","https://api.coingecko.com"],objectSrc:["'none'"],baseUri:["'self'"],frameAncestors:["'none'"]}}}));
app.use(express.json({limit:'12kb'}));
app.use(rateLimit({windowMs:15*60*1000,limit:40,standardHeaders:'draft-7',legacyHeaders:false}));
app.use((req,res,next)=>{
 const origin=process.env.ALLOWED_ORIGIN;
 if(origin && req.headers.origin===origin){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Access-Control-Allow-Credentials','true');res.setHeader('Vary','Origin');}
 res.setHeader('Access-Control-Allow-Headers','Content-Type');
 res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
 if(req.method==='OPTIONS') return res.sendStatus(204);
 next();
});

const hashOtp=(identity,code)=>crypto.createHmac('sha256',process.env.OTP_SECRET).update(identity+':'+code).digest('hex');
const safeEqual=(a,b)=>{const x=Buffer.from(a);const y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)};
function normalizeIdentity(value,channel){
 const v=String(value||'').trim();
 if(channel==='email'){
  const email=v.toLowerCase();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254) throw Error('ایمیل معتبر وارد کنید.');
  return email;
 }
 let phone=v.replace(/[\s()-]/g,'');
 if(/^09\d{9}$/.test(phone)) phone='+98'+phone.slice(1);
 if(!/^\+989\d{9}$/.test(phone)) throw Error('شماره موبایل ایران را با 09 یا +98 وارد کنید.');
 return phone;
}
async function sendOtp(identity,channel,code){
 if(channel==='email'){
  if(!mailer||!process.env.MAIL_FROM) throw Error('EMAIL_NOT_CONFIGURED');
  await mailer.sendMail({from:process.env.MAIL_FROM,to:identity,subject:'کد ورود NOVA',text:'کد یک‌بارمصرف شما: '+code+'\nاین کد تا ۵ دقیقه معتبر است. آن را در اختیار دیگران قرار ندهید.',html:'<div dir="rtl" style="font-family:Arial;line-height:2"><h2>ورود به NOVA</h2><p>کد یک‌بارمصرف شما:</p><strong style="font-size:28px;letter-spacing:8px">'+code+'</strong><p>این کد تا ۵ دقیقه معتبر است. آن را در اختیار دیگران قرار ندهید.</p></div>'});
  return;
 }
 if(!process.env.KAVENEGAR_API_KEY||!process.env.KAVENEGAR_TEMPLATE) throw Error('SMS_NOT_CONFIGURED');
 const url='https://api.kavenegar.com/v1/'+encodeURIComponent(process.env.KAVENEGAR_API_KEY)+'/verify/lookup.json';
 const body=new URLSearchParams({receptor:identity.startsWith('+98')?'0'+identity.slice(3):identity,token:code,template:process.env.KAVENEGAR_TEMPLATE});
 const response=await fetch(url,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body});
 if(!response.ok) throw Error('SMS_PROVIDER_ERROR');
 const data=await response.json();
 if(data.return?.status!==200) throw Error('SMS_PROVIDER_ERROR');
}
const requestLimiter=rateLimit({windowMs:10*60*1000,limit:5,standardHeaders:'draft-7',legacyHeaders:false,message:{error:'درخواست‌های زیاد؛ چند دقیقه دیگر دوباره تلاش کنید.'}});
app.post('/api/auth/request-otp',requestLimiter,async(req,res)=>{
 try{
  const channel=req.body.channel==='email'?'email':'phone';
  const identity=normalizeIdentity(req.body.identity,channel);
  const recent=db.prepare('SELECT COUNT(*) n FROM otp_codes WHERE identity=? AND created_at>?').get(identity,Date.now()-10*60*1000).n;
  if(recent>=3) return res.status(429).json({error:'برای این شناسه اخیراً چند کد ارسال شده است. کمی بعد تلاش کنید.'});
  const code=String(crypto.randomInt(0,1000000)).padStart(6,'0');
  await sendOtp(identity,channel,code);
  db.prepare('INSERT INTO otp_codes(identity,channel,code_hash,expires_at,created_at) VALUES(?,?,?,?,?)')
   .run(identity,channel,hashOtp(identity,code),Date.now()+5*60*1000,Date.now());
  res.json({ok:true,message:'اگر اطلاعات معتبر باشد، کد تأیید ارسال می‌شود.'});
 }catch(e){
  const known=['EMAIL_NOT_CONFIGURED','SMS_NOT_CONFIGURED'];
  if(known.includes(e.message)) return res.status(503).json({error:'ارسال کد هنوز برای این روش پیکربندی نشده است.'});
  res.status(400).json({error:e.message==='SMS_PROVIDER_ERROR'?'ارسال پیامک ناموفق بود.':'اطلاعات واردشده معتبر نیست یا ارسال کد انجام نشد.'});
 }
});
app.post('/api/auth/verify-otp',(req,res)=>{
 try{
  const channel=req.body.channel==='email'?'email':'phone';
  const identity=normalizeIdentity(req.body.identity,channel);
  const code=String(req.body.code||'').trim();
  if(!/^\d{6}$/.test(code)) return res.status(400).json({error:'کد ۶ رقمی را وارد کنید.'});
  const row=db.prepare('SELECT * FROM otp_codes WHERE identity=? AND channel=? ORDER BY id DESC LIMIT 1').get(identity,channel);
  if(!row||row.expires_at<Date.now()||row.attempts>=5) return res.status(400).json({error:'کد منقضی شده یا معتبر نیست. دوباره کد بگیرید.'});
  db.prepare('UPDATE otp_codes SET attempts=attempts+1 WHERE id=?').run(row.id);
  if(!safeEqual(row.code_hash,hashOtp(identity,code))) return res.status(400).json({error:'کد واردشده صحیح نیست.'});
  db.prepare('DELETE FROM otp_codes WHERE identity=?').run(identity);
  const now=new Date().toISOString();
  if(channel==='email') db.prepare('INSERT INTO users(email,verified_at,created_at) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET verified_at=excluded.verified_at').run(identity,now,now);
  else db.prepare('INSERT INTO users(phone,verified_at,created_at) VALUES(?,?,?) ON CONFLICT(phone) DO UPDATE SET verified_at=excluded.verified_at').run(identity,now,now);
  const user=channel==='email'?db.prepare('SELECT id,email,phone,created_at FROM users WHERE email=?').get(identity):db.prepare('SELECT id,email,phone,created_at FROM users WHERE phone=?').get(identity);
  const token=jwt.sign({sub:String(user.id)},process.env.JWT_SECRET,{expiresIn:'7d',issuer:'nova-exchange'});
  res.cookie('nova_session',token,{httpOnly:true,secure:production,sameSite:'lax',maxAge:7*24*60*60*1000,path:'/'});
  res.json({ok:true,user});
 }catch(e){res.status(400).json({error:'تأیید کد انجام نشد.'});}
});
function auth(req,res,next){
 try{const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('nova_session='))?.split('=').slice(1).join('=');if(!token) throw Error();req.user=jwt.verify(decodeURIComponent(token),process.env.JWT_SECRET,{issuer:'nova-exchange'});next();}catch{return res.status(401).json({error:'ابتدا وارد حساب شوید.'});}
}
app.get('/api/auth/me',auth,(req,res)=>{const user=db.prepare('SELECT id,email,phone,created_at FROM users WHERE id=?').get(Number(req.user.sub));if(!user)return res.sendStatus(401);res.json({user});});
app.post('/api/auth/logout',(req,res)=>res.clearCookie('nova_session',{httpOnly:true,secure:production,sameSite:'lax',path:'/'}).json({ok:true}));
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'NOVA API'}));
// Serve the NOVA web app from the same origin as its API. This avoids third-party-cookie restrictions.
app.use(express.static(path.join(__dirname,'..','exchange'),{index:'index.html',maxAge:production?'1h':0}));
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'..','exchange','index.html')));
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:'خطای داخلی سرور.'});});
app.listen(PORT,()=>console.log('NOVA API listening on '+PORT));
