// Narrow, hand-lettered capitals for the tape and the printed barcode tag.
// Glyph advances include the space between neighboring strokes.
const letters={
 A:[33,'M3 41L15 3H17L30 41M7 30H26'],
 B:[32,'M4 3L20 3Q26 3 26 10L26 15Q26 21 22 21L5 21M4 3L5 41H21Q28 41 28 34L28 28Q28 21 21 21'],
 C:[32,'M26 9Q26 3 20 3L10 3Q3 3 4 11L4 34Q4 42 11 41L26 39'],
 D:[33,'M4 41V3L19 3Q28 3 28 12L27.5 33Q27 41 19 41Z'],
 E:[31,'M26 3L4 3V41L26.5 41M4 21L24 21'],
 F:[30,'M5 41L4 3H26M5 21H23'],
 G:[34,'M27 10Q27 3 21 3L10 3Q4 3 4 10V34Q4 41 11 41L21 41Q28 41 28 34V23H18M28 31L28 41'],
 H:[34,'M4 3V41M28 3L28 41M4 22L28 22'],
 I:[11,'M4 3L4 41'],
 J:[28,'M22 3V33Q22 41 15 41L9 41Q3 41 3 35'],
 K:[33,'M4 3L5 41M27 3L5 25M14 17L28 41'],
 L:[29,'M4 3L4 41L25 41'],
 M:[40,'M4 41L4 3L19 34L34 3V41'],
 N:[34,'M4 41V3L28 41L27.5 3'],
 O:[34,'M11 3L21 3Q28 3 28 10L28 34Q28 41 21 41L10 41Q4 41 4 34V10Q4 3 11 3Z'],
 P:[32,'M4 41L4 3L21 3Q27 3 27 10V17Q27 23 20 23H5'],
 Q:[35,'M11 3H21Q28 3 28 11V33Q28 41 21 41H11Q4 41 4 33V10Q4 3 11 3ZM18 30L30 41'],
 R:[33,'M4 41V3L21 3Q27 3 27 10V15Q27 21 20 21L4 21M18 21L28 41'],
 S:[32,'M26 9Q26 3 20 3L10 3Q4 3 4 10L4 15Q4 21 10 21L21 21Q27 21 27 28L27 34Q27 41 20 41H10Q4 41 4 36'],
 T:[31,'M2 3L27 3M14.5 3V41'],
 U:[34,'M4 3L4 34Q4 41 11 41H21Q28 41 28 34L28 3'],
 V:[33,'M3 3L15 41H17L30 3'],
 W:[45,'M3 3L11 41L21 10L31 41L41 3'],
 X:[33,'M4 3L28 41M27 3L4 41'],
 Y:[32,'M3 3L15 23L28 3M15 23L15 41'],
 Z:[32,'M4 3H27L4 41H27'],
 ' ':[17,'']
}
export function ink(text){
 let x=1
 const paths=Array.from(text.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''),(letter,i)=>{
  const [advance,d]=letters[letter]||letters[' ']
  const path='<path transform="translate('+x+' 0) rotate('+[.5,-.6,.1,-.35,.6,0,-.4][i%7]+' 15 22)" d="'+d+'"/>'
  x+=advance
  return path
 }).join('')
 return '<svg class="ink" aria-hidden="true" viewBox="0 -1 '+x+' 46" width="'+x+'" height="46">'+paths+'</svg>'
}

export function barcode(label){
 const bars=[3,2,4,2,5,3,2,2,4,5,2,5,1,3,4,2,3,2,5,2,4,2,3,4,1,3,3,2,3,3,2,5,3,2,2,2,3,5,2,4,3,1,5,4,2,4,2,1,3,2,2,3,2,4,1,5,1,3,5,2,3,1,1,3,3,5,3,2,2,2,5,4,2,3,4]
 let x=0
 const marks=bars.map((width,i)=>{
  const y=x>=167?23:1,h=x<17||x>=73&&x<89||x>=130&&x<=142||x>=167?74:55
  const rect=i%2||x>142&&x<167?'':'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+(h-(y-1))+'"/>'
  x+=width
  return rect
 }).join('')
 return '<div class="ticketName">'+ink(label)+'</div><svg class="code" viewBox="0 0 218 78" preserveAspectRatio="none" aria-hidden="true">'+marks+
  '<text x="19" y="74">6854</text><text x="91" y="74">081</text><text x="152" y="74">2</text><text x="166" y="12">2294</text></svg>'
}

export const marker='<i class="confirm" aria-hidden="true"><svg viewBox="0 0 80 80"><circle cx="40" cy="40" r="36.5"/><path d="M31 56L38 24Q39 21 40 24L52 54M34 46L47 46"/></svg></i>'
