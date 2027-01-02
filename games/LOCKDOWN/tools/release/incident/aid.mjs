// Draw only when treatment is possible, bleeding or slowed. Touch
// uses the same hold state and pointer capture as the other HUD buttons.
function medicalHUD() {
  const panel=document.createElement('div')
  panel.id='aidPanel'
  panel.hidden=true
  const row=(key,label)=>'<button data-key="'+key+'"><kbd></kbd><span>'+label+
    ' ×<b></b></span><small>'+aidTimes[key]+' s</small></button>'
  panel.innerHTML=`
    <style>
      #aidPanel{position:absolute;left:3vw;top:4vh;min-width:207px;max-width:67vw;
        font:600 clamp(15px,1.15vw,20px) Cond;background:#0b1016eb;
        border-left:3px solid #ff685c;padding:.5em .68em;text-shadow:none}
      #aidPanel header,#aidPanel button{display:flex;align-items:center;gap:.65em}
      #aidPanel header{font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#ff8a7c}
      #aidPanel header span{display:flex;align-items:center;gap:.36em}
      #aidPanel svg{height:1em;width:.75em;fill:currentColor;stroke:none}
      #aidPanel small{margin-left:auto;font:500 .7em Mono;color:#d6dee6;letter-spacing:0}
      #aidPanel button{border-top:1px solid #ffffff24;justify-content:flex-start;
        width:100%;margin-top:.35em;padding:.35em 0 0;pointer-events:none;
        background:linear-gradient(90deg,#994039 0 var(--done),transparent var(--done))}
      #aidPanel button:hover{color:inherit}
      #aidPanel button:disabled{opacity:.48}
      #aidPanel kbd{min-width:2em;text-align:center;line-height:1.4;font-size:.78em;padding:.08em .34em}
      #aidPanel footer{font:600 .84em Barlow;color:#ffd29b;margin-top:.35em}
      #aidPanel.bound{border-color:#ffd29b;min-width:0}
      #aidPanel.bound footer{margin:0;font-size:1em}
      #aidPanel.touch button:enabled{min-height:43px;touch-action:none;pointer-events:auto;background-color:#ffffff0b;padding:.25em .45em}
      #aidPanel.touch kbd{display:none}
      @media(max-height:450px){#aidPanel{top:2vh;padding:.28em .5em;font-size:14px}
        #aidPanel.touch button:enabled{min-height:38px;margin-top:.18em}}
    </style>
    <header><span><svg viewBox="0 0 12 16"><path d="M6 0C5 4 0 7 0 10a6 6 0 0 0 12 0C12 7 7 4 6 0Z"/></svg><b id="injury">Bleeding</b></span><small id="aidHint"></small></header>`+
    row('bandage','Bandage')+row('tourniquet','Tourniquet')+row('medkit','Medkit')+
    '<footer id="aidCost"></footer>'
  jn.append(panel)
  const header=panel.querySelector('header')
  const rows=Array.from(panel.querySelectorAll('button'),button=>({
    button,key:button.dataset.key,code:button.querySelector('kbd'),count:button.querySelector('b')
  }))
  return function update(p) {
    const {aid,bleed}=p
    const canHeal=aid.medkit>0&&p.hp<100
    const hidden=!p.hp||!bleed&&!canHeal&&!!aid.tourniquet
    if(panel.hidden!==hidden)panel.hidden=hidden
    if(hidden)return
    panel.classList.toggle('touch',dA&&!$e.using)
    panel.classList.toggle('bound',!bleed&&!canHeal)
    header.hidden=!bleed&&!canHeal
    fn('injury',p.downed?'Downed':bleed?'Bleeding':'Wounded')
    fn('aidHint',aid.active?Math.floor(aid.progress*100+1e-7)+'%':aid.bandage||aid.tourniquet||canHeal?'Hold to treat':'No supplies')
    fn('aidCost',p.downed?'Crawl to cover · Treat to get up':!aid.tourniquet?'Tourniquet on · Speed −15%':
      bleed?'Tourniquet · Speed −15%':'Medkit · +'+armoryCatalog.medkit.heal+' HP')
    for(const {button,key,code,count} of rows){
      button.hidden=key==='medkit'?!canHeal:!bleed
      button.disabled=!aid[key]
      const label=Zt.name(key,$e.using)
      if(code.textContent!==label)code.textContent=label
      if(count.textContent!==String(aid[key]))count.textContent=aid[key]
      button.style.setProperty('--done',(aid.active===key?aid.progress*100:0)+'%')
    }
  }
}

export function bindAid({replace}) {
  replace('map:"KeyM",pause:"Backquote"', 'bandage:"KeyB",tourniquet:"KeyT",medkit:"KeyH",map:"KeyM",pause:"Backquote"')
  replace('leanRight:"R5",map:8,pause:9', 'leanRight:"R5",bandage:4,tourniquet:5,medkit:12,map:8,pause:9')
  replace('map:["Tactical map","Mapa táctico"]',
    'bandage:["Hold to bandage","Mantener para vendar"],tourniquet:["Hold for tourniquet","Mantener para aplicar torniquete"],medkit:["Hold to use medkit","Mantener para usar botiquín"],map:["Tactical map","Mapa táctico"]')
  replace('aim:"aim",use:"KeyF"', 'aim:"aim",use:"KeyF",bandage:"bandage",tourniquet:"tourniquet",medkit:"medkit"')
  replace('KeyF:this.interacting,KeyQ:this.lean',
    'bandage:this.held("bandage"),tourniquet:this.held("tourniquet"),medkit:this.held("medkit"),KeyF:this.interacting,KeyQ:this.lean')
  replace('for(let A of document.querySelectorAll("#touch>*"))',
    medicalHUD+'\nconst updateAid=medicalHUD();for(let A of document.querySelectorAll("#touch>*,#aidPanel button"))')
  replace('Ye("hurt").style.opacity=A.damage',
    'updateAid(A),Ye("hurt").style.opacity=A.bleed?Math.max(A.damage,.18+.08*Math.cos(De.timer*5)):A.damage')
}
