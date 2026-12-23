/* RTO Services Hub - ad lock gate (v10, fixed 2026-12-20).
   v9 (user directive Dec 2) locked the app behind a full-screen gate until the
   ad button was tapped, unlocking 3 hours. Three faults were found on 2026-12-19
   and are fixed here:
     1. z-index was 2147483646, above the DPDP consent and sign-in modal (9999),
        so a new user could never reach consent or sign in. The gate is now 9000,
        below that modal, and it does not render at all before consent is given.
     2. The sponsor links are dead (they land on a Shein captcha), so the unlock
        loop could never complete. The gate now FAILS OPEN: with no working link
        it never blocks, and it says so in one small line. Paste a real link in
        AD_LINK below and the 3-hour gate comes back by itself.
     3. inset:0 is not supported by Android 9's old WebView, so the overlay may
        not cover the screen on a Redmi Note 7. Explicit top/right/bottom/left.
   Plain-JS injection, same pattern as 2-sponsor.js / 3-capacitor-backpatch.js. */
(function(){
  /* ===== PASTE THE REAL AD LINK HERE =====
     One link only. While this is empty the gate stays OFF and the app is free,
     which is the honest state: the two links used before are dead. */
  var AD_LINK = "";

  /* Dead links kept for reference only - not used while AD_LINK is empty. */
  var LEGACY_LINKS=[
    "https://asiafilm.org/4/7feeccaa71e0c14dd5a1e903a7737650",
    "https://uplcm.com/4/12400367"
  ];
  var K_UNTIL="@rto_ad_unlock_until", K_ROT="@rto_ad_rotation", K_LANG="@rto_lang_v1", K_CONSENT="@rto_consent_v1";
  var GATE_Z=9000; /* must stay below the consent and sign-in modal at 9999 */
  function lsGet(k){try{return window.localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{window.localStorage.setItem(k,v);}catch(e){}}
  function ml(){try{return (lsGet(K_LANG)||"").indexOf("ml")>=0;}catch(e){return false;}}
  function T(en,mlv){return ml()?mlv:en;}
  function consented(){return !!lsGet(K_CONSENT);}
  function hasAd(){return !!(AD_LINK && AD_LINK.length>8);}
  function nextLink(){
    var i=parseInt(lsGet(K_ROT)||"0",10)||0;
    lsSet(K_ROT,String((i+1)%LEGACY_LINKS.length));
    return LEGACY_LINKS[i%LEGACY_LINKS.length];
  }
  function unlockLeft(){
    var u=parseInt(lsGet(K_UNTIL)||"0",10)||0;
    return Math.max(0,u-Date.now());
  }
  var ov=null, notice=null;
  function openAd(){
    var url=hasAd()?AD_LINK:nextLink();
    try{
      var w=window.open(url,"_blank","noopener");
      if(!w){throw new Error("blocked");}
    }catch(e){
      /* popup blocked: do not unlock on a tap that opened nothing */
      return;
    }
    lsSet(K_UNTIL,String(Date.now()+3*3600*1000));
    render();
  }
  function build(){
    ov=document.createElement("div");
    ov.id="rto-ad-gate";
    ov.setAttribute("style",
      "position:fixed;top:0;right:0;bottom:0;left:0;z-index:"+GATE_Z+";"+
      "display:flex;flex-direction:column;align-items:center;justify-content:center;"+
      "background:#160608;padding:24px;text-align:center;"+
      "font-family:system-ui,-apple-system,Roboto,sans-serif;");
    ov.innerHTML=
      '<div style="font-size:56px;line-height:1;margin-bottom:14px;">🔒</div>'+
      '<div style="color:#fff;font-size:20px;font-weight:800;margin-bottom:10px;">'+
        T("RTO Services Hub is locked","RTO Services Hub ലോക്ക് ആണ്")+
      '</div>'+
      '<div style="color:#d8c9c9;font-size:14px;line-height:1.55;max-width:340px;margin-bottom:22px;">'+
        T("Ads keep this app free. Tap the button to open an ad - the app unlocks for 3 hours as soon as you tap.",
          "Ads ആണ് ഈ ആപ്പ് സൗജന്യമായി നിലനിർത്തുന്നത്. ബട്ടൺ അമർത്തിയാൽ ഒരു ad തുറക്കും - tap ചെയ്തതുമുടനെ 3 മണിക്കൂർ അൺലോക്ക് ലഭിക്കും.")+
      '</div>'+
      '<button id="rto-ad-gate-btn" style="background:linear-gradient(135deg,#ff2fb3,#7b2ff7);border:none;border-radius:12px;color:#fff;font-size:16px;font-weight:800;padding:14px 22px;cursor:pointer;">'+
        T("🎬 Open Ad · Unlock 3 hrs","🎬 Ad തുറക്കൂ · 3 മണിക്കൂർ അൺലോക്ക്")+
      '</button>'+
      '<div style="color:#8a7575;font-size:11px;margin-top:16px;">'+
        T("Free for 3 hours after every tap","ഓരോ tap-ലും 3 മണിക്കൂർ സൗജന്യം")+
      '</div>';
    document.body.appendChild(ov);
    var btn=ov.querySelector("#rto-ad-gate-btn");
    if(btn)btn.addEventListener("click",openAd);
  }
  /* Ads unavailable: one small line, never a lock. Shown once per session. */
  function showNotice(){
    if(notice&&notice.isConnected)return;
    try{if(window.sessionStorage.getItem("@rto_ad_notice")==="1")return;}catch(e){}
    notice=document.createElement("div");
    notice.id="rto-ad-notice";
    notice.setAttribute("style",
      "position:fixed;left:8px;right:8px;bottom:8px;z-index:"+GATE_Z+";"+
      "background:rgba(22,6,8,.96);border:1px solid rgba(255,212,0,.35);border-radius:12px;"+
      "color:#f2e6c8;font:400 12px/1.45 system-ui,-apple-system,Roboto,sans-serif;"+
      "padding:10px 12px;text-align:center;");
    notice.innerHTML=T("Ads are unavailable right now, so the app is free to use.","Ads ഇപ്പോൾ ലഭ്യമല്ല, അതിനാൽ ആപ്പ് സൗജന്യമാണ്.");
    document.body.appendChild(notice);
    try{window.sessionStorage.setItem("@rto_ad_notice","1");}catch(e){}
    setTimeout(function(){if(notice&&notice.isConnected)notice.remove();},8000);
  }
  function render(){
    /* Never gate before consent: the DPDP screen and sign-in must come first. */
    if(!consented()){
      if(ov){ov.remove();ov=null;}
      try{document.body.style.overflow="";}catch(e){}
      return;
    }
    /* Fail open when there is no working ad link. */
    if(!hasAd()){
      if(ov){ov.remove();ov=null;}
      try{document.body.style.overflow="";}catch(e){}
      showNotice();
      return;
    }
    if(unlockLeft()>0){
      if(ov){ov.remove();ov=null;}
      try{document.body.style.overflow="";}catch(e){}
      return;
    }
    if(!ov||!ov.isConnected){build();}
    try{document.body.style.overflow="hidden";}catch(e){}
  }
  function boot(){
    if(!document.body){setTimeout(boot,250);return;}
    render();
    setInterval(render,5000);
  }
  if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}
})();
/* RTO Services Hub - sponsor bar (v7). Plain-JS injection, same pattern as capacitor-backpatch.js.
   - Bottom sponsor card + "Watch ad, 3 hours" button (user directive Dec 2).
   - Tap opens the sponsor link in the EXTERNAL browser (Capacitor default for non-app hosts).
   - 3-hour unlock: while active the bar collapses to a slim thanks strip.
   - Rotates Adsterra / Monetag per tap. Labels follow @rto_lang_v1 (en/ml). */
(function(){
  var LINKS=[
    "https://asiafilm.org/4/7feeccaa71e0c14dd5a1e903a7737650",
    "https://uplcm.com/4/12400367"
  ];
  var K_UNTIL="@rto_ad_unlock_until", K_ROT="@rto_ad_rotation", K_LANG="@rto_lang_v1";
  function lsGet(k){try{return window.localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{window.localStorage.setItem(k,v);}catch(e){}}
  function ml(){try{return (lsGet(K_LANG)||"").indexOf("ml")>=0;}catch(e){return false;}}
  function T(en,mlv){return ml()?mlv:en;}
  function nextLink(){
    var i=parseInt(lsGet(K_ROT)||"0",10)||0;
    lsSet(K_ROT,String((i+1)%LINKS.length));
    return LINKS[i%LINKS.length];
  }
  function unlockLeft(){
    var u=parseInt(lsGet(K_UNTIL)||"0",10)||0;
    return Math.max(0,u-Date.now());
  }
  function fmtLeft(ms){
    var m=Math.ceil(ms/60000), h=Math.floor(m/60), mm=m%60;
    return h>0 ? (h+"h "+mm+"m") : (mm+"m");
  }
  var bar=null;
  function openAd(){
    var url=nextLink();
    lsSet(K_UNTIL,String(Date.now()+3*3600*1000));
    try{window.open(url,"_blank","noopener");}catch(e){var a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";document.body.appendChild(a);a.click();a.remove();}
    render();
  }
  function render(){
    if(!bar||!bar.isConnected){build();}
    var left=unlockLeft();
    if(left>0){
      bar.style.height="30px";
      bar.innerHTML=
        '<div style="flex:1;display:flex;align-items:center;justify-content:center;gap:6px;">'+
        '<span style="font-size:12px;color:#b8f5c8;">'+
          T("✅ Free use unlocked · ","✅ 3 മണിക്കൂർ സൗജന്യ ഉപയോഗം · ")+fmtLeft(left)+
        '</span></div>';
    }else{
      bar.style.height="64px";
      bar.innerHTML=
        '<div id="rto-ad-card" style="flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 4px;cursor:pointer;">'+
          '<span style="font-size:10px;letter-spacing:1px;color:#ffb3e2;text-transform:uppercase;">Sponsored</span>'+
          '<span style="font-size:12px;color:#f2e9ff;">'+
            T("Tap to view a quick ad & support this free app","ഒരു ചെറിയ ad കാണിച്ച് ഈ സൗജന്യ ആപ്പിനെ പിന്തുണയ്ക്കൂ")+
          '</span>'+
        '</div>'+
        '<button id="rto-ad-watch" style="margin-left:8px;background:linear-gradient(135deg,#ff2fb3,#7b2ff7);border:none;border-radius:10px;color:#fff;font-size:12px;font-weight:700;padding:10px 12px;white-space:nowrap;">'+
          T("🎬 Watch Ad · 3 hrs","🎬 Ad കാണൂ · 3 മണിക്കൂർ")+
        '</button>';
      var card=bar.querySelector("#rto-ad-card"), btn=bar.querySelector("#rto-ad-watch");
      if(card)card.addEventListener("click",openAd);
      if(btn)btn.addEventListener("click",openAd);
    }
  }
  function build(){
    bar=document.createElement("div");
    bar.id="rto-sponsor-bar";
    bar.setAttribute("style",
      "position:fixed;left:0;right:0;bottom:0;z-index:2147483000;"+
      "display:flex;align-items:center;padding:6px 12px;"+
      "background:rgba(24,6,40,0.97);border-top:1px solid rgba(255,47,179,0.35);"+
      "font-family:system-ui,-apple-system,Roboto,sans-serif;");
    document.body.appendChild(bar);
    var st=document.createElement("style");
    st.textContent="#root{padding-bottom:66px;box-sizing:border-box;}";
    document.head.appendChild(st);
  }
  function boot(){
    if(!document.body){setTimeout(boot,250);return;}
    build();render();
    setInterval(render,30000);
  }
  if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}
})();

/* RTO TAPS share & refer panel (standing standard: after-service promote/refer).
   Injected layer: offered from the sponsor bar; service-screen hooks live in the minified bundle and are not reachable here. */
(function(){
  var SHARE_URL="https://weguypower-crypto.github.io/rto-services-hub/";
  function msg(){
    var ml=(document.documentElement.lang||"").toLowerCase().indexOf("ml")===0;
    return ml?"RTO Services Hub - കേരള RTO സേവന ഗൈഡ് ഇതാ, ശ്രമിക്കൂ: ":"RTO Services Hub - Kerala RTO services guide, try it: ";
  }
  function buildPanel(){
    var old=document.getElementById("rto-share-panel"); if(old)old.remove();
    var t=encodeURIComponent(msg()+SHARE_URL), u=encodeURIComponent(SHARE_URL);
    var links=[
      ["WhatsApp","https://wa.me/?text="+t,"#25D366"],
      ["Telegram","https://t.me/share/url?url="+u+"&text="+encodeURIComponent(msg()),"#229ED9"],
      ["X","https://x.com/intent/post?text="+t,"#e7e9ea"],
      ["Facebook","https://www.facebook.com/sharer/sharer.php?u="+u,"#1877F2"],
      ["LinkedIn","https://www.linkedin.com/sharing/share-offsite/?url="+u,"#0A66C2"],
      ["Reddit","https://www.reddit.com/submit?url="+u+"&title="+encodeURIComponent("RTO Services Hub"),"#FF4500"],
      ["Threads","https://www.threads.net/intent/post?text="+t,"#dddddd"],
      ["Bluesky","https://bsky.app/intent/compose?text="+t,"#0085ff"]
    ];
    var p=document.createElement("div");
    p.id="rto-share-panel";
    p.style.cssText="position:fixed;left:12px;right:12px;bottom:86px;z-index:2147483647;background:#15102b;border:1px solid #6d28d9;border-radius:14px;padding:12px 12px 10px;box-shadow:0 10px 30px rgba(0,0,0,.6);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;";
    var h=document.createElement("div");
    h.textContent=(document.documentElement.lang||"").toLowerCase().indexOf("ml")===0?"ആപ്പ് ഷെയർ ചെയ്യൂ 💜":"Share this app 💜";
    h.style.cssText="color:#e9d5ff;font-size:13px;font-weight:700;margin:0 0 8px;text-align:center;";
    p.appendChild(h);
    var row=document.createElement("div");
    row.style.cssText="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;";
    links.forEach(function(l){
      var a=document.createElement("a");
      a.href=l[1]; a.target="_blank"; a.rel="noopener";
      a.textContent=l[0];
      a.style.cssText="display:inline-block;padding:7px 10px;border-radius:999px;background:#221a3d;color:"+l[2]+";font-size:11px;font-weight:700;text-decoration:none;border:1px solid #3b2d66;";
      row.appendChild(a);
    });
    if(navigator.share){
      var s=document.createElement("button");
      s.textContent="⋯ More";
      s.style.cssText="padding:7px 10px;border-radius:999px;background:#221a3d;color:#c4b5fd;font-size:11px;font-weight:700;border:1px solid #3b2d66;";
      s.onclick=function(){navigator.share({title:"RTO Services Hub",text:msg(),url:SHARE_URL}).catch(function(){});};
      row.appendChild(s);
    }
    p.appendChild(row);
    var x=document.createElement("button");
    x.textContent="✕";
    x.style.cssText="position:absolute;top:6px;right:10px;background:none;border:none;color:#a78bfa;font-size:14px;";
    x.onclick=function(){p.remove();};
    p.appendChild(x);
    document.body.appendChild(p);
  }
  function addShareBtn(){
    var bar=document.getElementById("rto-sponsor-bar"); if(!bar||document.getElementById("rto-share-btn"))return;
    var b=document.createElement("button");
    b.id="rto-share-btn";
    b.textContent="📣";
    b.title="Share this app";
    b.style.cssText="margin-left:6px;background:none;border:none;font-size:16px;cursor:pointer;";
    b.onclick=function(){document.getElementById("rto-share-panel")?document.getElementById("rto-share-panel").remove():buildPanel();};
    bar.appendChild(b);
  }
  var t=setInterval(function(){addShareBtn();},1500);
  setTimeout(function(){clearInterval(t);},60000);
})();
(function(){
  function native(){try{return window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform();}catch(e){return false;}}
  if(!native())return;
  var LABELS=["Back to list","ലിസ്റ്റിലേക്ക് മടങ്ങുക"];
  function findBack(){
    var all=document.querySelectorAll("div,span,a,button");
    for(var i=all.length-1;i>=0;i--){
      var t=(all[i].textContent||"").replace(/\s+/g," ").trim();
      for(var j=0;j<LABELS.length;j++){
        if(t===LABELS[j]){
          return all[i].closest('[role="button"],[tabindex="0"]')||all[i];
        }
      }
    }
    return null;
  }
  function onBack(){
    try{
      var b=findBack();
      if(b){b.click();return;}
      var App=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
      if(App&&App.minimizeApp){App.minimizeApp();}
    }catch(e){}
  }
  function hook(){
    var App=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
    if(App&&App.addListener){App.addListener("backButton",onBack);}
    else{setTimeout(hook,250);}
  }
  if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",hook);}else{hook();}
})();
/* RTO Services Hub - paywall screens (v11, user directive Dec 3: "OK ADD THESE IN APP").
   Four screens, matching the approved mockups: M1 daily limit (5 free service
   service opens/day), M2 plan picker, M3 Plus features, M4 Rs 9 Day Pass.
   ALL paid CTAs are DORMANT ("coming soon") until Cashfree goes live - no payment
   is taken and nothing claims otherwise. The ad unlock here is the same honest
   tap-to-unlock as 1-adgate.js: tap opens the sponsor link, no verified view.
   Plain-JS injection, same pattern as 1-adgate.js / 2-sponsor.js. */
(function(){
  var LINKS=[
    "https://asiafilm.org/4/7feeccaa71e0c14dd5a1e903a7737650",
    "https://uplcm.com/4/12400367"
  ];
  var FREE_LIMIT=5;
  var K_METER="@rto_meter_v1", K_PLAN="@rto_plan_v1", K_UNTIL="@rto_ad_unlock_until", K_ROT="@rto_ad_rotation", K_LANG="@rto_lang_v1";
  var TITLES=["Learner licence (new)","Book learner test slot","Permanent driving licence","Book driving test","Licence renewal","Duplicate licence","Licence address change","Add vehicle class","Licence status check","International driving permit","Non-transport licence renewal","Name or date of birth correction","Commercial driver badge","New vehicle registration","RC renewal","RC duplicate","Ownership transfer after sale","RC address change","Fitness certificate","Fitness renewal","NOC for another state","Loan entry on RC","Loan closure on RC","Vehicle details lookup","PUC emission certificate","Fancy number","Road tax payment","Scrap or deregister vehicle","National permit","All-India tourist permit","ഇന്റർനാഷണൽ ഡ്രൈവിംഗ് പെർമിറ്റ്","മറ്റൊരു സംസ്ഥാനത്തേക്ക് NOC","PUC എമിഷൻ സർട്ടിഫിക്കറ്റ്","ഫാൻസി നമ്പർ"];
  function lsGet(k){try{return window.localStorage.getItem(k);}catch(e){return null;}}
  function lsSet(k,v){try{window.localStorage.setItem(k,v);}catch(e){}}
  function ml(){try{return (lsGet(K_LANG)||"").indexOf("ml")>=0;}catch(e){return false;}}
  function T(en,mlv){return ml()?mlv:en;}
  function plan(){return lsGet(K_PLAN)||"free";}
  function today(){var d=new Date();return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate();}
  function meter(){try{var m=JSON.parse(lsGet(K_METER)||"null");if(m&&m.d===today())return m;}catch(e){}return {d:today(),n:0};}
  function meterAdd(){var m=meter();m.n+=1;lsSet(K_METER,JSON.stringify(m));return m.n;}
  function meterReset(){lsSet(K_METER,JSON.stringify({d:today(),n:0}));}
  function overLimit(){return plan()==="free"&&meter().n>FREE_LIMIT;}
  function nextLink(){var i=parseInt(lsGet(K_ROT)||"0",10)||0;lsSet(K_ROT,String((i+1)%LINKS.length));return LINKS[i%LINKS.length];}
  function openAdUnlock(){
    var url=nextLink();
    lsSet(K_UNTIL,String(Date.now()+3*3600*1000));
    meterReset();
    try{window.open(url,"_blank","noopener");}catch(e){var a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";document.body.appendChild(a);a.click();a.remove();}
    closeAll();
  }
  /* ---------- UI helpers ---------- */
  var Z=2147483600, open=[];
  function closeAll(){open.forEach(function(el){try{el.remove();}catch(e){}});open=[];}
  function sheet(html){
    var w=document.createElement("div");
    w.setAttribute("style","position:fixed;top:0;right:0;bottom:0;left:0;z-index:"+Z+";background:rgba(10,4,18,.82);display:flex;align-items:center;justify-content:center;padding:18px;font-family:system-ui,-apple-system,Roboto,sans-serif;");
    var c=document.createElement("div");
    c.setAttribute("style","width:100%;max-width:360px;max-height:92vh;overflow-y:auto;background:#160a24;border:1px solid #3a2456;border-radius:20px;padding:26px 22px;color:#fff;text-align:center;position:relative;");
    c.innerHTML=html;
    w.appendChild(c);document.body.appendChild(w);open.push(w);
    w.addEventListener("click",function(e){if(e.target===w)closeAll();});
    return c;
  }
  var CTA="display:block;width:100%;padding:16px 0;border:none;border-radius:14px;background:linear-gradient(135deg,#ff2fb3,#7b2ff7);color:#fff;font-size:16px;font-weight:800;text-align:center;box-shadow:0 6px 24px rgba(255,47,179,.45);cursor:pointer;margin-top:20px;";
  var SUB="display:block;text-align:center;margin-top:13px;color:#b39dc7;font-size:13px;text-decoration:underline;cursor:pointer;background:none;border:none;width:100%;";
  var BADGE='<span style="display:inline-block;background:#3d163a;color:#ff8fd0;font-size:10px;font-weight:800;letter-spacing:.6px;padding:3px 10px;border-radius:20px;">';
  var ROW="background:#221335;border-radius:12px;padding:11px 13px;margin-bottom:9px;font-size:13px;display:flex;gap:9px;align-items:center;text-align:left;";
  function comingSoon(){
    var c=sheet(
      '<div style="font-size:42px;margin-bottom:10px;">🚀</div>'+
      '<div style="font-size:19px;font-weight:800;margin-bottom:10px;">'+T("Payments are coming soon","പേയ്‌മെന്റുകൾ ഉടൻ വരുന്നു")+'</div>'+
      '<div style="color:#b39dc7;font-size:13px;line-height:1.55;">'+T("Plans are not on sale yet and no payment works in this build. The free tier and the ad unlock keep working as always.","പ്ലാനുകൾ ഇതുവരെ വിൽപ്പനയ്ക്കല്ല; ഈ ബിൽഡിൽ പേയ്‌മെന്റ് പ്രവർത്തിക്കില്ല. ഫ്രീ ടയറും ad അൺലോക്കും പോലെതന്നെ പ്രവർത്തിക്കും.")+'</div>'+
      '<button style="'+CTA+'" data-x="1">'+T("OK","ശരി")+'</button>');
    c.querySelector("[data-x]").addEventListener("click",closeAll);
  }
  /* ---------- M4: Day Pass ---------- */
  function showDayPass(){
    var c=sheet(
      '<div style="display:inline-block;background:#3d163a;color:#ff8fd0;font-size:11px;font-weight:700;padding:5px 13px;border-radius:20px;margin-bottom:14px;">'+T("⚡ TODAY ONLY · ONE-TIME, NOT A SUBSCRIPTION","⚡ ഇന്ന് മാത്രം · ഒറ്റത്തവണ, സബ്‌സ്ക്രിപ്ഷൻ അല്ല")+'</div>'+
      '<div style="font-size:23px;font-weight:800;margin-bottom:8px;">'+T("At the RTO today?","ഇന്ന് RTO-യിൽ ആണോ?")+'</div>'+
      '<div style="color:#b39dc7;font-size:13px;line-height:1.5;margin-bottom:12px;">'+T("Get everything unlimited for 24 hours. No plan, no renewal.","24 മണിക്കൂർ എല്ലാം പരിധിയില്ലാതെ ഉപയോഗിക്കൂ. പ്ലാനില്ല, റിന്യൂവലില്ല.")+'</div>'+
      '<div style="font-size:46px;font-weight:900;background:linear-gradient(135deg,#ff2fb3,#b26bff);-webkit-background-clip:text;background-clip:text;color:transparent;">₹9</div>'+
      '<div style="color:#b39dc7;font-size:12px;margin-bottom:14px;">'+T("24-hour Day Pass · one UPI payment","24-മണിക്കൂർ ഡേ പാസ് · ഒരു UPI പേയ്‌മെന്റ്")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("Unlimited vehicle lookups all day","ദിവസം മുഴുവൻ പരിധിയില്ലാത്ത വാഹന lookup")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("No ad gate for 24 hours","24 മണിക്കൂർ ad gate ഇല്ല")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("All forms &amp; letters unlocked","എല്ലാ ഫോമുകളും കത്തുകളും അൺലോക്ക്")+'</div>'+
      '<div style="margin-top:14px;">'+BADGE+T("Coming soon — not on sale yet","ഉടൻ വരുന്നു — ഇതുവരെ വിൽപ്പനയ്ക്കല്ല")+'</span></div>'+
      '<button style="'+CTA+'" data-pay="1">'+T("Get Day Pass · ₹9","ഡേ പാസ് എടുക്കൂ · ₹9")+'</button>'+
      '<button style="'+SUB+'" data-back="1">'+T("or continue free with ads","അല്ലെങ്കിൽ ads-ഓടെ സൗജന്യമായി തുടരൂ")+'</button>');
    c.querySelector("[data-pay]").addEventListener("click",comingSoon);
    c.querySelector("[data-back]").addEventListener("click",closeAll);
  }
  /* ---------- M3: Plus features ---------- */
  function showFeatures(){
    var c=sheet(
      '<div style="width:104px;height:104px;margin:0 auto 14px;border-radius:26px;background:linear-gradient(135deg,#2a1545,#3a2456);display:flex;align-items:center;justify-content:center;box-shadow:0 8px 30px rgba(122,47,247,.35);"><svg width="52" height="52" viewBox="0 0 24 24" fill="none" stroke="#ff5fc0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg></div>'+
      '<div style="font-size:21px;font-weight:800;margin-bottom:14px;">'+T("Never miss an expiry again","ഒരു expiry-യും ഇനി നഷ്ടമല്ല")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("Insurance, pollution &amp; licence expiry reminders","ഇൻഷുറൻസ്, പൊളൂഷൻ, ലൈസൻസ് expiry റിമൈൻഡറുകൾ")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("Save all your family vehicles in one place","കുടുംബത്തിലെ എല്ലാ വാഹനങ്ങളും ഒരിടത്ത് സേവ് ചെയ്യൂ")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("Download filled RTO forms &amp; letters","പൂരിപ്പിച്ച RTO ഫോമുകളും കത്തുകളും ഡൗൺലോഡ് ചെയ്യൂ")+'</div>'+
      '<div style="'+ROW+'"><b style="color:#ffd166">✓</b> '+T("No ad gate, unlimited lookups","ad gate ഇല്ല, പരിധിയില്ലാത്ത lookup")+'</div>'+
      '<div style="margin-top:14px;">'+BADGE+T("Coming soon — not on sale yet","ഉടൻ വരുന്നു — ഇതുവരെ വിൽപ്പനയ്ക്കല്ല")+'</span></div>'+
      '<button style="'+CTA+'" data-pay="1">'+T("Get Plus · ₹149/year","Plus എടുക്കൂ · ₹149/വർഷം")+'</button>'+
      '<div style="text-align:center;color:#b39dc7;font-size:12px;margin-top:10px;">'+T("Planned plan · no payment in this build","പ്ലാൻ ചെയ്തത് · ഈ ബിൽഡിൽ പേയ്‌മെന്റില്ല")+'</div>');
    c.querySelector("[data-pay]").addEventListener("click",comingSoon);
  }
  /* ---------- M2: plan picker ---------- */
  function showPlans(){
    var card="position:relative;background:#221335;border:2px solid #3a2456;border-radius:16px;padding:13px 15px;margin-bottom:11px;display:flex;align-items:center;justify-content:space-between;text-align:left;width:100%;color:#fff;cursor:pointer;";
    var hot="border:2px solid #ff2fb3;background:#2a1545;box-shadow:0 8px 28px rgba(255,47,179,.3);";
    var c=sheet(
      '<div style="font-size:21px;font-weight:800;">'+T("Choose your plan","നിങ്ങളുടെ പ്ലാൻ തിരഞ്ഞെടുക്കൂ")+'</div>'+
      '<div style="margin:6px 0 14px;">'+BADGE+T("Coming soon — plans are not on sale yet","ഉടൻ വരുന്നു — പ്ലാനുകൾ ഇതുവരെ വിൽപ്പനയ്ക്കല്ല")+'</span>'+'<div style="color:#b39dc7;font-size:12px;margin-top:8px;">'+T("All prices per year","എല്ലാ വിലയും വാർഷികം")+'</div></div>'+
      '<button style="'+card+'" data-pay="1"><span><b style="font-size:15px">Starter</b><span style="display:block;color:#b39dc7;font-size:11px;margin-top:2px;">'+T("No ads · unlimited lookups","Ads ഇല്ല · പരിധിയില്ലാത്ത lookup")+'</span></span><span style="text-align:right"><b style="font-size:18px">₹49</b><span style="display:block;color:#ffd166;font-size:10px">'+T("/year","/വർഷം")+'</span><span style="display:block;color:#ff8fd0;font-size:9px;font-weight:700">'+T("coming soon","ഉടൻ")+'</span></span></button>'+
      '<button style="'+card+hot+'" data-pay="1"><span style="position:absolute;top:-11px;left:50%;transform:translateX(-50%);background:linear-gradient(135deg,#ff2fb3,#7b2ff7);font-size:9px;font-weight:800;letter-spacing:1px;padding:4px 12px;border-radius:20px;">'+T("COMING SOON","ഉടൻ വരുന്നു")+'</span><span><b style="font-size:15px">Plus</b><span style="display:block;color:#b39dc7;font-size:11px;margin-top:2px;">'+T("Starter + reminders + forms","Starter + റിമൈൻഡറുകൾ + ഫോമുകൾ")+'</span></span><span style="text-align:right"><b style="font-size:18px">₹149</b><span style="display:block;color:#ffd166;font-size:10px">'+T("₹149/year","₹149/വർഷം")+'</span></span></button>'+
      '<button style="'+card+'" data-pay="1"><span><b style="font-size:15px">Family</b><span style="display:block;color:#b39dc7;font-size:11px;margin-top:2px;">'+T("Plus for 5 family vehicles","5 കുടുംബ വാഹനങ്ങൾക്ക് Plus")+'</span></span><span style="text-align:right"><b style="font-size:18px">₹299</b><span style="display:block;color:#ffd166;font-size:10px">'+T("/year","/വർഷം")+'</span><span style="display:block;color:#ff8fd0;font-size:9px;font-weight:700">'+T("coming soon","ഉടൻ")+'</span></span></button>'+
      '<button style="'+CTA+'" data-pay="1">'+T("Get Plus · ₹149/year","Plus എടുക്കൂ · ₹149/വർഷം")+'</button>'+
      '<button style="'+SUB+'" data-feat="1">'+T("See all Plus features","എല്ലാ Plus ഫീച്ചറുകളും കാണൂ")+'</button>'+
      '<button style="'+SUB+'" data-day="1">'+T("Need just one day? ₹9 Day Pass","ഒരു ദിവസം മതി എന്നോ? ₹9 ഡേ പാസ്")+'</button>'+
      '<div style="text-align:center;color:#8a7575;font-size:11px;margin-top:10px;">'+T("Free tier: full app with ads, "+FREE_LIMIT+" service opens a day (preview meter)","ഫ്രീ ടയർ: ads-ഓടെ full ആപ്പ്, ദിവസം "+FREE_LIMIT+" സർവീസ് ഓപ്പൺ (പ്രിവ്യൂ മീറ്റർ)")+'</div>');
    c.querySelectorAll("[data-pay]").forEach(function(b){b.addEventListener("click",comingSoon);});
    c.querySelector("[data-feat]").addEventListener("click",function(){closeAll();showFeatures();});
    c.querySelector("[data-day]").addEventListener("click",function(){closeAll();showDayPass();});
  }
  /* ---------- M1: daily limit ---------- */
  function showLimit(){
    if(open.length)return;
    var c=sheet(
      '<div style="width:130px;height:130px;border-radius:50%;margin:6px auto 16px;background:conic-gradient(#ff2fb3 0 100%,#2c1a44 0);display:flex;align-items:center;justify-content:center;"><div style="width:114px;height:114px;border-radius:50%;background:#160a24;display:flex;flex-direction:column;align-items:center;justify-content:center;"><b style="font-size:30px">'+FREE_LIMIT+'/'+FREE_LIMIT+'</b><span style="font-size:10px;color:#b39dc7">'+T("free service opens used","ഫ്രീ സർവീസ് ഓപ്പൺ ഉപയോഗിച്ചു")+'</span></div></div>'+
      '<div style="font-size:21px;font-weight:800;margin-bottom:8px;">'+T("Daily free limit reached","ദിവസേനയുള്ള ഫ്രീ പരിധി കഴിഞ്ഞു")+'</div>'+
      '<div style="color:#b39dc7;font-size:13px;line-height:1.55;">'+T("Go Plus for unlimited vehicle lookups, reminders and no ad gate.","പരിധിയില്ലാത്ത lookup, റിമൈൻഡറുകൾ, ad gate ഇല്ലാതിരിക്കാൻ Plus എടുക്കൂ.")+'<br><b style="color:#fff">₹149/'+T("yr","വർഷം")+' · '+T("less than 50p/day","ദിവസം 50p-യിൽ താഴെ")+'</b></div>'+
      '<div style="display:inline-block;background:#ffd166;color:#3a2a00;font-size:11px;font-weight:800;padding:4px 10px;border-radius:20px;margin-top:10px;">'+T("PLUS COMING SOON","PLUS ഉടൻ വരുന്നു")+'</div>'+
      '<button style="'+CTA+'" data-pay="1">'+T("Get Plus · ₹149/year","Plus എടുക്കൂ · ₹149/വർഷം")+'</button>'+
      '<button style="'+SUB+'" data-ad="1">'+T("or tap an ad to keep going 3 more hours (resets today's count)","അല്ലെങ്കിൽ ഒരു ad ടാപ്പ് ചെയ്ത് 3 മണിക്കൂർ കൂടി തുടരൂ (ഇന്നത്തെ എണ്ണം പൂജ്യമാകും)")+'</button>');
    c.querySelector("[data-pay]").addEventListener("click",comingSoon);
    c.querySelector("[data-ad]").addEventListener("click",openAdUnlock);
  }
  /* ---------- plans pill ---------- */
  var pill=null;
  function buildPill(){
    pill=document.createElement("button");
    pill.id="rto-plans-pill";
    pill.textContent=T("👑 Plans","👑 പ്ലാനുകൾ");
    pill.setAttribute("style","position:fixed;right:14px;bottom:86px;z-index:"+(Z-1)+";background:linear-gradient(135deg,#ff2fb3,#7b2ff7);color:#fff;border:none;border-radius:24px;padding:11px 16px;font-size:14px;font-weight:800;box-shadow:0 4px 18px rgba(255,47,179,.5);cursor:pointer;font-family:system-ui,-apple-system,Roboto,sans-serif;");
    pill.addEventListener("click",function(e){e.stopPropagation();showPlans();});
    document.body.appendChild(pill);
  }
  /* ---------- meter: count a lookup when a service detail opens ---------- */
  function hasSearch(){
    var ins=document.querySelectorAll("#root input");
    for(var i=0;i<ins.length;i++){var r=ins[i].getBoundingClientRect();if(r.width>80&&r.top>=0&&r.top<window.innerHeight)return true;}
    return false;
  }
  function titleHit(t){
    if(!t)return false;t=t.slice(0,400);
    for(var i=0;i<TITLES.length;i++){if(t.indexOf(TITLES[i])>=0)return true;}
    return false;
  }
  var lastCount=0;
  function onTap(e){
    if(plan()!=="free")return;
    var now=Date.now();if(now-lastCount<2000)return;
    if(e.target&&e.target.closest&&e.target.closest("#rto-plans-pill"))return;
    var before=hasSearch();
    var cardText="";
    var n=e.target;
    for(var i=0;n&&i<6;i++){cardText=n.textContent||cardText;if(titleHit(cardText))break;n=n.parentElement;}
    var hit=titleHit(cardText);
    if(!before&&!hit)return;
    setTimeout(function(){
      var after=hasSearch();
      if(hit||(before&&!after)){
        lastCount=Date.now();
        var k=meterAdd();
        if(overLimit())showLimit();
      }
    },500);
  }
  function boot(){
    if(!document.body){setTimeout(boot,250);return;}
    buildPill();
    document.addEventListener("click",onTap,true);
    if(overLimit())showLimit();
  }
  if(document.readyState==="loading"){document.addEventListener("DOMContentLoaded",boot);}else{boot();}
})();
/* RTO Taps Kerala - in-app guide video (added 2026-12-20) */
(function () {
  var SEEN_KEY = '@rto_guide_seen_v1';
  var VIDEO = 'guide.mp4';
  var ml = false;

  var css = document.createElement('style');
  css.textContent = [
    '#rtoGuideBtn{position:fixed;left:12px;bottom:64px;z-index:2147483647;display:flex;align-items:center;gap:8px;',
    'background:linear-gradient(135deg,#ff2d2d,#ff7a00);color:#fff;border:none;border-radius:999px;',
    'padding:11px 16px;font:700 14px/1 system-ui,-apple-system,"Noto Sans",sans-serif;letter-spacing:.2px;',
    'box-shadow:0 6px 22px rgba(255,45,45,.45);cursor:pointer}',
    '#rtoGuideBtn:active{transform:scale(.97)}',
    '#rtoGuideOverlay{position:fixed;inset:0;z-index:2147483647;background:rgba(8,4,6,.94);display:flex;',
    'flex-direction:column;align-items:center;justify-content:center;padding:16px;box-sizing:border-box}',
    '#rtoGuideOverlay video{width:100%;max-width:520px;max-height:76vh;border-radius:16px;background:#000;',
    'box-shadow:0 10px 40px rgba(0,0,0,.6)}',
    '.rtoGuideHead{color:#ffd400;font:700 15px/1.3 system-ui,-apple-system,"Noto Sans",sans-serif;',
    'margin:0 0 10px;text-align:center}',
    '.rtoGuideRow{display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;justify-content:center}',
    '.rtoGuideBtn2{border:none;border-radius:999px;padding:12px 20px;font:700 14px/1 system-ui,-apple-system,"Noto Sans",sans-serif;cursor:pointer}',
    '.rtoGuidePrimary{background:linear-gradient(135deg,#ff2d2d,#ff7a00);color:#fff}',
    '.rtoGuideGhost{background:rgba(255,255,255,.12);color:#fff}',
    '.rtoGuideClose{position:absolute;top:14px;right:16px;background:rgba(255,255,255,.14);color:#fff;border:none;',
    'border-radius:999px;width:40px;height:40px;font:700 18px/1 system-ui,sans-serif;cursor:pointer}',
    /* pointer-events: the backdrop never swallows a tap meant for the screen
       underneath (the sign-in action); only the card itself takes taps. */
    '#rtoGuidePrompt{position:fixed;inset:0;z-index:2147483647;background:rgba(6,3,5,.86);display:flex;',
    'align-items:center;justify-content:center;padding:22px;box-sizing:border-box;pointer-events:none}',
    '.rtoGuideCard{background:#1d0d11;border:1px solid rgba(255,212,0,.35);border-radius:20px;padding:22px 20px;',
    'max-width:360px;width:100%;box-shadow:0 18px 50px rgba(0,0,0,.6);pointer-events:auto}',
    '.rtoGuideCard h3{color:#fff;font:800 19px/1.25 system-ui,-apple-system,"Noto Sans",sans-serif;margin:0 0 8px}',
    '.rtoGuideCard p{color:#e6d9dc;font:400 14px/1.5 system-ui,-apple-system,"Noto Sans",sans-serif;margin:0 0 6px}',
    '.rtoGuideCard p.ml{font-family:"Noto Sans Malayalam",system-ui,sans-serif;color:#f4c9cf}',
    /* The app renders its own "Sign out" pill as position:absolute right:8 bottom:8,
       which lands on the Plans pill at the bottom right. Move it left of Plans so
       the two never overlap. Only its position changes; it still signs out. */
    '[data-testid="logout"]{right:110px !important;bottom:8px !important;}'
  ].join('');
  document.head.appendChild(css);

  function t(en, mlTxt) { return ml ? mlTxt : en; }

  /* True while any part of the sign-in flow is on screen: the email step, the
     one-time-code step, the resend/change-email states and the "signed in
     elsewhere" box. Detected from the app's own test ids (language independent),
     with a copy fallback for builds without them. When in doubt: treat the
     screen as sign-in, because covering it blocks the user. */
  function signInVisible() {
    try {
      if (document.querySelector('[data-testid="email"],[data-testid="send"],[data-testid="code"],[data-testid="verify"],[data-testid="change"],[data-testid="newcode"],[data-testid="conflict-signout"]')) return true;
    } catch (e) { return true; }
    var txt = '';
    try { txt = (document.body && document.body.innerText) || ''; } catch (e) { return true; }
    if (!txt) return true;
    return txt.indexOf('Send code') >= 0 || txt.indexOf('Verify and sign in') >= 0 ||
      txt.indexOf('Resend in') >= 0 || txt.indexOf('Use a different email') >= 0 ||
      txt.indexOf('Send a new code') >= 0 || txt.indexOf('Sign in with your email') >= 0 ||
      txt.indexOf('Sign out and retry') >= 0;
  }

  function makeBtn() {
    if (document.getElementById('rtoGuideBtn')) return;
    var b = document.createElement('button');
    b.id = 'rtoGuideBtn';
    b.type = 'button';
    b.innerHTML = '<span style="font-size:12px">▶</span><span id="rtoGuideBtnLabel">Guide</span>';
    b.onclick = function () { openPlayer(); };
    document.body.appendChild(b);
  }

  function openPlayer() {
    if (document.getElementById('rtoGuideOverlay')) return;
    var o = document.createElement('div');
    o.id = 'rtoGuideOverlay';
    o.innerHTML =
      '<button class="rtoGuideClose" aria-label="Close">✕</button>' +
      '<p class="rtoGuideHead">' + t('How to use this app - 7 simple steps', 'ഈ ആപ്പ് എങ്ങനെ ഉപയോഗിക്കാം - 7 ഘട്ടങ്ങൾ') + '</p>' +
      '<video src="' + VIDEO + '" controls playsinline preload="metadata" poster="guide-poster.jpg"></video>' +
      '<div class="rtoGuideRow">' +
      '<button class="rtoGuideBtn2 rtoGuidePrimary" id="rtoGuideReplay">' + t('Replay', 'വീണ്ടും കാണുക') + '</button>' +
      '<button class="rtoGuideBtn2 rtoGuideGhost" id="rtoGuideDone">' + t('Done', 'കഴിഞ്ഞു') + '</button>' +
      '</div>';
    document.body.appendChild(o);
    var v = o.querySelector('video');
    o.querySelector('.rtoGuideClose').onclick = function () { close(); };
    o.querySelector('#rtoGuideDone').onclick = function () { close(); };
    o.querySelector('#rtoGuideReplay').onclick = function () { try { v.currentTime = 0; v.play(); } catch (e) {} };
    try { v.play(); } catch (e) {}
    function close() {
      try { v.pause(); } catch (e) {}
      o.remove();
      try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
    }
  }

  function showPrompt() {
    if (document.getElementById('rtoGuidePrompt')) return;
    /* Never put the card over the sign-in flow. */
    if (signInVisible()) return;
    var p = document.createElement('div');
    p.id = 'rtoGuidePrompt';
    p.innerHTML =
      '<div class="rtoGuideCard">' +
      '<h3>' + t('New here? Watch the guide', 'പുതിയതാണോ? ഗൈഡ് കാണുക') + '</h3>' +
      '<p>' + t('A 1-minute video shows every step. Works with sound off.', '1 മിനിറ്റ് വീഡിയോയിൽ എല്ലാ ഘട്ടങ്ങളും. ശബ്ദം ഇല്ലാതെയും മനസ്സിലാകും.') + '</p>' +
      '<p class="ml">' + t('Malayalam and English on screen.', 'മലയാളവും ഇംഗ്ലീഷും സ്ക്രീനിൽ.') + '</p>' +
      '<div class="rtoGuideRow">' +
      '<button class="rtoGuideBtn2 rtoGuidePrimary" id="rtoGuideWatch">' + t('Watch guide', 'ഗൈഡ് കാണുക') + '</button>' +
      '<button class="rtoGuideBtn2 rtoGuideGhost" id="rtoGuideLater">' + t('Later', 'പിന്നീട്') + '</button>' +
      '</div></div>';
    document.body.appendChild(p);
    p.querySelector('#rtoGuideWatch').onclick = function () {
      try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
      p.remove(); openPlayer();
    };
    p.querySelector('#rtoGuideLater').onclick = function () {
      try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {}
      p.remove();
    };
    /* If a sign-in screen appears while the card is open (for example the
       session expires), take the card away instead of covering the form. */
    var guard = setInterval(function () {
      if (!p.isConnected) { clearInterval(guard); return; }
      if (signInVisible()) { p.remove(); clearInterval(guard); }
    }, 1000);
  }

  function boot() {
    makeBtn();
    var seen = null;
    try { seen = localStorage.getItem(SEEN_KEY); } catch (e) {}
    if (seen) return;
    /* Never cover the DPDP consent or the sign-in flow: wait until consent is
       given AND no sign-in screen is showing (email step, code step, resend,
       change-email, conflict box). The old check only looked for "Send code",
       so the card appeared over the code screen and covered "Verify and sign in". */
    var tries = 0;
    var wait = setInterval(function () {
      tries++;
      var ok = false;
      try { ok = !!localStorage.getItem('@rto_consent_v1'); } catch (e) {}
      if (ok && !signInVisible()) { clearInterval(wait); setTimeout(showPrompt, 1200); }
      else if (tries > 120) { clearInterval(wait); }
    }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
