if(/^\/admin\/?$/.test(location.pathname))history.replaceState(null,"","/#admin");
import{initializeApp}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import{getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,createUserWithEmailAndPassword}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import{getFirestore,collection,doc,getDoc,getDocs,setDoc,deleteDoc,updateDoc,writeBatch,query,where,increment,deleteField}from"https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const CFG={apiKey:"AIzaSyCCzJuXkpx0F8J0SZRDohfqtJDTtd7oDGo",authDomain:"nexcart-shop.firebaseapp.com",projectId:"nexcart-shop",storageBucket:"nexcart-shop.firebasestorage.app",messagingSenderId:"987609048325",appId:"1:987609048325:web:a2739623da2f229aeb836c"};
const fb=initializeApp(CFG),auth=getAuth(fb),db=getFirestore(fb);
const $=s=>document.querySelector(s),app=$("#app");
const S={products:[],settings:{},user:null,profile:null,unlocks:new Set(),cat:"All",dt:"All",q:"",liked:false,subs:[]};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const digits=p=>{let d=String(p).replace(/\D/g,"");if(d.startsWith("0"))d="94"+d.slice(1);else if(d.length===9)d="94"+d;return d};
const toEmail=v=>v.includes("@")?v.trim():digits(v)+"@nexcart.lk";
const money=n=>"LKR "+Number(n||0).toLocaleString("en-LK");
const CK=["product","course","video","app","website","prompt","service"];
const secOf=p=>String(p.storeSection||"").trim();
const ckOf=p=>p.contentKind||(CK.includes(p.kind)?p.kind:"product");
/* Product sections: physical, digital, services and apps. */
const kind=p=>{if(p._svc)return"service";const sec=secOf(p);
 if(sec==="apps"||p.productType==="apps"||p.contentKind==="app"&&p.appProduct===true)return"apps";
 const phys=sec?sec==="physical":(p.mainCategory?p.mainCategory==="physical":(p.kind==="physical"||p.deliveryType==="physical"));
 if(phys)return"physical";const ck=ckOf(p);
 if(((!sec||sec==="digital")&&p.buyMode==="whatsapp"&&(ck==="product"||ck==="course"))||ck==="service")return"service";return"digital"};
const dtype=p=>{if(p.dtype)return p.dtype;const sec=secOf(p),ck=ckOf(p);if(ck==="video"||sec==="video")return"video";if(ck==="prompt"||sec==="prompts")return"prompt";if(ck==="app"||ck==="website"||sec==="app")return"app";return"file"};
const wa=(num,text)=>{const url="https://wa.me/"+digits(num)+"?text="+encodeURIComponent(text),w=window.open(url,"_blank");
 if(!w)sheet(`<h2>Open WhatsApp</h2><p style="color:var(--mu);margin:8px 0 16px">Your browser blocked the pop-up. Tap the button to continue.</p><a class="btn wa" href="${esc(url)}" target="_blank" rel="noopener" style="display:block;text-align:center">Open WhatsApp</a>`)};
const isAdmin=()=>S.profile&&(S.profile.admin===true||S.profile.role==="admin");
const SN=()=>S.settings.storeName||"NexCart";
const ordWA=()=>S.settings.orderWhatsappNumber||shopWA();
function applyName(){const n=SN();const fb=$("#wafab");if(fb){const m=shopWA();fb.hidden=!m;if(m)fb.href="https://wa.me/"+digits(m)+"?text="+encodeURIComponent("Hi "+n+", I need some help.")}document.querySelectorAll(".bn").forEach(e=>e.textContent=n);const l=$("#lname");if(l)l.textContent=n;document.title=n;try{localStorage.setItem("nx_name",n)}catch{}}
const shopWA=()=>S.settings.whatsappNumber||((S.settings.whatsappNumbers||[]).find(x=>x&&x.active!==false&&x.number)||{}).number||S.settings.platformWhatsappNumber||"";
const DISTRICTS=["Ampara","Anuradhapura","Badulla","Batticaloa","Colombo","Galle","Gampaha","Hambantota","Jaffna","Kalutara","Kandy","Kegalle","Kilinochchi","Kurunegala","Mannar","Matale","Matara","Monaragala","Mullaitivu","Nuwara Eliya","Polonnaruwa","Puttalam","Ratnapura","Trincomalee","Vavuniya"];
const distSel=(id,v)=>`<select class="in" id="${id}"><option value="">Choose district</option>${DISTRICTS.map(d=>`<option${d===v?" selected":""}>${d}</option>`).join("")}</select>`;
const isUnl=p=>S.unlocks.has(p.id)||(p.parentId&&S.unlocks.has(p.parentId));
/* display slots: homeSlot = position on the tab page (All), catSlot = position inside a category, settings.catOrder[tab] = category order */
const prodSort=(arr,cat)=>[...arr].sort((a,b)=>(cat?(a.catSlot||999)-(b.catSlot||999):(a.homeSlot||a.displaySlot||999)-(b.homeSlot||b.displaySlot||999))||(b.createdAt||0)-(a.createdAt||0));
const orderCats=(k,cats)=>{const o=(S.settings.catOrder||{})[k]||[];return[...cats].sort((a,b)=>{const i=o.indexOf(a),j=o.indexOf(b);return(i<0?999:i)-(j<0?999:j)||a.localeCompare(b)})};
const catsOf=(k,prods)=>orderCats(k,[...new Set([...(((S.settings.catOrder||{})[k])||[]),...prods.filter(x=>kind(x)===k).map(x=>x.subCategory)].filter(Boolean))]);
const saveCatList=(k,list)=>setDoc(doc(db,"nexcart_settings","store"),{catOrder:{...(S.settings.catOrder||{}),[k]:list},updatedAt:Date.now()},{merge:true});
const genCode=()=>"SV-"+[...crypto.getRandomValues(new Uint8Array(8))].map(x=>"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x%31]).join("");
const subsFor=(k,c,prods)=>[...new Set([...((((S.settings.subCats||{})[k]||[]).find(x=>x.c===c)||{}).s||[]),...prods.filter(x=>kind(x)===k&&x.subCategory===c).map(x=>x.childCategory)].filter(Boolean))];
const saveSubs=(k,c,list)=>setDoc(doc(db,"nexcart_settings","store"),{subCats:{...(S.settings.subCats||{}),[k]:[...((S.settings.subCats||{})[k]||[]).filter(x=>x.c!==c),{c,s:list}]},updatedAt:Date.now()},{merge:true});
const saveCats=(k,list,subFn)=>setDoc(doc(db,"nexcart_settings","store"),{catOrder:{...(S.settings.catOrder||{}),[k]:list},subCats:{...(S.settings.subCats||{}),[k]:subFn((S.settings.subCats||{})[k]||[])},updatedAt:Date.now()},{merge:true});
const moveTo=(ids,id,pos)=>{const a=ids.filter(x=>x!==id);a.splice(Math.max(0,Math.min(a.length,pos-1)),0,id);return a};
const rid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const LS={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
/* ---------- likes (saved on this device) ---------- */
const LK={get:()=>new Set(LS.get("nx_likes")||[]),has:id=>LK.get().has(id),toggle(id){const s=LK.get();s.has(id)?s.delete(id):s.add(id);LS.set("nx_likes",[...s]);return s.has(id)}};
function refresh(){if(S.lkDraw&&document.querySelector(".lkp"))S.lkDraw();const p=(location.hash||"#physical").slice(1).split("/");if(["physical","digital","service","apps"].includes(p[0]))listing(p[0])}
function closeAnim(o){if(o.dataset.c)return;o.dataset.c=1;o.classList.add("out");setTimeout(()=>Element.prototype.remove.call(o),260)}
function toast(t){const e=document.createElement("div");e.className="toast";e.textContent=t;document.body.append(e);setTimeout(()=>e.remove(),3400)}
function sheet(html,onMount,cls=""){const key=(html.match(/<h2[^>]*>([^<]*)<\/h2>/)||[])[1]||"",ex=key&&[...document.querySelectorAll(".sh:not([data-c])")].find(x=>x.dataset.key===key);if(ex)return ex;const s=document.createElement("div");s.className="sh";s.dataset.key=key;s.innerHTML=`<div class="${cls}"><button class="x" aria-label="Close">✕</button>${html}</div>`;s.onclick=e=>{if(e.target===s||e.target.closest(".x"))s.remove()};s.remove=()=>closeAnim(s);document.body.append(s);onMount&&onMount(s);return s}

/* ---------- images: Google Drive / Dropbox / Imgur links are converted so they really show ---------- */
function imgUrl(u){u=String(u||"").trim();if(!u)return"";const f=u.match(/src=["']([^"']+)["']/i);if(f)u=f[1];let m;
 if((m=u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))||(m=u.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?[^#]*?id=([\w-]+)/)))return`https://drive.google.com/thumbnail?id=${m[1]}&sz=w1600`;
 if(/^https?:\/\/(?:www\.)?dropbox\.com\//i.test(u)){try{const x=new URL(u);x.searchParams.delete("dl");x.searchParams.set("raw","1");return x.href}catch{return u}}
 if(m=u.match(/^https?:\/\/(?:www\.)?imgur\.com\/([A-Za-z0-9]{5,8})$/))return`https://i.imgur.com/${m[1]}.jpg`;
 return/^https?:\/\//i.test(u)?u:""}

/* ---------- embeds: any link (or pasted <iframe> code) becomes a clean in-site preview ---------- */
function embedInfo(u0){let u=String(u0||"").trim();if(!u)return null;
 const fr=u.match(/<iframe[^>]*?\ssrc=["']([^"']+)["']/i);if(fr)u=fr[1].replace(/&amp;/g,"&");
 if(u.startsWith("//"))u="https:"+u;
 if(!/^https:\/\//i.test(u))return null;
 const R=o=>({href:u,...o}),enc=encodeURIComponent;let m;
 if(m=u.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/))return R({src:`https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0&modestbranding=1`,thumb:`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`,label:"YouTube"});
 if(m=u.match(/youtube\.com\/playlist\?(?:[^#]*&)?list=([\w-]+)/))return R({src:`https://www.youtube-nocookie.com/embed/videoseries?list=${m[1]}&rel=0`,label:"YouTube playlist"});
 if(m=u.match(/vimeo\.com\/(?:video\/|channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)(?:\/([a-f0-9]+))?/))return R({src:`https://player.vimeo.com/video/${m[1]}?autoplay=1${m[2]?"&h="+m[2]:""}`,label:"Vimeo"});
 if((m=u.match(/drive\.google\.com\/file\/d\/([\w-]+)/))||(m=u.match(/drive\.google\.com\/(?:open|uc)\?[^#]*?id=([\w-]+)/)))return R({src:`https://drive.google.com/file/d/${m[1]}/preview`,label:"Google Drive"});
 if(m=u.match(/drive\.google\.com\/drive\/(?:u\/\d+\/)?folders\/([\w-]+)/))return R({src:`https://drive.google.com/embeddedfolderview?id=${m[1]}#grid`,ar:"4/3",label:"Google Drive folder"});
 if(m=u.match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([\w-]+)/))return R({src:`https://docs.google.com/${m[1]}/d/${m[2]}/${m[1]==="presentation"?"embed":"preview"}`,ar:m[1]==="presentation"?"16/9":"4/3",label:"Google "+(m[1]==="document"?"Doc":m[1]==="presentation"?"Slides":"Sheet")});
 if(m=u.match(/docs\.google\.com\/forms\/d\/e\/([\w-]+)/))return R({src:`https://docs.google.com/forms/d/e/${m[1]}/viewform?embedded=true`,ar:"3/4",label:"Google Form"});
 if(m=u.match(/loom\.com\/(?:share|embed)\/([a-f0-9]+)/i))return R({src:`https://www.loom.com/embed/${m[1]}`,label:"Loom"});
 if(m=u.match(/(?:dailymotion\.com\/video\/|dai\.ly\/)([a-z0-9]+)/i))return R({src:`https://www.dailymotion.com/embed/video/${m[1]}?autoplay=1`,label:"Dailymotion"});
 if(m=u.match(/streamable\.com\/(?:e\/)?([a-z0-9]+)/i))return R({src:`https://streamable.com/e/${m[1]}`,label:"Streamable"});
 if(/facebook\.com\/(?:[^\/?#]+\/)?(?:videos|reel|watch)|fb\.watch\//i.test(u))return R({src:`https://www.facebook.com/plugins/video.php?href=${enc(u)}&show_text=false&autoplay=true`,label:"Facebook"});
 if(m=u.match(/tiktok\.com\/[^?#]*\/video\/(\d+)/))return R({src:`https://www.tiktok.com/embed/v2/${m[1]}`,tall:1,label:"TikTok"});
 if(m=u.match(/instagram\.com\/(p|reel|tv)\/([\w-]+)/))return R({src:`https://www.instagram.com/${m[1]==="reel"?"reel":"p"}/${m[2]}/embed`,tall:1,label:"Instagram"});
 if(m=u.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist|episode|show|artist)\/(\w+)/))return R({src:`https://open.spotify.com/embed/${m[1]}/${m[2]}`,ar:/track|episode/.test(m[1])?"3.6/1":"16/10",label:"Spotify"});
 if(/^https:\/\/(?:www\.)?soundcloud\.com\//i.test(u))return R({src:`https://w.soundcloud.com/player/?url=${enc(u)}&auto_play=true`,ar:"16/7",label:"SoundCloud"});
 if(/canva\.com\/design\/[\w-]+\/[\w-]+\/(?:view|watch)/i.test(u))return R({src:u.split("?")[0]+"?embed",label:"Canva"});
 const path=u.split(/[?#]/)[0];
 if(/\.(?:mp4|webm|mov|m4v|ogv)$/i.test(path))return R({video:u,label:"Video"});
 if(/\.(?:mp3|wav|m4a|oga|aac)$/i.test(path))return R({audio:u,label:"Audio"});
 if(/\.(?:png|jpe?g|gif|webp|avif|svg)$/i.test(path))return R({image:u,thumb:u,label:"Image"});
 return R({src:u,ar:/\.pdf$/i.test(path)?"3/4":"",label:"Link"})}
const normEmbed=u=>{const e=embedInfo(u);return e?e.href:String(u||"").trim()};

function player(url,thumb,title){const e=embedInfo(url),tb=imgUrl(thumb||(e&&e.thumb)||"");
 if(!e)return tb?`<div class="vid media" style="background-image:url('${esc(tb)}')"></div>`:"";
 if(e.video)return`<div class="vid media"><video controls playsinline preload="metadata"${tb?` poster="${esc(tb)}"`:""} src="${esc(e.video)}"></video></div>`;
 if(e.audio)return`<div class="vid media aud"><audio controls preload="none" src="${esc(e.audio)}"></audio></div>`;
 if(e.image)return`<div class="vid media"><img src="${esc(e.image)}" alt="${esc(title||"")}"></div>`;
 const st=[tb?`background-image:url('${esc(tb)}')`:"",e.ar&&!e.tall?`aspect-ratio:${e.ar}`:""].filter(Boolean).join(";");
 return`<div class="vid${e.tall?" tall":""}${tb?"":" nothumb"}" data-src="${esc(e.src)}" data-href="${esc(e.href)}" data-title="${esc(title||"")}"${st?` style="${st}"`:""}>${tb?"":`<div class="lb">${esc(e.label||"Preview")}</div>`}<div class="pl"><i>▶</i></div>${title?`<div class="tt">${esc(title)}</div>`:""}<button class="fs" data-full type="button" aria-label="Full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg><span>Full screen</span></button></div>`}
function wirePlayers(root){root.querySelectorAll(".vid[data-src]").forEach(v=>{
 v.onclick=()=>{if(!v.dataset.src)return;const f=document.createElement("iframe");f.src=v.dataset.src;f.allow="autoplay;encrypted-media;fullscreen;picture-in-picture;clipboard-write";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";
  v.querySelectorAll(".pl,.tt,.lb").forEach(x=>x.remove());v.append(f);v.removeAttribute("data-src");v.style.cursor="default";v.style.backgroundImage="none"};
  const b=v.querySelector("[data-full]");if(b)b.onclick=ev=>{ev.stopPropagation();openViewer(v.dataset.href,v.dataset.title)}})}
/* full-screen in-site viewer: the embed opens inside the website, with a fallback button if a site refuses to be embedded */
function openViewer(url,title){const e=embedInfo(url);if(!e){toast("This link cannot be previewed.");return}
 const o=document.createElement("div");o.className="vw";
 o.innerHTML=`<div class="vwb"><b></b><span class="row"><a class="btn g sm" data-external target="_blank" rel="noopener">Open separately ↗</a><button class="btn g sm" data-x type="button">✕ Close</button></span></div><div class="vwc"></div>`;
 o.querySelector("b").textContent=title||e.label||"Preview";o.querySelector("[data-external]").href=e.href;
 const c=o.querySelector(".vwc");let el;
 if(e.video){el=document.createElement("video");el.controls=true;el.autoplay=true;el.playsInline=true;el.src=e.video}
 else if(e.audio){el=document.createElement("audio");el.controls=true;el.autoplay=true;el.src=e.audio}
 else if(e.image){el=document.createElement("img");el.src=e.image;el.alt=title||""}
 else{el=document.createElement("iframe");el.src=e.src;el.allow="autoplay;encrypted-media;fullscreen;picture-in-picture;clipboard-write";el.allowFullscreen=true;el.referrerPolicy="strict-origin-when-cross-origin"}
 c.append(el);
 const kd=ev=>{if(ev.key==="Escape")close()},close=()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});closeAnim(o);document.removeEventListener("keydown",kd)};
 document.addEventListener("keydown",kd);o.querySelector("[data-x]").onclick=close;document.body.append(o);try{o.requestFullscreen&&o.requestFullscreen().catch(()=>{})}catch{}}

function lightbox(imgs,i,title){const o=document.createElement("div");o.className="vw";
 o.innerHTML=`<div class="vwb"><b></b><button class="btn g sm" data-x type="button">✕ Close</button></div><div class="vwc"><button class="ln pv" type="button" aria-label="Previous">‹</button><img alt=""><button class="ln nx" type="button" aria-label="Next">›</button></div><p class="vwh"></p>`;
 const im=o.querySelector("img"),n=imgs.length,show=k=>{i=(k+n)%n;im.src=imgs[i];o.querySelector(".vwh").textContent=(i+1)+" / "+n;o.querySelector("b").textContent=title||""};
 const kd=ev=>{if(ev.key==="Escape")close();else if(ev.key==="ArrowLeft")show(i-1);else if(ev.key==="ArrowRight")show(i+1)},close=()=>{closeAnim(o);document.removeEventListener("keydown",kd)};
 document.addEventListener("keydown",kd);o.querySelector("[data-x]").onclick=close;
 o.querySelector(".pv").onclick=()=>show(i-1);o.querySelector(".nx").onclick=()=>show(i+1);
 if(n<2)o.querySelectorAll(".ln").forEach(b=>b.remove());
 document.body.append(o);show(i)}

/* ---------- liked products panel (slides up from the bottom, slides down on close) ---------- */
function likedPanel(){let f="all";const KL={physical:"Physical",digital:"Digital",service:"Services",apps:"Apps"};
 sheet(`<h2 class="lkh">♥ Liked products</h2><div class="tabs" id="lkt"></div><div id="lkb"></div>`,m=>{
  const draw=()=>{const liked=S.products.filter(p=>LK.has(p.id)),ks=["physical","digital","service","apps"].filter(k=>liked.some(p=>kind(p)===k));
   if(f!=="all"&&!ks.includes(f))f="all";
   const items=liked.filter(p=>f==="all"||kind(p)===f);
   m.querySelector("#lkt").innerHTML=liked.length?["all",...ks].map(k=>`<button class="chip ${f===k?"on":""}" data-f="${k}">${k==="all"?"All · "+liked.length:KL[k]+" · "+liked.filter(p=>kind(p)===k).length}</button>`).join(""):"";
   m.querySelector("#lkb").innerHTML=items.length?`<div class="grid">${items.map(card).join("")}</div>`:`<div class="empty"><div class="eh">♡</div>No liked products yet.<br>Tap the ♥ on any product to save it here.</div>`;
   m.querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{f=b.dataset.f;draw()});
   m.querySelectorAll("[data-like]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();LK.toggle(b.dataset.like);refresh()});
   m.querySelectorAll(".p").forEach(el=>el.onclick=()=>detail(el.dataset.id))};
  S.lkDraw=draw;draw()},"wide lkp")}

/* ---------- profile card (same markup for the user page and the admin preview) ---------- */
function profileCard(p){const av=imgUrl(p.avatar),bn=imgUrl(p.banner),nm=String(p.name||"Your name"),ph=String(p.phone||"");
 const show=/^94\d{9}$/.test(ph)?"0"+ph.slice(2):ph;
 return`<div class="pf"><div class="pfb"${bn?` style="background-image:url('${esc(bn)}')"`:""}></div><div class="pfr"><div class="pfa"${av?` style="background-image:url('${esc(av)}')"`:""}>${av?"":esc(nm.trim().charAt(0).toUpperCase()||"?")}</div><div class="pfn"><h2>${esc(nm)}</h2><span>${esc(show)}</span></div></div></div>`}
const profFields=p=>`<label>Profile picture link (Google Drive, Imgur or any image link)</label><input class="in" id="av" placeholder="https://…" value="${esc(p.avatar)}"><label>Banner image link</label><input class="in" id="bn" placeholder="https://…" value="${esc(p.banner)}"><label>Preview – how the user will see their profile</label><div id="ppv"></div><p style="color:var(--mu);font-size:12px;margin-top:6px">Google Drive links must be shared as “Anyone with the link”.</p>`;
function wireProf(s,base){const v=i=>{const e=s.querySelector("#"+i);return e?e.value.trim():""},
 draw=()=>{s.querySelector("#ppv").innerHTML=profileCard({...base,name:s.querySelector("#pn")?v("pn")||base.name:base.name,avatar:v("av"),banner:v("bn")})};
 ["av","bn","pn"].forEach(i=>{const e=s.querySelector("#"+i);if(e)e.oninput=draw});draw()}
function editProfile(x){sheet(`<h2>Edit profile</h2><label>Name</label><input class="in" id="pn" value="${esc(x.name)}">${profFields(x)}<div style="margin-top:16px"><button class="btn" id="sv" style="width:100%">Save</button></div>`,s=>{wireProf(s,x);
 s.querySelector("#sv").onclick=async()=>{const v=i=>s.querySelector("#"+i).value.trim();if(v("pn").length<2)return toast("Name is required.");
  try{await updateDoc(doc(db,"nexcart_users",x.id),{name:v("pn"),avatar:imgUrl(v("av")),banner:imgUrl(v("bn")),updatedAt:Date.now()});s.remove();toast("Saved");admin()}
  catch(e){console.error(e);toast("Save failed: "+(e.code||e.message))}}})}

/* ---------- nav ---------- */
const TABS=[["physical","▣","Physical"],["digital","◆","Digital"],["service","✦","Services"],["apps","▧","Apps"],["account","●","Account"]];
function nav(){const h=(location.hash||"#physical").slice(1).split("/")[0];
 const t=[...TABS];if(isAdmin())t.push(["admin","⚙","Admin"]);
 const on=x=>h===x;
 $("#dnav").innerHTML=t.map(x=>`<a href="#${x[0]}" class="${on(x[0])?"on":""}">${x[2]}</a>`).join("");
 $("#bnav").innerHTML=t.map(x=>`<a href="#${x[0]}" class="${on(x[0])?"on":""}"><span>${x[1]}</span>${x[2]}</a>`).join("");
 $("#acc").textContent=S.user?"Account":"Login";
 const c=$("#credits");c.hidden=!S.profile;if(S.profile)c.textContent="◆ "+(S.profile.credits||0)+" credits"}

/* ---------- data ---------- */
async function load(){
 try{const [st,pr]=await Promise.all([getDoc(doc(db,"nexcart_settings","store")),getDocs(collection(db,"nexcart_products"))]);
  S.settings=st.exists()?st.data():{};
  const all0=pr.docs.map(d=>({...d.data(),id:d.id})).filter(p=>p.status!=="hidden");S.subs=all0.filter(p=>p.parentId).sort((a,b)=>(a.subOrder||0)-(b.subOrder||0));const base=all0.filter(p=>!p.parentId);
  const svc=(Array.isArray(S.settings.services)?S.settings.services:[]).filter(x=>x&&x.active!==false&&x.title).map(x=>({id:"svc_"+x.id,_svc:true,name:x.title,description:x.description,thumbnail:x.thumbnail,subCategory:x.subCategory,price:0,whatsappNumber:x.whatsappNumber,linkUrl:x.linkUrl,action:x.action,createdAt:x.sort||0}));
  S.products=[...base,...svc].sort((a,b)=>(a.displaySlot||999)-(b.displaySlot||999)||(b.createdAt||0)-(a.createdAt||0));applyName()}
 catch(e){console.error(e);toast("Could not load data. Check your connection.")}}
async function loadUser(u){S.unlocks=new Set();
 if(!u)return;
 try{const r=await getDocs(query(collection(db,"nexcart_unlocks"),where("userUid","==",u.uid)));r.forEach(d=>S.unlocks.add(d.data().contentId))}catch(e){console.error(e)}
}

/* ---------- storefront ---------- */
const HERO={physical:["Premium products, delivered to your door.","Pick an item, fill a short form and order on WhatsApp."],digital:["Digital content you can unlock instantly.","Videos, prompts, series and files. Unlock with credits."],service:["Services done for you.","Choose a service and chat with us on WhatsApp."],apps:["Apps you can unlock and use here.","Unlock with credits and open the app inside NexCart."]};
function listing(k,items0,head){
 const all=(items0||S.products).filter(p=>kind(p)===k);
 const cats=["All",...orderCats(k,[...new Set(all.map(p=>p.subCategory).filter(Boolean))])];
 const types=k==="digital"?["All",...new Set(all.map(dtype))]:[];
 const subs=S.cat!=="All"?subsFor(k,S.cat,all).filter(sc=>all.some(p=>p.subCategory===S.cat&&p.childCategory===sc)):[],sub=subs.includes(S.sub)?S.sub:"All";
 const nl=all.filter(p=>LK.has(p.id)).length,nlAll=S.products.filter(p=>LK.has(p.id)).length;
 if(!head&&S.liked&&!nl)S.liked=false;
 const lf=S.liked&&!head;
 const items=prodSort(all.filter(p=>(!lf||LK.has(p.id))&&(S.cat==="All"||p.subCategory===S.cat)&&(sub==="All"||p.childCategory===sub)&&(S.dt==="All"||k!=="digital"||dtype(p)===S.dt)&&(!S.q||(p.name+" "+(p.description||"")).toLowerCase().includes(S.q.toLowerCase()))),S.cat!=="All");
 const box=head?$("#plist"):app;
 const catChips=cats.length>1?cats.map(c=>`<button class="chip ${S.cat===c?"on":""}" data-c="${esc(c)}">${esc(c)}</button>`).join(""):"";
 const lbtn=`<button class="chip lk ${S.liked?"on":""}" data-liked type="button">♥ Liked${nlAll?` · ${nlAll}`:""}</button>`;
 const xmas=(!head&&k==="physical"&&S.cat==="All"&&!S.q)?`<div class="xmasbar"><span>🎄</span><div><b>Christmas &amp; school-holiday picks</b><small>Limited stocks · islandwide delivery · order on WhatsApp</small></div></div>`:"";
 const html=(head?"":`<div class="sbar"><input class="in" id="q" placeholder="Search products…" value="${esc(S.q)}">${lbtn}</div>`)+xmas+
  (head?(catChips?`<div class="tabs">${catChips}</div>`:""):(catChips?`<div class="tabs">${catChips}</div>`:""))+
  (subs.length?`<div class="tabs subtabs">${["All",...subs].map(c=>`<button class="chip ${sub===c?"on":""}" data-sc="${esc(c)}" type="button">${c==="All"?"All "+esc(S.cat):esc(c)}</button>`).join("")}</div>`:"")+
  (types.length>2?`<div class="tabs">${types.map(t=>`<button class="chip ${S.dt===t?"on":""}" data-dt="${t}">${t==="All"?"All types":TYPE[t]||t}</button>`).join("")}</div>`:"")+
  (items.length?`<div class="grid">${items.map(card).join("")}</div>`:`<div class="empty">Nothing here yet. Check back soon.</div>`);
 box.innerHTML=html;
 box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{S.cat=b.dataset.c;S.sub="All";listing(k,items0,head)});
 box.querySelectorAll("[data-sc]").forEach(b=>b.onclick=()=>{S.sub=b.dataset.sc;listing(k,items0,head)});
 box.querySelectorAll("[data-dt]").forEach(b=>b.onclick=()=>{S.dt=b.dataset.dt;listing(k,items0,head)});
 box.querySelectorAll("[data-liked]").forEach(b=>b.onclick=()=>likedPanel());
 box.querySelectorAll("[data-like]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();LK.toggle(b.dataset.like);refresh()});
 const q=$("#q");if(q)q.oninput=()=>{S.q=q.value;const p=q.selectionStart;listing(k,items0,head);const n=$("#q");n.focus();n.setSelectionRange(p,p)};
 box.querySelectorAll(".p").forEach(el=>{el.onclick=()=>detail(el.dataset.id)})}
const emb=p=>p.embedUrl||p.buyEmbedUrl||p.videoUrl||"";
const TYPE={video:"Video",prompt:"Prompt",series:"Video series",links:"Web series",app:"App",file:"File"};
const isList=t=>t==="series"||t==="links";
function card(p){const k=kind(p),u=S.unlocks.has(p.id);
 const nsub=S.subs.filter(x=>x.parentId===p.id).length,pr=k==="apps"?(p.creditCost>0?(u?"Ready to open":"◆ "+p.creditCost+" credits"):"Free"):k==="digital"?(nsub?nsub+" items":p.creditCost>0?(u?"Unlocked":"◆ "+p.creditCost+" credits"):"Free"):k==="service"?(p.price>0?money(p.price):"Message us"):money(p.price);
 const tag=(k==="digital"||k==="apps")?`<span class="tag">${k==="apps"?"App":TYPE[dtype(p)]}${isList(dtype(p))&&p.episodes?` · ${p.episodes.length}`:""}</span>`:k==="service"?'<span class="tag">Free chat</span>':(p.inStock===false?'<span class="tag">Sold out</span>':"");
 const th=imgUrl(p.thumbnail||(p.photos||[])[0]||(embedInfo(emb(p))||{}).thumb||"");
 const lk=LK.has(p.id);
 return `<article class="p" data-id="${esc(p.id)}"><div class="im" style="background-image:url('${esc(th)}')">${tag}<button class="hb ${lk?"on":""}" data-like="${esc(p.id)}" type="button" aria-label="Like">♥</button></div><div class="bd"><h3>${esc(p.name)}</h3><div class="price">${pr}</div></div></article>`}

/* ---------- product detail ---------- */
async function detail(id){if(S.dbusy===id)return;S.dbusy=id;setTimeout(()=>{if(S.dbusy===id)S.dbusy=null},700);const p=S.products.find(x=>x.id===id)||S.subs.find(x=>x.id===id);if(!p)return;const k=kind(p),subs=S.subs.filter(x=>x.parentId===p.id);
 const unlocked=p.creditCost>0?isUnl(p):true;
 let priv=null;
 if((k==="digital"||k==="apps")&&p.creditCost>0&&unlocked&&S.user){try{const d=await getDoc(doc(db,"nexcart_product_private",p.id));priv=d.exists()?d.data():null}catch(e){console.error(e)}}
 const th=imgUrl(p.thumbnail||(p.photos||[])[0]||""),imgs=[...new Set([p.thumbnail,...(p.photos||[])].map(imgUrl).filter(Boolean))];

 let media="";
 const digitalUrl=k==="digital"?(p.creditCost>0?(priv&&(priv.url||priv.downloadUrl||priv.contentUrl||priv.link)): (p.downloadUrl||p.contentUrl||p.embedUrl||p.buyEmbedUrl)) : "";
 const freeLink=k==="digital"&&!(p.creditCost>0)?(p.downloadUrl||p.contentUrl||""):"";
 if(k==="digital"&&unlocked&&digitalUrl&&!freeLink)media=`<div id="pl">${player(digitalUrl,th,p.name)}</div>`;
 else if(k!=="digital"&&emb(p))media=`<div id="pl">${player(emb(p),th,k==="apps"?"":"Preview")}</div>`;
 else if(imgs.length)media=`<div class="gal"><div class="gm" id="gm"><img id="gi" src="${esc(imgs[0])}" alt="${esc(p.name)}"><span class="gz">⤢</span></div>${imgs.length>1?`<div class="gt">${imgs.map((u,i)=>`<button type="button" class="gb ${i?"":"on"}" data-gi="${i}" aria-label="Image ${i+1}" style="background-image:url('${esc(u)}')"></button>`).join("")}</div>`:""}</div>`;
 const price=k==="physical"?money(p.price):k==="apps"?(p.creditCost>0?"◆ "+p.creditCost+" credits":"Free"):k==="service"?(p.price>0?money(p.price):"Message us"):subs.length?subs.length+" items":p.creditCost>0?"◆ "+p.creditCost+" credits":"Free";
 let body="",act="",epsHtml="";
 if(k==="apps"){
  if(unlocked)act=`<button class="btn" id="openapp" type="button">Open app</button>`;
  else act=`<button class="btn" id="go">Unlock for ${p.creditCost} credits</button>`;
 }
 else if(k==="digital"){
  const t=dtype(p),eps=p.episodes||[];
  if(t==="prompt"){const txt=p.creditCost>0?(priv&&(priv.text||priv.promptText)):p.promptText;
   body=txt?`<div class="pbox" id="pt">${esc(txt)}</div><button class="btn sm g" id="cp">Copy prompt</button>`:(unlocked?"":`<div class="pbox" style="color:var(--mu)">🔒 Unlock to see the full prompt.</div>`)}
  if(isList(t)||eps.length){const wl=t==="links";
   epsHtml=`<div class="eps"><h3>${eps.length} ${wl?(eps.length===1?"web link":"web links"):(eps.length===1?"video":"videos")}</h3>${eps.map((e,i)=>{const lk=!unlocked,u=p.creditCost>0?(priv&&priv.urls&&priv.urls[i]):e.u;const th2=imgUrl(e.th||(embedInfo(u)||{}).thumb||"");
    return `<div class="ep" data-i="${i}"><div class="th${th2?"":" nth"}" style="background-image:url('${esc(th2)}')"><b>${lk?"🔒":wl?"↗":"▶"}</b></div><div><p>${esc(e.t||(wl?"Link ":"Part ")+(i+1))}</p><small>${wl?"Link":"Part"} ${i+1}</small></div></div>`}).join("")}</div>`}
  if(subs.length)epsHtml=`<div class="eps"><h3>${subs.length} ${dtype(p)==="links"?"web links":dtype(p)==="series"?"videos":"items"} · unlock each one separately</h3>${subs.map(c=>{const cu=isUnl(c),pr2=c.creditCost>0?(cu?"Unlocked":"◆ "+c.creditCost+" credits"):"Free",th2=imgUrl(c.thumbnail||(embedInfo(emb(c))||{}).thumb||p.thumbnail||"");return `<div class="ep" data-sub="${esc(c.id)}"><div class="th" style="background-image:url('${esc(th2)}')"><b>${TYPE[dtype(c)]||"Item"}</b></div><div><p>${esc(c.name)}</p><small>${pr2}</small></div></div>`}).join("")}</div>`;
  if(!subs.length&&(t==="file"||t==="app"||t==="video"&&!emb(p))&&unlocked)act=freeLink?`<a class="btn" href="${esc(freeLink)}" target="_blank" rel="noopener">Open free resource ↗</a><p style="color:var(--mu);font-size:13px;margin-top:8px">Opens the creator's page in a new tab. No credits needed.</p>`:`<button class="btn" id="open">Open content</button>`;
  if(!unlocked)act=`<button class="btn" id="go">Unlock for ${p.creditCost} credits</button>`}
 else if(k==="physical")act=p.inStock===false?`<button class="btn g" disabled>Sold out</button>`:`<button class="btn" id="go">Buy now</button>`;
 else act=p.creditCost>0?`<button class="btn" id="scr" type="button">Unlock this service</button><p style="color:var(--mu);font-size:13px;margin-top:8px">Uses ◆ ${p.creditCost} credits. After unlocking, your order is sent to us on WhatsApp.</p>`:`<button class="btn wa" id="sva" type="button">Enquire free on WhatsApp</button><p style="color:var(--mu);font-size:13px;margin-top:8px">No credits needed. Send us a message and we will reply with the price and delivery time.</p>`;
 const isPr=k==="digital"&&dtype(p)==="prompt",KL={physical:"Physical",service:"Service",digital:TYPE[dtype(p)]||"Digital",apps:"App"},lkd=LK.has(p.id);
 const s=sheet(`<div class="dg${epsHtml?" big":""}${media?"":" nom"}${isPr?" pr":""}"><div class="dm">${media}</div><div class="di"><span class="pill pa">${KL[k]}</span><h2>${esc(p.name)}</h2><div class="row" style="justify-content:space-between;margin:2px 0 4px"><div class="price" style="font-size:18px;margin:0">${price}</div>${p.parentId?"":`<button class="btn g sm lkb ${lkd?"on":""}" id="lk" type="button">${lkd?"♥ Liked":"♡ Like"}</button>`}</div><p style="color:var(--mu);margin:10px 0 14px;white-space:pre-line">${esc(p.description||"")}</p>${body}<div style="margin-top:14px">${act}</div></div>${epsHtml?`<div class="dx">${epsHtml}</div>`:""}</div>`,s=>{
  wirePlayers(s);
  const gi=s.querySelector("#gi");if(gi){let cur=0;const set=i=>{cur=i;gi.src=imgs[i];s.querySelectorAll("[data-gi]").forEach(b=>b.classList.toggle("on",+b.dataset.gi===i))};
   s.querySelectorAll("[data-gi]").forEach(b=>b.onclick=()=>set(+b.dataset.gi));s.querySelector("#gm").onclick=()=>lightbox(imgs,cur,p.name)}
  const lk=s.querySelector("#lk");if(lk)lk.onclick=()=>{const on=LK.toggle(p.id);lk.classList.toggle("on",on);lk.textContent=on?"♥ Liked":"♡ Like";refresh()};
  const go=s.querySelector("#go");if(go)go.onclick=()=>{if(k==="physical"){s.remove();orderForm(p)}else unlock(p,s)};
  const oa=s.querySelector("#openapp");if(oa)oa.onclick=()=>{const u=p.creditCost>0?(priv&&(priv.url||priv.downloadUrl||priv.contentUrl||priv.link)):(p.downloadUrl||p.contentUrl||p.embedUrl||p.buyEmbedUrl);u?openViewer(u,p.name):toast("App website link is not added yet.")};
  const scr=s.querySelector("#scr");if(scr)scr.onclick=()=>serviceCredit(p,s);
  const sva=s.querySelector("#sva");if(sva)sva.onclick=()=>wa(p.whatsappNumber||ordWA(),`*Service enquiry – ${SN()}*\nService: ${p.name}\nName: ${S.profile?.name||""}\nPhone: ${S.profile?.phone||""}\nI would like to know the price and delivery time.`);
  const cp=s.querySelector("#cp");if(cp)cp.onclick=()=>navigator.clipboard.writeText(s.querySelector("#pt").textContent).then(()=>toast("Copied"));
  const op=s.querySelector("#open");if(op)op.onclick=()=>{const u=p.creditCost>0?(priv&&(priv.url||priv.downloadUrl||priv.contentUrl||priv.link)):(p.downloadUrl||p.contentUrl);u?openViewer(u,p.name):toast("Content link is not added yet.")};
  s.querySelectorAll(".ep").forEach(el=>el.onclick=()=>{
   if(el.dataset.sub)return detail(el.dataset.sub);
   if(!unlocked){return p.creditCost>0&&S.user?unlock(p,s):(toast("Sign up first to unlock content."),s.remove(),location.hash="#account/up")}
   const i=+el.dataset.i,e=p.episodes[i],u=p.creditCost>0?(priv&&priv.urls&&priv.urls[i]):e.u;if(!u)return toast("Link not added yet.");
   let pl=s.querySelector("#pl");if(!pl){pl=document.createElement("div");pl.id="pl";s.querySelector(".dm").prepend(pl)}
   s.querySelectorAll(".dm .gal").forEach(x=>x.hidden=true);
   pl.innerHTML=player(u,e.th,e.t);wirePlayers(pl);const v=pl.querySelector(".vid");if(v&&v.dataset.src)v.click();else if(!v)toast("This link cannot be previewed.");
   s.querySelectorAll(".ep").forEach(x=>x.classList.toggle("on",x===el));pl.scrollIntoView({behavior:"smooth",block:"nearest"})})},"wide")}

async function unlock(p,s){
 if(!S.user){s&&s.remove();LS.set("nx_next",location.hash||"#digital");toast("Sign up first to unlock content.");location.hash="#account/up";return}
 const bal=+S.profile?.credits||0;
 if(bal<p.creditCost){s&&s.remove();return sheet(`<h2>Not enough credits</h2><div class="note">You have ${bal} credits. This needs ${p.creditCost}.</div><button class="btn wa" id="buy">Buy credits on WhatsApp</button>`,t=>t.querySelector("#buy").onclick=()=>wa(shopWA(),`*Buy credits – ${SN()}*\nName: ${S.profile.name}\nPhone: ${S.profile.phone||""}\nI want to buy credits to unlock: ${p.name}`))}
 try{const b=writeBatch(db),id=S.user.uid+"__product_"+p.id,now=Date.now();
  b.set(doc(db,"nexcart_unlocks",id),{id,userUid:S.user.uid,contentId:p.id,contentType:"product",creditCost:p.creditCost,createdAt:now});
  b.update(doc(db,"nexcart_users",S.user.uid),{credits:bal-p.creditCost,lastCreditUnlockId:id,lastCreditCost:p.creditCost,updatedAt:now});await b.commit();
  S.profile.credits=bal-p.creditCost;S.unlocks.add(p.id);document.querySelectorAll('.ep[data-sub="'+p.id+'"] small').forEach(x=>x.textContent="Unlocked");nav();s&&s.remove();toast("Unlocked!");detail(p.id)}
 catch(e){console.error(e);toast("Unlock failed. Try again or contact us on WhatsApp.")}}

/* ---------- physical order + service ---------- */
function orderForm(p){const pf=S.profile||{};
 sheet(`<h2>Order details</h2><p style="color:var(--mu)">${esc(p.name)} · ${money(p.price)}${p.deliveryCost?` + delivery ${money(p.deliveryCost)}`:""}</p>
 <label>Your name</label><input class="in" id="n" value="${esc(pf.name||"")}"><label>WhatsApp / phone</label><input class="in" id="ph" inputmode="tel" value="${esc(pf.phone||"")}">
 <label>Second phone number (optional)</label><input class="in" id="ph2" inputmode="tel" placeholder="07XXXXXXXX">
 <label>Address</label><textarea class="in" id="ad" rows="2"></textarea><label>District</label>${distSel("di",LS.get("nx_dist")||"")}<label>City / Town</label><input class="in" id="ci">
 <label>Quantity</label><input class="in" id="qt" type="number" min="1" value="1"><label>Note (optional)</label><input class="in" id="nt">
 <div class="row" style="margin-top:18px"><button class="btn wa" id="send" style="flex:1">Send order on WhatsApp</button></div>`,s=>{
  s.querySelector("#send").onclick=()=>{const v=i=>s.querySelector("#"+i).value.trim();
   if(!v("n")||v("ph").length<9||!v("ad")||!v("di")||!v("ci"))return toast("Please fill name, phone, address, district and city.");
   if(v("ph2")&&digits(v("ph2")).length<11)return toast("Second phone number is not valid.");LS.set("nx_dist",v("di"));
   const num=ordWA();if(!num)return toast("Order WhatsApp number is not set yet.");
   const q=Math.max(1,+v("qt")||1),tot=p.price*q+(+p.deliveryCost||0);
   wa(num,`*New Order – ${SN()}*\n━━━━━━━━━━\nProduct: ${p.name}${p.itemCode?` (${p.itemCode})`:""}\nQty: ${q}\nTotal: ${money(tot)}\n\n*Customer*\nName: ${v("n")}\nPhone: ${v("ph")}${v("ph2")?`\nPhone 2: ${v("ph2")}`:""}\nAddress: ${v("ad")}, ${v("ci")}\nDistrict: ${v("di")}${v("nt")?`\nNote: ${v("nt")}`:""}`);s.remove();toast("Order opened in WhatsApp. Press send there.")}})}
const svcNum=p=>ordWA();
function svcOrderMsg(o){return`*Service order – ${SN()}*\nOrder code: ${o.id}\nService: ${o.productName}\nPaid: ◆ ${o.creditCost} credits\nName: ${o.customerName}\nPhone: ${o.customerPhone}\nPlease confirm my order.`}
function codeSheet(o,num){const msg=svcOrderMsg(o);
 sheet(`<h2>Order placed ✓</h2><p style="color:var(--mu);margin-bottom:8px">Your order code</p><div class="pbox" style="text-align:center;font:700 26px Sora,sans-serif;letter-spacing:2px;user-select:all">${esc(o.id)}</div><p style="color:var(--mu);margin:12px 0 14px">◆ ${o.creditCost} credits paid. Send this code to us on WhatsApp. We only accept orders with a valid code.</p><button class="btn wa" id="swa" type="button" style="width:100%">Send on WhatsApp</button><button class="btn g sm" id="scp" type="button" style="margin-top:8px">Copy code</button>`,m=>{
  m.querySelector("#swa").onclick=()=>wa(num,msg);m.querySelector("#scp").onclick=()=>navigator.clipboard.writeText(o.id).then(()=>toast("Copied"))});
 try{window.open("https://wa.me/"+digits(num)+"?text="+encodeURIComponent(msg),"_blank")}catch{}}
async function serviceCredit(p,s){
 if(!S.user){s&&s.remove();toast("Login first to pay with credits.");LS.set("nx_next",location.hash||"#digital");location.hash="#account/in";return}
 const num=svcNum(p);if(!num)return toast("Shop WhatsApp number is not set yet.");
 const bal=+S.profile?.credits||0,cost=+p.creditCost||0;
 if(bal<cost){s&&s.remove();return sheet(`<h2>Not enough credits</h2><div class="note">You have ${bal} credits. This needs ${cost}.</div><button class="btn wa" id="buy">Buy credits on WhatsApp</button>`,t=>t.querySelector("#buy").onclick=()=>wa(shopWA(),`*Buy credits – ${SN()}*\nName: ${S.profile.name}\nPhone: ${S.profile.phone||""}\nI want to buy credits for: ${p.name}`))}
 if(!confirm(`Pay ◆ ${cost} credits for "${p.name}"?\nYour order will be sent to us on WhatsApp.`))return;
 const pf=S.profile||{},now=Date.now();let o=null;
 try{for(let i=0;i<3&&!o;i++){const code=genCode(),od={id:code,customerUid:S.user.uid,customerName:pf.name||"",customerPhone:pf.phone||"",productId:p.id,productName:p.name,creditCost:cost,status:"new",createdAt:now},b=writeBatch(db);
   b.set(doc(db,"nexcart_service_orders",code),od);b.update(doc(db,"nexcart_users",S.user.uid),{credits:bal-cost,lastCreditUnlockId:code,lastCreditCost:cost,updatedAt:now});
   try{await b.commit();o=od}catch(e){if(i===2||e.code!=="permission-denied")throw e}}
  S.profile.credits=bal-cost;nav();s&&s.remove();codeSheet(o,num)}
 catch(e){console.error(e);toast("Could not place the order. Your credits were not taken.")}}
/* ---------- account ---------- */
function account(){
 if(S.user){const p=S.profile||{};
  app.innerHTML=`<div style="height:18px"></div>${profileCard({...p,name:p.name||"Welcome",phone:p.phone||S.user.email})}<div class="card" style="margin-top:14px"><div class="row"><span class="pill">${esc(p.phone||S.user.email)}</span></div><p style="color:var(--mu);margin:10px 0">Credits: <b style="color:var(--ac2)">${p.credits||0}</b></p>
  <button class="btn wa sm" id="cr">Buy credits on WhatsApp</button> <button class="btn g sm" id="out">Logout</button></div><h3 style="margin:22px 0 6px">My orders</h3><div class="card list" id="mo"><div class="empty">Loading…</div></div>`;
  $("#cr").onclick=()=>wa(shopWA(),`*Buy credits – ${SN()}*\nName: ${p.name}\nPhone: ${p.phone||""}\nI want to buy credits.`);
  $("#out").onclick=()=>signOut(auth);
  getDocs(query(collection(db,"nexcart_service_orders"),where("customerUid","==",S.user.uid))).then(a=>{const o=a.docs.map(d=>({...d.data(),_s:1})).sort((x,y)=>(y.createdAt||0)-(x.createdAt||0));
   $("#mo").innerHTML=o.map(x=>`<div><span>${esc(x.productName||x.productId)}${x._s?`<br><span class="rm">Order code: <b>${esc(x.id)}</b></span>`:""}</span><span class="pill ${x.status==="approved"||x.status==="done"?"good":x.status==="rejected"||x.status==="refunded"?"bad":"warn"}">${x.status==="new"?"waiting":x.status}</span></div>`).join("")||'<div class="empty">No orders yet.</div>'});
  return}
 const tab=location.hash.split("/")[1]||"in";
 app.innerHTML=`<div class="auth"><section class="hero"><h1>${tab==="in"?"Welcome back":"Create account"}</h1></section><div class="card" style="max-width:440px">
 <div class="tabs"><a class="chip ${tab==="in"?"on":""}" href="#account/in">Login</a><a class="chip ${tab==="up"?"on":""}" href="#account/up">Sign up</a></div>
 ${tab==="in"?`<label>WhatsApp number or email</label><input class="in" id="u" placeholder="07XXXXXXXX"><label>Password</label><input class="in" id="pw" type="password"><div style="margin-top:18px"><button class="btn" id="go" style="width:100%">Login</button></div>`
 :`<label>Your name</label><input class="in" id="nm"><label>WhatsApp number</label><input class="in" id="u" inputmode="tel" placeholder="07XXXXXXXX"><div style="margin-top:18px"><button class="btn" id="go" style="width:100%">Create account</button></div>`}</div></div>`;
 const done=n=>{app.innerHTML=`<div class="auth"><section class="hero"><h1>Request sent ✓</h1></section><div class="card" style="max-width:440px"><div class="note"><b>Please wait.</b><br>Our admin will create your account and send you a WhatsApp message with your login details.</div><p style="color:var(--mu)">Your number: +${n}</p><a class="btn g sm" href="#physical" style="display:inline-block;margin-top:12px">Continue browsing</a></div></div>`};
 $("#go").onclick=async()=>{const u=$("#u").value.trim();
  if(tab==="in"){try{await signInWithEmailAndPassword(auth,toEmail(u),$("#pw").value);const nx=LS.get("nx_next");LS.set("nx_next",null);location.hash=nx||"#digital"}catch(e){toast("Wrong number or password.")}return}
  const name=$("#nm").value.trim(),n=digits(u);if(name.length<2||n.length<11)return toast("Enter your name and a valid WhatsApp number.");
  try{await setDoc(doc(db,"nexcart_signup_requests",n),{name,whatsapp:n,status:"pending",createdAt:Date.now()});done(n)}
  catch(e){if(e.code==="permission-denied")done(n);else{console.error(e);toast("Could not send request. Try again.")}}}}

/* ---------- admin ---------- */
async function admin(){
 if(!isAdmin()){if(!S.user){LS.set("nx_next","#admin");location.hash="#account/in";return}if(!S.profile){app.innerHTML=`<section class="hero"><h1>Set up admin</h1></section><div class="card" style="max-width:480px"><div class="note">This account has no profile in Firestore yet. If this is the owner account, create the admin profile now. Firestore only allows it for the owner email set in firestore.rules.</div><p style="color:var(--mu);margin:8px 0">${esc(S.user.email||"")}</p><button class="btn" id="mkadm" style="width:100%">Create admin profile</button></div>`;
  $("#mkadm").onclick=async()=>{const now=Date.now(),d={id:S.user.uid,authUid:S.user.uid,name:"Admin",email:S.user.email||"",phone:(S.user.email||"").split("@")[0],admin:true,role:"admin",access:{},credits:0,active:true,createdAt:now,updatedAt:now};
   try{await setDoc(doc(db,"nexcart_users",S.user.uid),d);S.profile=d;nav();toast("Admin profile created");admin()}
   catch(e){console.error(e);toast(e.code==="permission-denied"?"Not allowed. Put this account's email in OWNER_EMAILS inside firestore.rules and publish the rules.":"Failed: "+(e.code||e.message))}};return}
 app.innerHTML=`<div class="empty">This account is not an admin.</div>`;return}
 if(!S.seeded){S.seeded=true;try{const sd=await getDoc(doc(db,"nexcart_settings","store"));if(!sd.exists()){const n=Date.now();await setDoc(doc(db,"nexcart_settings","store"),{storeName:"NexCart",whatsappNumber:"",services:[],createdAt:n,updatedAt:n});await load()}}catch(e){console.warn("seed",e)}}
 const sec0=location.hash.split("/")[1]||"products",sec=sec0==="requests"?"users":sec0;
 const tabs=[["products","Products"],["orders","Orders"],["users","Users"],["layout","Layout"],["settings","Settings"]];
 const cnt=async(c,st)=>{try{return(await getDocs(query(collection(db,c),where("status","==",st||"pending")))).size}catch{return 0}};
 const [b1,b2]=await Promise.all([cnt("nexcart_signup_requests"),cnt("nexcart_service_orders","new")]),BD={orders:b2,users:b1};
 app.innerHTML=`<section class="hero"><h1>Admin</h1></section><div class="adm"><div class="tabs admtabs">${tabs.map(t=>`<a class="chip ${sec===t[0]?"on":""}" href="#admin/${t[0]}">${t[1]}${BD[t[0]]?` · ${BD[t[0]]}`:""}</a>`).join("")}</div><div id="ad"><div class="empty">Loading…</div></div></div>`;
 const box=$("#ad"),rd=async c=>(await getDocs(collection(db,c))).docs.map(d=>({...d.data(),id:d.id}));
 if(sec==="products"){
  const every=(await rd("nexcart_products")).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));S.allsub=every.filter(p=>p.parentId);const all=every.filter(p=>!p.parentId);S.allp=all;
  const F=S.pf||(S.pf={q:"",k:"all",c:"all"}),cats=[...new Set(all.map(p=>p.subCategory).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  box.innerHTML=`<div class="row" style="margin-bottom:12px"><button class="btn" id="new">+ Add product</button>${all.some(p=>p.isSample)?'<button class="btn r sm" id="rms">Remove samples</button>':""}</div>
  <div class="row fil"><input class="in" id="fq" placeholder="Search name or category…" value="${esc(F.q)}"><select class="in" id="fk"><option value="all">All types</option><option value="physical">Physical</option><option value="digital">Digital</option><option value="service">Services</option><option value="apps">Apps</option></select><select class="in" id="fc"><option value="all">All categories</option>${cats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("")}<option value="__none">No category</option></select></div>
  <p id="cnt" style="color:var(--mu);font-size:13px;margin:8px 0"></p><div class="card list" id="plist2"></div>`;
  const fk=$("#fk"),fc=$("#fc");fk.value=F.k;fc.value=F.c;if(fc.value!==F.c){F.c="all";fc.value="all"}
  const draw=()=>{const q=F.q.trim().toLowerCase(),list=all.filter(p=>(F.k==="all"||kind(p)===F.k)&&(F.c==="all"||(F.c==="__none"?!p.subCategory:p.subCategory===F.c))&&(!q||(p.name+" "+(p.subCategory||"")+" "+(p.itemCode||"")).toLowerCase().includes(q)));
   $("#cnt").textContent=list.length+" of "+all.length+" products";
   $("#plist2").innerHTML=list.map(p=>`<div><span>${esc(p.name)} <span class="pill">${kind(p)}</span>${(S.allsub||[]).some(x=>x.parentId===p.id)?` <span class="pill">${S.allsub.filter(x=>x.parentId===p.id).length} items</span>`:""}${p.subCategory?` <span class="pill">${esc(p.subCategory)}</span>`:""}${p.isSample?' <span class="pill warn">sample</span>':""}</span><span class="row"><button class="btn g sm" data-e="${esc(p.id)}">Edit</button><button class="btn r sm" data-d="${esc(p.id)}">Delete</button></span></div>`).join("")||'<div class="empty">No products found. Press “+ Add product” or “Add sample data”.</div>';
   $("#plist2").querySelectorAll("[data-e]").forEach(b=>b.onclick=()=>prodForm(all.find(p=>p.id===b.dataset.e)));
   $("#plist2").querySelectorAll("[data-d]").forEach(b=>b.onclick=async()=>{if(!confirm("Delete this product?"))return;const id=b.dataset.d;for(const c of (S.allsub||[]).filter(x=>x.parentId===id)){await deleteDoc(doc(db,"nexcart_products",c.id));await deleteDoc(doc(db,"nexcart_product_private",c.id)).catch(()=>{});}await deleteDoc(doc(db,"nexcart_products",id));await deleteDoc(doc(db,"nexcart_product_private",id)).catch(()=>{});await load();admin()})};
  $("#fq").oninput=e=>{F.q=e.target.value;draw()};fk.onchange=()=>{F.k=fk.value;draw()};fc.onchange=()=>{F.c=fc.value;draw()};draw();
  $("#new").onclick=()=>prodForm();
  const rm=$("#rms");if(rm)rm.onclick=async()=>{if(!confirm("Remove all sample products?"))return;try{await removeSamples();await load();toast("Samples removed");admin()}catch(err){console.error(err);toast("Failed: "+(err.code||err.message))}}}
 if(sec==="orders"){
  const so=await rd("nexcart_service_orders");
  const st=x=>`<span class="pill ${x==="done"?"good":x==="refunded"?"bad":"warn"}">${x==="new"?"waiting":x}</span>`;
  const of=S.of||"pending",wt=o=>o.status==="new",nw=so.filter(wt).length,rows=of==="all"?so:so.filter(wt);
  box.innerHTML=`<div class="card" style="margin-bottom:14px"><label style="margin-top:0">Check a service order code</label><div class="row" style="gap:8px;flex-wrap:nowrap"><input class="in" id="vc" placeholder="SV-XXXXXXXX" autocapitalize="characters" style="flex:1;min-width:0"><button class="btn sm" id="vb" type="button">Check</button></div><div id="vr" style="margin-top:10px"></div></div><div class="tabs"><button class="chip ${of==="pending"?"on":""}" data-of="pending" type="button">Waiting · ${nw}</button><button class="chip ${of==="all"?"on":""}" data-of="all" type="button">All · ${so.length}</button></div><div class="card list">${rows.map(o=>`<div><span><b>${esc(o.productName||o.productId)}</b> ${st(o.status)}<br><span class="rm">Code ${esc(o.id)} · ${esc(o.customerName||"")} ${esc(o.customerPhone||"")} · ◆ ${o.creditCost} credits · ${new Date(o.createdAt||0).toLocaleDateString("en-GB")}</span></span><span class="row">${o.status==="new"?`<button class="btn sm" data-sd="${esc(o.id)}" type="button">Done</button><button class="btn r sm" data-sf="${esc(o.id)}" type="button">Refund</button>`:""}</span></div>`).join("")||'<div class="empty">No service orders.</div>'}</div>`;
  box.querySelectorAll("[data-of]").forEach(b=>b.onclick=()=>{S.of=b.dataset.of;admin()});
  const sDone=async id=>{try{await updateDoc(doc(db,"nexcart_service_orders",id),{status:"done",doneAt:Date.now()});toast("Marked done");admin()}catch(e){console.error(e);toast("Failed: "+(e.code||e.message))}};
  const sRefund=async o=>{if(!confirm(`Refund ◆ ${o.creditCost} credits to ${o.customerName||"the customer"}?`))return;try{const bt=writeBatch(db),now=Date.now();bt.update(doc(db,"nexcart_service_orders",o.id),{status:"refunded",refundedAt:now});bt.update(doc(db,"nexcart_users",o.customerUid),{credits:increment(+o.creditCost||0),updatedAt:now});await bt.commit();toast("Refunded");admin()}catch(e){console.error(e);toast("Failed: "+(e.code||e.message))}};
  box.querySelectorAll("[data-sd]").forEach(b=>b.onclick=()=>sDone(b.dataset.sd));box.querySelectorAll("[data-sf]").forEach(b=>b.onclick=()=>sRefund(so.find(x=>x.id===b.dataset.sf)));
  const chk=async()=>{const vr=$("#vr"),c=$("#vc").value.trim().toUpperCase().replace(/\s+/g,"");if(!c)return;const bad=m=>vr.innerHTML=`<div style="color:var(--bad);font-weight:600">✗ ${m}</div>`;if(!/^SV-[A-Z0-9]{8}$/.test(c))return bad("Not a valid code.");let d;try{d=await getDoc(doc(db,"nexcart_service_orders",c))}catch(e){return bad("Could not check. Try again.")}if(!d.exists())return bad("Code not found.");const o=d.data(),state=o.status==="new"?'<span class="pill warn">waiting – not done yet</span>':o.status==="done"?'<span class="pill good">already done</span>':'<span class="pill bad">refunded</span>';vr.innerHTML=`<div class="good" style="font-weight:700;margin-bottom:6px">✓ Valid order</div><b>${esc(o.productName)}</b><br><span class="rm">${esc(o.customerName||"")} · ${esc(o.customerPhone||"")} · ◆ ${o.creditCost} credits</span><div style="margin:8px 0">${state}</div>${o.status==="new"?'<button class="btn sm" id="vd" type="button">Mark done</button>':""}`;const vd=$("#vd");if(vd)vd.onclick=()=>sDone(c)};
  $("#vb").onclick=chk;$("#vc").onkeydown=e=>{if(e.key==="Enter")chk()};
 }
 if(sec==="users"){const [u,rq0]=await Promise.all([rd("nexcart_users"),rd("nexcart_signup_requests")]),rq=rq0.filter(x=>x.status==="pending").sort((a,b)=>b.createdAt-a.createdAt);
  const UF=S.uq||(S.uq={q:""});
  box.innerHTML=(rq.length?`<h3 style="margin:0 0 8px">New requests · ${rq.length}</h3><div class="card list" style="margin-bottom:18px">${rq.map(x=>`<div><span><b>${esc(x.name)}</b><br><span style="color:var(--mu)">+${esc(x.whatsapp)}</span></span><span class="row"><button class="btn sm" data-c="${x.id}">Create &amp; send</button><button class="btn r sm" data-x="${x.id}">✕</button></span></div>`).join("")}</div>`:"")+
   `<div class="row" style="margin-bottom:12px;gap:8px;flex-wrap:nowrap"><input class="in" id="uq" placeholder="Search name or number…" value="${esc(UF.q)}" style="flex:1;min-width:0"><button class="btn" id="nu" type="button">+ Add user</button></div><p id="ucnt" style="color:var(--mu);font-size:13px;margin:0 0 8px"></p><div class="card list" id="ulist"></div>`;
  const draw=()=>{const q=UF.q.trim().toLowerCase(),L=u.filter(x=>!q||((x.name||"")+" "+(x.phone||"")+" "+(x.email||"")).toLowerCase().includes(q)).sort((a,b)=>(a.name||"").localeCompare(b.name||""));
   $("#ucnt").textContent=L.length+" of "+u.length+" users";
   $("#ulist").innerHTML=L.map(x=>`<div><span><i class="mini"${x.avatar?` style="background-image:url('${esc(imgUrl(x.avatar))}')"`:""}></i><b>${esc(x.name||x.email)}</b> ${x.active===false?' <span class="pill bad">Blocked</span>':""}${x.admin||x.role==="admin"?' <span class="pill">Admin</span>':""}<br><span style="color:var(--mu)">${esc(x.phone||x.email)} · ◆ ${x.credits||0}</span></span><span class="row"><button class="btn sm" data-u="${x.id}" type="button">Credits</button><button class="btn g sm" data-m="${x.id}" type="button">Manage</button></span></div>`).join("")||'<div class="empty">No users found.</div>';
   $("#ulist").querySelectorAll("[data-u]").forEach(b=>b.onclick=()=>creditsSheet(u.find(y=>y.id===b.dataset.u)));
   $("#ulist").querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{const x=u.find(y=>y.id===b.dataset.m);manageUser(x,admin)})};
  $("#uq").oninput=e=>{UF.q=e.target.value;draw()};$("#nu").onclick=addUserSheet;draw();
  box.querySelectorAll("[data-x]").forEach(b=>b.onclick=async()=>{await deleteDoc(doc(db,"nexcart_signup_requests",b.dataset.x));admin()});
  box.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>createAccount(rq.find(x=>x.id===b.dataset.c),b))}
 if(sec==="layout"){
  const LT=S.lt||"physical",TL=[["physical","Physical"],["digital","Digital"],["service","Services"],["apps","Apps"]];
  const prods=await rd("nexcart_products"),base=prods.filter(p=>!p.parentId&&p.status!=="hidden");
  let list=[],field="",cats=[],LV="home",title="";
  {const mine=base.filter(p=>kind(p)===LT);cats=catsOf(LT,prods.filter(p=>!p.parentId&&p.status!=="hidden"));LV=S.lv==="cats"||cats.includes(S.lv)?S.lv:"home";
   if(LV==="cats"){list=cats.map(c=>({id:c,name:c,n:mine.filter(p=>p.subCategory===c).length}));title="Categories"}
   else if(LV==="home"){list=prodSort(mine,false);field="homeSlot";title="Products on the "+TL.find(x=>x[0]===LT)[1]+" page (All)"}
   else{list=prodSort(mine.filter(p=>p.subCategory===LV),true);field="catSlot";title="Products in "+LV}}
  const subBlock=(x,i)=>{const ss=subsFor(LT,x.id,prods.filter(p=>!p.parentId));return`<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:8px"><span class="rm">Sub categories:</span>${ss.map((c,j)=>`<span class="pill" style="display:inline-flex;gap:2px;align-items:center">${esc(c)}<button data-srn="${i}|${j}" type="button" title="Rename" style="background:none;border:0;color:var(--mu);cursor:pointer;padding:0 4px">✎</button><button data-srm="${i}|${j}" type="button" title="Remove" style="background:none;border:0;color:var(--bad);cursor:pointer;padding:0 4px">✕</button></span>`).join("")}<input class="in" data-sin="${i}" placeholder="New sub category" style="flex:1 1 140px;min-width:0;padding:8px 12px"><button class="btn sm" data-sadd="${i}" type="button">+ Add</button></div>`};
  const n=list.length,thOf=x=>imgUrl(x.thumbnail||x.cover||(x.photos||[])[0]||"");
  box.innerHTML=`<p class="hint" style="margin-bottom:10px">Pick a slot for an item. Customers see it in that position. Slot 1 shows first.</p>
  <div class="tabs">${TL.map(t=>`<button class="chip ${LT===t[0]?"on":""}" data-lt="${t[0]}" type="button">${t[1]}</button>`).join("")}</div>
  <div class="tabs"><button class="chip ${LV==="home"?"on":""}" data-lv="home" type="button">Home (All)</button>${cats.map(c=>`<button class="chip ${LV===c?"on":""}" data-lv="${esc(c)}" type="button">${esc(c)}</button>`).join("")}<button class="chip ${LV==="cats"?"on":""}" data-lv="cats" type="button">☰ Categories</button></div>
  ${LV==="cats"?`<div class="row" style="margin:6px 0 12px;gap:8px"><input class="in" id="newcat" placeholder="New category name" style="flex:1;min-width:0"><button class="btn sm" id="addcat" type="button">+ Add</button></div>`:""}<h3 style="margin:6px 0 8px">${esc(title)} · ${n}</h3>
  <div class="card list">${list.map((x,i)=>`<div><span class="row" style="min-width:0">${LV==="cats"?"":`<i class="mini" style="background-image:url('${esc(thOf(x))}')"></i>`}<b>${esc(x.name)}</b>${LV==="cats"?`<span class="pill">${x.n} item${x.n===1?"":"s"}</span>`:""}</span>${LV==="cats"?`<button class="btn g sm" data-rn="${esc(x.id)}" type="button">Rename</button><button class="btn r sm" data-rm="${esc(x.id)}" type="button">✕</button>`:""}<select class="in" style="width:96px;flex:none" data-sl="${esc(x.id)}">${Array.from({length:n},(_,j)=>`<option value="${j+1}"${j===i?" selected":""}>Slot ${j+1}</option>`).join("")}</select>${LV==="cats"?subBlock(x,i):""}</div>`).join("")||'<div class="empty">Nothing here yet.</div>'}</div>`;
  const touch=async fn=>{let bt=writeBatch(db),c=0;for(const x of prods){if(kind(x)!==LT)continue;const u=fn(x);if(!u)continue;bt.update(doc(db,"nexcart_products",x.id),u);if(++c%400===0){await bt.commit();bt=writeBatch(db)}}if(c%400)await bt.commit()};
  const done=async m=>{await load();toast(m);admin()};
  if(LV==="cats"){const ac=box.querySelector("#addcat");
   ac.onclick=async()=>{const nm=box.querySelector("#newcat").value.trim();if(!nm)return toast("Type a category name.");if(cats.some(c=>c.toLowerCase()===nm.toLowerCase()))return toast("This category already exists.");ac.disabled=true;try{await saveCatList(LT,[...cats,nm]);await done("Category added")}catch(e){console.error(e);toast("Failed: "+(e.code||e.message));ac.disabled=false}};
   const subsList=i=>subsFor(LT,list[i].id,prods.filter(p=>!p.parentId)),fail=e=>{console.error(e);toast("Failed: "+(e.code||e.message))};
   box.querySelectorAll("[data-sadd]").forEach(b=>b.onclick=async()=>{const i=+b.dataset.sadd,nm=box.querySelector(`[data-sin="${i}"]`).value.trim(),cur=subsList(i);if(!nm)return toast("Type a sub category name.");if(cur.some(c=>c.toLowerCase()===nm.toLowerCase()))return toast("This sub category already exists.");try{await saveSubs(LT,list[i].id,[...cur,nm]);await done("Sub category added")}catch(e){fail(e)}});
   box.querySelectorAll("[data-srn]").forEach(b=>b.onclick=async()=>{const[i,j]=b.dataset.srn.split("|").map(Number),cat=list[i].id,cur=subsList(i),o=cur[j],nm=(prompt("New name for this sub category",o)||"").trim();if(!nm||nm===o)return;if(cur.some((c,k)=>k!==j&&c.toLowerCase()===nm.toLowerCase()))return toast("This sub category already exists.");try{await touch(x=>x.subCategory===cat&&x.childCategory===o?{childCategory:nm}:null);await saveSubs(LT,cat,cur.map((c,k)=>k===j?nm:c));await done("Renamed")}catch(e){fail(e)}});
   box.querySelectorAll("[data-srm]").forEach(b=>b.onclick=async()=>{const[i,j]=b.dataset.srm.split("|").map(Number),cat=list[i].id,cur=subsList(i),o=cur[j];if(!confirm(`Remove sub category "${o}"? Its products stay in "${cat}".`))return;try{await touch(x=>x.subCategory===cat&&x.childCategory===o?{childCategory:""}:null);await saveSubs(LT,cat,cur.filter((c,k)=>k!==j));await done("Sub category removed")}catch(e){fail(e)}});
   box.querySelectorAll("[data-rn]").forEach(b=>b.onclick=async()=>{const o=b.dataset.rn,nm=(prompt("New name for this category",o)||"").trim();if(!nm||nm===o)return;if(cats.some(c=>c!==o&&c.toLowerCase()===nm.toLowerCase()))return toast("This category already exists.");try{await touch(x=>x.subCategory===o?{subCategory:nm}:null);await saveCats(LT,cats.map(c=>c===o?nm:c),a=>a.map(e=>e.c===o?{...e,c:nm}:e));await done("Renamed")}catch(e){console.error(e);toast("Failed: "+(e.code||e.message))}});
   box.querySelectorAll("[data-rm]").forEach(b=>b.onclick=async()=>{const o=b.dataset.rm,n=list.find(x=>x.id===o).n;if(!confirm(`Remove "${o}"?${n?` ${n} product${n>1?"s":""} will have no category.`:""}`))return;try{await touch(x=>x.subCategory===o?{subCategory:"",childCategory:""}:null);await saveCats(LT,cats.filter(c=>c!==o),a=>a.filter(e=>e.c!==o));await done("Category removed")}catch(e){console.error(e);toast("Failed: "+(e.code||e.message))}})}
  box.querySelectorAll("[data-lt]").forEach(b=>b.onclick=()=>{S.lt=b.dataset.lt;S.lv="home";admin()});
  box.querySelectorAll("[data-lv]").forEach(b=>b.onclick=()=>{S.lv=b.dataset.lv;admin()});
  box.querySelectorAll("[data-sl]").forEach(sel=>sel.onchange=async()=>{sel.disabled=true;const ids=moveTo(list.map(x=>x.id),sel.dataset.sl,+sel.value);
   try{if(LV==="cats")await saveCatList(LT,ids);
    else{const bt=writeBatch(db),coll="nexcart_products";ids.forEach((id,i)=>{const x=list.find(y=>y.id===id);if(x[field]!==i+1)bt.update(doc(db,coll,id),{[field]:i+1})});await bt.commit()}
    await load();toast("Saved");admin()}catch(e){console.error(e);toast("Failed: "+(e.code||e.message));sel.disabled=false}})}
 if(sec==="settings"){const s=S.settings,F=(id,l,h,v,a="")=>`<label>${l}</label><input class="in" id="${id}" value="${esc(v)}" ${a}>${h?`<p class="hint">${h}</p>`:""}`;
  box.innerHTML=`<div class="card setg" style="max-width:520px"><h3>Shop</h3>${F("sn","Shop name","Shown at the top of the website.",s.storeName||"NexCart")}
  <h3>WhatsApp numbers</h3>${F("sw","Main number","Shown as the contact number on the home page. Used for account requests, buying credits and general chat.",s.whatsappNumber||"",'placeholder="07XXXXXXXX" inputmode="tel"')}${F("ow","Order number","Every service order goes here. Empty = same as the main number.",s.orderWhatsappNumber||"",'placeholder="07XXXXXXXX" inputmode="tel"')}
  <h3>Auto-fill for new products</h3>${F("dd","Delivery cost (LKR)","Filled in for every new physical product.",s.defaultDelivery||"",'type="number" min="0"')}
  <button class="btn" id="sv" type="button" style="width:100%;margin-top:20px">Save settings</button></div>`;
  $("#sv").onclick=async()=>{await setDoc(doc(db,"nexcart_settings","store"),{...s,storeName:$("#sn").value.trim()||"NexCart",whatsappNumber:$("#sw").value.trim()?digits($("#sw").value):"",orderWhatsappNumber:$("#ow").value.trim()?digits($("#ow").value):"",defaultDelivery:Math.max(0,+$("#dd").value||0),resCommissionPct:deleteField(),updatedAt:Date.now()},{merge:true});await load();toast("Saved")}}}

async function prodForm(p){p=p||{};const k=p.id?kind(p):"physical";
 let priv={};
 if(p.id){try{const d=await getDoc(doc(db,"nexcart_product_private",p.id));if(d.exists())priv=d.data()}catch{}}
 let subs0=[];
 if(p.id){const kids=((S.allsub&&S.allsub.length)?S.allsub:S.subs).filter(x=>x.parentId===p.id).sort((a,b)=>(a.subOrder||0)-(b.subOrder||0));
  subs0=await Promise.all(kids.map(async c=>{let pv={};if(c.creditCost>0){try{const d=await getDoc(doc(db,"nexcart_product_private",c.id));if(d.exists())pv=d.data()}catch{}}
   
   return{id:c.id,t:c.name,ty:c.dtype||"file",cc:c.creditCost||0,th:c.thumbnail||"",ds:c.description||"",em:c.embedUrl||"",ul:c.creditCost>0?(pv.url||""):(c.downloadUrl||""),pt:c.creditCost>0?(pv.text||""):(c.promptText||""),createdAt:c.createdAt}}));
  /* old-style series (videos stored inside the product): shown as items so each one can get its own credits */
  if(!subs0.length&&(p.episodes||[]).length){const eps=p.episodes,each=p.creditCost>0?Math.ceil(p.creditCost/eps.length):0;
   subs0=eps.map((e,i)=>({id:"",t:e.t||"",ty:p.dtype==="links"?"app":"video",cc:each,th:e.th||"",ds:"",em:"",ul:p.creditCost>0?((priv.urls||{})[i]||""):(e.u||""),pt:"",createdAt:0}))}}
 const s=sheet(`<h2>${p.id?"Edit":"Add"} product</h2><label>Type</label><select class="in" id="k"><option value="physical">Physical</option><option value="digital">Digital</option><option value="service">Services</option><option value="apps">Apps</option></select>
 <label>Name</label><input class="in" id="nm" value="${esc(p.name)}"><label>Thumbnail link (shown on the product card)</label><input class="in" id="im" value="${esc(p.thumbnail)}">
 <div id="fp"><label id="prl">Price (LKR)</label><input class="in" id="pr" type="number" value="${p.price||""}"><div id="fdc"><label>Delivery cost (LKR)</label><input class="in" id="dc" type="number" value="${p.id?(p.deliveryCost||""):(S.settings.defaultDelivery||"")}"></div></div>
 <div id="fd"><label>Website / video / content link</label><input class="in" id="ul" type="url" placeholder="https://example.com or embed link" value="${esc(priv.url||priv.downloadUrl||p.downloadUrl||p.contentUrl||p.embedUrl||p.buyEmbedUrl)}"><p class="hint">Paste a website URL, YouTube/Vimeo/Drive link, or supported embed URL. Customers can open it after unlocking. A preview is shown when the link supports embedding.</p><div id="pv" class="link-preview" style="margin-top:10px"></div></div>
 <div id="fapp" hidden><label>App website URL</label><input class="in" id="appurl" type="url" placeholder="https://example.com" value="${esc(priv.url||priv.downloadUrl||p.downloadUrl||p.contentUrl||p.appUrl||"")}"><p class="hint">After unlocking, this website opens inside NexCart. Some external websites may block iframe embedding.</p></div>
 <div id="fcc"><label id="ccl">Credits to unlock (0 = free)</label><input class="in" id="cc" type="number" min="0" value="${p.creditCost||0}"></div>
 <p class="hint" id="th"></p>
 <div id="fs"><label id="fsl">Sub products (optional)</label><div id="sl"></div><button class="btn g sm" id="as" type="button" style="margin-top:8px">+ Add sub product</button></div>
 <details class="more" id="more" open><summary>More options</summary>
  <label>Category</label><select class="in" id="sc"></select><input class="in" id="scn" placeholder="New category name" style="margin-top:8px" hidden>
  <div id="fsc2" hidden><label>Sub category</label><select class="in" id="ssc"></select><input class="in" id="sscn" placeholder="New sub category name" style="margin-top:8px" hidden></div>
  <div id="fmi"><label>More images</label><div id="gl"></div><button class="btn g sm" id="ag" type="button" style="margin-top:8px">+ Add image</button></div>
  <label>Description</label><textarea class="in" id="ds" rows="3">${esc(p.description)}</textarea>
  <label><input type="checkbox" id="st" ${p.inStock===false?"":"checked"}> In stock</label></details>
 <div style="margin-top:14px"><button class="btn" id="sv" style="width:100%">Save</button></div>`,m=>{
  const g=i=>m.querySelector("#"+i),v=i=>g(i).value.trim();g("k").value=k;
  const allP=[...(S.allp||[]),...S.products];let curCat=p.subCategory||"",lastK="";
  let curSub=p.childCategory||"";
  const fillSubs=()=>{const kk=v("k"),c=g("sc").value,f=g("fsc2");f.hidden=!c;if(!c)return;const list=c==="__new"?[]:subsFor(kk,c,allP);if(curSub&&curSub!=="__new"&&!list.includes(curSub))list.push(curSub);
   g("ssc").innerHTML='<option value="">No sub category</option>'+list.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("")+'<option value="__new">＋ New sub category…</option>';g("ssc").value=curSub;g("sscn").hidden=curSub!=="__new"};
  const fillCats=()=>{const kk=v("k"),list=catsOf(kk,allP);if(curCat&&curCat!=="__new"&&!list.includes(curCat))list.push(curCat);
   g("sc").innerHTML='<option value="">No category</option>'+list.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("")+'<option value="__new">＋ New category…</option>';g("sc").value=curCat;g("scn").hidden=curCat!=="__new";fillSubs()};
  g("sc").onchange=()=>{curCat=g("sc").value;curSub="";g("scn").hidden=curCat!=="__new";if(curCat==="__new")g("scn").focus();fillSubs()};
  g("ssc").onchange=()=>{curSub=g("ssc").value;g("sscn").hidden=curSub!=="__new";if(curSub==="__new")g("sscn").focus()};
  const subVal=()=>g("sc").value?(g("ssc").value==="__new"?g("sscn").value.trim():g("ssc").value):"";
  const catVal=()=>g("sc").value==="__new"?g("scn").value.trim():g("sc").value;
  const curDt=()=>"file",coll=()=>false;
  const subRow=r=>`<div class="subrow" data-id="${esc(r.id||"")}" data-ca="${esc(r.createdAt||"")}"><div class="row2"><input class="in" data-f="t" placeholder="Sub product name" value="${esc(r.t)}"><input class="in" data-f="cc" type="number" min="0" placeholder="Unlock credits" value="${r.cc||""}"></div>
   <input class="in" data-f="ul" type="url" placeholder="Website / video / embed link (https://…)" value="${esc(r.ul)}"><input class="in" data-f="th" placeholder="Thumbnail image link (optional)" value="${esc(r.th)}"><button class="btn r sm" data-rms type="button">Remove</button></div>`;
  const subVis=()=>{g("sl").dataset.coll="1"};
  const wireSub=()=>{g("sl").querySelectorAll(".subrow").forEach(r=>{r.querySelector("[data-rms]").onclick=()=>{r.remove();view()}});subVis();view()};
  const subRows=()=>[...g("sl").querySelectorAll(".subrow")].map(r=>{const f=n=>r.querySelector("[data-f="+n+"]").value.trim();return{id:r.dataset.id,createdAt:+r.dataset.ca||0,t:f("t"),ty:"file",cc:f("cc"),th:f("th"),em:"",ul:f("ul"),pt:"",ds:""}}).filter(r=>r.t);
  g("sl").innerHTML=subs0.map(subRow).join("");
  g("as").onclick=()=>{g("sl").insertAdjacentHTML("beforeend",subRow({}));wireSub()};
  const phRow=u=>`<div class="phrow"><span class="mini" style="background-image:url('${esc(imgUrl(u))}')"></span><input class="in" placeholder="Image link" value="${esc(u)}" data-ph><button class="btn r sm" data-rm2 type="button">✕</button></div>`;
  const wireG=()=>g("gl").querySelectorAll(".phrow").forEach(r=>{const i=r.querySelector("input"),m=r.querySelector(".mini");r.querySelector("[data-rm2]").onclick=()=>r.remove();i.oninput=()=>m.style.backgroundImage=`url('${imgUrl(i.value)}')`});
  g("gl").innerHTML=(p.photos||[]).filter(x=>x&&x!==p.thumbnail).map(phRow).join("");wireG();
  g("ag").onclick=()=>{g("gl").insertAdjacentHTML("beforeend",phRow(""));wireG()};
  const HINT={physical:"Physical product: customers order on WhatsApp. Add the price and delivery cost.",service:"Service: customers unlock this service with credits. After unlocking, the order is sent on WhatsApp.",file:"Add one main link, or leave it empty and add multiple sub products below. Each sub product has its own link and unlock credits."};
  const view=()=>{const kk=v("k");if(lastK!==kk){lastK=kk;fillCats()}const dg=kk==="digital",isApp=kk==="apps";
   g("fp").hidden=kk==="digital"||isApp;g("fapp").hidden=!isApp;g("fdc").hidden=kk!=="physical";g("prl").textContent=kk==="service"?"Price in LKR (optional)":"Price (LKR)";g("ccl").textContent=kk==="service"?"Credits to unlock this service (required)":"Credits to unlock (0 = free)";g("fd").hidden=!dg;g("fll")&&(g("fll").textContent="Website / video / content link");g("fem")&&(g("fem").hidden=true);g("fpt")&&(g("fpt").hidden=true);g("fs").hidden=!dg;
   g("fcc").hidden=kk==="physical"||(dg&&g("sl").querySelectorAll(".subrow").length>0);g("fmi").hidden=false;
   g("th").textContent=isApp?"App website URL. Customers unlock it with credits and open it inside NexCart.":(HINT[dg?"file":kk]||"");g("fsl").textContent="Sub products (optional) · each has its own link and credits";g("as").textContent="+ Add sub product";
   subVis()};
  const pv=()=>{const u=v("ul"),e=embedInfo(u);g("pv").innerHTML=!u?'<p class="hint">Link preview will appear here when you add a supported URL.</p>':e?`<div class="preview-shell"><div class="preview-head"><span>${esc(e.label||"Link preview")}</span><span>Preview</span></div>${player(u,v("im"),"Preview")}</div>`:'<p class="hint">Enter a valid https:// link to preview it.</p>';wirePlayers(g("pv"))};
  ["k","pr","cc"].forEach(i=>{const h=()=>view();g(i).oninput=h;g(i).onchange=h});g("ul").oninput=pv;g("im").oninput=pv;wireSub();view();pv();
  g("sv").onclick=async()=>{
   const kd=v("k"),dt=kd==="digital"?"file":kd==="apps"?"app":"",ls=false,subD=kd==="digital"?subRows():[],cc=kd==="physical"||(kd==="digital"&&subD.length)?0:Math.max(0,parseInt(v("cc"),10)||0),price=kd==="physical"||kd==="service"?+v("pr")||0:0;
   if(!v("nm"))return toast("Name is required.");
   if(kd==="apps"&&!/^https:\/\//i.test(v("appurl")))return toast("Enter a valid App website URL starting with https://");
   if(kd==="service"&&!(cc>=1))return toast("Add the credits needed to unlock this service (1 or more).");
   if(kd==="digital"&&!v("ul")&&!subD.length)return toast("Add a main content link or at least one sub product.");
   if(kd==="digital"&&v("ul")&&!/^https:\/\//i.test(v("ul")))return toast("Enter a valid link starting with https://");
   if(kd==="digital"&&subD.some(q=>!/^https:\/\//i.test(q.ul)))return toast("Every sub product needs a valid https:// link.");
   const id=p.id||doc(collection(db,"nexcart_products")).id,now=Date.now(),imgsAll=[v("im"),...[...g("gl").querySelectorAll("[data-ph]")].map(i=>i.value.trim())].filter((x,i,a)=>x&&a.indexOf(x)===i);
   const SEC={},CKD={};
   const data={...p,id,name:v("nm"),dtype:dt,productType:kd,appProduct:kd==="apps",mainCategory:kd==="physical"?"physical":"digital",storeSection:kd==="physical"?"physical":kd==="apps"?"apps":kd==="service"?"digital":"digital",contentKind:kd==="apps"?"app":kd==="digital"?"product":"product",deliveryType:kd==="physical"?"physical":"online_access",subCategory:catVal(),childCategory:subVal(),price,deliveryCost:kd==="physical"?+v("dc")||0:0,creditCost:cc,thumbnail:imgsAll[0]||"",photos:imgsAll,embedUrl:"",buyEmbedUrl:"",description:v("ds"),inStock:g("st").checked,status:"live",createdAt:p.createdAt||now,updatedAt:now,
    accessMode:(kd==="digital"||kd==="apps")&&cc>=1?"credit":"free",buyMode:kd==="service"?"whatsapp":(kd==="digital"||kd==="apps")?"credit":"whatsapp",
    episodes:[],promptText:"",downloadUrl:kd==="apps"?(cc<1?normEmbed(v("appurl")):""):(kd==="digital"&&cc<1&&!subD.length?normEmbed(v("ul")):""),contentUrl:kd==="apps"?(cc<1?normEmbed(v("appurl")):""):(kd==="digital"&&cc<1&&!subD.length?normEmbed(v("ul")):"")};
   delete data.kind;delete data.storeId;delete data.allowReselling;delete data.resellerCommissionCredits;if(kd!=="digital"&&kd!=="apps")delete data.dtype;
   try{await setDoc(doc(db,"nexcart_products",id),data);
    const keep=new Set();
    for(let i=0;i<subD.length;i++){const q=subD[i],cid=q.id||doc(collection(db,"nexcart_products")).id,qc=Math.max(0,parseInt(q.cc,10)||0),ty=q.ty;keep.add(cid);
     await setDoc(doc(db,"nexcart_products",cid),{id:cid,name:q.t,dtype:"file",parentId:id,subOrder:i,mainCategory:"digital",storeSection:"digital",contentKind:"product",deliveryType:"online_access",subCategory:catVal(),childCategory:subVal(),price:0,deliveryCost:0,creditCost:qc,thumbnail:q.th,photos:q.th?[q.th]:[],embedUrl:"",buyEmbedUrl:"",description:"",inStock:true,status:"live",createdAt:q.createdAt||now+i,updatedAt:now,accessMode:qc>=1?"credit":"free",buyMode:"credit",episodes:[],downloadUrl:qc<1?normEmbed(q.ul):"",contentUrl:qc<1?normEmbed(q.ul):""});
     if(qc>=1)await setDoc(doc(db,"nexcart_product_private",cid),{id:cid,contentId:cid,contentType:"product",creditCost:qc,url:normEmbed(q.ul),downloadUrl:normEmbed(q.ul),contentUrl:normEmbed(q.ul),urls:{},updatedAt:now});
     else await deleteDoc(doc(db,"nexcart_product_private",cid)).catch(()=>{});
}
    for(const x of (S.allsub||[]).filter(x=>x.parentId===id&&!keep.has(x.id))){await deleteDoc(doc(db,"nexcart_products",x.id));await deleteDoc(doc(db,"nexcart_product_private",x.id)).catch(()=>{});}
    if((kd==="digital"||kd==="apps")&&cc>=1)await setDoc(doc(db,"nexcart_product_private",id),{id,contentId:id,contentType:"product",creditCost:cc,url:kd==="apps"?normEmbed(v("appurl")):normEmbed(v("ul")),downloadUrl:kd==="apps"?normEmbed(v("appurl")):normEmbed(v("ul")),contentUrl:kd==="apps"?normEmbed(v("appurl")):normEmbed(v("ul")),urls:{},updatedAt:now});
    else await deleteDoc(doc(db,"nexcart_product_private",id)).catch(()=>{});
    const cv=catVal();if(cv&&!(((S.settings.catOrder||{})[kd])||[]).includes(cv)){const bl=catsOf(kd,allP);await saveCatList(kd,bl.includes(cv)?bl:[...bl,cv])}
    const sb=subVal();if(cv&&sb&&!(((((S.settings.subCats||{})[kd])||[]).find(e=>e.c===cv)||{}).s||[]).includes(sb))await saveSubs(kd,cv,[...subsFor(kd,cv,allP).filter(x=>x!==sb),sb]);
    m.remove();await load();admin();toast("Saved")}catch(e){console.error(e);toast("Save failed: "+(e.code||e.message))}}})}


async function removeSamples(){const ps=(await getDocs(collection(db,"nexcart_products"))).docs.filter(d=>d.data().isSample),b=writeBatch(db);
 ps.forEach(d=>{b.delete(doc(db,"nexcart_products",d.id));b.delete(doc(db,"nexcart_product_private",d.id))});
 await b.commit()}

const genPw=()=>{const a="abcdefghjkmnpqrstuvwxyz23456789";return[...crypto.getRandomValues(new Uint8Array(8))].map(x=>a[x%a.length]).join("")};
async function makeUser(name,n,credits,pw){const email=n+"@nexcart.lk",sec=initializeApp(CFG,"sec"+Date.now()),sa=getAuth(sec),c=await createUserWithEmailAndPassword(sa,email,pw);await signOut(sa);
 const uid=c.user.uid,now=Date.now();
 await setDoc(doc(db,"nexcart_users",uid),{id:uid,authUid:uid,name,email,phone:n,avatar:"",banner:"",admin:false,role:"customer",access:{},credits:Math.max(0,+credits||0),active:true,createdAt:now,updatedAt:now});
 
 await deleteDoc(doc(db,"nexcart_signup_requests",n)).catch(()=>{});return uid}
const loginMsg=(name,n,pw)=>`Hi ${name}! Your ${SN()} account is ready ✅\n\nWhatsApp number: ${n.replace(/^94/,"0")}\nPassword: ${pw}\n\nLogin here: ${location.origin}/#account/in`;
const mkErr=e=>e.code==="auth/email-already-in-use"?"This number already has an account.":"Could not create: "+(e.code||e.message);
async function createAccount(r,btn){if(!r)return;const pw=genPw();if(btn)btn.disabled=true;
 try{await makeUser(r.name,r.whatsapp,0,pw);wa(r.whatsapp,loginMsg(r.name,r.whatsapp,pw));admin()}
 catch(e){console.error(e);if(btn)btn.disabled=false;toast(mkErr(e))}}
function addUserSheet(){sheet(`<h2>Add user</h2><label>Name</label><input class="in" id="an"><label>WhatsApp number</label><input class="in" id="ap" inputmode="tel" placeholder="07XXXXXXXX"><label>Starting credits (optional)</label><input class="in" id="ac" type="number" min="0" placeholder="0"><label>Password</label><input class="in" id="aw" value="${genPw()}"><p class="hint">A password is made for you. You can change it.</p><div style="margin-top:16px"><button class="btn" id="sv" type="button" style="width:100%">Create account</button></div>`,m=>{
  const v=i=>m.querySelector("#"+i).value.trim();
  m.querySelector("#sv").onclick=async e=>{const name=v("an"),n=digits(v("ap")),pw=v("aw");
   if(name.length<2)return toast("Enter the name.");if(n.length<11)return toast("Enter a valid WhatsApp number.");if(pw.length<6)return toast("Password needs 6 or more characters.");
   e.target.disabled=true;
   try{await makeUser(name,n,v("ac"),pw);m.remove();await admin();
    sheet(`<h2>Account created ✓</h2><div class="note"><b>${esc(name)}</b><br>${esc(n.replace(/^94/,"0"))} · password <b>${esc(pw)}</b></div><button class="btn wa" id="sw" type="button" style="width:100%;margin-top:12px">Send login on WhatsApp</button>`,d=>d.querySelector("#sw").onclick=()=>{wa(n,loginMsg(name,n,pw));d.remove()})}
   catch(er){console.error(er);e.target.disabled=false;toast(mkErr(er))}}})}
function creditsSheet(x){const bal=+x.credits||0;
 sheet(`<h2>Credits</h2><p style="color:var(--mu);margin-bottom:4px">${esc(x.name||x.email)} · now <b style="color:var(--ac2)">◆ ${bal}</b></p><label>Amount</label><input class="in" id="am" type="number" min="1" placeholder="e.g. 50"><div class="tabs" style="padding:8px 0 4px">${[10,25,50,100,500].map(n=>`<button class="chip" data-q="${n}" type="button">${n}</button>`).join("")}</div>
  <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="tell"> Tell the customer on WhatsApp</label>
  <div class="row" style="margin-top:14px;gap:8px"><button class="btn" id="add" type="button" style="flex:1">+ Add</button><button class="btn r" id="sub" type="button" style="flex:1">− Remove</button></div><button class="btn g sm" id="set" type="button" style="margin-top:10px">Set exact balance</button>`,m=>{
  const amt=()=>Math.floor(+m.querySelector("#am").value);
  m.querySelectorAll("[data-q]").forEach(b=>b.onclick=()=>m.querySelector("#am").value=b.dataset.q);
  const go=async(nb,txt)=>{if(!(nb>=0))return toast("Balance cannot be below 0.");
   try{await updateDoc(doc(db,"nexcart_users",x.id),{credits:nb,updatedAt:Date.now()});const tell=m.querySelector("#tell").checked;m.remove();toast("Credits updated");await admin();
    if(tell&&x.phone)wa(x.phone,`Hi ${x.name||""}! ${txt}\nYour balance: ◆ ${nb} credits.\n— ${SN()}`)}catch(e){console.error(e);toast("Failed: "+(e.code||e.message))}};
  m.querySelector("#add").onclick=()=>{const n=amt();if(!(n>0))return toast("Enter an amount.");go(bal+n,`◆ ${n} credits were added to your account.`)};
  m.querySelector("#sub").onclick=()=>{const n=amt();if(!(n>0))return toast("Enter an amount.");go(bal-n,`◆ ${n} credits were taken from your account.`)};
  m.querySelector("#set").onclick=()=>{const n=amt();if(!(n>=0)||m.querySelector("#am").value==="")return toast("Enter the new balance.");go(n,"Your credits were updated.")}})}
function manageUser(x,done){const me=S.user&&S.user.uid===x.id,blocked=x.active===false;
 sheet(`<h2>${esc(x.name||x.email)}</h2><p style="color:var(--mu);margin-bottom:6px">${esc(x.phone||x.email)} · ◆ ${x.credits||0}</p><label>Name</label><input class="in" id="pn" value="${esc(x.name)}">${profFields(x)}
  <div class="row" style="margin-top:14px;gap:8px;flex-wrap:wrap">${me?"":`<button class="btn g sm" id="bl" type="button">${blocked?"Unblock account":"Block account"}</button>`}</div>
  <div style="margin-top:16px"><button class="btn" id="sv" type="button" style="width:100%">Save</button></div>${me?"":`<button class="btn r sm" id="rm" type="button" style="margin-top:12px">Remove account</button>`}`,m=>{wireProf(m,x);
  const v=i=>m.querySelector("#"+i).value.trim(),fail=e=>{console.error(e);toast("Failed: "+(e.code||e.message))},fin=async t=>{m.remove();toast(t);await done()};
  m.querySelector("#sv").onclick=async()=>{if(v("pn").length<2)return toast("Name is required.");try{await updateDoc(doc(db,"nexcart_users",x.id),{name:v("pn"),avatar:imgUrl(v("av")),banner:imgUrl(v("bn")),updatedAt:Date.now()});await fin("Saved")}catch(e){fail(e)}};
  const bl=m.querySelector("#bl");if(bl)bl.onclick=async()=>{if(!blocked&&!confirm("Block this account? They are logged out and cannot spend credits."))return;try{await updateDoc(doc(db,"nexcart_users",x.id),{active:blocked,updatedAt:Date.now()});await fin(blocked?"Unblocked":"Blocked")}catch(e){fail(e)}};
  const rm=m.querySelector("#rm");if(rm)rm.onclick=async()=>{if(!confirm(`Remove ${x.name||"this user"} for good?\nTheir profile and credits are deleted. This cannot be undone.`))return;
   try{const un=digits(x.phone||(x.email||"").split("@")[0]);await deleteDoc(doc(db,"nexcart_users",x.id));await fin("Account removed")}catch(e){fail(e)}}})}
/* ---------- router ---------- */
async function route(){nav();const parts=(location.hash||"#physical").slice(1).split("/"),h=parts[0];window.scrollTo(0,0);app.classList.add("pg");clearTimeout(route.t);route.t=setTimeout(()=>app.classList.remove("pg"),450);if(route.prev!==h)S.liked=false;route.prev=h;
 if(h==="ref"){location.replace("#digital");return}
 if(h==="p"){const p=S.products.find(x=>x.id===parts[1]);if(p){S.open=p.id;location.replace("#"+kind(p))}else location.replace("#physical");return}
 if(h==="account")return account();if(h==="admin")return admin();
 if(!["physical","digital","service","apps"].includes(h))return location.hash="#physical";
 if(route.last!==h){S.cat="All";S.sub="All";S.dt="All";S.q=""}route.last=h;listing(h);
 if(S.open){const id=S.open;S.open=null;detail(id)}}
window.addEventListener("hashchange",route);
onAuthStateChanged(auth,async u=>{S.user=u;S.profile=null;
 if(u){try{const d=await getDoc(doc(db,"nexcart_users",u.uid));S.profile=d.exists()?d.data():null}catch(e){console.error(e)}
  if(S.profile&&S.profile.active===false&&!S.profile.admin&&S.profile.role!=="admin"){toast("This account is blocked. Contact us on WhatsApp.");S.user=null;S.profile=null;signOut(auth)}}
 await loadUser(u);if(S.ready)route()});
const t0=Date.now();
load().then(async()=>{await new Promise(r=>{const w=()=>auth.authStateReady?auth.authStateReady().then(r):r();w()});S.ready=true;await route();
 setTimeout(()=>{document.body.classList.add("enter");$("#loader").classList.add("go")},Math.max(0,2200-(Date.now()-t0)))});
if("serviceWorker"in navigator)navigator.serviceWorker.getRegistrations().then(r=>r.forEach(x=>x.unregister()));
