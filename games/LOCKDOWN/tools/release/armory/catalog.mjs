// Whole USD in the game economy. The officer's issued sidearm is free.
export const catalog={
  guns:[
    {id:'g17',name:'Glock 17 Gen 5',price:0,mag:17,kick:1,ads:1,compatible:['optic','reflex','comp','mag'],
      type:['Duty','Servicio'],note:['The issued full-size sidearm. Balanced handling and recoil.','Arma reglamentaria de tamaño completo. Manejo y retroceso equilibrados.']},
    {id:'revolver',name:'.38 Special',caliber:'.38 SPL',price:459,mag:6,kick:1.24,ads:1.09,delay:.32,compatible:[],
      type:['Revolver','Revólver'],note:['Six rounds and a double-action trigger. Fixed sights only.','Seis balas y gatillo de doble acción. Solo miras fijas.']},
    {id:'g19',name:'Glock 19 Gen 6',price:539,mag:15,kick:1.08,ads:1.18,compatible:['optic','reflex','comp','mag'],
      type:['Compact','Compacta'],note:['Faster to aim, with a smaller magazine and more recoil.','Apunta más rápido, con menos capacidad y mayor retroceso.']},
    {id:'fn509',name:'FN 509',price:629,mag:17,kick:.91,ads:1.04,compatible:['optic','reflex'],
      type:['Duty','Servicio'],note:['A full-size sidearm with a light, quick sight picture.','Pistola de servicio con encare rápido y poco retroceso.']},
    {id:'custom9',name:'Pistol 9mm Custom',price:749,mag:17,kick:.96,ads:1.08,delay:.15,
      compatible:['micro','bridge','shortcan','longcan','shroud','compact','flood'],
      type:['Modular','Modular'],note:['Starts with iron sights. Choose a rail sight, a suppressor and a light.','Incluye miras abiertas. Elige una mira de riel, un silenciador y una linterna.']},
    {id:'deagle',name:'Desert Eagle',caliber:'.50 AE',price:1899,mag:7,kick:1.65,ads:.79,delay:.29,compatible:[],
      type:['Pistol','Pistola'],note:['A seven-round pistol with strong recoil and fixed sights.','Pistola de siete cartuchos con retroceso intenso y miras fijas.']},
    {id:'ar15',name:'AR-15 SLR',caliber:'5.56 mm',price:1599,mag:30,kick:.76,ads:.82,delay:.116,long:true,compatible:['optic','reflex'],
      type:['Carbine','Carabina'],note:['Low recoil and a 30-round magazine. Starts with iron sights.','Poco retroceso y cargador de 30 cartuchos. Incluye miras mecánicas.']},
    {id:'ak74',name:'AK-74M',caliber:'5.45 mm',price:1799,mag:30,kick:.86,ads:.78,delay:.125,long:true,compatible:['optic','reflex'],
      type:['Rifle','Fusil'],note:['A full-length rifle with a folding stock and an open rear sight.','Fusil con culata plegable y alza abierta.']},
    {id:'benelli',name:'Benelli M4',caliber:'12 ga',price:2049,mag:7,kick:1.56,ads:.74,delay:.37,shellTime:.68,long:true,compatible:['optic','reflex'],
      type:['Shotgun','Escopeta'],note:['Seven slugs and a ghost ring sight. Fire to interrupt a reload.','Siete cartuchos y mira de anillo. Dispara para interrumpir la recarga.']}
  ],
  attachments:[
    {id:'optic',name:'Dot sight',es:'Punto rojo',slot:'sight',price:299,
      note:['A window sight with an illuminated aiming point. Includes the mount.','Mira de punto rojo iluminado. Incluye el soporte.']},
    {id:'reflex',name:'SCAR reflex',es:'Réflex SCAR',slot:'sight',price:189,
      note:['A tube sight with an illuminated aiming point. Replaces the current optic.','Mira tubular con punto iluminado. Sustituye a la mira actual.']},
    {id:'comp',name:'Compensator',es:'Compensador',slot:'muzzle',price:109,
      note:['Reduces muzzle rise by 20% on each shot.','Reduce un 20% la elevación del arma al disparar.']},
    {id:'mag',name:'Magazine +5',es:'Cargador +5',slot:'magazine',price:49,
      note:['Five extra rounds in the loaded magazine. Reserve ammunition stays the same.','Cinco balas más en el cargador. La reserva no cambia.']},
    {id:'micro',name:'Micro dot',es:'Micropunto',slot:'sight',price:219,
      note:['A close red dot on a full-length rail. The wide window makes the point easy to find.','Punto rojo cercano sobre un riel largo. La ventana amplia facilita la puntería.']},
    {id:'bridge',name:'Dot + laser',es:'Punto y láser',slot:'sight',price:349,ads:.96,
      note:['A forward dot sight and side laser on a bridge mount. The laser marks your aim from the hip.','Punto rojo adelantado y láser lateral sobre un puente. El láser marca el tiro desde la cadera.']},
    {id:'shortcan',name:'Short suppressor',es:'Silenciador corto',slot:'muzzle',price:269,suppressed:true,kick:.94,ads:.98,
      note:['Reduces flash and report while keeping the pistol quick to aim. Suspects still hear shots.','Reduce el fogonazo y el ruido sin perder agilidad. El sospechoso aún oye los disparos.']},
    {id:'longcan',name:'Long suppressor',es:'Silenciador largo',slot:'muzzle',price:379,suppressed:true,kick:.87,ads:.92,
      note:['Reduces flash, report and recoil. The longer barrel takes more time to raise.','Reduce el fogonazo, el ruido y el retroceso. El cañón largo tarda más en subir.']},
    {id:'shroud',name:'Rail suppressor',es:'Silenciador de riel',slot:'muzzle',price:449,suppressed:true,kick:.80,ads:.85,
      note:['The heaviest suppressor gives the lowest recoil. Lights fit on the lower rail.','El silenciador más pesado reduce más el retroceso. Las linternas se montan debajo.']},
    {id:'compact',name:'Spot light',es:'Luz de enfoque',slot:'light',price:99,
      note:['A narrow beam follows the sights. It dims when sprinting or reloading.','Un haz estrecho sigue la mira. Se atenúa al correr o recargar.']},
    {id:'flood',name:'Flood light',es:'Luz amplia',slot:'light',price:139,ads:.98,
      note:['A wide beam lights nearby cover and doorways. It dims when sprinting or reloading.','Un haz amplio ilumina las zonas cercanas y las puertas. Se atenúa al correr o recargar.']}
  ]
}

// Snapshot at deployment. Other tabs can update the save without changing a
// running mission or reading browser storage during a simulation frame.
export function loadout(catalog,state,id=state.equipped,mods=state.builds[id]||[]) {
  const gun=catalog.guns.find(g=>g.id===id)
  const kit={gun,mods,mag:gun.mag+(mods.includes('mag')?5:0),reserve:gun.mag*4,
    kick:gun.kick*(mods.includes('comp')?.8:1),ads:gun.ads}
  for(const part of catalog.attachments){
    if(!mods.includes(part.id))continue
    if(part.kick)kit.kick*=part.kick
    if(part.ads)kit.ads*=part.ads
    if(part.suppressed)kit.suppressed=true
    if(part.slot==='light')kit.light=part.id
  }
  return kit
}
