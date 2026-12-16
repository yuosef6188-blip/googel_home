(() => {
'use strict';
const $=id=>document.getElementById(id);
const BINANCE_HOSTS=['https://data-api.binance.vision/api/v3','https://api.binance.com/api/v3','https://api1.binance.com/api/v3'];
const KRAKEN='https://api.kraken.com/0/public';
const st={symbol:'BTCUSDT',tf:'1h',data:[],ema:true,sma:false,markets:[],busy:false,chart:null,candles:null,emaLine:null,smaLine:null,bbUpper:null,bbMiddle:null,bbLower:null,volumeSeries:null,indicatorChart:null,indicatorLine:null,indicatorSignal:null,indicatorMode:'rsi',showRsi:false,showMacd:false,showBB:false,showVolume:true,market:null,provider:''};
const num=(v,d=2)=>Number(v).toLocaleString('en-US',{maximumFractionDigits:d});
const price=v=>Number(v).toLocaleString('en-US',{maximumFractionDigits:Number(v)<1?8:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function getJson(url){const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status+' '+url);return r.json();}
async function binance(path){let last;for(const host of BINANCE_HOSTS){try{return await getJson(host+path);}catch(e){last=e;}}throw last||Error('Binance unavailable');}
function show(t){$('chartMessage').textContent=t;$('chartMessage').style.display='block';}
function hide(){$('chartMessage').style.display='none';}
function chartInit(){
 const el=$('chart');if(!window.LightweightCharts){show('کتابخانه نمودار بارگذاری نشد؛ اتصال اینترنت را بررسی کن.');return;}
 st.chart=LightweightCharts.createChart(el,{width:el.clientWidth,height:el.clientHeight,layout:{background:{color:'#0d1727'},textColor:'#91a4bd',fontFamily:'Vazirmatn,sans-serif'},grid:{vertLines:{color:'#1b2b40'},horzLines:{color:'#1b2b40'}},rightPriceScale:{borderColor:'#293b52'},timeScale:{borderColor:'#293b52',timeVisible:true},crosshair:{mode:LightweightCharts.CrosshairMode.Normal}});
 st.candles=st.chart.addCandlestickSeries({upColor:'#25d6a2',downColor:'#ff667d',borderUpColor:'#25d6a2',borderDownColor:'#ff667d',wickUpColor:'#25d6a2',wickDownColor:'#ff667d'});st.volumeSeries=st.chart.addHistogramSeries({priceScaleId:'volume',priceFormat:{type:'volume'},lastValueVisible:false,priceLineVisible:false});st.chart.priceScale('volume').applyOptions({scaleMargins:{top:0.82,bottom:0}});
 st.emaLine=st.chart.addLineSeries({color:'#f4c95d',lineWidth:2,priceLineVisible:false,lastValueVisible:false});
 st.smaLine=st.chart.addLineSeries({color:'#8d83ff',lineWidth:2,priceLineVisible:false,lastValueVisible:false});
 st.bbUpper=st.chart.addLineSeries({color:'#5c9dff',lineWidth:1,lineStyle:2,priceLineVisible:false,lastValueVisible:false});st.bbMiddle=st.chart.addLineSeries({color:'#5c9dff',lineWidth:1,lineStyle:2,priceLineVisible:false,lastValueVisible:false});st.bbLower=st.chart.addLineSeries({color:'#5c9dff',lineWidth:1,lineStyle:2,priceLineVisible:false,lastValueVisible:false});
 const ind=$('indicatorChart');st.indicatorChart=LightweightCharts.createChart(ind,{width:ind.clientWidth,height:170,layout:{background:{color:'#0d1727'},textColor:'#91a4bd',fontFamily:'Vazirmatn,sans-serif'},grid:{vertLines:{color:'#1b2b40'},horzLines:{color:'#1b2b40'}},rightPriceScale:{borderColor:'#293b52'},timeScale:{borderColor:'#293b52',timeVisible:true}});st.indicatorLine=st.indicatorChart.addLineSeries({color:'#25d6a2',lineWidth:2,priceLineVisible:false});st.indicatorSignal=st.indicatorChart.addLineSeries({color:'#f4c95d',lineWidth:2,priceLineVisible:false});
 if(window.ResizeObserver)new ResizeObserver(()=>st.indicatorChart.applyOptions({width:ind.clientWidth,height:170})).observe(ind);
 if(window.ResizeObserver)new ResizeObserver(()=>st.chart.applyOptions({width:el.clientWidth,height:el.clientHeight})).observe(el);
}
function average(a,n,ema){if(a.length<n)return[];let out=[],v;if(ema){v=a.slice(0,n).reduce((s,x)=>s+x.close,0)/n;out.push({time:a[n-1].time,value:v});let k=2/(n+1);for(let i=n;i<a.length;i++){v=a[i].close*k+v*(1-k);out.push({time:a[i].time,value:v});}}else{let sum=0;for(let i=0;i<a.length;i++){sum+=a[i].close;if(i>=n)sum-=a[i-n].close;if(i>=n-1)out.push({time:a[i].time,value:sum/n});}}return out;}
function calcRsi(data,n=14){let out=[],g=0,l=0;if(data.length<=n)return out;for(let i=1;i<=n;i++){let d=data[i].close-data[i-1].close;g+=Math.max(d,0);l+=Math.max(-d,0);}g/=n;l/=n;out.push({time:data[n].time,value:l===0?100:100-100/(1+g/l)});for(let i=n+1;i<data.length;i++){let d=data[i].close-data[i-1].close;g=(g*(n-1)+Math.max(d,0))/n;l=(l*(n-1)+Math.max(-d,0))/n;out.push({time:data[i].time,value:l===0?100:100-100/(1+g/l)});}return out;}
function calcMacd(data){const e12=average(data,12,true),e26=average(data,26,true),m=[];const map=new Map(e26.map(x=>[x.time,x.value]));for(const x of e12)if(map.has(x.time))m.push({time:x.time,value:x.value-map.get(x.time)});return m;}
function calcBB(data,n=20){let up=[],mid=[],lo=[];for(let i=n-1;i<data.length;i++){const a=data.slice(i-n+1,i+1).map(x=>x.close),mean=a.reduce((s,x)=>s+x,0)/n,sd=Math.sqrt(a.reduce((s,x)=>s+(x-mean)**2,0)/n);mid.push({time:data[i].time,value:mean});up.push({time:data[i].time,value:mean+2*sd});lo.push({time:data[i].time,value:mean-2*sd});}return{up,mid,lo};}
function indicators(){if(!st.data.length||!st.emaLine)return;st.volumeSeries.setData(st.showVolume?st.data.map((x,i)=>({time:x.time,value:x.volume||0,color:x.close>=x.open?'#25d6a277':'#ff667d77'})):[]);st.emaLine.setData(st.ema?average(st.data,20,true):[]);st.smaLine.setData(st.sma?average(st.data,50,false):[]);const bb=calcBB(st.data);st.bbUpper.setData(st.showBB?bb.up:[]);st.bbMiddle.setData(st.showBB?bb.mid:[]);st.bbLower.setData(st.showBB?bb.lo:[]);if(st.showRsi){st.indicatorMode='rsi';st.indicatorLine.setData(calcRsi(st.data));st.indicatorSignal.setData([]);$('indicatorChart').style.display='block';}else if(st.showMacd){st.indicatorMode='macd';st.indicatorLine.setData(calcMacd(st.data));st.indicatorSignal.setData([]);$('indicatorChart').style.display='block';}else $('indicatorChart').style.display='none';}
function setAsset(m){
 st.market=m;st.symbol=m.symbol;$('assetName').textContent=m.baseAsset||m.symbol;$('assetSymbol').textContent=m.symbol;
 $('assetPrice').textContent=price(m.lastPrice)+' '+(m.quoteAsset||'USDT');
 const p=+m.priceChangePercent;$('assetChange').textContent=(p>=0?'+':'')+num(p)+'%';$('assetChange').className='change '+(p>=0?'positive':'negative');
 $('high24').textContent=price(m.highPrice);$('low24').textContent=price(m.lowPrice);$('volume24').textContent=num(+m.quoteVolume/1e6)+'M '+(m.quoteAsset||'USDT');
 $('change24').textContent=(p>=0?'+':'')+num(p)+'%';$('change24').className=p>=0?'positive':'negative';
 document.querySelectorAll('.coin').forEach(x=>x.classList.toggle('selected',x.dataset.symbol===m.symbol));
 $('updatedAt').textContent='منبع داده: '+(m.provider==='kraken'?'Kraken':'Binance')+' · '+new Date().toLocaleTimeString('fa-IR');
 loadChart();
}
function choose(m){setAsset(m);}
async function loadBinanceMarkets(){
 const [ticks,info]=await Promise.all([binance('/ticker/24hr'),binance('/exchangeInfo')]);
 const valid=new Map(info.symbols.filter(s=>s.status==='TRADING'&&s.quoteAsset==='USDT'&&s.isSpotTradingAllowed!==false).map(s=>[s.symbol,s.baseAsset]));
 return ticks.filter(t=>valid.has(t.symbol)).map(t=>({...t,baseAsset:valid.get(t.symbol),quoteAsset:'USDT',provider:'binance'})).sort((a,b)=>+b.quoteVolume- +a.quoteVolume);
}
function krakenBase(s){return s==='XBT'?'BTC':s==='XDG'?'DOGE':s;}
async function loadKrakenMarkets(){
 const [pairs,tickers]=await Promise.all([getJson(KRAKEN+'/AssetPairs'),getJson(KRAKEN+'/Ticker')]);
 if(pairs.error?.length||tickers.error?.length)throw Error((pairs.error||tickers.error).join(', '));
 const out=[];
 for(const [key,t] of Object.entries(tickers.result||{})){
  const meta=pairs.result?.[key];if(!meta||!meta.wsname||!meta.wsname.endsWith('/USD'))continue;
  const base=krakenBase(meta.wsname.split('/')[0]);if(!base||!t.c||!t.o)continue;
  const last=+t.c[0],open=+t.o,vol=+t.v[1];
  out.push({symbol:base+'USD',baseAsset:base,quoteAsset:'USD',lastPrice:last,priceChangePercent:open?(last/open-1)*100:0,highPrice:+t.h[1],lowPrice:+t.l[1],quoteVolume:vol*last,provider:'kraken',pair:meta.altname||key});
 }
 return out.sort((a,b)=>b.quoteVolume-a.quoteVolume);
}
function render(){
 const q=$('coinSearch').value.toLowerCase().trim(),list=st.markets.filter(m=>m.symbol.toLowerCase().includes(q)||m.baseAsset.toLowerCase().includes(q)).slice(0,120);
 $('marketCount').textContent=list.length+' جفت‌ارز';
 $('coinList').innerHTML=list.map(m=>{let p=+m.priceChangePercent;return '<div class="coin '+(m.symbol===st.symbol?'selected':'')+'" data-symbol="'+esc(m.symbol)+'"><div><strong>'+esc(m.baseAsset)+'</strong><small>'+esc(m.symbol)+'</small></div><div class="coin-price">'+price(m.lastPrice)+' '+(m.quoteAsset||'USDT')+'<span class="coin-change '+(p>=0?'positive':'negative')+'">'+(p>=0?'+':'')+num(p)+'%</span></div></div>';}).join('')||'<div class="loading">ارزی پیدا نشد.</div>';
}
async function loadCoinbaseMarkets(){
 const products=await getJson('https://api.exchange.coinbase.com/products');
 const usd=products.filter(p=>p.status==='online'&&p.quote_currency==='USD'&&p.trading_disabled!==true).slice(0,90);
 const results=[];
 for(let i=0;i<usd.length;i+=8){
  const batch=await Promise.allSettled(usd.slice(i,i+8).map(async p=>{
   const s=await getJson('https://api.exchange.coinbase.com/products/'+encodeURIComponent(p.id)+'/stats');
   const last=+s.last,open=+s.open;
   return {symbol:p.id.replace('-',''),baseAsset:p.base_currency,quoteAsset:'USD',lastPrice:last,priceChangePercent:open?(last/open-1)*100:0,highPrice:+s.high,lowPrice:+s.low,quoteVolume:(+s.volume)*last,provider:'coinbase',pair:p.id};
  }));
  for(const x of batch)if(x.status==='fulfilled'&&x.value.lastPrice>0)results.push(x.value);
 }
 if(!results.length)throw Error('Coinbase returned no market stats');
 return results.sort((a,b)=>b.quoteVolume-a.quoteVolume);
}
async function loadMarkets(){
 $('marketCount').textContent='در حال دریافت…';
 try{st.markets=await loadBinanceMarkets();st.provider='binance';}
 catch(binanceError){
  console.warn('Binance unavailable; trying Kraken',binanceError);
  try{st.markets=await loadKrakenMarkets();st.provider='kraken';}
  catch(krakenError){
   console.warn('Kraken unavailable; trying Coinbase',krakenError);
   try{st.markets=await loadCoinbaseMarkets();st.provider='coinbase';}
   catch(coinbaseError){$('coinList').innerHTML='<div class="loading">اتصال به منابع داده برقرار نشد. خطای شبکه را در Console بررسی کن.</div>';$('marketCount').textContent='خطای اتصال';show('داده بازار از Binance، Kraken و Coinbase دریافت نشد.');console.error({binanceError,krakenError,coinbaseError});return;}
  }
 }
 render();const m=st.markets.find(x=>x.baseAsset==='BTC')||st.markets[0];if(m)setAsset(m);
 $('chartMessage').style.display='none';
}
const krakenIntervals={'1m':1,'5m':5,'15m':15,'1h':60,'4h':240,'1d':1440,'1w':10080};
async function loadKrakenChart(m){
 const interval=krakenIntervals[st.tf]||60;
 const j=await getJson(KRAKEN+'/OHLC?pair='+encodeURIComponent(m.pair)+'&interval='+interval);
 if(j.error?.length)throw Error(j.error.join(', '));
 const key=Object.keys(j.result||{}).find(k=>k!=='last');if(!key)throw Error('No Kraken candle data');
 return j.result[key].map(k=>({time:+k[0],open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[6]}));
}
async function loadCoinbaseChart(m){
 const seconds={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':21600,'1d':86400,'1w':86400};
 const granularity=seconds[st.tf]||3600;
 const url='https://api.exchange.coinbase.com/products/'+encodeURIComponent(m.pair)+'/candles?granularity='+granularity;
 const rows=await getJson(url);
 return rows.reverse().map(k=>({time:+k[0],low:+k[1],high:+k[2],open:+k[3],close:+k[4],volume:+k[5]}));
}
async function loadChart(){
 if(st.busy||!st.market)return;st.busy=true;show('در حال دریافت کندل‌ها…');
 try{
  let data;
  if(st.market.provider==='kraken')data=await loadKrakenChart(st.market);
  else if(st.market.provider==='coinbase')data=await loadCoinbaseChart(st.market);
  else{
   try{const rows=await binance('/klines?symbol='+encodeURIComponent(st.market.symbol)+'&interval='+st.tf+'&limit=500');data=rows.map(k=>({time:Math.floor(k[0]/1000),open:+k[1],high:+k[2],low:+k[3],close:+k[4],volume:+k[5]}));}
   catch(e){
    const alt=st.markets.find(x=>x.baseAsset===st.market.baseAsset&&x.provider==='kraken')||st.markets.find(x=>x.baseAsset===st.market.baseAsset&&x.provider==='coinbase');
    if(!alt)throw e;st.market=alt;data=alt.provider==='kraken'?await loadKrakenChart(alt):await loadCoinbaseChart(alt);
   }
  }
  st.data=data;if(!st.candles){chartInit();if(!st.candles)return;}
  st.candles.setData(st.data);indicators();st.chart.timeScale().fitContent();hide();
  $('updatedAt').textContent='آخرین بروزرسانی: '+new Date().toLocaleTimeString('fa-IR')+' · '+st.market.provider;
 }catch(e){show('دریافت نمودار ناموفق بود؛ جزئیات خطا در Console ثبت شد.');console.error('Chart error:',e);}
 finally{st.busy=false;}
}
function runTechnicalAnalysis(){if(st.data.length<55){$('analysisBox').innerHTML='<p>برای تحلیل معتبرتر، داده‌های بیشتری لازم است. تایم‌فریم دیگری انتخاب کن یا کمی صبر کن.</p>';return;}const d=st.data,last=d[d.length-1],prev=d[d.length-2],r=calcRsi(d).at(-1)?.value,ema=average(d,20,true).at(-1)?.value,sma=average(d,50,false).at(-1)?.value,mac=calcMacd(d),mv=mac.at(-1)?.value,mp=mac.at(-2)?.value,bb=calcBB(d),upper=bb.up.at(-1)?.value,lower=bb.lo.at(-1)?.value;let trend=last.close>ema&&ema>sma?'صعودی':last.close<ema&&ema<sma?'نزولی':'خنثی / نوسانی';let momentum=r>=55?'مثبت':r<=45?'منفی':'میانه';let macd=mv>mp?'رو به تقویت':mv<mp?'رو به تضعیف':'تقریباً ثابت';let range=last.close>upper?'بالاتر از باند بالایی':last.close<lower?'پایین‌تر از باند پایینی':'داخل محدوده باندها';let score=(last.close>ema?1:-1)+(ema>sma?1:-1)+(r>50?1:-1)+(mv>0?1:-1);let bias=score>=2?'تمایل صعودی':score<=-2?'تمایل نزولی':'سیگنال ترکیبی';$('analysisBox').innerHTML='<div class="analysis-title">گزارش تحلیل تکنیکال <span>بر پایه داده نمودار</span></div><div class="analysis-grid"><div><small>ساختار روند</small><b>'+trend+'</b></div><div><small>مومنتوم RSI</small><b>'+momentum+' · '+r.toFixed(1)+'</b></div><div><small>وضعیت MACD</small><b>'+macd+'</b></div><div><small>باند بولینگر</small><b>'+range+'</b></div></div><div class="analysis-verdict">جمع‌بندی شاخص‌ها: <strong>'+bias+'</strong></div><p>قیمت بسته‌شدن: '+price(last.close)+' · EMA20: '+price(ema)+' · SMA50: '+price(sma)+'</p><p class="risk-note">این گزارش محاسباتی و آموزشی است، پیش‌بینی قطعی یا توصیه خریدوفروش نیست. برای تصمیم‌گیری، حجم، سطوح حمایت/مقاومت و حد زیان را هم بررسی کن.</p>';}
function reply(q){let s=q.toLowerCase();if(s.includes('rsi'))return 'RSI شاخص قدرت نسبی و ابزاری برای سنجش مومنتوم در بازه ۰ تا ۱۰۰ است. محدوده‌های بالای ۷۰ و زیر ۳۰ گاهی اشباع خرید و فروش تلقی می‌شوند، اما سیگنال قطعی نیستند.';if(s.includes('ema')||s.includes('sma'))return 'SMA میانگین ساده با وزن برابر برای داده‌هاست؛ EMA به قیمت‌های جدیدتر وزن بیشتری می‌دهد و سریع‌تر واکنش نشان می‌دهد. هیچ‌کدام آینده را تضمین نمی‌کنند.';if(s.includes('ریسک')||s.includes('risk'))return 'مدیریت ریسک یعنی پیش از معامله، زیان قابل‌قبول، اندازه موقعیت و نقطه خروج را مشخص کنی. از اهرم بالا و سرمایه‌ای که توان ازدست‌دادنش را نداری پرهیز کن.';if(s.includes('حمایت')||s.includes('مقاومت'))return 'حمایت محدوده‌ای است که تقاضا در آن افزایش یافته و مقاومت محدوده‌ای است که عرضه بیشتر شده است. این نواحی قطعی نیستند و بهتر است همراه حجم و روند بررسی شوند.';if(s.includes('کندل'))return 'هر کندل قیمت بازشدن، بسته‌شدن، بیشترین و کمترین را نشان می‌دهد. بدنه فاصله باز و بسته‌شدن و سایه‌ها محدوده بیشینه و کمینه‌اند.';return 'این نسخه هنوز به مدل زبانی متصل نیست. فعلاً می‌توانم درباره RSI، EMA، SMA، کندل‌ها، حمایت و مقاومت و مدیریت ریسک توضیحات آموزشی بدهم.';}
function bubble(t,who){let d=document.createElement('div');d.className='bubble '+who;d.textContent=t;$('chatMessages').appendChild(d);$('chatMessages').scrollTop=$('chatMessages').scrollHeight;}
$('coinSearch').addEventListener('input',render);
$('coinList').addEventListener('click',e=>{let r=e.target.closest('.coin');if(r){let m=st.markets.find(x=>x.symbol===r.dataset.symbol);if(m)choose(m);}});
$('timeframes').addEventListener('click',e=>{let b=e.target.closest('button[data-tf]');if(!b)return;st.tf=b.dataset.tf;document.querySelectorAll('#timeframes button').forEach(x=>x.classList.toggle('active',x===b));loadChart();});
$('emaBtn').addEventListener('click',()=>{st.ema=!st.ema;$('emaBtn').classList.toggle('active',st.ema);indicators();});
$('smaBtn').addEventListener('click',()=>{st.sma=!st.sma;$('smaBtn').classList.toggle('active',st.sma);indicators();});
$('refreshBtn').addEventListener('click',()=>{loadMarkets();});
$('chatForm').addEventListener('submit',e=>{e.preventDefault();let q=$('chatInput').value.trim();if(!q)return;bubble(q,'user');$('chatInput').value='';setTimeout(()=>bubble(reply(q),'bot'),150);});
document.querySelectorAll('.quick button').forEach(b=>b.addEventListener('click',()=>{$('chatInput').value=b.dataset.q;$('chatForm').requestSubmit();}));
$('themeBtn').addEventListener('click',()=>{let light=document.body.classList.toggle('light');document.documentElement.style.setProperty('--bg',light?'#eaf0f7':'#080d17');document.documentElement.style.setProperty('--text',light?'#172337':'#e8f0fb');document.documentElement.style.setProperty('--line',light?'#d4deea':'#22334b');document.body.style.color=light?'#172337':'';});
chartInit();loadMarkets();setInterval(()=>{if(st.markets.length)loadMarkets();},60000);setInterval(()=>{if(st.market)loadChart();},90000);
})();