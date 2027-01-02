// Whole USD in the game economy. The officer's issued sidearm is free.
export const catalog={
  medkit:{price:50,heal:50,seconds:3},
  guns:[
    {id:'g17',name:'Glock 17 Gen 5',caliber:'9×19 mm',price:0,mag:17,damage:40,kick:1,ads:1,
      type:['Duty','Servicio'],note:['The issued full-size sidearm. Balanced handling and recoil.','Arma reglamentaria de tamaño completo. Manejo y retroceso equilibrados.']},
    {id:'revolver',name:'.38 Special',caliber:'.38 SPL',price:459,mag:6,damage:75,kick:2.7,recovery:7.5,ads:1.09,delay:.32,
      type:['Revolver','Revólver'],note:['Six-round cylinder. Only sight and barrel attachments fit.','Tambor de seis balas. Solo admite miras y accesorios de cañón.']},
    {id:'g19',name:'Glock 19 Gen 6',caliber:'9×19 mm',price:539,mag:15,damage:35,kick:1.08,ads:1.18,
      type:['Compact','Compacta'],note:['Faster to aim, with a smaller magazine and more recoil.','Apunta más rápido, con menos capacidad y mayor retroceso.']},
    {id:'fn509',name:'FN 509',caliber:'9×19 mm',price:629,mag:17,damage:44,kick:.91,ads:1.04,
      type:['Duty','Servicio'],note:['A full-size sidearm with a light, quick sight picture.','Pistola de servicio con encare rápido y poco retroceso.']},
    {id:'custom9',name:'Custom Glock',caliber:'9×19 mm',price:749,mag:17,damage:38,kick:.96,ads:1.08,delay:.15,
      type:['Modular','Modular'],note:['A rail-equipped pistol with a faster trigger and lighter recoil than the issued Glock.','Pistola con riel, gatillo más rápido y menos retroceso que la Glock reglamentaria.']},
    {id:'m1911',name:'Colt 1911',caliber:'.45 ACP',price:899,mag:7,damage:60,kick:1.55,recovery:9,ads:.96,delay:.21,
      type:['Pistol','Pistola'],note:['A seven-round sidearm with heavier hits and more recoil than the issued Glock.','Pistola de siete cartuchos con más daño y retroceso que la Glock reglamentaria.']},
    {id:'deagle',name:'Desert Eagle',caliber:'.50 AE',price:1899,mag:7,damage:90,kick:3.4,recovery:6.8,ads:.79,delay:.29,
      type:['Pistol','Pistola'],note:['A heavy pistol with strong recoil and a seven-round stock magazine.','Pistola pesada de retroceso intenso con cargador de siete cartuchos de serie.']},
    {id:'mp7',name:'MP7 A1',caliber:'4.6×30 mm',price:1399,mag:40,damage:21,kick:.76,recovery:19,ads:.95,
      delay:60/900,automatic:true,armorPierce:.2,long:true,
      type:['Submachine gun','Subfusil'],note:['Hold fire for full auto. Each round has a 20% chance to pierce body armor.','Mantén pulsado para disparar en automático. Cada bala tiene un 20 % de probabilidad de perforar el blindaje.']},
    {id:'ar15',name:'AR-15 SLR',caliber:'5.56×45 mm',price:1599,mag:30,damage:57,kick:.76,ads:.82,delay:.116,long:true,
      type:['Carbine','Carabina'],note:['Low recoil and a 30-round magazine. Starts with iron sights.','Poco retroceso y cargador de 30 cartuchos. Incluye miras mecánicas.']},
    {id:'ak74',name:'AK-74M',caliber:'5.45×39 mm',price:1799,mag:30,damage:63,kick:.86,ads:.78,delay:.125,long:true,
      type:['Rifle','Fusil'],note:['A full-length rifle with a folding stock and an open rear sight.','Fusil con culata plegable y alza abierta.']},
    {id:'benelli',name:'Benelli M4',caliber:'12 ga',price:2049,mag:7,damage:20,kick:1.56,ads:.74,delay:.37,shellTime:.68,long:true,
      type:['Shotgun','Escopeta'],note:['Eight pellets per shell. Fire to interrupt a reload after loading a round.','Ocho perdigones por cartucho. Dispara para interrumpir la recarga tras cargar un cartucho.']}
  ],
  attachments:[
    {id:'mag',name:'Magazine +5',es:'Cargador +5',slot:'magazine',price:49,
      note:['Adds five rounds to loaded capacity. Reserve ammunition stays the same.','Añade cinco cartuchos a la capacidad del arma. La reserva no cambia.']},
    {id:'optic',name:'Dot sight',es:'Punto rojo',slot:'sight',price:299,
      note:['A window sight with an illuminated aiming point. Includes the mount.','Mira de punto rojo iluminado. Incluye el soporte.']},
    {id:'reflex',name:'SCAR reflex',es:'Réflex SCAR',slot:'sight',price:189,
      note:['A tube sight with an illuminated aiming point. Replaces the current optic.','Mira tubular con punto iluminado. Sustituye a la mira actual.']},
    {id:'micro',name:'Micro dot',es:'Micropunto',slot:'sight',price:219,
      note:['A close red dot with a wide window.','Punto rojo cercano con ventana amplia.']},
    {id:'bridge',name:'Bridge dot',es:'Punto avanzado',slot:'sight',price:249,ads:.96,
      note:['A forward-mounted dot sight. A separate laser fits all guns except the .38.','Mira de punto adelantada. El láser se vende por separado y no es compatible con el .38.']},
    {id:'laser',name:'Laser',es:'Láser',slot:'laser',price:100,
      note:['Projects a red beam from the rail to the point of aim.','Proyecta un haz rojo desde el riel hasta el punto de mira.']},
    {id:'compact',name:'Spot light',es:'Luz de enfoque',slot:'flashlight',price:99,
      note:['A narrow beam follows the sights. It dims when sprinting or reloading.','Un haz estrecho sigue la mira. Se atenúa al correr o recargar.']},
    {id:'flood',name:'Flood light',es:'Luz amplia',slot:'flashlight',price:139,ads:.98,
      note:['A wide beam lights nearby cover and doorways. It dims when sprinting or reloading.','Un haz amplio ilumina las zonas cercanas y las puertas. Se atenúa al correr o recargar.']},
    {id:'comp',name:'Compensator',es:'Compensador',slot:'barrel',price:109,kick:.8,
      note:['Reduces muzzle rise by 20% on each shot.','Reduce un 20% la elevación del arma al disparar.']},
    {id:'shortcan',name:'Short suppressor',es:'Silenciador corto',slot:'barrel',price:269,suppressed:true,
      note:['Quieter report. Tightens shotgun patterns by 5%. Suspects still hear shots.','Disparo más silencioso. Reduce la dispersión de la escopeta un 5 %. Los sospechosos aún oyen los disparos.']},
    {id:'longcan',name:'Long suppressor',es:'Silenciador largo',slot:'barrel',price:379,suppressed:true,
      note:['Quieter report. Tightens shotgun patterns by 5%. Suspects still hear shots.','Disparo más silencioso. Reduce la dispersión de la escopeta un 5 %. Los sospechosos aún oyen los disparos.']},
    {id:'shroud',name:'Rail suppressor',es:'Silenciador de riel',slot:'barrel',price:449,suppressed:true,
      note:['Quieter report. Tightens shotgun patterns by 5%. Suspects still hear shots.','Disparo más silencioso. Reduce la dispersión de la escopeta un 5 %. Los sospechosos aún oyen los disparos.']},
  ]
}

catalog.guns.find(gun=>gun.id==='revolver').compatible=catalog.attachments
  .filter(part=>part.slot==='sight'||part.slot==='barrel').map(part=>part.id)

// Each transparent preview shares the stock gun's camera. Only the lamps
// need extra views for mounts that change height with another fitting.
export function previewLayers(gun) {
  const layers=['',...(gun.compatible??catalog.attachments.map(part=>part.id))]
  if(!gun.long&&layers.includes('compact'))layers.push('lower-compact','lower-flood')
  if(gun.id==='custom9')layers.push('bridge-compact','bridge-flood')
  return layers
}

// Snapshot at deployment. Other tabs can update the save without changing a
// running mission or reading browser storage during a simulation frame.
export function loadout(catalog,state,id=state.equipped,mods=state.builds[id]||[]) {
  const gun=catalog.guns.find(g=>g.id===id)
  if(gun.compatible)mods=mods.filter(id=>gun.compatible.includes(id))
  const kit={gun,mods,mag:gun.mag+(mods.includes('mag')?5:0),reserve:gun.mag*4,
    kick:gun.kick*1.35,ads:gun.ads,delay:gun.delay??.16,reload:gun.shellTime??1.85}
  for(const part of catalog.attachments){
    if(!mods.includes(part.id))continue
    if(part.kick)kit.kick*=part.kick
    if(part.ads)kit.ads*=part.ads
    if(part.suppressed)kit.suppressed=true
    if(part.slot==='flashlight')kit.light=part.id
    if(part.slot==='barrel')kit.barrel=part.id
  }
  kit.aimRate=13*kit.ads
  kit.recoil=.034*kit.kick
  return kit
}
