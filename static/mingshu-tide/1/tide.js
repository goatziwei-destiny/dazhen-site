// 《月映潮汐・正面展信》：大正 2026-12-28 定稿的諮詢重點版型（來源：mingshu-drafts 分支 05daed9 的 drafts/mingshu/tide-final/index.html）。
// 動畫、時間、圖層照定稿。和定稿不同的只有：圖和字型改成外部檔案；內容由 window.TIDE_LETTER 帶入；
// 條列的長段落可以跨頁、保留原本的編號和粗體、小標題跟著下一段走；沒給農曆就查表換算。
// 這個資料夾不放任何客人資料。改版請開新資料夾（/mingshu-tide/2/），舊的留著才能退回；只多一個可有可無的欄位時，改這份並把後台載入網址的 ?v= 加一。
(()=>{
const BASE=document.currentScript.src.replace(/[^/]*$/,''),letter=window.TIDE_LETTER;
document.body.insertAdjacentHTML('afterbegin',`<div id="opening"><canvas id="ocean"></canvas><button id="begin" disabled>收下瓶中信</button><button id="skip">直接閱讀　›</button></div><div id="reader"><header><button id="toc" aria-label="目錄"><svg viewBox="0 0 24 24" width="17" height="17"><path d="M3 5h18M3 12h13M3 19h18" stroke="currentColor" stroke-width="1.7"/></svg>目錄</button><div class="brand"><button id="replay">重播開場</button></div><button id="style">看落款</button></header>
<div id="stage"><main id="book" tabindex="-1" aria-label="諮詢重點"></main></div>
<nav><div id="hint">←　左右滑動翻頁　→</div><button id="prev">‹　往前翻</button><span id="count" aria-live="polite"></span><button id="next">往後翻　›</button></nav></div>
<dialog id="menu" aria-label="書頁目錄"><div class="top"><h2>目　錄</h2><button class="x" aria-label="關閉">×</button></div><div id="links"></div></dialog>

<div id="measure" aria-hidden="true"></div>`);
// 農曆對照表 2025～2049 年（每年一個數：各月大小、閏幾月）。瀏覽器內建的農曆在 2027 年二月會差一天，所以不用它。
const LUNAR=[0xa6e6,0xa4e0,0xd260,0xea65,0xd530,0x5aa0,0x76a3,0x96d0,0x4afb,0x4ad0,0xa4d0,0x1d0b6,0xd250,0xd520,0xdd45,0xb5a0,0x56d0,0x55b2,0x49b0,0xa577,0xa4b0,0xaa50,0x1b255,0x6d20,0xada0];
function lunarOf(date){
 const [y,m,d]=date.split('.').map(Number);let left=Math.round((Date.UTC(y,m-1,d)-Date.UTC(2025,0,29))/864e5);   // 2025/1/29＝乙巳年正月初一
 if(!(left>=0))return '';
 const n='一二三四五六七八九十';
 for(let k=0;k<LUNAR.length;k++){const info=LUNAR[k],leap=info&15;
  for(let M=1;M<=12;M++)for(const isLeap of leap===M?[0,1]:[0]){
   const days=29+(isLeap?info>>16&1:info>>(16-M)&1);
   if(left>=days){left-=days;continue}
   const D=left+1,Y=2025+k,day=D<=10?'初'+n[D-1]:D<20?'十'+n[D-11]:D===20?'二十':D<30?'廿'+n[D-21]:'三十';
   return '甲乙丙丁戊己庚辛壬癸'[(Y+6)%10]+'子丑寅卯辰巳午未申酉戌亥'[(Y+8)%12]+'年'+(isLeap?'閏':'')+'孟仲季'[(M-1)%3]+'春夏秋冬'[Math.floor((M-1)/3)]+day}}
 return ''
}
if(letter.lunar===undefined)letter.lunar=lunarOf(letter.date);
const escapeText=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const lines=['#諮詢重點','@','~'+letter.intro],itemNumbers={},meta={};
letter.sections.forEach((section,i)=>{
 lines.push('!'+(i+1)+' '+section.title);
 let no=0;
 for(const b of section.blocks){
   if(b.type==='item')itemNumbers[lines.length]=String(++no).padStart(2,'0');
   if(b.list||b.bold||b.keep||b.level)meta[lines.length]=b;
   lines.push(({item:'+',question:'?',year:'*',paragraph:'~'})[b.type]+b.text);
 }
});
lines.push('%'+letter.closing,'~'+letter.motto);

const pics={"bay":"bay.webp","vert":"vert.webp","clean":"clean.webp","vclean":"vclean.webp","roll":"roll.webp","empty":"empty.webp","fiber":"fiber.webp","bottle":"bottle.webp"};const $=q=>document.querySelector(q),book=$('#book'),stage=$('#stage'),probe=$('#measure'),menu=$('#menu'),options=$('#options'),counter=$('#count'),prev=$('#prev'),next=$('#next');
let mode=2,spread=2,pages=[],current=0,busy=false,token=0,sections=[],timer,serial=0;
let phone=true,showName=true,addDate=true;
const modes=['A　明體','B　手寫標題・明體正文','C　全篇手寫'];
const date=()=>'<div class="date">'+(showName?'<div class="name">大正</div>':'')+'<span>'+escapeText(letter.lunar||'')+'</span>'+(addDate?'<small>'+escapeText(letter.date)+'</small>':'')+'</div>';
const who=()=>'<div class="who"><time>'+escapeText(letter.date)+'</time></div>';
// 落款頁的按鈕（12/29）：letter.pdf＝要有「下載 PDF」、letter.line＝LINE 網址；沒帶就沒有按鈕。
// PDF 由外面那一頁做（這裡只通知）；外面用 postMessage 回報按鈕要顯示的字。LINE 裡面不能下載，改帶 letter.pdfOpen＝用瀏覽器打開的網址
const act={text:'下載 PDF 備份',off:false};
function acts(){
 const open=letter.pdfOpen,pdf=open?'<a class="act" href="'+escapeText(open).replaceAll('"','&quot;')+'" target="_top">開瀏覽器下載 PDF</a>':letter.pdf?'<button class="act" data-act="pdf"'+(act.off?' disabled':'')+'>'+escapeText(act.text)+'</button>':'';
 const line=/^https:\/\//.test(letter.line||'')?'<a class="act" href="'+escapeText(letter.line).replaceAll('"','&quot;')+'" target="_blank" rel="noopener">在 LINE 跟大正說</a>':'';
 return pdf||line?'<div class="acts">'+pdf+line+'</div>':''}
const tell=what=>{if(parent!==window)parent.postMessage({tide:what},'*')};   // 只有動作名稱，沒有客人資料
addEventListener('message',e=>{if(e.source!==parent||!e.data||typeof e.data.tidePdf!=='string')return;act.text=e.data.tidePdf;act.off=!!e.data.off;
 [...pages,book].forEach(p=>p.querySelectorAll('[data-act=pdf]').forEach(b=>{b.textContent=act.text;b.disabled=act.off}))});
function make(tag,cls,markup){let node=document.createElement(tag);node.className=cls;node.innerHTML=markup;return node}
function sheet(n,forced){let side=forced||(spread===1?'single':n%2?'right':'left');const page=make('article','sheet '+side,'<div class="running">' +escapeText(letter.name)+'諮詢重點<span>'+String(n+1).padStart(2,'0')+'</span></div><div class="content"></div>');page.setAttribute('aria-label','第 '+(n+1)+' 頁');return page}
// 段落的一截（from～to）：保留粗體
function rich(n,from,to){
 const text=lines[n].slice(1),marks=(meta[n]&&meta[n].bold)||[];let out='',at=from;
 for(const [a,b] of marks){const x=Math.max(a,from),y=Math.min(b,to);if(x>=y)continue;out+=escapeText(text.slice(at,x))+'<strong>'+escapeText(text.slice(x,y))+'</strong>';at=y}
 return out+escapeText(text.slice(at,to))}
function para(n,from,to){
 const b=meta[n]||{},node=make('p',(from?'continuation':'para')+(b.list==='num'?' item':b.list==='dot'?' year':'')+(b.keep?' keep':''),'');
 if(b.level)node.style.marginLeft=b.level*1.1+'em';
 node.dataset.line=n;node.dataset.offset=from;fill(node,n,from,to);return node}
function fill(node,n,from,to){const b=meta[n]||{};node.innerHTML=(b.list==='num'&&!from?'<b>'+String(b.no).padStart(2,'0')+'</b>':'')+rich(n,from,to)}
function markup(n,s,cont=false){
let a=escapeText(s.slice(1)),k=s[0],node;
if(cont)node=make('p','continuation',escapeText(s));
else if(k==='#')node=make('div','mast','<h1>'+a+'</h1>'+who(mode)+'<div class="star"></div>');
else if(k==='!')node=make('h2','chapter','<b>'+a.split(' ')[0]+'</b>'+a.slice(a.indexOf(' ')+1));
else if(k==='?')node=make('div','question','<i>問</i><span>'+a+'</span>');
else if(k==='+')node=make('p','item','<b>'+itemNumbers[n]+'</b>'+a);
else if(k==='*')node=make('p','year',a.replace(/^(.+?：)/,'<strong>$1</strong>'));
else if(k==='@')node=make('p','hello',escapeText(letter.hello||'你好：'));
else if(k==='%')node=make('div','finish',date(mode)+'<div class="endnote">'+a+'</div><div class="star"></div><div class="motto">'+escapeText(letter.motto).replace('，','，<br>')+'</div>'+acts());
else return para(n,0,s.length-1);
node.dataset.line=n;return node}
function paginate(){
pages=[];sections=[];let content,page;
function fresh(){page=sheet(pages.length);probe.replaceChildren(page);pages.push(page);content=page.querySelector('.content')}
function fits(){return content.lastElementChild.getBoundingClientRect().bottom<=content.getBoundingClientRect().bottom+.2}
function tryGroup(nodes){content.append(...nodes);let ok=fits();nodes.forEach(n=>n.remove());return ok}
fresh();for(let n=0;n<lines.length-1;n++){
let s=lines[n],k=s[0];const piece=markup(n,s);
const leads=i=>'!?@'.includes(lines[i][0])||(meta[i]&&meta[i].keep);
if(leads(n)){
if(n===3&&content.children.length)fresh();const preview=[piece];let j=n+1;while(leads(j)&&lines[j][0]!=='!'&&preview.length<4&&!(lines[j-1][0]==='?'&&lines[j][0]==='?')){preview.push(markup(j,lines[j]));j++}
if(!'!%'.includes(lines[j][0]))preview.push(markup(j,lines[j][0]==='+'||lines[j][0]==='*'?lines[j]:lines[j].slice(0,Math.max(12,Math.ceil(content.clientWidth/parseFloat(getComputedStyle(page).fontSize)*1.7)))));if(content.children.length&&!tryGroup(preview))fresh();
}
if(k==='!'||k==='?'||k==='#')sections.push({n,idx:pages.length-1,title:s.slice(1),sub:k==='?'});
if(k==='%'&&content.children.length)fresh();
if('#@!?+*%'.includes(k)){if(content.children.length&&!tryGroup([piece]))fresh();content.append(piece);continue}
let rest=s.slice(1),offset=0;
while(rest){
const total=s.length-1,node=para(n,offset,total);content.append(node);
if(fits())break;
node.remove();let lo=0,hi=rest.length;
while(lo<hi){let m=Math.ceil((lo+hi)/2);fill(node,n,offset,offset+m);if(tryGroup([node]))lo=m;else hi=m-1}
const cap=Math.floor(content.clientWidth/(parseFloat(getComputedStyle(page).fontSize)*(mode===2?1.2:1)));
if(lo<Math.min(rest.length,cap*1.45)&&content.children.length){const orphan=content.lastElementChild.matches('.question,.chapter,.hello,.keep');if(!orphan||lo===0){fresh();continue}}
if(lo<1)throw Error('Text area too small');
let cut=lo;if(rest.length-cut<cap*.8)cut=Math.max(1,rest.length-cap);
const stop=rest.slice(0,cut).search(/[。！？；，、][^。！？；，、]*$/);
if(stop>cut-cap*1.45&&stop>=cap*.9)cut=stop+1;
while(cut>1&&(/[，。；、？！：）】」]/.test(rest[cut])||/[（「【]/.test(rest[cut-1])||(/\d/.test(rest[cut-1])&&/\d/.test(rest[cut]))))cut--;
fill(node,n,offset,offset+cut);content.append(node);offset+=cut;rest=rest.slice(cut);fresh();
}
}
probe.replaceChildren();
if(pages.length%2&&spread===2){const last=pages.at(-1),p=sheet(pages.length),end=last.querySelector('.finish');if(last.querySelector('.content').children.length>1){p.querySelector('.content').append(end)}else{const prior=pages.at(-2).querySelector('.content');if(false&&prior.children.length>1&&!prior.lastElementChild.previousElementSibling.matches('.chapter,.question')){last.querySelector('.content').append(prior.lastElementChild);p.querySelector('.content').append(end)}else{p.querySelector('.content').append(end);last.querySelector('.content').append(make('div','closing','<div class="star"></div><div class="motto">'+escapeText(letter.motto).replace('，','，<br>')+'</div>'));end.querySelector('.motto').remove();end.querySelector('.star').remove()}}pages.push(p)}
// 落款字多、螢幕矮的時候整塊等比縮小，不壓到海面
pages.forEach(p=>{const e=p.querySelector('.finish');if(!e)return;probe.replaceChildren(p);const c=p.querySelector('.content');for(let k=.96;k>.55&&e.offsetHeight>c.clientHeight;k-=.04)e.style.fontSize=k+'em'});probe.replaceChildren();
sections.forEach(s=>s.idx=pages.findIndex(p=>p.querySelector('[data-line="'+s.n+'"]')));
sections.push({title:'落款',idx:pages.length-1});
$('#links').replaceChildren(...sections.map(s=>{const b=make('button',s.sub?'sub':'','<span>'+escapeText(s.title)+'</span><small>'+(s.idx+1)+'</small>');b.onclick=()=>{menu.close();jump(s.idx);book.focus({preventScroll:true})};return b}));
}
function draw(){const visible=pages.slice(current,current+spread);book.replaceChildren(...visible);prev.disabled=current===0;next.disabled=current+spread>=pages.length;counter.textContent=(spread===2?current+1+' – '+Math.min(pages.length,current+2):current+1)+' / '+pages.length}
function jump(i){if(busy||drag)return;current=Math.floor(Math.max(0,Math.min(i,pages.length-1))/spread)*spread;draw()}
function turn(dir){
const dest=current+dir*spread;if(busy||dest<0||dest>=pages.length)return;
if(drag)return;if(spread===1){settle(dir,0,true);return}const old=current;current=dest;
if(matchMedia('(prefers-reduced-motion:reduce)').matches){draw();return}
busy=true;let id=++token;const f=dir>0;
const clone=i=>{const node=pages[i]?pages[i].cloneNode(true):sheet(i);node.setAttribute('aria-hidden','true');return node};

const leaf=make('div','flip '+(f?'f':'b'),'');let front=clone(old+(f?spread-1:0)),back=clone(dest+(f?0:spread-1));back.classList.add('reverse');leaf.append(front,back);
if(spread===2)book.replaceChildren(clone(f?old:dest),clone(f?dest+1:old+1),leaf);else book.replaceChildren(clone(dest),leaf);
let a=leaf.animate([{transform:'rotateY(0deg)'},{transform:'rotateY('+(-dir*86)+'deg)',offset:.49},{transform:'rotateY('+(-dir*(spread===1?125:180))+'deg)'}],{duration:spread===1?400:620,easing:'cubic-bezier(.45,.06,.22,1)',fill:'forwards'});
a.finished.catch(()=>{}).then(()=>{if(id===token){busy=false;draw()}})
}
function layout(atEnd=false){
const ending=pages.length>0&&current+spread>=pages.length;const landmark=pages.slice(current,current+spread).flatMap(p=>[...p.querySelectorAll("[data-line]")])[0];const line=Number(landmark?.dataset.line||0),off=Number(landmark?.dataset.offset||0);
token++;busy=false;pair=null;drag=null;
const W=innerWidth;
spread=W>=740||(W>=540&&W>innerHeight*1.32)?2:1;
document.body.dataset.font=2;document.body.classList.toggle('mobile',spread===1);
document.body.classList.toggle('short',innerHeight<505&&spread===2);
const H=stage.clientHeight;
const w=Math.floor(spread===1?Math.min(W-18,530,(H-10)*1.16):Math.min((W-32)/2,(H-9)*1.09,720));
const h=Math.floor(Math.min(H-10,w*(spread===1?2.28:1.47)));
const size=spread===1?Math.min(21,Math.max(16,w/21.6),h/24):Math.min(22,Math.max(12,w/24),h/21);
document.documentElement.style.setProperty('--sky',w*1.46/h*100+'%');const props={'--bw':w*spread+'px','--w':w+'px','--h':h+'px','--radius':Math.round(Math.min(23,w*.038))+'px','--size':size+'px'};
for(const k in props)document.documentElement.style.setProperty(k,props[k]);
paginate();let aim=0;pages.forEach((p,i)=>{const block=p.querySelector('[data-line="'+line+'"]');if(block&&Number(block.dataset.offset||0)<=off)aim=i});jump(atEnd||ending?pages.length-1:aim)
}
$('#style').onclick=()=>jump(pages.length-1);$('#toc').onclick=()=>menu.showModal();document.querySelectorAll('.x').forEach(b=>b.onclick=()=>b.closest('dialog').close());
prev.onclick=()=>turn(-1);next.onclick=()=>turn(1);
let pair=null,drag=null,blockClick=0;
const reduced=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function paint(dir,t){
 if(!pages[current+dir]){if(pair){pair=null;draw()}return}
 if(!pair||pair.dir!==dir){
 const a=pages[current].cloneNode(true),b=pages[current+dir].cloneNode(true);
 pair={a,b,dir};book.replaceChildren(a,b);
 {const top=dir===1?a:b;top.style.zIndex=3;top.style.boxShadow='0 0 19px #1c425743'}
 }
 const {a,b}=pair;
 const shift=(el,x)=>el.style.transform='translate3d('+x+'%,0,0)';
 {shift(a,-dir*t*(dir===1?100:12));shift(b,dir*(1-t)*(dir===1?12:100))}

}
function settle(dir,from,commit){
 if(!pages[current+dir]){pair=null;draw();return}
 if(reduced()){if(commit)current+=dir;pair=null;draw();return}
 busy=true;const id=++token,start=performance.now(),to=commit?1:0,ms=commit?Math.max(140,420*(1-from)):180;
 function frame(now){
 if(id!==token)return;
 let k=Math.min(1,Math.max(0,(now-start)/ms));
 paint(dir,from+(to-from)*(1-(1-k)**2.65));
 if(k<1)requestAnimationFrame(frame);else{if(commit)current+=dir;busy=false;pair=null;draw()}
 }requestAnimationFrame(frame)
}
book.onpointerdown=e=>{
 if(e.target.closest('.acts'))return;   // 按鈕不要當成翻頁
 if(!e.isPrimary||busy||e.button!==0)return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),p:0};book.setPointerCapture(e.pointerId)
};
book.onpointermove=e=>{
 if(!drag||drag.id!==e.pointerId||spread!==1||reduced())return;
 const dx=e.clientX-drag.x;
 if(!drag.p&&(Math.abs(dx)<8||Math.abs(dx)<Math.abs(e.clientY-drag.y)*1.2))return;
 drag.dir=dx<0?1:-1;drag.p=Math.min(1,Math.abs(dx)/book.clientWidth);paint(drag.dir,drag.p)
};
book.onpointercancel=()=>{if(drag?.p)settle(drag.dir,drag.p,false);drag=null;blockClick=performance.now()+320};
book.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y,dt=performance.now()-drag.t,d=drag;drag=null;
 if(Math.hypot(dx,dy)<9&&!d.p)return;
 blockClick=performance.now()+350;
 const ok=Math.abs(dx)>Math.abs(dy)*1.2&&Math.abs(dx)>=(dt<270?24:book.clientWidth*.19);
 if(d.p)settle(d.dir,d.p,ok&&d.dir===(dx<0?1:-1));else if(ok)turn(dx<0?1:-1)
};
book.onclick=e=>{if(e.target.closest('.acts')){if(e.target.closest('[data-act=pdf]')&&!act.off)tell('pdf');return}if(performance.now()<blockClick||getSelection().toString())return;let ratio=(e.clientX-book.getBoundingClientRect().left)/book.clientWidth;turn(ratio<(spread===2?.5:.33)?-1:1)};
addEventListener('keydown',e=>{if(!op.hidden||menu.open)return;if(e.key==='ArrowLeft')turn(-1);if(e.key==='ArrowRight')turn(1);if(e.key==='Home')jump(0);if(e.key==='End')jump(pages.length-1)});
addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(()=>layout(),110)});
// 字型拆成小檔：這一份用到的字全部先載好再分頁，頁數才會準
const glyphs=[...new Set(document.body.textContent+JSON.stringify(letter)+'目錄落款年月日初廿問0123456789下載備份開瀏覽器正在做請稍候好了按這裡儲存沒成功再次跟大說客人會到 PDFLINE…，')].join('');
Promise.race([document.fonts.load('36px CY',glyphs),new Promise(r=>setTimeout(r,15000))]).catch(()=>{}).then(()=>{layout();window.ready=true});
document.fonts.addEventListener('loadingdone',()=>{if(window.ready){clearTimeout(timer);timer=setTimeout(()=>layout(),60)}});
function ocean(c,W,H,t,im,paint,elapsed=-1){
 const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>sat(x)**2*(3-2*sat(x)),sn=Math.sin,cs=Math.cos;
 const a=elapsed-1.94,go=(l,r)=>ease((a-l)/(r-l)),tall=W/H<.86,clean=tall?im.vclean:im.clean;
 const S=Math.min(W,H),p=ease(t/7.1),near=p*(.54+.46*p),pull=go(1.46,2.8),off=go(2.82,3.96);
 const k=Math.max(W/clean.naturalWidth,H/clean.naturalHeight)*1.035,sw=clean.naturalWidth*k,sh=clean.naturalHeight*k,ox=(W-sw)*.5,oy=(H-sh)*.5,hor=oy+sh*.43;
 c.save();c.imageSmoothingQuality='high';paint(clean,ox,oy,sw,sh);
 const J=Math.max(0,Math.round(hor)),D=Math.min(2,c.getTransform().a);
 for(let j=J;j<H;j+=1){
 let z=(j-hor)/(H-hor),m=S*(.00068+.005*z),u=z*17-t*1.13,v=z*34+t*1.59;
 let dx=m*(1.44*sn(u)+.77*sn(v)+.42*sn(71*z-2.02*t)),dy=m*(1.07*sn(u+.8)+.52*sn(v)+.18*sn(66*z-1.46*t))*sat((j-J)/6);
 let span=m*1.16*cs(z*12+1.2*t);
 c.drawImage(clean,(-ox+dx-span*.5)/k,(j-oy+dy)/k,(W+span)/k,1.1/k,0,j,W,1.1)}
 for(let j=0;j<122;j++){
 let f=j/122,val=.5+.5*sn(j*37+1.65*t);
 c.fillStyle='rgba(255,224,153,'+(.32*val*(1-f))+')';
 c.fillRect(ox+sw*((tall?.69:.67)+(.026+.06*f)*sn(j*12+.27*t)),hor+f*sh*.405+S*.003*sn(4*f+t+j),S*.027*val,.0016*S)}
 const w=S*(tall?.674:.525)*(.169+.831*near),h=w*im.bottle.naturalHeight/im.bottle.naturalWidth;
 if(!ocean.filled){
 const b=document.createElement('canvas');b.width=im.bottle.naturalWidth;b.height=im.bottle.naturalHeight;
 const z=b.getContext('2d');z.translate(b.width/2,b.height/2);z.scale(b.width,b.width);
 z.drawImage(im.empty,-.5,-h/w/2,1,h/w);
 z.save();z.rotate(-.297);z.drawImage(im.roll,-.367,-.101,.584,.199);z.restore();
 z.globalAlpha=.16;z.drawImage(im.empty,-.5,-h/w/2,1,h/w);
 z.globalAlpha=1;z.beginPath();z.moveTo(.38,-.25);z.lineTo(.39,-.175);z.lineTo(.415,-.057);z.lineTo(.54,-.04);z.lineTo(.54,-.25);z.closePath();z.clip();z.drawImage(im.bottle,-.5,-h/w/2,1,h/w);ocean.filled=b}
 function pos(s){
 let q=t-elapsed+s,L=ease(s/2.66),phase=q*1.67+.24*sn(q*.77);
 let x=W*(.636-.136*near)-S*.077*sn(near*3.6)+w*.021*sn(q*.82);
 let line=hor+(H-hor)*(.06+(tall?.337:.413)*near)+w*.017*sn(phase);
 let y=line-w*(.099+.01*sn(phase+.42));
 let bx=x+(W*.5-x)*L-w*(.084*L+.145*pull+.15*off),by=y+(H*.456-y)*L+off*h*.65;
 let turn=(.035+.028*sn(phase-.67)+.014*sn(q*2.37))*(1-L)-.245*L-.095*sn(L*3.14159);
 return {bx,by,turn,x,line}}
 const {bx,by,turn,x,line}=pos(elapsed),wet=1-ease((elapsed-1.76)/.55);
 const wave=X=>line+w*(.014*sn(X/S*14+1.26*t)+.008*sn(X/S*28-1.61*t)+.003*sn(X/S*73+t)+.0018*sn(X/S*147-t*2.4));
 function ripple(cx,cy,z,size){
 if(z<0||z>1.38)return;
 c.save();for(let j=0;j<3;j++){let age=z-j*.113;if(age<0)continue;
 let radius=size*(.17+.42*Math.sqrt(age));c.globalAlpha=.62*(1-ease(age/1.33));c.lineWidth=Math.max(.75,size*.004);c.strokeStyle=j===1?'#88b8bb':'#ffebc4';
 c.beginPath();c.ellipse(cx,cy,radius,radius*.135,0,.32*j,6.04);c.stroke()}c.restore()}
 const fall=sat((a-2.82)/.82),land=Math.max(0,a-3.64),bob=sn(land*7)*Math.exp(-2*land),slide=go(2.82,4.22),drift=1-Math.exp(-land*.24);
 const size=w*(1-.35*slide-.13*drift),xx=bx+w*(.15*off-.091*slide-.091*drift),yy=a<2.82?by:H*.456+(line-size*(.071-.065*bob)-H*.456)*fall**2;
 const ang=turn+(.295+.05*bob+.026*sn(t*2))*slide;
 {
 const glass=ocean.glass||(ocean.glass=document.createElement('canvas')),N=Math.ceil(S*(tall?.674:.525)*D*1.25);
 if(glass.width!==N)glass.width=glass.height=N;
 const g=glass.getContext('2d'),U=glass.width/(1.25*w);
 g.setTransform(U,0,0,U,N/2,N/2);g.clearRect(-w,-w,2*w,2*w);g.save();g.rotate(ang);g.scale(size/w,size/w);g.globalAlpha=1-go(1.37,1.63);g.drawImage(ocean.filled,-w/2,-h/2,w,h);g.globalAlpha=go(1.37,1.63);g.drawImage(im.empty,-w/2,-h/2,w,h);g.restore();
 if(wet>0||fall>.5){
 g.save();g.globalCompositeOperation='destination-out';
 for(const [h0,opacity] of [[-.013,.15],[-.005,.43],[.001,.78],[.014,.75],[.034,1]]){
 g.globalAlpha=opacity*Math.max(wet,ease((fall-.5)*2));g.beginPath();
 for(let i=-80;i<=80;i++){let X=bx+w*i/128;g.lineTo(X-bx,wave(X)-yy+w*(h0+.002*sn(200*X/S+3*t+120*h0)))}
 g.lineTo(w,w);g.lineTo(-w,w);g.closePath();g.fill()}
 g.restore()}
 if(a<1.05||a>=2.82)c.drawImage(glass,xx-.625*w,yy-.625*w,1.25*w,1.25*w);
 g.save();g.globalCompositeOperation='source-atop';g.fillStyle='#1979603c';g.fillRect(-w,-w,2*w,2*w);g.restore();
 if(a<1.35){
 const sea=tall?im.vert:im.bay;
 if(!ocean.ink||ocean.src!==sea){
 const pad=document.createElement('canvas');pad.width=800;pad.height=204;
 const ctx=pad.getContext('2d'),unit=sea.naturalWidth*(tall?.64:.305)/800;
 ctx.drawImage(sea,sea.naturalWidth*.506-400*unit,sea.naturalHeight*(tall?.646:.724),800*unit,204*unit,0,0,800,204);
 const px=ctx.getImageData(0,0,800,204),d=px.data;
 for(let i=0;i<d.length;i+=4){
 let x=i/4%800,y=Math.floor(i/3200),R=d[i],G=d[i+1],B=d[i+2];
 let m=ease((R-B+82)/69)*ease((G-53)/36);
 let f=ease(x/70)*ease((633-x)/74)*ease((199-y)/54)*ease((y-1)/8);
 d[i+3]=255*f*m*ease((G-R+5)/18);d[i]=R*1.14;d[i+1]=G*1.09;d[i+2]=B}
 ctx.putImageData(px,0,0);ocean.ink=pad;ocean.src=sea}
 const blend=(1-ease((elapsed-.12)/1.04));
 for(let i=0;i<w*.252;i+=1){
 let y=line+i-w*.023,r=y/S,dd=sn(336*r+2*t)+.61*sn(723*r-t);
 c.globalAlpha=blend*(.88+.12*sn(r*155-t));
 c.save();c.translate(bx+w*.012*dd,y);c.transform(1,.014*sn(r*55-t),0,1,0,0);
 c.drawImage(ocean.ink,0,Math.max(0,i*800/w+4*dd),800,1.3*800/w,-.5*w,0,w,1.32);c.restore()}
 c.globalAlpha=1}
 const lift=ease(elapsed/2.66)*(1-fall),mirror=line,compression=.77-.24*lift;
 for(let j=0;j<w*.55;j+=1){
 let Y=mirror+j,z=j/w,r=Y/S,texture=sn(370*r+2.9*t)+.53*sn(933*r-2*t)+.39*sn(185*r+t);
 let sample=(mirror-yy-j/compression+w*.016*texture)*U+N/2;
 if(sample<N*.20||sample>N*.80)continue;
 let shift=w*(.012+.078*z+.018*lift)*texture;
 c.globalAlpha=(.08+.92*ease((elapsed-.12)/1.04))*(.62-.25*lift)*(.67+.25*sn(372*r+t*2)+.08*sn(927*r-t))*(1-.93*z);
 c.save();c.translate(xx+shift,Y);c.transform(1,.017*sn(53*r+t)+.013*sn(166*r-1.5*t),0,1,0,0);
 c.drawImage(glass,0,sample,N,1.5*U/compression,-w*.625,0,1.25*w,1.3);c.restore()}
 c.globalAlpha=1;
 if(wet>0){
 c.save();c.lineCap='round';
 for(let i=0;i<82;i++){
 let X=bx+w*(-.55+.81*((i*.618)%1)),Y=wave(X),v=(X-bx)/w;
 let depth=.14-.32*v-(line-by)/w-.049*ease((-v-.42)/.06);
 let q=ease(depth/.055)*ease((v+.53)/.07)*wet*(.53+.47*sn(126*X/S+2*t+i));
 if(q<=0)continue;
 c.globalAlpha=q*(i%3?.57:.7);c.lineWidth=w*(i%3?.002:.004);c.strokeStyle=i%3?'#f5e5b7':'#0b5260';
 c.beginPath();for(let m=0;m<6;m++){let xx=X+m*w*(.003+.007*sn(i)**2);c.lineTo(xx,wave(xx)+w*(.009*sn(17*i+t)+.001*sn(m+i)))}c.stroke()}
 c.restore()}
 }
 ripple(xx,line,a-3.57,size);
 if(a>=1.05){
 if(a<2.82){
 c.save();c.translate(bx,by);c.rotate(turn);c.scale(w,w);
 const unplug=go(1.05,1.65),change=go(1.37,1.63);
 c.globalAlpha=change*(1-off);c.drawImage(im.empty,-.5,-h/w/2,1,h/w);
 const neck=new Path2D();neck.moveTo(.38,-.25);neck.lineTo(.39,-.175);neck.lineTo(.415,-.057);neck.lineTo(.54,-.04);neck.lineTo(.54,-.25);neck.closePath();
 c.save();neck.rect(-.55,-.28,1.1,.56);c.clip(neck,'evenodd');c.globalAlpha=1-change;c.drawImage(ocean.filled,-.5,-h/w/2,1,h/w);c.restore();
 c.restore()}
 {
 const pop=go(1.05,1.62),drop=sat((a-1.54)/.91),dr=go(2.45,3.34);
 const corkX=W*.5+w*(.315+.195*pop+.058*drop-.12*dr+.025*sn(t*1.5)*dr);
 const corkY=H*.456-w*(.231+.096*pop),cy=corkY+(line-.027*w-corkY)*drop**2+.009*w*dr*sn(3*t);
 ripple(corkX,line,a-2.44,w*.22);
 c.save();c.beginPath();c.rect(0,0,W,line+w*.007);c.clip();c.translate(corkX,cy);c.rotate(-.245-.12*pop+drop*2.07+dr*.22*sn(3*t));c.scale(w*(1-.32*drop),w*(1-.32*drop));c.translate(-.443,.127);
 c.beginPath();c.moveTo(.38,-.25);c.lineTo(.39,-.175);c.lineTo(.415,-.057);c.lineTo(.54,-.04);c.lineTo(.54,-.25);c.closePath();c.clip();c.drawImage(im.bottle,-.5,-h/w/2,1,h/w);c.restore();
 }
 const change=go(1.37,1.63);if(change>0){c.save();c.globalAlpha=change;openNote(c,im,a,w,W,H,by,go,bx,by,turn,1,pull,off,line,ripple);c.restore()}
 }

 c.restore()
}
function openNote(c,im,t,u,w,h,y,E,bx,by,rot,sc,gather,release,water,ripple){
 const img=im.fiber,gl=im.empty;
 const move=E(2.78,4.11),flat=E(4.59,7.38),level=E(7.46,8.24),push=E(7.59,9.1);
 const angle=rot-.297,co=Math.cos(angle),si=Math.sin(angle),along=(-.075+.88*gather)*u*sc;
 const X=bx+along*co,Y=by+along*si;
 const W=(u*.584*sc*(1-move)+move*Math.min(w*(.585+.105*E(7.65,8.32)),h*.47))*(1+push*.42);
 const H=1.333,R=.101*Math.sqrt(1-flat),top=-H*.5,axis=top+H*flat+R*(1-flat);

 c.save();
 c.translate(X+(w*.5-X)*move,Y+(h*.475-Y)*move);
 c.rotate(angle*(1-level));c.scale(W,W);c.translate(0,-(top+.101)*(1-move));
 if(R>.0001){
 c.save();c.translate(0,axis);
 const roll=im.roll,unit=R/.101;
 c.globalAlpha*=1-E(7.09,7.39);
 const cap=.165*unit;
 const imgW=roll.naturalWidth,imgH=roll.naturalHeight;
 const slice=(a,b,x,l)=>c.drawImage(roll,a*imgW,0,(b-a)*imgW,imgH,x,-.173*unit,l,.341*unit);
 slice(0,.165,-.5,cap+.0008);slice(.165,.93,-.5+cap,1-cap-.07*unit+.0008);slice(.93,1,.5-.07*unit,.07*unit);
 c.restore()
 }
 const lift=E(4.13,4.79),unfold=E(4.42,5.04);
 if(lift>0){
 const seam=axis+.012*R/.101,faceTop=top+(1-lift)*.107;
 const left=-.5+R*1.04,right=.5-R*.52;
 c.save();
 c.beginPath();c.rect(left-R*.99*unfold,faceTop-.03,right-left+R*1.51*unfold,seam-faceTop+.18*R+.03);c.clip();c.beginPath();c.moveTo(-.5,faceTop-.03);c.lineTo(.5,faceTop-.03);
 c.lineTo(.5,seam-1.27*R);
 c.bezierCurveTo(.5,seam-.7*R,right+.16*R,seam-.28*R,right,seam);
 c.bezierCurveTo(.17,seam+.16*R,-.15,seam-.15*R,left,seam);
 c.bezierCurveTo(left-.12*R,seam-.4*R,-.5,seam-.85*R,-.5,seam-1.3*R);
 c.closePath();c.clip();
 c.globalAlpha=E(4.13,4.36);c.drawImage(img,-.5,faceTop,1,H);
 if(R>.001){
 c.globalCompositeOperation='source-atop';
 const light=c.createLinearGradient(0,seam-R*1.15,0,seam);
 light.addColorStop(0,'#fff0cc00');light.addColorStop(.52,'#fff7d85c');light.addColorStop(.92,'#a5632720');light.addColorStop(1,'#78431649');
 c.fillStyle=light;c.fillRect(-.5,Math.max(faceTop,seam-1.15*R),1,1.15*R);
 c.globalCompositeOperation='source-over'}
 c.globalAlpha=E(6.37,7.49);c.fillStyle='#214455';c.font='44px CY,serif';c.textAlign='center';c.scale(1/300,1/300);c.fillText('諮詢重點',0,top*300+185);c.restore()
 }
 c.restore();
 if(t<2.82&&gl.naturalWidth){
 c.save();c.translate(bx,by);c.rotate(rot);c.scale(sc*u,sc*u);
 c.globalAlpha=.16*(1-release)*E(1.38,1.64);c.drawImage(gl,-.5,-.2137,1,.4274);
 c.beginPath();c.moveTo(.37,-.19);c.lineTo(.413,-.124);c.lineTo(.433,-.055);c.lineTo(.33,-.047);c.closePath();c.clip();
 c.globalAlpha=.55*(1-release)*E(1.38,1.64);c.drawImage(gl,-.5,-.2137,1,.4274);c.restore()
 }
}






const op=$('#opening'),el=$('#ocean'),g=el.getContext('2d'),artwork={},btn=$('#begin');let started,clicked,id;
function fit(){const d=Math.min(devicePixelRatio,2);el.width=innerWidth*d;el.height=innerHeight*d;g.setTransform(d,0,0,d,0,0)}
function finishIntro(){op.hidden=true;tell('seen');cancelAnimationFrame(id);$('#reader').inert=false;book.focus({preventScroll:true})}
function frame(now){let t=(now-started)/1000,a=clicked===null?-1:(now-clicked)/1000,z=Math.min(1,Math.max(0,(a-10.03)/1.11));if(z>=1)return finishIntro();
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;if(still){if(clicked!==null)return finishIntro();t=7.4}
ocean(g,innerWidth,innerHeight,t,artwork,(...a)=>g.drawImage(...a),a);btn.disabled=t<7.05||clicked!==null;btn.style.opacity=Math.max(0,Math.min(1,(t-7.05)/.85))*Math.max(0,1-a*4);op.style.opacity=1-z*z*(3-2*z);id=requestAnimationFrame(frame)}
function replay(){cancelAnimationFrame(id);clicked=null;op.hidden=false;$('#reader').inert=true;fit();started=performance.now();frame(started)}
function accept(){if(!btn.disabled&&clicked===null)clicked=performance.now()}
btn.onclick=accept;el.onclick=accept;$('#skip').onclick=finishIntro;$('#replay').onclick=()=>{if(!busy)art().then(()=>{jump(0);replay()},()=>{})};addEventListener('resize',fit);
// 看過的（letter.seen）：不播開場、也不先載開場的大圖；按「重播開場」才載
let arts;const art=()=>arts||(arts=Promise.all(Object.entries(pics).map(async([key,url])=>{let im=new Image();im.crossOrigin='anonymous';im.src=BASE+url;await im.decode();artwork[key]=im})).catch(e=>{arts=null;throw e}));
if(letter.seen)finishIntro();else art().then(()=>{if(!op.hidden)replay()}).catch(()=>finishIntro());   // 圖載不到就直接給他看內容
})();
