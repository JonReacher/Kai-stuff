// Whole USD in the game economy. The officer's issued sidearm is free.
export const catalog={
  guns:[
    {id:'g17',name:'Glock 17 Gen 5',price:0,mag:17,kick:1,ads:1,
      type:['Duty','Servicio'],note:['The issued full-size sidearm. Balanced handling and recoil.','Arma reglamentaria de tamaño completo. Manejo y retroceso equilibrados.']},
    {id:'revolver',name:'.38 Special',caliber:'.38 SPL',price:459,mag:6,kick:1.24,ads:1.09,delay:.32,compatible:[],
      type:['Revolver','Revólver'],note:['Six rounds and a double-action trigger. Fixed sights only.','Seis balas y gatillo de doble acción. Solo miras fijas.']},
    {id:'g19',name:'Glock 19 Gen 6',price:539,mag:15,kick:1.08,ads:1.18,
      type:['Compact','Compacta'],note:['Faster to aim, with a smaller magazine and more recoil.','Apunta más rápido, con menos capacidad y mayor retroceso.']},
    {id:'fn509',name:'FN 509',price:629,mag:17,kick:.91,ads:1.04,compatible:['optic','reflex'],
      type:['Duty','Servicio'],note:['A full-size sidearm with a light, quick sight picture.','Pistola de servicio con encare rápido y poco retroceso.']},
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
      note:['Five extra rounds in the loaded magazine. Reserve ammunition stays the same.','Cinco balas más en el cargador. La reserva no cambia.']}
  ]
}

// Snapshot at deployment. Other tabs can update the save without changing a
// running mission or reading browser storage during a simulation frame.
export function loadout(catalog,state,id=state.equipped,mods=state.builds[id]||[]) {
  const gun=catalog.guns.find(g=>g.id===id)
  return {gun,mods,mag:gun.mag+(mods.includes('mag')?5:0),reserve:gun.mag*4,
    kick:gun.kick*(mods.includes('comp')?.8:1),ads:gun.ads}
}
