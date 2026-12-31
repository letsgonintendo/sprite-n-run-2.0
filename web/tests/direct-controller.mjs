// Direktversuch GameCube: WebHID 057e:2073, generisches
// HID-Parsing, Web Bluetooth nur Standard-Services, iOS-Grenze.
import assert from 'node:assert'; import fs from 'node:fs';
const root=new URL('../',import.meta.url).pathname;
const html=fs.readFileSync(root+'index.html','utf8');
const menus=fs.readFileSync(root+'src/menus.js','utf8');
const basic=fs.readFileSync(root+'src/basic.js','utf8');
const direct=fs.readFileSync(root+'src/direct-controller.js','utf8');
const mod=await import(root+'src/direct-controller.js');
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
ok(mod.GAMECUBE_USB.vendorId===0x057e&&
   mod.GAMECUBE_USB.productId===0x2073,'usb ids');
ok(mod.directControllerSupport({}).webHid===false&&
   mod.directControllerSupport({}).webBluetooth===false,
  'ios safari kein webhid/bluetooth');
ok(mod.directControllerSupport({hid:{requestDevice(){}},
  bluetooth:{requestDevice(){}}}).webHid===true,'chrome support');
// Generischer Deskriptor: 4 Buttons (Page 0x09), X/Y 8bit,
// Hat 4bit. Kein proprietaeres Nintendo-Layout geraten.
const collections=[{usagePage:1,usage:5,inputReports:[{reportId:1,
  items:[
    {reportSize:1,reportCount:4,usages:[
      0x090001,0x090002,0x090003,0x090004],
     logicalMinimum:0,logicalMaximum:1},
    {reportSize:4,reportCount:1,isAbsolute:true,usages:[],
     logicalMinimum:0,logicalMaximum:0},
    {reportSize:8,reportCount:1,usages:[0x010030],
     logicalMinimum:0,logicalMaximum:255},
    {reportSize:8,reportCount:1,usages:[0x010031],
     logicalMinimum:0,logicalMaximum:255},
    {reportSize:4,reportCount:1,usages:[0x010039],
     logicalMinimum:0,logicalMaximum:7},
  ]}]}];
// Byte0: Button0+2 an; X=255, Y=0, Hat=2 (rechts)
const parsed=mod.parseGenericHidReport(collections,1,
  new Uint8Array([0b0101,255,0,2]));
ok(parsed.usable,'generic usable');
ok(parsed.buttons[0].pressed&&!parsed.buttons[1].pressed&&
   parsed.buttons[2].pressed,'buttons geparst');
ok(parsed.axes[0]===1&&parsed.axes[1]===-1,'achsen geparst');
ok(parsed.buttons[15].pressed,'hat rechts = steuerkreuz');
// Vendor-opaque Report: nichts raten
const opaque=mod.parseGenericHidReport(
  [{usagePage:0xff00,usage:1,inputReports:[{reportId:10,
    items:[{reportSize:8,reportCount:8,usages:[],
      logicalMinimum:0,logicalMaximum:255}]}]}],
  10,new Uint8Array([1,2,3,4,5,6,7,8]));
ok(!opaque.usable,'vendor opaque nicht geraten');
// UI + ehrliche Texte
for(const frag of ['edDirectHid','edDirectBluetooth',
  'edDirectStatus','WebHID: GameCube per USB-C öffnen',
  'iOS Safari','057e:2073','Kein\n        Fake-Pairing'])
  ok(menus.includes(frag),'ui '+frag);
for(const frag of ['requestDevice','vendorId: GAMECUBE_USB.vendorId',
  'productId: GAMECUBE_USB.productId','inputreport',
  'acceptAllDevices: true','human_interface_device',
  'proprietäres BLE-Protokoll','0 Reports',
  'Rohbytes (lokal'])
  ok(direct.includes(frag)||html.includes(frag),'direct '+frag);
// Keine Init-Bytes senden, keine Geraete-ID anzeigen
ok(!direct.includes('sendReport')&&
   !direct.includes('sendFeatureReport'),'keine init bytes');
ok(!direct.includes('device.id')&&
   !direct.includes('serialNumber'),'keine private ids');
// Virtuelles Gamepad nur nach verwertbarem Report
ok(direct.includes('state.opened && state.usable'),
  'virtual pad erst nach report');
ok(menus.includes('directPad()')&&basic.includes('directPad()'),
  'menue+spiel sehen direct pad');
ok(html.includes('online-165'),'cache online-165');
console.log(`direct-controller ${n} ok`);
