/* The Meydan Suites · check-in portal · shared engine for every property.
   Each property page loads its own property.js first (CONFIG, its forms, buildForms, FORM_LABELS), then this file. */
const ID_TYPES = ["Passport","Driver's License","UMID","PhilSys National ID","PRC ID","Postal ID","Voter's ID","SSS ID","Senior Citizen ID","Student ID","Other"];

/* ---------- helpers ---------- */
const $ = id => document.getElementById(id);
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const parseD = v => { if(!v) return null; const [y,m,d]=v.split("-").map(Number); return new Date(Date.UTC(y,m-1,d)); };
const fmtD = v => { const d=parseD(v); return d ? `${MON[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : ""; };
const fmtShort = v => { const d=parseD(v); return d ? `${String(d.getUTCMonth()+1).padStart(2,"0")}/${String(d.getUTCDate()).padStart(2,"0")}/${String(d.getUTCFullYear()).slice(-2)}` : ""; };
const todayISO = () => { const t=new Date(); return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,"0")}-${String(t.getDate()).padStart(2,"0")}`; };
const radio = n => (document.querySelector(`input[name="${n}"]:checked`)||{}).value;
const val = id => ($(id)?.value || "").trim();
const emailOK = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
const phoneOK = s => s.replace(/[^\d]/g,"").length >= 10;
const safe = t => String(t).normalize("NFC").replace(/[^\x20-\x7E\xA0-\xFF–—‘’“”·•…]/g,"?");
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

function stayName(){
  const a=parseD(val("arrival_date")), d=parseD(val("departure_date"));
  if(!a) return "Guest";
  const M=x=>MON[x.getUTCMonth()], D=x=>x.getUTCDate(), Y=x=>x.getUTCFullYear();
  if(!d || d<=a) return `Guest - ${M(a)} ${D(a)}, ${Y(a)}`;
  if(Y(a)!==Y(d)) return `Guest - ${M(a)} ${D(a)}, ${Y(a)} - ${M(d)} ${D(d)}, ${Y(d)}`;
  if(a.getUTCMonth()!==d.getUTCMonth()) return `Guest - ${M(a)} ${D(a)} - ${M(d)} ${D(d)}, ${Y(a)}`;
  return `Guest - ${M(a)} ${D(a)} - ${D(d)}, ${Y(a)}`;
}

/* ---------- uploads: images are shrunk before sending ---------- */
const FILES = {}; // key -> {name, type, data(base64), preview}
async function readFile(file){
  if(file.type === "application/pdf"){
    if(file.size > 8*1024*1024) throw new Error("That PDF is over 8 MB. Please upload a photo instead.");
    const buf = await file.arrayBuffer();
    return {name:file.name, type:file.type, bytes:new Uint8Array(buf)};
  }
  const img = await new Promise((res,rej)=>{ const i=new Image(); i.onload=()=>res(i); i.onerror=()=>rej(new Error("We couldn't read that image. Please try a JPG or PNG.")); i.src=URL.createObjectURL(file); });
  const MAX=1600, s=Math.min(1, MAX/Math.max(img.naturalWidth,img.naturalHeight));
  const c=document.createElement("canvas"); c.width=Math.round(img.naturalWidth*s); c.height=Math.round(img.naturalHeight*s);
  c.getContext("2d").drawImage(img,0,0,c.width,c.height);
  const blob = await new Promise(r=>c.toBlob(r,"image/jpeg",0.82));
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return {name:file.name.replace(/\.[^.]+$/,"")+".jpg", type:"image/jpeg", bytes, preview:c.toDataURL("image/jpeg",0.5)};
}
function wireUpload(box){
  const key=box.dataset.for, input=box.querySelector("input"), btn=box.querySelector("button"), label=box.querySelector(".fname");
  btn.onclick=()=>input.click();
  input.onchange=async()=>{
    const f=input.files[0]; if(!f) return;
    label.textContent="Preparing…";
    try{
      const r=await readFile(f); FILES[key]=r;
      box.classList.add("done"); label.textContent="✓ "+f.name;
      box.querySelector("img")?.remove();
      if(r.preview){ const im=document.createElement("img"); im.src=r.preview; box.insertBefore(im,label); }
    }catch(e){ delete FILES[key]; box.classList.remove("done"); label.textContent=e.message; }
  };
}

/* ---------- other guests (built from the adult/child count) ---------- */
function idOptions(sel){ sel.innerHTML = ID_TYPES.map(t=>`<option>${t}</option>`).join(""); }
function counts(){
  return { a:Math.min(CONFIG.MAX_GUESTS,Math.max(1,+$("adults").value||1)), c:Math.max(0,+$("children").value||0), inf:Math.min(1,Math.max(0,+$("infants").value||0)) };
}
const KIND_LABEL={adult:"Adult",child:"Child",infant:"Small child (under 3 ft)"};
function renderOthers(){
  const {a,c,inf}=counts();
  const kinds=[]; for(let i=1;i<a;i++) kinds.push("adult");
  for(let i=0;i<Math.min(c,CONFIG.MAX_GUESTS-a);i++) kinds.push("child");
  if(inf) kinds.push("infant");
  const box=$("others"); const keep={};
  box.querySelectorAll("input").forEach(el=>{ if(el.type!=="file") keep[el.id]=el.value; });
  let html="";
  kinds.forEach((kind,k)=>{ const i=k+1;
    html += `<div class="guest" data-i="${i}" data-kind="${kind}">
      <h3>Guest ${i+1} <span class="pill">${KIND_LABEL[kind]}</span></h3>
      <label for="g${i}_name">Full name${kind==="adult"?' <span class="opt">(as shown on ID)</span>':""}</label><input type="text" id="g${i}_name">
      ${kind==="infant"?"":`<div class="row"><div><label for="g${i}_email">Email${kind==="child"?' <span class="opt">(optional)</span>':""}</label><input type="email" id="g${i}_email"></div>
      <div><label for="g${i}_mobile">Mobile number${kind==="child"?' <span class="opt">(optional)</span>':""}</label><input type="tel" id="g${i}_mobile"></div></div>`}
      ${kind!=="adult"?"":`<label>Photo of ID</label>
      <div class="upload" data-for="g${i}_id"><input type="file" id="g${i}_id" accept="image/*,application/pdf"><button type="button" class="btn">Upload</button><span class="fname">${FILES["g"+i+"_id"]?"✓ uploaded":"No file yet"}</span></div>`}
    </div>`;
  });
  Object.keys(FILES).forEach(k=>{ const m=k.match(/^g(\d+)_id$/); if(m && +m[1]>0 && kinds[+m[1]-1]!=="adult") delete FILES[k]; });
  box.innerHTML=html;
  Object.entries(keep).forEach(([k,v])=>{ if($(k)) $(k).value=v; });
  box.querySelectorAll(".upload").forEach(b=>{ wireUpload(b); if(FILES[b.dataset.for]) b.classList.add("done"); });
  $("othersCard").classList.toggle("hidden", kinds.length===0);
}
function guests(){
  const list=[{name:val("g0_name"), idtype:val("g0_idtype"), email:val("email"), mobile:val("mobile"), kind:"adult", child:false}];
  document.querySelectorAll("#others .guest").forEach(g=>{
    const i=g.dataset.i, kind=g.dataset.kind;
    list.push({name:val(`g${i}_name`), email:val(`g${i}_email`), mobile:val(`g${i}_mobile`), kind, child:kind!=="adult", i:+i});
  });
  return list;
}

/* ---------- steps ---------- */
const steps=[...document.querySelectorAll(".step")];
let cur=0;
function show(n){
  steps.forEach((s,i)=>s.classList.toggle("hidden",i!==n)); cur=n;
  $("progress").innerHTML = steps.slice(0,-1).map((_,i)=>`<i class="${i<=n?"on":""}"></i>`).join("");
  $("stepname").textContent = n===0||n===steps.length-1 ? "" : `Step ${n} of ${steps.length-2} · ${steps[n].dataset.name}`;
  if(n===5){ buildSummary(); setTimeout(sizeSig,0); }
  window.scrollTo({top:0,behavior:"smooth"});
}
const fail=(id,msg)=>{ $(id).textContent=msg; return false; };
const VALIDATE = {
  1(){ $("err1").textContent="";
    const a=parseD(val("arrival_date")), d=parseD(val("departure_date"));
    if(!a||!d) return fail("err1","Please choose your check-in and check-out dates.");
    if(a<parseD(todayISO())) return fail("err1","Check-in can't be in the past. Please pick today or a later date.");
    if(d<=a) return fail("err1","Check-out needs to be after check-in.");
    return true; },
  2(){ $("err2").textContent=""; $("errCount").textContent="";
    const a=+$("adults").value||0, c=+$("children").value||0, inf=+$("infants").value||0;
    if(a<1) return fail("errCount","At least one adult is needed.");
    if(a>CONFIG.MAX_GUESTS) return fail("errCount",`The ${CONFIG.UNIT_KIND} fits up to ${CONFIG.MAX_GUESTS} adults.`);
    if(a+c>CONFIG.MAX_GUESTS) return fail("errCount",`The ${CONFIG.UNIT_KIND} fits up to ${CONFIG.MAX_GUESTS} adults and children in total, plus 1 small child under 3 ft.`);
    if(inf>1) return fail("errCount","Only 1 small child under 3 ft can join as a 5th guest.");
    if(!val("g0_name")) return fail("err2","Please enter the primary guest's full name.");
    if(!emailOK(val("email"))) return fail("err2","Please enter a valid email. This is where we'll send your approved form.");
    if(!phoneOK(val("mobile"))) return fail("err2","Please enter a valid mobile number.");
    if($("nationality").value==="other" && !val("nationality_other")) return fail("err2","Please enter your nationality.");
    if(!FILES.g0_id) return fail("err2","Please upload a photo of the primary guest's ID.");
    for(const g of guests().slice(1)){
      if(!g.name) return fail("err2",`Please enter the name of guest ${g.i+1}.`);
      if(g.kind==="child"){
        if(g.email && !emailOK(g.email)) return fail("err2",`The email for ${g.name} doesn't look right. Fix it or leave it empty.`);
        if(g.mobile && !phoneOK(g.mobile)) return fail("err2",`The mobile number for ${g.name} doesn't look right. Fix it or leave it empty.`);
      }
      if(g.child) continue;
      if(!emailOK(g.email)) return fail("err2",`Please enter a valid email for ${g.name}.`);
      if(!phoneOK(g.mobile)) return fail("err2",`Please enter a valid mobile number for ${g.name}.`);
      if(!FILES[`g${g.i}_id`]) return fail("err2",`Please upload an ID for ${g.name}.`);
    }
    return true; },
  3(){ $("err3").textContent="";
    if(radio("haspet")!=="yes") return true;
    for(const [id,lbl] of [["pet_name","your pet's name"],["pet_age","your pet's age"],["pet_breed","your pet's breed"],["pet_vax","the date of last vaccination"]])
      if(!val(id)) return fail("err3",`Please enter ${lbl}.`);
    if(radio("pet_type")==="OTHERS" && !val("pet_type_other")) return fail("err3","Please tell us what kind of pet it is.");
    if(!FILES.pet_photo) return fail("err3","Please upload a photo of your pet.");
    if(!FILES.pet_card) return fail("err3","Please upload your pet's vaccination card.");
    return true; },
  4(){ $("err4").textContent="";
    if(radio("hascar")!=="yes") return true;
    for(const [id,lbl] of [["car_brand","the car brand"],["car_model","the model"],["car_colour","the colour"],["car_plate","the plate number"]])
      if(!val(id)) return fail("err4",`Please enter ${lbl}.`);
    if(radio("parking")==="inside"){
      if(!val("park_name")) return fail("err4","Please enter the driver's name.");
      if(!phoneOK(val("park_mobile"))) return fail("err4","Please enter the driver's mobile number.");
    }
    return true; }
};
document.querySelectorAll("[data-next]").forEach(b=>b.onclick=()=>{ if(!VALIDATE[cur] || VALIDATE[cur]()) show(cur+1); });
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show(cur-1));

/* ---------- live behaviour ---------- */
$("maxG").textContent=CONFIG.MAX_GUESTS;
idOptions($("g0_idtype"));
document.querySelectorAll(".upload").forEach(wireUpload);
const isoPlus=(iso,n)=>{ const d=parseD(iso); d.setUTCDate(d.getUTCDate()+n); return d.toISOString().slice(0,10); };
$("arrival_date").min = todayISO();
$("departure_date").min = isoPlus(todayISO(),1);
function onDates(){
  $("err1").textContent="";
  if(val("arrival_date") && val("arrival_date")<todayISO()) $("arrival_date").value=todayISO();   // typed a past date
  if(val("arrival_date")){
    $("departure_date").min = isoPlus(val("arrival_date"),1);
    if(val("departure_date") && val("departure_date")<=val("arrival_date")) $("departure_date").value=isoPlus(val("arrival_date"),1);
  }
  const a=parseD(val("arrival_date")), d=parseD(val("departure_date"));
  $("nights").value = a&&d&&d>a ? Math.round((d-a)/86400000) : "";
  if(a){ const days=(a-parseD(todayISO()))/86400000;
    $("lateNote").classList.toggle("hidden", days >= CONFIG.MIN_NOTICE_DAYS); }
}
["arrival_date","departure_date"].forEach(i=>$(i).addEventListener("change",onDates));
/* Guest-count rules: up to 4 adults + children; 1 small child (under 3 ft) as a 5th guest, but not with 4 adults.
   1 adult → 0–3 children · 2 → 0–2 · 3 → 0–1 · 4 → no children, no small child */
function syncCounts(){
  const a=+$("adults").value||1, cMax=CONFIG.MAX_GUESTS-a, iMax=a>=CONFIG.MAX_GUESTS?0:1;
  const fill=(sel,max)=>{ const keep=Math.min(+sel.value||0,max);
    sel.innerHTML=Array.from({length:max+1},(_,n)=>`<option${n===keep?" selected":""}>${n}</option>`).join("");
    sel.disabled=max===0; sel.closest("div").classList.toggle("off",max===0); };
  fill($("children"),cMax); fill($("infants"),iMax);
  $("errCount").textContent="";
  renderOthers();
}
["adults","children","infants"].forEach(i=>$(i).addEventListener("change",syncCounts));
syncCounts();
/* Arrival time: 30-minute steps, scrolls on phones */
$("eta").innerHTML=`<option value="">Not sure yet</option>`+Array.from({length:48},(_,k)=>{
  const h=Math.floor(k/2), m=k%2?"30":"00", t=`${h%12||12}:${m} ${h<12?"AM":"PM"}`;
  return `<option>${t}</option>`; }).join("");
$("nationality").onchange=()=>$("nationality_other").classList.toggle("hidden",$("nationality").value!=="other");
document.querySelectorAll('input[name="haspet"]').forEach(r=>r.onchange=()=>$("petCard").classList.toggle("hidden",radio("haspet")!=="yes"));
document.querySelectorAll('input[name="pet_type"]').forEach(r=>r.onchange=()=>$("pet_type_other").classList.toggle("hidden",radio("pet_type")!=="OTHERS"));
document.querySelectorAll('input[name="hascar"]').forEach(r=>r.onchange=()=>$("carBlock").classList.toggle("hidden",radio("hascar")!=="yes"));
document.querySelectorAll('input[name="parking"]').forEach(r=>r.onchange=()=>{
  const inside=radio("parking")==="inside"; $("insideBlock").classList.toggle("hidden",!inside);
  if(inside){ if(!val("park_name")) $("park_name").value=val("g0_name"); if(!val("park_mobile")) $("park_mobile").value=val("mobile"); }
});
renderOthers();

/* ---------- personal link from Smoobu: ?b=<booking id>&a=<check-in>&d=<check-out>&ch=<channel> ---------- */
let BOOKING_ID="";
(function prefill(){
  const q=new URLSearchParams(location.search);
  // accepts 2026-12-12 and Smoobu's 12.12.26 / 12.12.2026 / 12/12/2026
  const toIso=v=>{ v=(v||"").trim(); let m=v.match(/^(\d{4})-(\d{2})-(\d{2})$/); if(m) return v;
    m=v.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{2}|\d{4})$/); if(!m) return "";   // Smoobu sends 29.11.26
    const y=m[3].length===2?"20"+m[3]:m[3]; return `${y}-${m[2].padStart(2,"0")}-${m[1].padStart(2,"0")}`; };
  if(/^\d{1,12}$/.test(q.get("b")||"")) BOOKING_ID=q.get("b");
  if(toIso(q.get("a"))) $("arrival_date").value=toIso(q.get("a"));
  if(toIso(q.get("d"))) $("departure_date").value=toIso(q.get("d"));
  const ch=(q.get("ch")||"").toLowerCase();
  const pick=/airbnb/.test(ch)?"Airbnb":/booking/.test(ch)?"Booking.com":ch?"Direct":"";
  if(pick) document.querySelector(`input[name="channel"][value="${pick}"]`).checked=true;
  onDates();
})();

/* ---------- signature pad ---------- */
const sig=$("sig"), sctx=sig.getContext("2d"); let drawing=false, signed=false;
function sizeSig(){ const r=sig.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  if(sig.width===Math.round(r.width*dpr)) return;
  sig.width=r.width*dpr; sig.height=r.height*dpr; sctx.scale(dpr,dpr); sctx.lineWidth=2.2; sctx.lineCap="round"; sctx.lineJoin="round"; sctx.strokeStyle="#1c1c1c"; signed=false; }
const pos=e=>{ const r=sig.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; };
sig.addEventListener("pointerdown",e=>{ drawing=true; sig.setPointerCapture(e.pointerId); sctx.beginPath(); sctx.moveTo(...pos(e)); });
sig.addEventListener("pointermove",e=>{ if(!drawing) return; sctx.lineTo(...pos(e)); sctx.stroke(); signed=true; });
["pointerup","pointercancel"].forEach(t=>sig.addEventListener(t,()=>drawing=false));
$("sigClear").onclick=()=>{ sctx.clearRect(0,0,sig.width,sig.height); signed=false; };
function sigPng(){ // trim to the drawn area
  const w=sig.width,h=sig.height,d=sctx.getImageData(0,0,w,h).data; let x0=w,y0=h,x1=0,y1=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) if(d[(y*w+x)*4+3]>0){ if(x<x0)x0=x; if(y<y0)y0=y; if(x>x1)x1=x; if(y>y1)y1=y; }
  if(x1<=x0) return null;
  const c=document.createElement("canvas"); c.width=x1-x0+8; c.height=y1-y0+8;
  c.getContext("2d").drawImage(sig,x0-4,y0-4,c.width,c.height,0,0,c.width,c.height);
  return {url:c.toDataURL("image/png"), w:c.width, h:c.height};
}

/* ---------- summary ---------- */
function data(){
  const g=guests();
  return {
    channel:radio("channel"), booking_ref:val("booking_ref"), booking_id:BOOKING_ID,
    arrival:val("arrival_date"), departure:val("departure_date"), nights:val("nights"), eta:val("eta"),
    adults:counts().a, children:Math.min(counts().c,CONFIG.MAX_GUESTS-counts().a), infants:counts().inf, guests:g,
    primary:g[0].name, email:val("email"), mobile:val("mobile"),
    nationality: $("nationality").value==="other" ? val("nationality_other") : "Filipino",
    address:val("address"),
    marketing_opt_in: !!($("optOffers") && $("optOffers").checked),
    pet: radio("haspet")==="yes" ? {name:val("pet_name"), type:radio("pet_type"), other:val("pet_type_other"), age:val("pet_age"), breed:val("pet_breed"), vax:val("pet_vax")} : null,
    car: radio("hascar")==="yes" ? {brand:val("car_brand"), model:val("car_model"), colour:val("car_colour"), plate:val("car_plate").toUpperCase(),
      parking:radio("parking"), driver:val("park_name"), driver_mobile:val("park_mobile")} : null
  };
}
function buildSummary(){
  const D=data(); const rows=[
    ["Booked on", D.channel + (D.booking_ref?` · ${D.booking_ref}`:"")],
    ["Stay", `${fmtD(D.arrival)} → ${fmtD(D.departure)} (${D.nights} night${D.nights=="1"?"":"s"})`],
    ["Guests", D.guests.map(g=>g.name+(g.kind!=="adult"?` (${KIND_LABEL[g.kind].toLowerCase()})`:"")).join(", ")],
    ["Contact", `${D.email} · ${D.mobile}`],
    ["Pet", D.pet ? `${D.pet.name}, ${D.pet.type==="OTHERS"?D.pet.other:D.pet.type.toLowerCase()} (${D.pet.breed})` : "None"],
    ["Car", D.car ? `${D.car.brand} ${D.car.model}, ${D.car.colour} · ${D.car.plate}` : "None"],
    ["Parking", D.car ? (D.car.parking==="inside"?"Private slot inside (we'll confirm)":"Outside paid parking") : "—"]
  ];
  $("summary").innerHTML = rows.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join("");
  $("agreePetWrap").classList.toggle("hidden",!D.pet);
  $("sigPet").textContent = D.pet ? " and pet registration form" : "";
}

/* ---------- PDF generation ---------- */
const fetchBytes = async p => new Uint8Array(await (await fetch(p)).arrayBuffer());

/* ---------- submit ---------- */
const b64 = bytes => { let s=""; const CH=0x8000; for(let i=0;i<bytes.length;i+=CH) s+=String.fromCharCode.apply(null,bytes.subarray(i,i+CH)); return btoa(s); };
$("submit").onclick = async ()=>{
  const err=$("err5"); err.textContent="";
  const D=data();
  if(!signed) return fail("err5","Please sign in the box above.");
  if(!$("agreeRules").checked || !$("agreePrivacy").checked || (D.pet && !$("agreePet").checked)) return fail("err5","Please tick the boxes above to continue.");
  const btn=$("submit"); btn.disabled=true; btn.textContent="Preparing your forms…";
  try{
    const sigImg=sigPng(), base=stayName().replace(/[<>:"\/\\|?*]/g,"");
    const out=await buildForms(D,sigImg,base);   // the property's own forms (property.js)
    const uploads=Object.entries(FILES).map(([k,f])=>{
      let label=k; const m=k.match(/^g(\d+)_id$/);
      if(m){ const g=D.guests[+m[1]]; label=`ID - ${g?g.name:"Guest "+(+m[1]+1)}`; }
      if(k==="pet_photo") label=`Pet Photo - ${D.pet?.name||""}`; if(k==="pet_card") label=`Pet Vaccination Card - ${D.pet?.name||""}`;
      return {name:`${label}${f.type==="application/pdf"?".pdf":".jpg"}`, type:f.type, bytes:f.bytes, kind:"Upload"};
    });
    if(CONFIG.BACKEND_URL){
      btn.textContent="Sending…";
      const payload={submitted_at:new Date().toISOString(), property:CONFIG.PROPERTY_CODE, folder:base, data:D,
        files:[...out,...uploads].map(f=>({name:f.name, type:f.type, kind:f.kind, data:b64(f.bytes)}))};
      const r=await fetch(CONFIG.BACKEND_URL,{method:"POST",body:JSON.stringify(payload)}); // text/plain: no CORS preflight
      const j=await r.json().catch(()=>({ok:false,error:"Unexpected reply"}));
      if(!j.ok) throw new Error(j.error||"Upload failed");
    }
    $("doneEmail").textContent=D.email;
    $("doneName").textContent=D.primary.split(" ")[0];
    $("contactLine").textContent=CONFIG.CONTACT_PHONE?` at ${CONFIG.CONTACT_PHONE} or through your booking chat`:" through your booking chat";
    const dl=(f,label)=>{ const url=URL.createObjectURL(new Blob([f.bytes],{type:f.type})); return `<a href="${url}" download="${esc(f.name)}"><span>${esc(label)}<small>${esc(f.name)}</small></span></a>`; };
    // the guest gets their own forms; the parking request is for us
    const links=out.filter(f=>f.kind!=="Parking Request").map(f=>dl(f, FORM_LABELS[f.kind]||f.kind));
    if(!CONFIG.BACKEND_URL){
      $("doneMsg").innerHTML="<b>Test mode:</b> nothing was sent because no backend is connected yet. Every generated file is listed above.";
      links.push(...out.filter(f=>f.kind==="Parking Request").map(f=>dl(f,"Parking Request (host copy)")), ...uploads.map(f=>dl(f,"Upload")));
    }
    $("files").innerHTML = links.join("");
    show(6);
  }catch(e){ err.textContent="Something went wrong: "+e.message+". Please try again, or message us."; }
  finally{ btn.disabled=false; btn.textContent="Submit"; }
};

show(0);
