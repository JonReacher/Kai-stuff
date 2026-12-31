function supportChanges(html){
 function change(from,to){
  if(html.split(from).length!==2)throw Error('Expected one match for '+from.slice(0,80))
  html=html.replace(from,()=>to)
 }
 // Muzzle lights are part of the scene even between flashes. Keep the
 // compiled shader and all original lighting, but skip zero-energy lights.
 change('getPointLightInfo( pointLight, geometryPosition, directLight );',
 'if ( any( notEqual( pointLight.color, vec3(0.0) ) ) ) {\n\t\tgetPointLightInfo( pointLight, geometryPosition, directLight );')
 change('material, reflectedLight );\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )',
 'material, reflectedLight );\n\t\t}\n\t}\n\t#pragma unroll_loop_end\n#endif\n#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )')
 // When the player turns off reflections, do not sample the released target.
 change('vec3 ref=texture2D(tDiffuse,uv).rgb*.32;', 'vec3 color=base*edge;\n if(shine>0.){\n vec3 ref=texture2D(tDiffuse,uv).rgb*.32;')
 change('vec3 color=mix(base,ref*(.94+stone*.25),shine*(.12+.42*fres))*edge;', 'color=mix(base,ref*(.94+stone*.25),shine*(.12+.42*fres))*edge;\n }')
 // The uploaded module draws its own tactical map. Match src/main.js.
 change('color:#ff985b', 'color:var(--accent)')
 change('fillStyle="#ff985b"', 'fillStyle="#80c4ff"')
 change('fillStyle="#ff7a42"', 'fillStyle="#54adff"')
 // Avoid a synchronous layout measurement after the HUD style changes.
 change(',h=Ye("compass").clientWidth*.36;i.style.left="calc(50% + "+dt(c*376/Math.PI,-h,h)+"px)"',
 ';i.style.left="calc(50% + clamp(-36%, "+c*376/Math.PI+"px, 36%))"')
 change('function _c(){const A=De.p','let lastRadioHTML;function _c(){const A=De.p')
 change('Ye("radio").innerHTML!==a&&(Ye("radio").innerHTML=a)','lastRadioHTML!==a&&(lastRadioHTML=a,Ye("radio").innerHTML=a)')
 return html
}
