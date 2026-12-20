// Coordinates are in chart units. The camera turns the chart for portrait play.
export const colors = ['#fa5045', '#2878ef', '#ffb51b', '#12af85', '#955ee3', '#ec689a', '#158fae'];
export const types = ['circle', 'square', 'hexagon', 'diamond', 'triangle', 'star'];
export const names = ['Circle', 'Square', 'Hexagon', 'Diamond', 'Triangle', 'Star'];
export const cities = [
  {
    name: 'Port Azure', description: 'A broad tidal channel with room to grow.',
    start: [2, 8, 3, 1, 20, 9, 7, 17, 4],
    // Each bank is a piecewise linear function of y.
    river: [[-600,330,460],[10,354,491],[147,490,620],[208,490,620],[378,627,759],
      [543,627,759],[655,749,873],[719,784,1110],[719.5,784,1196],[850,814,1540],[1600,910,2800]],
    stations: [
      [165,266,0],[355,266,2],[520,431,1],[874,431,3],[1060,431,0],[1228,599,2],
      [193,610,3],[341,610,0],[766,185,4],[925,185,0],
      [462,695,4],[650,695,0],[1038,267,1],[1236,267,0],
      [257,433,1],[948,610,5],[1138,149,3],[475,570,2],[1230,401,4],
      [335,152,0],[790,569,0],[168,732,2],[508,284,3],[1097,676,0],
      [645,146,1],[366,448,0],[1089,543,1],[162,151,4],[563,723,0],[1270,716,5]
    ],
    routes: [[0,1,2,3,4,5],[6,7,2,8,9],[10,11,3,12,13]],
    labels: [[230,174,'WEST END'],[326,509,'OLD TOWN'],[771,317,'NORTH BANK'],
      [1152,368,'EAST PARK'],[566,631,'SOUTH QUAY'],[1265,708,'THE DOCKS']],
    parks: [[-14,160,151,96],[322,254,96,62],[635,5,110,74],[957,524,98,66],
      [1303,550,162,108],[1164,61,105,82],[261,795,171,105],[467,564,58,46],[1434,330,62,80],[99,504,86,54],[557,880,120,65]],
    light: [1037,773], boats: [[475,103,0.86],[616,279,0.62],[692,515,-0.25],[871,705,1.5],[1271,837,1.32],[708,820,0.1]],
    waterLabel: [1155,819,'Azure Bay',0.18]
  },
  {
    name: 'Cedar Bend', description: 'A winding river through wooded hills.',
    start: [1, 2, 3, 7, 16, 8, 6, 4, 9],
    river: [[-700,1290,1390],[10,1080,1190],[159,849,972],[331,849,972],[506,489,591],[698,489,591],[853,283,389],[1650,-200,-100]],
    stations: [
      [182,515,3],[375,322,0],[603,322,1],[799,518,2],[1030,518,0],[1218,330,4],
      [245,206,4],[375,512,1],[608,702,0],[762,702,3],
      [1038,234,2],[1001,720,1],[1238,720,0],[201,709,0],[1148,150,5],
      [1051,305,3],[696,495,0],[525,189,2],[1088,636,4],[420,620,1],[197,361,2],
      [786,327,3],[1242,498,0],[393,162,1],[693,565,0],[890,618,4]
    ],
    routes: [[0,1,2,3,4,5],[6,1,7,8,9],[10,3,11,12]],
    labels: [[418,243,'THE HEIGHTS'],[1152,191,'SUNSET'],[804,620,'WEST GROVE'],[234,612,'CEDAR PARK']],
    parks: [[95,280,168,134],[530,67,200,83],[702,581,145,137],[1394,475,213,185],[283,764,183,112],[1113,99,108,76],[1285,823,120,77],[620,346,93,54]],
    boats: [[920,289,0],[737,414,1.2],[538,617,0],[380,812,0.94]],
    waterLabel: [915,209,'Cedar River',-1.57]
  },
  {
    name: 'North Sound', description: 'Busy waterfronts and long crossings.',
    start: [1, 2, 3, 7, 8, 4, 10, 16, 9],
    river: [[-700,50,300],[40,143,457],[96,201,471],[195,458,566],[385,458,566],[517,746,1005],[641,746,1005],[857,935,1069],[1600,1251,1392]],
    stations: [
      [160,391,4],[324,555,1],[555,555,0],[738,372,3],[950,372,2],[1144,195,1],
      [177,702,2],[324,224,0],[713,224,5],[900,224,0],
      [558,667,3],[1195,617,0],[1195,372,4],[217,546,0],[1093,730,1],[787,126,3],
      [610,371,0],[426,715,2],[1220,254,0],[704,636,5],[1063,484,1],
      [677,768,0],[197,203,1],[938,151,3],[356,416,0],[1241,732,2]
    ],
    routes: [[0,1,2,3,4,5],[6,1,7,8,9],[10,2,11,12,4]],
    labels: [[239,304,'WEST BANK'],[867,302,'MIDTOWN'],[468,645,'SOUTH PORT'],[1100,523,'HARBOR HILL']],
    parks: [[376,321,69,134],[42,634,145,134],[680,10,127,194],[1378,178,198,162],[1138,715,140,75],[593,922,205,124],[931,350,73,54]],
    light: [926,566], boats: [[426,95,-0.74],[509,320,0],[711,452,1],[822,655,-0.18],[970,798,0.76]],
    waterLabel: [813,559,'The Sound',0]
  }
];

export const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);
export const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
export function banks(city, y) {
  const r = city.river;
  let i = 1;
  while (i < r.length-1 && r[i][0] < y) i++;
  const a = r[i-1], b = r[i], t = (y-a[0])/(b[0]-a[0]);
  return [a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
}
export function wet(city,p) {
  const [l,r] = banks(city,p.y);
  return p.x > l && p.x < r;
}
export function segment(a,b,city) {
  // Round a 45-degree elbow with a quadratic fillet. Sample by arc length
  // so vehicles, bridge decks and pointer hits all use exactly the same path.
  const dx = b.x-a.x, dy = b.y-a.y;
  const m = Math.min(Math.abs(dx),Math.abs(dy));
  let k = {x:a.x+Math.sign(dx)*m, y:a.y+Math.sign(dy)*m};
  if (a.id > b.id) k = {x:b.x-Math.sign(dx)*m, y:b.y-Math.sign(dy)*m};
  let points = [a];
  const bend = Math.min(38,distance(a,k)*0.48,distance(b,k)*0.48);
  if (bend > 0.1) {
    const p = mix(k,a,bend/distance(k,a)), q = mix(k,b,bend/distance(k,b));
    for (let n=0; n<=10;n++) {
      const t = n/10;
      points.push(mix(mix(p,k,t),mix(k,q,t),t));
    }
  }
  points.push(b);
  const lengths = [0];
  for (let i=1;i<points.length;i++) lengths.push(lengths[i-1]+distance(points[i-1],points[i]));
  const length = lengths.at(-1);
  function at(d) {
    let i = 1;
    while(i<lengths.length-1 && d>lengths[i]) i++;
    return mix(points[i-1],points[i],(d-lengths[i-1])/(lengths[i]-lengths[i-1] || 1));
  }
  const spans = [];
  for(let d=0; d<=length; d+=3) {
    if (!wet(city,at(d))) continue;
    if (!spans.length || d-spans.at(-1)[1]>12) spans.push([d,d]);
    else spans.at(-1)[1]=d;
  }
  return {points,length,at,spans:spans.filter(([a,b])=>b-a>6)};
}
