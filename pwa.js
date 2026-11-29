// ---------- install the app on the phone ----------
// The site can be added to the home screen and opens like an app, even without internet (firebase/sw.js).
// A short note on Today offers it once: Android and Chrome show their own install box; on iPhone it says where the button is.
let PWA_EVT=null;
const pwaStandalone=()=>{try{return matchMedia("(display-mode: standalone)").matches||navigator.standalone===true}catch(_){return false}};
const pwaIOS=()=>/iphone|ipad|ipod/i.test(navigator.userAgent||"");
const pwaSeen=()=>{try{return localStorage.getItem("hifz.installNote")==="1"}catch(_){return true}};
if("serviceWorker" in navigator&&location.protocol==="https:"&&!/^(localhost|127\.|\[::1\])/.test(location.hostname))
  window.addEventListener("load",()=>navigator.serviceWorker.register("/sw.js").catch(()=>{}));
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();PWA_EVT=e;try{if(view&&view.name==="today")render(true)}catch(_){}});
window.addEventListener("appinstalled",()=>{PWA_EVT=null;try{localStorage.setItem("hifz.installNote","1")}catch(_){}});
function installNoteHTML(){if(pwaStandalone()||pwaSeen()||!(PWA_EVT||pwaIOS()))return "";const ar=typeof AR!=="undefined"&&AR,T=(en,a)=>ar?a:en;
  return `<div class="banner info instnote" data-noar><b>${T("Put Hifz Tracker on your home screen","ثبّت متابعة الحفظ على الشاشة الرئيسية")}</b> ${PWA_EVT?T("It opens like an app, faster, and works when the internet drops.","يفتح كتطبيق، أسرع، ويعمل عند انقطاع الإنترنت."):T("In Safari tap the Share button, then “Add to Home Screen”.","في سفاري اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».")}
    <span class="actions">${PWA_EVT?`<button type="button" class="sm primary" data-inst="1">${T("Install","ثبّت")}</button>`:""}<button type="button" class="sm" data-inst="0">${T("Not now","ليس الآن")}</button></span></div>`}
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-inst]");if(!b)return;
  if(b.dataset.inst==="1"&&PWA_EVT){try{PWA_EVT.prompt();await PWA_EVT.userChoice}catch(_){}PWA_EVT=null}
  try{localStorage.setItem("hifz.installNote","1")}catch(_){}const n=document.querySelector(".instnote");if(n)n.remove()});
