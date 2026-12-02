"use strict";
/* ---------- Açılış ---------- */
{setCW();home("yaz");Hesap.sync();route()}
document.fonts?.ready.then(()=>{if(S)cards.forEach(c=>c.full.querySelectorAll("textarea").forEach(grow))});
(async()=>{try{ai=window.claude&&claude.use?await claude.use("sample"):null}catch(e){ai=null}
  if(ai){const l=await ai.limits().catch(()=>null);if(!(l&&l.images))$("#photoBtn").hidden=true}})();
