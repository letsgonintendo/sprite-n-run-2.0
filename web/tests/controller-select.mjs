// Controller im Spiel + Charakterwahl-Reihenfolge (Leon
// 2026-12-29): Menues gingen, im Bot-Match steuerte der
// Controller nichts, weil er an P2 hing und der Bot P2
// ueberschrieb. Jetzt: erster Controller = P1 gegen Bots,
// erst P1 waehlen, dann Bot fuer Bot Character + Stufe.
import assert from 'node:assert'; import fs from 'node:fs';
import { defaultDeviceAssign, deviceAssignFor, effectivePadIndex,
  slotModelFor, characterSelectionStep, makeState, step }
  from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const menus=fs.readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=fs.readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');

// Leons Fall: Standard Tastatur+Controller, P1=Tastatur,
// P2=Controller 1, ein Controller verbunden, Bot-Modus.
const def=defaultDeviceAssign('keyboard-controller');
ok(def[0]==='keyboard'&&def[1]==='pad0','Standard P1 Tastatur P2 Pad');
ok(effectivePadIndex(0,def,'cpu','keyboard-controller',1)===0,
  'Bot-Modus: erster Controller steuert P1');
ok(effectivePadIndex(1,def,'cpu','keyboard-controller',1)===-1,
  'Bot-Slot bekommt nie den Controller');
const a0=deviceAssignFor(0,def,'cpu','keyboard-controller',1);
ok(a0.padIndex===0&&a0.keyboardMouse&&a0.touch,
  'P1: Controller + Tastatur + Touch im Solo');
// Explizite Zuordnung P1=Controller 2 bleibt, wenn verbunden;
// fehlt er, faellt der erste verbundene auf P1 zurueck.
const explicit=['pad1','keyboard','pad0','pad2'];
ok(effectivePadIndex(0,explicit,'cpu','keyboard-controller',2)===1,
  'explizit P1=Controller 2 respektiert');
ok(effectivePadIndex(0,explicit,'cpu','keyboard-controller',1)===0,
  'fehlender Controller: erster verbundener steuert P1');
// Echte Mehrspieler: Zuordnung exakt wie bisher.
ok(effectivePadIndex(0,def,'2p','keyboard-controller',1)===-1&&
   effectivePadIndex(1,def,'2p','keyboard-controller',1)===0,
  '2P Tastatur+Controller: Controller bleibt P2');
ok(effectivePadIndex(0,defaultDeviceAssign('controller'),
     '2p','controller',2)===0&&
   effectivePadIndex(1,defaultDeviceAssign('controller'),
     '2p','controller',2)===1,'Nur-Controller: Pad1=P1 Pad2=P2');

// Slot-Modell: fehlendes Geraet = Bot, auch in 2P.
let slots=slotModelFor('cpu',def,'keyboard-controller',1);
ok(slots.humans.join()=== '0'&&slots.cpus.join()==='1','CPU P1 Mensch P2 Bot');
slots=slotModelFor('2p',defaultDeviceAssign('controller'),'controller',1);
ok(slots.humans.join()==='0'&&slots.cpus.join()==='1',
  '2P nur ein Controller: P2 Bot statt leerer Mensch');
slots=slotModelFor('2p',defaultDeviceAssign('controller'),'controller',2);
ok(slots.humans.join()==='0,1'&&!slots.cpus.length,'2P zwei Controller Menschen');
slots=slotModelFor('3p',def,'keyboard-controller',1);
ok(slots.humans.join()==='0,1'&&slots.cpus.join()==='2',
  '3P Tastatur+Controller Menschen, Rest Bot');
slots=slotModelFor('4p',defaultDeviceAssign('controller'),'controller',2);
ok(slots.humans.join()==='0,1'&&slots.cpus.join()==='2,3','4P zwei Bots');

// Reihenfolge: erst P1 (Solo), dann Bot Character -> Stufe.
const stepFor=(humans,cpus,chosen,cpuCharDone={},cpuDone={},
  difficultyOpen=false)=>characterSelectionStep({humans,cpus,chosen,
  cpuCharDone,cpuDone,difficultyOpen});
let st=stepFor([0],[1],[false,false]);
ok(st.kind==='human'&&st.player===0,'zuerst P1 waehlen');
st=stepFor([0],[1],[true,false]);
ok(st.kind==='cpuChar'&&st.slot===1,'dann Bot-Character');
st=stepFor([0],[1],[true,false],{1:true},{},true);
ok(st.kind==='difficulty','dann Bot-Stufe');
st=stepFor([0],[1],[true,false],{1:true},{1:true});
ok(st.kind==='ready','dann Start');
// Mehrspieler gleichzeitig: Bot erst nach allen Menschen.
st=stepFor([0,1],[2],[true,false,false]);
ok(st.kind==='human'&&st.player===1,'P2 waehlt vor Bot');
st=stepFor([0,1],[2,3],[true,true,false,false],{},{2:true});
ok(st.kind==='cpuChar'&&st.slot===3,'Bots nacheinander');

// Simulierter Controller (gespeicherte P1-Belegung: Sprung=5,
// Schnell=4) -> Input fuer P1 -> Bewegung/Aktion im Match.
const pad={axes:[1,0,0,0],
  buttons:Array.from({length:17},(_,i)=>({pressed:i===5||i===4}))};
const bindsP1={Sprung:[5],Schnellangriff:[4],Spezialangriff:[1],
  Schild:[6],Greifen:[7],Stampfattacke:[10],Leiter:[11],Sprint:[3]};
const held=a=>bindsP1[a].some(b=>pad.buttons[b].pressed);
const input={right:pad.axes[0]>0.35,left:false,up:false,down:false,
  jump:held('Sprung'),jumpPressed:held('Sprung'),
  quick:held('Schnellangriff'),quickPressed:held('Schnellangriff'),
  attack:held('Schnellangriff'),attackPressed:held('Schnellangriff'),
  special:false,shield:false,grab:false,pound:false,ladder:false,
  sprint:false};
ok(input.right&&input.jump&&input.quick,'Pad-Input P1 Bewegung/Sprung/Angriff');
const state=makeState('cpu',{map:'Grasland',botSlots:[1],
  characters:['leon','mori']});
const x0=state.players[0].x,y0=state.players[0].y;
for(let i=0;i<30;i++) step(state,[input,{}],1/60);
ok(state.players[0].x!==x0||state.players[0].vx!==0,
  'P1 bewegt sich im Match per Controller');
ok(state.players[0].y<y0||state.players[0].vy<0||
   state.players[0].attackT>0,'Sprung/Angriff kommt im Match an');

// Verdrahtung Menue -> Auswahl -> Match.
for(const frag of ['slotModelFor(selection.mode,deviceAssign,inputMode',
  'characterSelectionStep({humans,cpus,chosen',
  'function padPlayerFor(idx','padPlayerFor(idx,pads.length)',
  'Bot ${cpus.indexOf(cpuSlot)+1} wählen',
  'cpuStepActive()!==null&&player!==0'])
  ok(menus.includes(frag),'menus '+frag);
for(const frag of ['effectivePadIndex(player, list, mode, inputMode',
  'padsNow.length','state.botSlots.includes(i)'])
  ok(basic.includes(frag),'basic '+frag);
ok(html.includes('erst wählst du als <strong>Spieler 1</strong>')&&
   html.includes('gegen CPU/Bots steuert'),'Hilfe Reihenfolge+Controller P1');
ok(html.includes('online-131'),'cache online-131');
console.log(`controller-select: ${n} ok`);
