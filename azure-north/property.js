/* AZN · Azure North, Monaco 1405 · check-in portal settings + this building's own forms.
   The shared journey is in ../shared/portal.js. */
const CONFIG = {
  PROPERTY_CODE: "AZN",          // must match SETTINGS.CODE in the AZN backend
  UNIT_KIND: "studio",
  // Paste the Google Apps Script web-app URL here once it's deployed (see backend/SETUP.md).
  // While it's empty, the page runs in TEST MODE and downloads the files instead of sending them.
  BACKEND_URL: "https://script.google.com/macros/s/AKfycbwuzRPK-5KzWrgCme3d4PQFASq_H8zRC5Bm-2awT08DfKSTy_UutJUy9_OQ8Gaytcz4AA/exec",
  OWNER_NAME: "Bryan Adams Clemente",
  TOWER: "Monaco",
  UNIT_NO: "1405",
  TOWER_UNIT: "Monaco, 1405",
  CARPARK_SLOT: "",
  LISTING_TYPE: "STL",          // "STL" or "NON-STL"
  UNIT_TYPE: "studio",          // studio | 1br | 2br
  MAX_GUESTS: 4,
  CHECKIN_TIME: "2:00 PM",
  CHECKOUT_TIME: "12:00 NN",
  WAVE_PM: ["2", "12"],          // wave pool PM shift for arrival / departure rows
  MIN_NOTICE_DAYS: 3,
  CONTACT_PHONE: ""             // e.g. "+63 917 123 4567": shown on the thank-you page as "call or message us"
};
// Azure North Guest Advise Form. Coordinates from the original GAF filler (x, y measured from top).
const GAF = {
  PAGE_H:1008,
  FIELDS:{ owner_name:[182,288], tower_unit_no:[360,288], carpark_slot:[463,288],
    onsite_contact:[218,306], onsite_contact_no:[398,306],
    arrival_date:[146,371], departure_date:[284,371], nights:[450,371],
    arrival_time:[146,389], departure_time:[286,389], primary_guest:[198,407],
    nationality:[403,407], id_details:[182,425], address:[134,443], car:[168,460], plate:[401,460],
    contact_number:[160,478], email:[352,478], adults:[188,496], children:[261,496], remarks:[148,762] },
  MAXW:{ owner_name:115,tower_unit_no:38,carpark_slot:50,onsite_contact:128,onsite_contact_no:112,nights:60,
    nationality:110,id_details:380,address:380,car:185,plate:130,contact_number:130,email:160,remarks:360 },
  GUEST_X:199, ID_X:405, GUEST_Y:[514,532,550,568,586,604,622],
  CHECK:{"STL":[229,329],"NON-STL":[344,329],studio:[177,630],"1br":[309,630],"2br":[424,630]},
  WAVE_Y:[678.5,696.5,714.5,732.5]
};
async function buildGAF(D, sigImg){
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.load(await fetchBytes("assets/gaf-template.pdf"));
  const page = doc.getPage(0), H=GAF.PAGE_H;
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const put=(t,x,yTop,maxW)=>{ if(!t) return; t=safe(t); let s=8.5; while(maxW && s>5 && font.widthOfTextAtSize(t,s)>maxW) s-=.25; page.drawText(t,{x,y:H-yTop,size:s,font,color:rgb(0,0,0)}); };
  const p=D.guests[0];
  const v = {
    owner_name:CONFIG.OWNER_NAME, tower_unit_no:CONFIG.TOWER_UNIT, carpark_slot:CONFIG.CARPARK_SLOT,
    onsite_contact:D.primary, onsite_contact_no:D.mobile,
    arrival_date:fmtD(D.arrival), departure_date:fmtD(D.departure), nights:D.nights,
    arrival_time:CONFIG.CHECKIN_TIME, departure_time:CONFIG.CHECKOUT_TIME,
    primary_guest:D.primary, nationality:D.nationality, id_details:p.idtype?`${p.idtype} (copy attached)`:"",
    address:D.address, car: D.car?`${D.car.brand} ${D.car.model}, ${D.car.colour}`:"", plate: D.car?D.car.plate:"",
    contact_number:D.mobile, email:D.email, adults:String(D.adults), children:(D.children+D.infants)?String(D.children+D.infants):"",
    remarks:[D.infants?"Includes 1 small child under 3 ft":"", D.pet?`With 1 pet (${D.pet.type==="OTHERS"?D.pet.other:D.pet.type.toLowerCase()}: ${D.pet.name})`:"", D.car&&D.car.parking==="inside"?"Private parking slot requested":""].filter(Boolean).join(" · ")
  };
  for(const k in GAF.FIELDS) put(v[k], GAF.FIELDS[k][0], GAF.FIELDS[k][1], GAF.MAXW[k]);
  D.guests.slice(1,8).forEach((g,i)=>{ put(g.name, GAF.GUEST_X, GAF.GUEST_Y[i], 190);
    put(g.kind==="infant"?"Small child":g.child?"Minor":"ID attached", GAF.ID_X, GAF.GUEST_Y[i], 106); });
  const mark=k=>{ const c=GAF.CHECK[k]; if(c) page.drawText("X",{x:c[0]-bold.widthOfTextAtSize("X",10)/2,y:H-c[1]-3.5,size:10,font:bold}); };
  mark(CONFIG.LISTING_TYPE); mark(CONFIG.UNIT_TYPE);
  const pax=String(D.adults+D.children+D.infants);
  [fmtShort(D.arrival),fmtShort(D.departure)].forEach((t,i)=>{
    page.drawText(t,{x:195-font.widthOfTextAtSize(t,8.5)/2,y:H-GAF.WAVE_Y[i]-3,size:8.5,font});
    const pm=CONFIG.WAVE_PM[i]; if(pm) page.drawText(pm,{x:284.5-font.widthOfTextAtSize(pm,8.5)/2,y:H-GAF.WAVE_Y[i]-3,size:8.5,font});
    page.drawText(pax,{x:348-font.widthOfTextAtSize(pax,8.5)/2,y:H-GAF.WAVE_Y[i]-3,size:8.5,font});
  });
  // primary guest signature (bottom line). The owner signature is added by the host, never here.
  const line=safe(`${D.primary} / ${fmtD(todayISO())}`);
  page.drawText(line,{x:292-font.widthOfTextAtSize(line,8.5)/2,y:H-933,size:8.5,font});
  if(sigImg){ const png=await doc.embedPng(sigImg.url); const h=20, w=Math.min(80,h*sigImg.w/sigImg.h); page.drawImage(png,{x:192,y:H-936,width:w,height:h}); }
  return doc.save();
}

// Century Properties / Azure North Pet Registration Form (letter size, y from top).
async function buildPet(D, sigImg){
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc = await PDFDocument.load(await fetchBytes("assets/pet-form-template.pdf"));
  const page = doc.getPage(0), H=792;
  const font = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const put=(t,x,yTop,maxW,size=9)=>{ if(!t) return; t=safe(t); let s=size; while(maxW && s>5 && font.widthOfTextAtSize(t,s)>maxW) s-=.25; page.drawText(t,{x,y:H-yTop,size:s,font,color:rgb(0,0,0)}); };
  const X=(x,yTop)=>page.drawText("X",{x:x-bold.widthOfTextAtSize("X",9)/2,y:H-yTop-3.2,size:9,font:bold});
  const P=D.pet;
  put(D.primary,152,194,130); put(fmtD(todayISO()),420,194,130);
  put(CONFIG.UNIT_NO,152,221,130); put(CONFIG.TOWER,152,248.5,130);
  put("Azure North",455,308,72,8.5); put("Condominium Corporation",50,321,220,8.5);
  const pn=D.primary; put(pn,486-font.widthOfTextAtSize(safe(pn),8.5)/2,337,140,8.5);
  if(sigImg){ const png=await doc.embedPng(sigImg.url); const h=24,w=Math.min(110,h*sigImg.w/sigImg.h); page.drawImage(png,{x:486-w/2,y:H-334,width:w,height:h}); }
  put(P.name,152,391,130); put(P.age,420,391,130); put(P.breed,420,419.5,130);
  X(174, P.type==="DOG"?414:P.type==="CAT"?428:449);
  if(P.type==="OTHERS") put(P.other,194,459.5,90,8.5);
  put(fmtD(P.vax),152,496.5,130);
  put(`Guest of Unit ${CONFIG.UNIT_NO}, ${CONFIG.TOWER}`,314,579,240,8.5);
  put(`Stay: ${fmtD(D.arrival)} – ${fmtD(D.departure)}`,314,606.5,240,8.5);
  put("Pet photo and vaccination card attached",314,633.5,240,8.5);
  // page 2: pet photo + vaccination card
  const p2=doc.addPage([612,792]);
  p2.drawText("Pet Registration · Attachments",{x:50,y:742,size:14,font:bold});
  p2.drawText(safe(`${P.name} · ${D.primary} · Unit ${CONFIG.UNIT_NO}, ${CONFIG.TOWER}`),{x:50,y:724,size:10,font});
  const slots=[{k:"pet_photo",t:"Photo of pet",y:700},{k:"pet_card",t:"Vaccination card",y:380}];
  for(const s of slots){
    const f=FILES[s.k]; p2.drawText(s.t,{x:50,y:s.y,size:10,font:bold});
    if(!f) continue;
    if(f.type==="application/pdf"){ p2.drawText("(attached separately as a PDF)",{x:50,y:s.y-16,size:9,font}); continue; }
    const im=await doc.embedJpg(f.bytes); const box={w:512,h:290}; const sc=Math.min(box.w/im.width,box.h/im.height);
    p2.drawImage(im,{x:50,y:s.y-12-im.height*sc,width:im.width*sc,height:im.height*sc});
  }
  return doc.save();
}

// Private parking request (generated from scratch, in house style).
async function buildParking(D){
  const { PDFDocument, StandardFonts, rgb } = PDFLib;
  const doc=await PDFDocument.create(); const page=doc.addPage([612,396]);
  const font=await doc.embedFont(StandardFonts.Helvetica), bold=await doc.embedFont(StandardFonts.HelveticaBold);
  page.drawRectangle({x:0,y:346,width:612,height:50,color:rgb(0.996,0.722,0.102)});
  page.drawText("THE MEYDAN SUITES",{x:40,y:365,size:15,font:bold,color:rgb(1,1,1)});
  page.drawText("Private Parking Request · Azure North",{x:40,y:316,size:13,font:bold});
  const rows=[["Name",D.car.driver],["Mobile Number",D.car.driver_mobile],["Car Brand",D.car.brand],["Model",D.car.model],["Colour",D.car.colour],["Plate Number",D.car.plate],
    ["Stay",`${fmtD(D.arrival)} – ${fmtD(D.departure)} (${D.nights} night${D.nights=="1"?"":"s"})`],["Unit",`${CONFIG.TOWER}, ${CONFIG.UNIT_NO}`]];
  rows.forEach(([k,v],i)=>{ const y=284-i*26; page.drawText(k+":",{x:40,y,size:10.5,font,color:rgb(.45,.42,.38)}); page.drawText(safe(v||""),{x:170,y,size:11,font:bold});
    page.drawLine({start:{x:170,y:y-5},end:{x:572,y:y-5},thickness:.5,color:rgb(.85,.82,.76)}); });
  page.drawText("Rate: PHP 300–500 per night, subject to slot availability.",{x:40,y:42,size:9,font,color:rgb(.45,.42,.38)});
  return doc.save();
}

/* The forms this building needs, in the order they're attached. */
async function buildForms(D, sigImg, base){
  const out=[{name:`${base}.pdf`, type:"application/pdf", bytes:await buildGAF(D,sigImg), kind:"Guest Advise Form"}];
  if(D.pet) out.push({name:`${base} - Pet Registration.pdf`, type:"application/pdf", bytes:await buildPet(D,sigImg), kind:"Pet Registration"});
  if(D.car && D.car.parking==="inside") out.push({name:`${base} - Parking Request.pdf`, type:"application/pdf", bytes:await buildParking(D), kind:"Parking Request"});
  return out;
}
const FORM_LABELS = { "Guest Advise Form":"Azure North Guest Advise Form", "Pet Registration":"Pet Registration Form" };
