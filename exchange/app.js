const $=s=>document.querySelector(s);
let markets=[],page=1,filter='all',loading=false,authChannel='phone',authStep='identity',authIntent='login',currentUser=null;
const API_BASE=(window.NOVA_API_BASE||'').replace(/\/$/,'');
const favorites=new Set(JSON.parse(localStorage.getItem('nova-favorites')||'[]'));
const fmt=n=>n==null?'—':'$'+Number(n).toLocaleString('en-US',{maximumFractionDigits:n<1?6:2});
const compact=n=>n==null?'—':'$'+Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:2}).format(n);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function ensureToastHost(){
 let host=document.getElementById('novaToastHost');
 if(!host){host=document.createElement('div');host.id='novaToastHost';host.className='nova-toast-host';host.setAttribute('aria-live','polite');host.setAttribute('aria-relevant','additions');document.body.appendChild(host)}
 return host;
}
function showToast(message,type='info',duration=4200){
 const host=ensureToastHost(),labels={success:'عملیات موفق',error:'خطا',warning:'توجه',info:'اطلاع‌رسانی'},icons={success:'✓',error:'!',warning:'⚠',info:'i'};
 const item=document.createElement('section');item.className='nova-toast nova-toast-'+type;item.setAttribute('role',type==='error'?'alert':'status');
 const head=document.createElement('div');head.className='nova-toast-head';
 const icon=document.createElement('span');icon.className='nova-toast-icon';icon.textContent=icons[type]||icons.info;
 const title=document.createElement('strong');title.textContent=labels[type]||labels.info;
 const close=document.createElement('button');close.type='button';close.className='nova-toast-close';close.setAttribute('aria-label','بستن پیام');close.textContent='×';
 head.append(icon,title,close);
 const body=document.createElement('p');body.className='nova-toast-message';body.textContent=String(message);
 const progress=document.createElement('span');progress.className='nova-toast-progress';item.append(head,body,progress);host.appendChild(item);
 let timer=setTimeout(remove,duration);
 function remove(){clearTimeout(timer);item.classList.add('is-leaving');setTimeout(()=>item.remove(),260)}
 close.addEventListener('click',remove);
 item.addEventListener('mouseenter',()=>{clearTimeout(timer);progress.style.animationPlayState='paused'});
 item.addEventListener('mouseleave',()=>{progress.style.animationPlayState='running';timer=setTimeout(remove,1200)});
 requestAnimationFrame(()=>item.classList.add('is-visible'));
 return item;
}
function setStatus(message,error=false){const el=$('#marketStatus');el.classList.toggle('error',error);el.innerHTML='<i></i> '+esc(message)}
function render(){
 const q=$('#marketSearch').value.trim().toLowerCase();
 let rows=markets.filter(m=>(m.name+' '+m.symbol).toLowerCase().includes(q));
 if(filter==='gainers')rows=rows.filter(m=>(m.price_change_percentage_24h||0)>0).sort((a,b)=>b.price_change_percentage_24h-a.price_change_percentage_24h);
 if(filter==='losers')rows=rows.filter(m=>(m.price_change_percentage_24h||0)<0).sort((a,b)=>a.price_change_percentage_24h-b.price_change_percentage_24h);
 if(filter==='favorites')rows=rows.filter(m=>favorites.has(m.id));
 $('#marketRows').innerHTML=rows.map(m=>{const c=Number(m.price_change_percentage_24h||0);return '<tr><td><div class="coin-cell"><button class="fav-btn '+(favorites.has(m.id)?'on':'')+'" data-fav="'+esc(m.id)+'" aria-label="افزودن به علاقه‌مندی‌ها">'+(favorites.has(m.id)?'★':'☆')+'</button><span class="coin-logo">'+(m.image?'<img src="'+esc(m.image)+'" loading="lazy" alt="">':esc(m.symbol.slice(0,1).toUpperCase()))+'</span><span><b>'+esc(m.name)+'</b><small>'+esc(m.symbol.toUpperCase())+'</small></span></div></td><td dir="ltr">'+fmt(m.current_price)+'</td><td class="'+(c>=0?'positive':'negative')+'">'+(c>0?'+':'')+c.toFixed(2)+'%</td><td dir="ltr">'+compact(m.market_cap)+'</td><td dir="ltr">'+compact(m.total_volume)+'</td><td><button class="market-action" data-detail="'+esc(m.id)+'">جزئیات</button></td></tr>'}).join('')||'<tr><td colspan="6" class="loading-cell">موردی پیدا نشد.</td></tr>';
 $('#marketCount').textContent='نمایش '+rows.length+' مورد از '+markets.length+' دارایی دریافت‌شده';
 const btc=markets.find(x=>x.id==='bitcoin'),eth=markets.find(x=>x.id==='ethereum'),sol=markets.find(x=>x.id==='solana');
 if(btc){$('#heroBtcPrice').textContent=fmt(btc.current_price);$('#heroBtcChange').textContent=(btc.price_change_percentage_24h>0?'+':'')+Number(btc.price_change_percentage_24h||0).toFixed(2)+'%';$('#heroBtcChange').style.color=btc.price_change_percentage_24h>=0?'var(--mint)':'var(--red)';$('#miniBtc').textContent=fmt(btc.current_price)}
 if(eth)$('#miniEth').textContent=fmt(eth.current_price);if(sol)$('#miniSol').textContent=fmt(sol.current_price);
}
async function load(reset=false){
 if(loading)return;loading=true;$('#loadMore').disabled=true;$('#loadMore').textContent='در حال دریافت…';setStatus('در حال دریافت داده بازار');
 try{
  if(reset){page=1;markets=[]}
  const res=await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page='+page+'&sparkline=false&price_change_percentage=24h',{headers:{accept:'application/json'}});
  if(!res.ok)throw Error('Market API '+res.status);
  const data=await res.json();if(!Array.isArray(data))throw Error('Invalid market data');
  markets=reset?data:markets.concat(data);page++;setStatus('داده بازار بروزرسانی شد');render();
 }catch(err){
  setStatus('اتصال به منبع داده برقرار نشد',true);
  $('#marketRows').innerHTML='<tr><td colspan="6" class="loading-cell">دریافت اطلاعات بازار ناموفق بود. اتصال اینترنت یا محدودیت سرویس داده را بررسی کن و دوباره تلاش کن.</td></tr>';
  $('#marketCount').textContent='داده زنده در دسترس نیست';$('#heroBtcPrice').textContent='—';$('#heroBtcChange').textContent='—';
 }finally{loading=false;$('#loadMore').disabled=false;$('#loadMore').textContent='نمایش دارایی‌های بیشتر ↓'}
}
$('#marketSearch').addEventListener('input',render);
$('#loadMore').addEventListener('click',()=>load());
$('#refreshMarkets').addEventListener('click',()=>load(true));
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.classList.toggle('active',x===b));render()}));
$('#marketRows').addEventListener('click',e=>{
 const f=e.target.closest('[data-fav]');
 if(f){favorites.has(f.dataset.fav)?favorites.delete(f.dataset.fav):favorites.add(f.dataset.fav);localStorage.setItem('nova-favorites',JSON.stringify([...favorites]));render();return}
 const d=e.target.closest('[data-detail]');
 if(d){const m=markets.find(x=>x.id===d.dataset.detail);if(m)showMarketDetail(m)}
});
function showMarketDetail(m){
 const msg='قیمت: '+fmt(m.current_price)+'\nتغییر ۲۴ ساعت: '+Number(m.price_change_percentage_24h||0).toFixed(2)+'%\nارزش بازار: '+compact(m.market_cap)+'\nحجم ۲۴ ساعت: '+compact(m.total_volume)+'\n\nاین نسخه امکان ثبت سفارش یا خریدوفروش واقعی ندارد.';
 showToast(m.name+' ('+m.symbol.toUpperCase()+')\n'+msg,'info',6500);
}
$('#marketSearch').addEventListener('keydown',e=>{if(e.key==='Escape'){e.target.value='';render()}});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$('#marketSearch').focus()}});
function openAuth(intent='login'){
 authIntent=intent;authChannel='phone';
 $('#modalTitle').textContent=intent==='signup'?'ایجاد حساب آزمایشی NOVA':'ورود به NOVA';
 $('#authMessage').textContent='بدون کد فعال‌سازی؛ اطلاعات فقط در همین مرورگر ذخیره می‌شود و حساب واقعی نیست.';
 $('#identity').disabled=false;$('#identity').required=true;$('#identity').value='';
 $('#identityLabel').textContent='شماره موبایل';
 $('#identity').type='tel';$('#identity').autocomplete='tel';$('#identity').placeholder='مثلاً 09123456789';
 document.querySelectorAll('[data-method]').forEach(x=>x.classList.toggle('active',x.dataset.method==='phone'));
 $('#authSubmit').textContent=intent==='signup'?'ثبت‌نام و ادامه':'ورود';
 $('#authSubmit').disabled=false;$('#authMessage').classList.remove('auth-error');
 $('#authModal').classList.add('open');document.body.style.overflow='hidden';$('#identity').focus();
}
function closeAuth(){$('#authModal').classList.remove('open');document.body.style.overflow=''}
$('#signupBtn').addEventListener('click',()=>openAuth('signup'));
$('#heroSignup').addEventListener('click',()=>openAuth('signup'));
$('#loginBtn').addEventListener('click',()=>openAuth('login'));
$('#closeModal').addEventListener('click',closeAuth);
$('#authModal').addEventListener('click',e=>{if(e.target.id==='authModal')closeAuth()});
document.querySelectorAll('[data-method]').forEach(b=>b.addEventListener('click',()=>{
 authChannel=b.dataset.method;
 document.querySelectorAll('[data-method]').forEach(x=>x.classList.toggle('active',x===b));
 $('#identityLabel').textContent=authChannel==='phone'?'شماره موبایل':'آدرس ایمیل';
 $('#identity').type=authChannel==='phone'?'tel':'email';
 $('#identity').autocomplete=authChannel==='phone'?'tel':'email';
 $('#identity').placeholder=authChannel==='phone'?'مثلاً 09123456789':'name@example.com';
 $('#identity').value='';
}));
function normalizeDigits(value){
 return String(value||'').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}
function getDemoUsers(){try{return JSON.parse(localStorage.getItem('nova-demo-users')||'[]')}catch{return []}}
function updateAccountUI(){
 const login=$('#loginBtn'),signup=$('#signupBtn');
 if(currentUser){
  login.textContent=currentUser.email||currentUser.phone||'حساب من';
  login.onclick=()=>showToast('حساب آزمایشی فعال است\nشناسه: '+(currentUser.email||currentUser.phone)+'\nوضعیت: تأیید قالب اطلاعات (بدون اثبات مالکیت)\n\nامکانات بازار و علاقه‌مندی‌ها در دسترس هستند. خریدوفروش و کیف پول واقعی در این نمونه‌کار فعال نیستند.','info',6500);
  signup.textContent='خروج';signup.onclick=logout;
 }else{
  login.textContent='ورود';login.onclick=()=>openAuth('login');
  signup.textContent='ایجاد حساب ←';signup.onclick=()=>openAuth('signup');
 }
}
$('#authForm').addEventListener('submit',e=>{
 e.preventDefault();
 const button=$('#authSubmit');button.disabled=true;
 try{
  let identity=normalizeDigits($('#identity').value).trim();
  if(authChannel==='email'){
   identity=identity.toLowerCase();
   if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(identity))throw Error('آدرس ایمیل معتبر وارد کنید؛ مانند name@example.com');
  }else{
   identity=identity.replace(/[\s()-]/g,'');
   if(/^09\d{9}$/.test(identity)) identity='+98'+identity.slice(1);
   if(!/^\+[1-9]\d{7,14}$/.test(identity))throw Error('شماره را با کد کشور وارد کنید؛ برای ایران مانند 09123456789.');
  }
  const key=authChannel==='email'?'email':'phone';
  const users=getDemoUsers();
  const existing=users.find(u=>u[key]===identity);
  if(authIntent==='signup'&&existing)throw Error('این شناسه قبلاً در این مرورگر ثبت شده است. از گزینه ورود استفاده کنید.');
  if(authIntent==='login'&&!existing)throw Error('حسابی با این مشخصات در این مرورگر پیدا نشد. ابتدا ثبت‌نام کنید.');
  if(authIntent==='signup'){
   currentUser={id:'demo_'+Date.now(),email:key==='email'?identity:null,phone:key==='phone'?identity:null,createdAt:new Date().toISOString(),demo:true,formatChecked:true};
   users.push(currentUser);localStorage.setItem('nova-demo-users',JSON.stringify(users));
  }else currentUser=existing;
  localStorage.setItem('nova-demo-session',JSON.stringify(currentUser));
  $('#authMessage').classList.remove('auth-error');
  closeAuth();updateAccountUI();
  showToast('اطلاعات از نظر قالب معتبر است.\nحساب آزمایشی شما فعال شد.\n\nتوجه: بدون کد یا پیام تأیید، مالکیت شماره یا ایمیل اثبات نشده است.','success',6000);
 }catch(err){
  $('#authMessage').textContent=err.message;$('#authMessage').classList.add('auth-error');
 }finally{button.disabled=false}
});
function logout(){currentUser=null;localStorage.removeItem('nova-demo-session');updateAccountUI();showToast('از حساب آزمایشی خارج شدید.','success')}
function checkSession(){
 try{currentUser=JSON.parse(localStorage.getItem('nova-demo-session')||'null')}catch{currentUser=null}
 updateAccountUI();
}

/* Demo trading and wallet: virtual balances only, no real exchange connection */
let tradeSide='buy';
const DEMO_START_USDT=10000;
function demoKey(){return 'nova-demo-ledger-'+(currentUser?.id||'guest')}
function getLedger(){
 try{
  const x=JSON.parse(localStorage.getItem(demoKey())||'null');
  return x&&x.balances?x:{balances:{USDT:DEMO_START_USDT},orders:[]};
 }catch{return {balances:{USDT:DEMO_START_USDT},orders:[]}}
}
function saveLedger(x){localStorage.setItem(demoKey(),JSON.stringify(x))}
function requireDemoAccount(){
 if(currentUser)return true;
 openAuth('login');
 $('#authMessage').textContent='برای استفاده از امکانات آزمایشی، ابتدا حساب نمونه‌کار بسازید یا وارد شوید.';
 return false;
}
function money(n){return '$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}
function openFeature(id){
 if(!requireDemoAccount())return;
 $('#tradeModal').classList.add('open');document.body.style.overflow='hidden';
 $('#tradePanel').hidden=id!=='trade';$('#walletPanel').hidden=id!=='wallet';
 $('#featureTitle').textContent=id==='trade'?'معامله آزمایشی':'کیف پول آزمایشی';
 if(id==='trade'){populateTradeCoins();updateTradeQuote()}
 else renderWallet();
}
function closeFeature(){$('#tradeModal').classList.remove('open');document.body.style.overflow=''}
$('#openTrade').addEventListener('click',()=>openFeature('trade'));
$('#openWallet').addEventListener('click',()=>openFeature('wallet'));
$('#tradeModal').addEventListener('click',e=>{if(e.target.id==='tradeModal'||e.target.closest('[data-close-feature]'))closeFeature()});
document.querySelectorAll('[data-side]').forEach(b=>b.addEventListener('click',()=>{
 tradeSide=b.dataset.side;document.querySelectorAll('[data-side]').forEach(x=>x.classList.toggle('active',x===b));updateTradeQuote();
}));
function populateTradeCoins(){
 const select=$('#tradeCoin'),previous=select.value;
 const list=markets.length?markets.slice(0,100):[{id:'bitcoin',symbol:'btc',name:'Bitcoin',current_price:0},{id:'ethereum',symbol:'eth',name:'Ethereum',current_price:0}];
 select.innerHTML=list.map(m=>'<option value="'+esc(m.id)+'">'+esc(m.name)+' ('+esc(m.symbol.toUpperCase())+')</option>').join('');
 if(list.some(m=>m.id===previous))select.value=previous;
}
function selectedTradeCoin(){return markets.find(m=>m.id===$('#tradeCoin').value)}
function updateTradeQuote(){
 const m=selectedTradeCoin(),amount=Number($('#tradeAmount').value||0),price=Number(m?.current_price||0),value=amount*price,fee=value*.001,total=tradeSide==='buy'?value+fee:value-fee;
 $('#tradePrice').textContent=price?fmt(price):'قیمت در دسترس نیست';
 $('#tradeValue').textContent=money(value);$('#tradeFee').textContent=money(fee);$('#tradeTotal').textContent=money(total);
 $('#tradeHint').textContent=tradeSide==='buy'?'خرید با موجودی مجازی USDT انجام می‌شود.':'فروش از موجودی مجازی همین دارایی انجام می‌شود.';
}
$('#tradeCoin').addEventListener('change',updateTradeQuote);
$('#tradeAmount').addEventListener('input',updateTradeQuote);
$('#submitTrade').addEventListener('click',()=>{
 if(!requireDemoAccount())return;
 const m=selectedTradeCoin(),amount=Number($('#tradeAmount').value),price=Number(m?.current_price||0);
 if(!m||!price)return showToast('قیمت این دارایی در حال حاضر در دسترس نیست.','warning');
 if(!Number.isFinite(amount)||amount<=0)return showToast('مقدار معتبر وارد کنید.','warning');
 const ledger=getLedger(),symbol=m.symbol.toUpperCase(),value=amount*price,fee=value*.001;
 ledger.balances.USDT??=DEMO_START_USDT;ledger.balances[symbol]??=0;
 if(tradeSide==='buy'){
  if(ledger.balances.USDT<value+fee)return showToast('موجودی مجازی USDT کافی نیست.','error');
  ledger.balances.USDT-=value+fee;ledger.balances[symbol]+=amount;
 }else{
  if(ledger.balances[symbol]<amount)return showToast('موجودی مجازی این ارز کافی نیست.','error');
  ledger.balances[symbol]-=amount;ledger.balances.USDT+=value-fee;
 }
 ledger.orders.unshift({id:'NOVA-'+Date.now(),side:tradeSide,symbol,name:m.name,amount,price,value,fee,time:new Date().toISOString()});
 ledger.orders=ledger.orders.slice(0,100);saveLedger(ledger);
 $('#tradeAmount').value='';updateTradeQuote();
 showToast('معامله آزمایشی با موفقیت ثبت شد. هیچ دارایی واقعی منتقل نشده است.','success',5000);
});
function demoWalletMovement(kind){
 if(!requireDemoAccount())return;
 const raw=prompt(kind==='deposit'?'مبلغ افزایش موجودی آزمایشی به USDT را وارد کنید:':'مبلغ برداشت آزمایشی به USDT را وارد کنید:');
 if(raw===null)return;
 const amount=Number(normalizeDigits(raw).replace(/,/g,'').trim());
 if(!Number.isFinite(amount)||amount<=0||amount>1000000)return showToast('مبلغ معتبر بین ۰ تا ۱٬۰۰۰٬۰۰۰ وارد کنید.','warning');
 const ledger=getLedger();ledger.balances.USDT??=DEMO_START_USDT;
 if(kind==='withdraw'&&ledger.balances.USDT<amount)return showToast('موجودی مجازی USDT کافی نیست.','error');
 ledger.balances.USDT+=kind==='deposit'?amount:-amount;
 ledger.orders.unshift({id:'NOVA-'+Date.now(),side:kind==='deposit'?'deposit':'withdraw',symbol:'USDT',name:'USDT',amount,price:1,value:amount,fee:0,time:new Date().toISOString()});
 ledger.orders=ledger.orders.slice(0,100);saveLedger(ledger);renderWallet();
 showToast(kind==='deposit'?'افزایش موجودی آزمایشی ثبت شد.':'برداشت آزمایشی ثبت شد. هیچ پول واقعی جابه‌جا نشده است.','success',5000);
}
$('#demoDeposit').addEventListener('click',()=>demoWalletMovement('deposit'));
$('#demoWithdraw').addEventListener('click',()=>demoWalletMovement('withdraw'));
function renderWallet(){
 const ledger=getLedger();let total=Number(ledger.balances.USDT||0);
 const rows=Object.entries(ledger.balances).filter(([s,v])=>s!=='USDT'&&v>0).map(([s,v])=>{
  const m=markets.find(x=>x.symbol.toUpperCase()===s),price=Number(m?.current_price||0);total+=v*price;
  return '<div class="wallet-asset-row"><span><b>'+esc(s)+'</b><small>'+(m?esc(m.name):'دارایی آزمایشی')+'</small></span><strong>'+Number(v).toLocaleString('en-US',{maximumFractionDigits:8})+' '+esc(s)+'</strong><em>'+money(v*price)+'</em></div>';
 });
 $('#walletTotal').textContent=money(total);
 $('#walletAssets').innerHTML='<div class="wallet-asset-row"><span><b>USDT</b><small>تتر مجازی</small></span><strong>'+Number(ledger.balances.USDT||0).toLocaleString('en-US',{maximumFractionDigits:2})+' USDT</strong><em>'+money(ledger.balances.USDT||0)+'</em></div>'+rows.join('')||'<p class="feature-hint">هنوز دارایی آزمایشی ندارید.</p>';
 $('#walletHistory').innerHTML=ledger.orders.length?ledger.orders.slice(0,12).map(o=>'<div class="history-row"><span class="'+(o.side==='buy'?'positive':'negative')+'">'+(o.side==='buy'?'خرید':o.side==='sell'?'فروش':o.side==='deposit'?'افزایش موجودی':'برداشت')+' '+esc(o.symbol)+'</span><span>'+Number(o.amount).toLocaleString('en-US',{maximumFractionDigits:8})+'</span><b>'+money(o.value)+'</b><small>'+new Date(o.time).toLocaleString('fa-IR')+'</small></div>').join(''):'<p class="feature-hint">هنوز معامله آزمایشی ثبت نشده است.</p>';
}
$('#mobileMenu').addEventListener('click',()=>$('#mainNav').classList.toggle('open'));
document.querySelectorAll('.main-nav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
const themeButton=document.getElementById('themeBtn');
function applyTheme(theme){
 const light=theme==='light';
 document.body.classList.toggle('soft-theme',light);
 try{localStorage.setItem('nova-theme',light?'light':'dark')}catch(error){}
 if(themeButton){
  themeButton.textContent=light?'☾':'☀';
  themeButton.setAttribute('aria-label',light?'فعال‌کردن حالت تاریک':'فعال‌کردن حالت روشن');
  themeButton.setAttribute('title',light?'رفتن به حالت تاریک':'رفتن به حالت روشن');
 }
}
if(themeButton){
 themeButton.addEventListener('click',()=>{
  const next=document.body.classList.contains('soft-theme')?'dark':'light';
  applyTheme(next);
 });
 let savedTheme='dark';
 try{savedTheme=localStorage.getItem('nova-theme')||'dark'}catch(error){}
 applyTheme(savedTheme);
}
checkSession();load(true);
