import assert from 'node:assert';
import { createOnlineSession, createLockstep, inputToWire,
  wireToInput, stateChecksum, makeRoomCode, normalizeRoomCode,
  buildInviteLink, parseInviteCode, diagnosisText, qrEncode,
  makeFriendCode, normalizeFriendCode, addFriendLocal,
  friendRequestOutcome,
  createLobbyRegistry, filterLobbies, sanitizeLobbyEntry,
  OFFICIAL_SERVER_NAME, OFFICIAL_ROOM_CODE, normalizeServerUrl,
  resolveServerUrl, DEFAULT_SERVER_URL,
  cloudflareRoomUrl, INPUT_FIELDS,
  ONLINE_ICE_SERVERS, OPENRELAY_TURN_URLS, openRelayIceServer,
  onlineIceServers, onlineRtcConfig, MQTT_BROKERS,
  MQTT_BROKER_CONFIGS,
  mqttRoomTopic, mqttLobbyTopic, mqttConnectPacket,
  mqttSubscribePacket, mqttPublishPacket, mqttParsePublish,
  createMqttStreamParser, INPUT_PACKET_EVERY,
  inputPacketMessage, inputResyncMessages, applyInputMessage,
  adaptiveDelayFrames, encodeInputRuns, decodeInputRuns,
  mulawEncodeSample, mulawDecodeSample,
  voiceEncodeChunk, voiceDecodeChunk, VOICE_CHUNK_SAMPLES,
  sanitizeTtsText, TTS_MAX_CHARS }
  from '../src/online.js';
import { makeState, step, splitScreenViewports,
  playerCountForMode } from '../src/basic.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};
const tick=()=>new Promise(r=>setTimeout(r,5));

// Raum-Code + Einladungslink
ok(normalizeRoomCode(' snr2-ab3k9z ')==='AB3K9Z','code normalize');
ok(normalizeRoomCode('ABC')===null,'code zu kurz');
ok(normalizeRoomCode('ABCO1Z')===null,'code verwechsler raus');
const code=makeRoomCode(()=>0.5);
ok(code.length===6&&normalizeRoomCode(code)===code,'code erzeugen');
const link=buildInviteLink(
  'https://letsgonintendo.github.io/sprite-n-run-2.0/?v=x','AB3K9Z');
ok(link==='https://letsgonintendo.github.io/sprite-n-run-2.0/?join=AB3K9Z','invite link');
ok(parseInviteCode(link)==='AB3K9Z','invite parse');
ok(parseInviteCode('https://x.test/')===null,'invite leer');

// Input-Wire Roundtrip alle Felder
const full=Object.fromEntries(INPUT_FIELDS.map(f=>[f,true]));
const back=wireToInput(inputToWire(full));
ok(INPUT_FIELDS.every(f=>back[f]===true),'wire alle felder');
ok(wireToInput(0).jump===false,'wire leer');

// QR: Struktur + Finder + Format-Bereich
const qr=qrEncode(link);
ok(qr&&qr.size===qr.version*4+17,'qr groesse');
ok(qr.modules[0][0]&&qr.modules[0][6]&&qr.modules[6][0],'qr finder');
ok(qr.modules[3][3],'qr finder mitte');
ok(qrEncode('x'.repeat(500))===null,'qr zu lang null');

// Freunde lokal
ok(normalizeFriendCode(makeFriendCode(()=>0.25))!==null,'friend code');
let fr=addFriendLocal([],'Kollege','abcd-2345');
ok(!fr.error&&fr.friends.length===1,'freund speichern');
ok(addFriendLocal(fr.friends,'X','ABCD2345').error,'freund doppelt');
ok(addFriendLocal([],'X','kurz').error,'freund code ungueltig');
// Ein Kaestchen (Leon): mit/ohne Bindestrich, klein, Leerzeichen
const own='WXYZ-6789';
let out=friendRequestOutcome({rawCode:' abcd2345 ',ownCode:own});
ok(out.ok&&out.code==='ABCD-2345'&&
   out.message.includes('Anfrage an ABCD-2345 vorbereitet'),
  'anfrage ein kaestchen ohne bindestrich erfolg+meldung');
out=friendRequestOutcome({rawCode:'abcd-2345',ownCode:own});
ok(out.ok&&out.code==='ABCD-2345','anfrage mit bindestrich');
out=friendRequestOutcome({rawCode:'kurz',ownCode:own});
ok(!out.ok&&out.reason==='invalid'&&
   out.message.includes('nicht rausgegangen'),
  'anfrage ungueltig meldung');
out=friendRequestOutcome({rawCode:'wxyz6789',ownCode:own});
ok(!out.ok&&out.reason==='own'&&
   out.message.includes('eigener Freundescode'),
  'anfrage eigener code meldung');
out=friendRequestOutcome({rawCode:'ABCD-2345',ownCode:own,
  friends:[{code:'ABCD-2345',name:'Freund'}]});
ok(!out.ok&&out.reason==='already-friend','anfrage schon freund');
out=friendRequestOutcome({rawCode:'ABCD-2345',ownCode:own,
  blocked:[{code:'ABCD-2345',name:'Freund'}]});
ok(!out.ok&&out.reason==='blocked'&&
   out.message.includes('blockiert'),'anfrage blockiert meldung');
out=friendRequestOutcome({rawCode:'ABCD-2345',ownCode:own,
  sentRequests:[{code:'ABCD-2345',name:'Freund'}]});
ok(!out.ok&&out.reason==='already-open'&&
   out.message.includes('schon offen'),'anfrage schon offen meldung');

// Directory-Registry + Filter
const reg=createLobbyRegistry();
ok(reg.register({code:'AB3K9Z',host:'Leon',map:'Grasland',
  sprites:5,lives:5,rounds:2,startPercent:150},1000),'lobby register');
ok(reg.list(2000).length===1,'lobby liste');
ok(reg.list(1000+46000).length===0,'lobby ttl');
reg.register({code:'CD4M8P',host:'A',map:'Eis',sprites:3,
  lives:3,rounds:1,startPercent:150},5000);
ok(filterLobbies(reg.list(6000),{map:'Eis'}).length===1,'lobby filter');
ok(reg.unregister('CD4M8P'),'lobby unregister');

// Zwei Peers headless verbinden (Fake-Transport, gleiches
// Interface wie PeerJS-Transport)
function fakeHub(){
  const hosts=new Map();
  return opts=>{
    let other=null, closed=false;
    const api={ send(str){
        if(closed||!other) return false;
        queueMicrotask(()=>other._data(str)); return true; },
      close(){ closed=true;
        if(other) queueMicrotask(()=>other._close()); },
      peer:()=>null, remotePeerId:()=>'fake-remote',
      _data:str=>opts.onData(str),
      _close:()=>{ if(!closed) opts.onClose(); },
      _open:()=>opts.onOpen(),
      _setOther:o=>{other=o;} };
    queueMicrotask(()=>{
      if(opts.role==='host'){
        hosts.set(opts.code,api); opts.onWaiting();
      }else{
        const host=hosts.get(opts.code);
        if(!host){ opts.onError({kind:'peer-unavailable',
          message:'Raum nicht gefunden'}); return; }
        api._setOther(host); host._setOther(api);
        host._open(); api._open();
      }
    });
    return api;
  };
}
const hub=fakeHub();
const hostMsgs=[], guestMsgs=[], hostStatus=[], guestStatus=[];
const host=createOnlineSession({transportFactory:hub,
  pingIntervalMs:0,
  onMessage:m=>hostMsgs.push(m),
  onStatus:(s,i)=>hostStatus.push([s,i])});
const guest=createOnlineSession({transportFactory:hub,
  pingIntervalMs:0,
  onMessage:m=>guestMsgs.push(m),
  onStatus:(s,i)=>guestStatus.push([s,i])});
const roomCode=await host.host('AB3K9Z');
ok(roomCode==='AB3K9Z','host raum offen');
ok(hostStatus.some(([s])=>s==='waiting'),'host wartet');
await guest.join('ab3k9z');
await tick();
ok(host.state()==='connected'&&guest.state()==='connected',
  'beide verbunden');
host.send({type:'hello',name:'Leon',charId:'leon'});
guest.send({type:'hello',name:'Kollege',charId:'mori'});
host.send({type:'config',config:{course:'Grasland',
  startPercent:150}});
await tick();
ok(guestMsgs.some(m=>m.type==='hello'&&m.name==='Leon'),'hello gast');
ok(hostMsgs.some(m=>m.type==='hello'&&m.name==='Kollege'),'hello host');
ok(guestMsgs.some(m=>m.type==='config'&&
  m.config.startPercent===150),'config 150%');
ok(host.diagnostics().errorCode==='SNR-OK','diagnose ok');
ok(diagnosisText(host.diagnostics(),{}).includes('AB3K9Z'),
  'diagnose text code');
// Ungueltiger Code + nicht existierender Raum ehrlich
const bad=createOnlineSession({transportFactory:hub,
  pingIntervalMs:0,onStatus:()=>{}});
await bad.join('XX').catch(()=>{});
ok(bad.state()==='error','ungueltiger code error');
const lostMsgs=[];
const lost=createOnlineSession({transportFactory:hub,
  pingIntervalMs:0,onStatus:(s,i)=>lostMsgs.push([s,i])});
await lost.join('ZZZZZZ').catch(()=>{});
await tick(); await tick();
ok(lostMsgs.some(([s])=>s==='error'),'raum nicht gefunden error');

// Lockstep: zwei Sims, gleiche Inputs -> gleiche Checksumme
ok(playerCountForMode('online')===2,'online 2 spieler');
ok(splitScreenViewports(932,430,'online',2,1)[0].player===1,
  'gast eigene kamera vollbild');
const opts={map:'Grasland',spritesToWin:5,roundsToWin:2,lives:5,
  coinCount:12,enemyCount:6,startPercent:150,seed:42,
  characters:['leon','mori']};
const simA=makeState('online',{...opts,localPlayer:0});
const simB=makeState('online',{...opts,localPlayer:1});
ok(simA.players[0].percent===150&&simB.players[1].percent===150,
  'online 150% standard');
const lsA=createLockstep({}), lsB=createLockstep({});
const script=f=>({left:f%240>=120,right:f%240<120,
  jump:f%90<20,jumpPressed:f%90===0,
  quickPressed:f%150===0,quick:f%150<10,
  specialPressed:f===400,special:f===400,
  shield:f>500&&f<560,down:f>600&&f<640,
  sprintPressed:f===10,sprint:f===10});
let frames=0;
for(let f=0;f<900;f++){
  const a=lsA.pushLocal(inputToWire(script(f)));
  const b=lsB.pushLocal(inputToWire(script(f+37)));
  lsB.pushRemote(a.frame,a.mask);
  lsA.pushRemote(b.frame,b.mask);
  let ta,tb;
  while((ta=lsA.take())&&(tb=lsB.take())){
    step(simA,[wireToInput(ta.local),wireToInput(ta.remote)],1/120);
    step(simB,[wireToInput(tb.remote),wireToInput(tb.local)],1/120);
    frames++;
    if(ta.frame%60===59)
      ok(stateChecksum(simA)===stateChecksum(simB),
        'checksum frame '+ta.frame);
  }
}
ok(frames>800,'lockstep frames simuliert '+frames);
ok(simA.players.every(p=>Number.isFinite(p.x)),'sim endlich');
// Desync wird erkannt (Checksumme weicht ab)
simB.players[0].x+=50;
ok(stateChecksum(simA)!==stateChecksum(simB),'desync erkennbar');
// Warten statt Raten: ohne Remote-Input kein Frame
const lsW=createLockstep({});
for(let i=0;i<20;i++) lsW.pushLocal(0);
let took=0; while(lsW.take()) took++;
ok(took===8,'nur delay-frames neutral, dann warten');
ok(lsW.waitingForRemote(),'waiting flag');

// online-122: TURN ueber 443 TCP/TLS + Relay-Neuversuch gleicher Code
{
  const urls=ONLINE_ICE_SERVERS.flatMap(x=>[].concat(x.urls));
  ok(urls.some(u=>u.includes('eu-0.turn.peerjs.com:3478?transport=tcp')),
    'peerjs turn tcp');
  ok(OPENRELAY_TURN_URLS.includes(
    'turns:staticauth.openrelay.metered.ca:443?transport=tcp'),
    'openrelay turns 443 tcp');
  ok(OPENRELAY_TURN_URLS.includes(
    'turn:staticauth.openrelay.metered.ca:443?transport=tcp'),
    'openrelay turn 443 tcp');
  const srv=await openRelayIceServer(1700000000000);
  ok(srv.username==='1700003600:snr2','openrelay username ablauf');
  ok(typeof srv.credential==='string'&&srv.credential.length===28,
    'openrelay hmac credential');
  const all=await onlineIceServers();
  ok(all.length===ONLINE_ICE_SERVERS.length+1,'ice server komplett');
  ok(onlineRtcConfig(true,all).iceTransportPolicy==='relay',
    'relay policy');
  ok(onlineRtcConfig(false,all).iceTransportPolicy==='all',
    'direkt policy');
  // Gast: erster Relay-Versuch ICE-Fehler (Host schaltet noch um),
  // zweiter Versuch verbindet mit gleichem Code statt finalem Fehler.
  let attempts=0; const codes=[];
  const flaky=opts=>{ attempts++; codes.push(opts.code);
    queueMicrotask(()=>{ if(attempts===1)
      opts.onError({kind:'ice',message:'relay ice fail'});
      else opts.onOpen(); });
    return {send:()=>true,close:()=>{},peer:()=>null,
      remotePeerId:()=>'x'}; };
  const g2=createOnlineSession({transportFactory:flaky,
    forceRelay:true,pingIntervalMs:0,relayRetryDelayMs:1,
    onStatus:()=>{}});
  await g2.join('AB3K9Z');
  await tick(); await tick();
  ok(attempts===2&&codes.join(',')==='AB3K9Z,AB3K9Z',
    'relay retry gleicher code');
  ok(g2.state()==='connected','relay retry verbunden');
  g2.close();
}
// Disconnect sauber
guest.close();
await tick(); await tick();
ok(host.state()==='closed','host sieht disconnect');
host.close();
// online-122: MQTT-WSS-Transport (kein UDP), Pakete + Topics
{
  ok(MQTT_BROKERS[0]==='wss://public.cloud.shiftr.io/mqtt',
    'mqtt 443 broker zuerst (Cloud-Browser)');
  ok(!MQTT_BROKERS[0].match(/:(8084|8884|8081)\//),
    'erster broker port 443');
  ok(MQTT_BROKERS.includes('wss://broker.emqx.io:8084/mqtt'),
    'emqx bleibt zusaetzlich');
  ok(MQTT_BROKER_CONFIGS[0].username==='public',
    'shiftr oeffentlicher demo-login');
  const connAuth=mqttConnectPacket('snr2test','public','public');
  ok(connAuth[0]===0x10&&(connAuth[9]&0xc0)===0xc0,
    'mqtt connect mit login flags');
  ok(MQTT_BROKERS.every(u=>u.startsWith('wss://')),
    'mqtt nur wss');
  ok(mqttRoomTopic('ab3k9z','h')==='snr2/room/AB3K9Z/h',
    'mqtt host topic');
  ok(mqttRoomTopic('AB3K9Z','g')==='snr2/room/AB3K9Z/g',
    'mqtt gast topic');
  ok(mqttLobbyTopic('AB3K9Z')==='snr2/lobby/AB3K9Z',
    'mqtt lobby topic');
  const conn=mqttConnectPacket('snr2test');
  ok(conn[0]===0x10,'mqtt connect paket');
  const sub=mqttSubscribePacket('snr2/lobby/+',1);
  ok(sub[0]===0x82,'mqtt subscribe paket');
  const pub=mqttPublishPacket('snr2/room/AB3K9Z/h',
    '{"s":"x","q":1,"d":["hello"]}',true);
  const parsed=mqttParsePublish(pub);
  ok(parsed.topic==='snr2/room/AB3K9Z/h'&&parsed.retain===true,
    'mqtt publish parse topic+retain');
  ok(JSON.parse(parsed.payload).d[0]==='hello',
    'mqtt publish payload');
  const pub2=mqttParsePublish(mqttPublishPacket(
    'snr2/lobby/AB3K9Z','',true));
  ok(pub2.payload===''&&pub2.retain,'mqtt retained loeschen');
  ok(mqttParsePublish(new Uint8Array([0x20,2,0,0]))===null,
    'mqtt connack kein publish');
}
console.log(`online.mjs: ${n} Checks gruen`);

// online-122: Auto-Save aller Konfig + Player Card + Export/Import
{
  const { writeAutoSave, restoreMissingConfig, exportConfigCode,
    applyConfigCode, collectConfig } =
    await import('../src/autosave.js');
  const mk=()=>{ const m=new Map(); return {
    get length(){return m.size;}, key:i=>[...m.keys()][i]??null,
    getItem:k=>m.has(k)?m.get(k):null,
    setItem:(k,v)=>m.set(k,String(v)),
    removeItem:k=>m.delete(k), _m:m }; };
  const st=mk();
  st.setItem('snr2-selection',JSON.stringify(
    {startPercent:222,zoom:1.4,itemRules:{dose:'off'}}));
  st.setItem('snr2-profiles',JSON.stringify(
    [{name:'Leon',fav:'can',bg:'Grasland',banner:'Sprite'}]));
  st.setItem('snr2-bindings',JSON.stringify({jump:['KeyW']}));
  st.setItem('snr2-touchLayouts',JSON.stringify([[{x:1}]]));
  st.setItem('snr2-friends',JSON.stringify([{code:'ABCD-2345'}]));
  st.setItem('fremd','nicht sammeln');
  writeAutoSave(st);
  ok(!('fremd' in collectConfig(st)),'autosave nur snr2 keys');
  // Versionswechsel/Cache-Bump simulieren: Keys weg, Snapshot da
  const snap=st.getItem('snr2-autoSave');
  const st2=mk(); st2.setItem('snr2-autoSave',snap);
  const restored=restoreMissingConfig(st2);
  ok(restored===5,'autosave stellt 5 keys wieder her');
  ok(JSON.parse(st2.getItem('snr2-profiles'))[0].name==='Leon',
    'player card exakt wiederhergestellt');
  ok(JSON.parse(st2.getItem('snr2-selection')).startPercent===222,
    'spieleinstellungen exakt');
  // Vorhandene neuere Werte nie ueberschreiben
  st2.setItem('snr2-selection','{"startPercent":150}');
  restoreMissingConfig(st2);
  ok(JSON.parse(st2.getItem('snr2-selection')).startPercent===150,
    'autosave ueberschreibt neuere werte nicht');
  // Export/Import exakt
  const code=exportConfigCode(st);
  ok(code.startsWith('SNRSET2.'),'export code format');
  const st3=mk();
  ok(applyConfigCode(st3,code)===5,'import alle keys');
  ok(st3.getItem('snr2-bindings')===st.getItem('snr2-bindings'),
    'import bindings exakt');
  ok(applyConfigCode(st3,'kaputt')===0,'import kaputt abgelehnt');
  // Alt-Code SNRSET1 bleibt lesbar
  const old='SNRSET1.'+Buffer.from(JSON.stringify(
    {selection:{lives:9},profiles:[{name:'Alt'}],
     activeProfile:1})).toString('base64');
  const st4=mk(); applyConfigCode(st4,old);
  ok(JSON.parse(st4.getItem('snr2-selection')).lives===9,
    'alt-code import');
  console.log(`online.mjs autosave: ${n} Checks gesamt`);
}

// Server hosten + Official zweite Instanz (Leon)
{
  const e1=sanitizeLobbyEntry({code:'AB3K9Z',host:'Leon',
    serverName:'Leons Server',map:'Grasland'});
  ok(e1.serverName==='Leons Server'&&e1.official===false,
    'servername in liste');
  const e2=sanitizeLobbyEntry({code:OFFICIAL_ROOM_CODE,
    host:'Leon',serverName:OFFICIAL_SERVER_NAME,official:true});
  ok(e2.official===true&&e2.code==='GEESUS','official eintrag');
  ok(OFFICIAL_SERVER_NAME===
    'Official Sprite n Run Server by Geesus1225','official name');
  const reg=createLobbyRegistry();
  reg.register(e1); reg.register(e2);
  const list=reg.list();
  ok(list.length===2,'zweite server-instanz neben normalem raum');
  ok(list.some(e=>e.official)&&
     list.some(e=>e.serverName==='Leons Server'),
     'beide server in liste');
  console.log(`online.mjs server: ${n} Checks gesamt`);
}

// Cloudflare-Client vorbereitet (Leon)
{
  ok(normalizeServerUrl('sprite-n-run-server.x.workers.dev/')===
    'https://sprite-n-run-server.x.workers.dev','cf url normalize');
  ok(normalizeServerUrl('')===null,'cf url leer = fallback');
  ok(normalizeServerUrl('ftp://x')===null,'cf url schema');
  ok(cloudflareRoomUrl('https://s.workers.dev','ab3k9z','host')===
    'wss://s.workers.dev/room/AB3K9Z?role=host','cf room url');
  ok(DEFAULT_SERVER_URL.endsWith('.workers.dev'),
    'cf standardserver gesetzt');
  ok(resolveServerUrl('')===DEFAULT_SERVER_URL,
    'cf leer = standardserver');
  ok(resolveServerUrl('none')===null,
    'cf none = oeffentlicher fallback');
  ok(resolveServerUrl('https://s.workers.dev/')===
    'https://s.workers.dev','cf eigene url bleibt');
  console.log(`online.mjs cloudflare: ${n} Checks gesamt`);
}

// online-122: MQTT-Stream-Parser (koalesziert/gesplittet) +
// Input-Redundanz/Resync (Leon FBF4TP: keine Bewegung)
{
  const pub1=mqttPublishPacket('snr2/room/AB3K9Z/h','{"a":1}');
  const pub2=mqttPublishPacket('snr2/room/AB3K9Z/h','{"b":2}');
  const connack=new Uint8Array([0x20,2,0,0]);
  const pingresp=new Uint8Array([0xd0,0]);
  const coalesced=new Uint8Array(
    connack.length+pub1.length+pingresp.length+pub2.length);
  coalesced.set(connack,0); coalesced.set(pub1,connack.length);
  coalesced.set(pingresp,connack.length+pub1.length);
  coalesced.set(pub2,connack.length+pub1.length+pingresp.length);
  const parser=createMqttStreamParser();
  const pkts=parser.feed(coalesced);
  ok(pkts.filter(x=>x.kind==='publish').length===2,
    'mqtt koalesziert: beide publishes kommen an');
  ok(pkts[0].kind==='connack'&&pkts[0].rc===0,'mqtt connack');
  ok(pkts.filter(x=>x.kind==='publish')[1].payload==='{"b":2}',
    'mqtt zweites paket payload');
  // Gesplittet: Byte fuer Byte fuettern
  const parser2=createMqttStreamParser(); let got=[];
  for(const byte of coalesced)
    got=got.concat(parser2.feed(new Uint8Array([byte])));
  ok(got.filter(x=>x.kind==='publish').length===2,
    'mqtt gesplittet: beide publishes kommen an');
  // Input-Paket: Verlust eines Pakets heilt sich selbst
  const history=[]; const remote=createLockstep({delay:12});
  const sentPackets=[];
  for(let f=12;f<12+240;f++){
    history[f]=2; // rechts
    if(f%INPUT_PACKET_EVERY===0)
      sentPackets.push(inputPacketMessage(history,f));
  }
  // Jedes dritte Paket geht verloren (Broker-Drop simuliert)
  sentPackets.forEach((pkt,i)=>{
    if(i%3===1) return;
    applyInputMessage(pkt,(f,m)=>remote.pushRemote(f,m));
  });
  for(let i=0;i<240;i++) remote.pushLocal(0);
  let frames=0; while(remote.take()) frames++;
  ok(frames>=200,'input-redundanz: frames laufen trotz paketverlust');
  // Resync holt eine grosse Luecke nach
  const remote2=createLockstep({delay:12});
  applyInputMessage(inputPacketMessage(history,60),
    (f,m)=>remote2.pushRemote(f,m));
  for(let i=0;i<240;i++) remote2.pushLocal(0);
  let before=0; while(remote2.take()) before++;
  for(const pkt of inputResyncMessages(history,remote2.frame()))
    applyInputMessage(pkt,(f,m)=>remote2.pushRemote(f,m));
  let after=0; while(remote2.take()) after++;
  ok(after>100,'resync: luecke nachgeholt, frames laufen weiter');
  // Alt-Format bleibt lesbar
  let alt=null;
  applyInputMessage({type:'i',f:5,m:2},(f,m)=>{alt=[f,m];});
  ok(alt&&alt[0]===5&&alt[1]===2,'input alt-format');
  // online-122 Lag: adaptives Delay statt pauschal +150 ms
  ok(adaptiveDelayFrames(497,20)===39,'delay 497ms ping = 39 frames (war 48)');
  ok(adaptiveDelayFrames(160,10)===17,'delay 160ms ping = 17 frames (war 28)');
  ok(adaptiveDelayFrames(40,2)===12,'delay minimum 12');
  ok(adaptiveDelayFrames(900,200)===44,'delay maximum 44');
  ok(INPUT_PACKET_EVERY===3,'input-paket alle 3 frames (25ms)');
  // RLE kompakt + Roundtrip + nur-r-Paket lesbar
  const held=Array(30).fill(12345);
  ok(encodeInputRuns(held).length<12,'rle gehaltene richtung winzig');
  ok(JSON.stringify(decodeInputRuns(encodeInputRuns([0,0,5,5,5,9])))==='[0,0,5,5,5,9]','rle roundtrip');
  let rleGot=[];
  applyInputMessage({type:'i',f:10,r:encodeInputRuns([2,2,3])},
    (f,m)=>rleGot.push([f,m]));
  ok(JSON.stringify(rleGot)==='[[10,2],[11,2],[12,3]]','rle paket angewendet');
  ok(decodeInputRuns('zz.zzzz')===null||decodeInputRuns('!!')===null,'rle muell abgelehnt');
  console.log(`online.mjs online-122: ${n} Checks gesamt`);
}

// Voice-Codec ueber 443-WSS (online-122)
{
  for(const v of [-1,-0.5,-0.1,0,0.1,0.5,1]){
    const back=mulawDecodeSample(mulawEncodeSample(v));
    ok(Math.abs(back-v)<0.03,'mulaw roundtrip '+v);
  }
  const sine=Array.from({length:VOICE_CHUNK_SAMPLES},
    (_,i)=>Math.sin(i/8000*2*Math.PI*440)*0.6);
  const enc=voiceEncodeChunk(sine);
  ok(enc.lvl>0.3,'voice pegel sprache/ton erkannt');
  const dec=voiceDecodeChunk(enc.d);
  ok(dec&&dec.length===VOICE_CHUNK_SAMPLES,'voice chunk laenge');
  let err=0; sine.forEach((v,i)=>{err+=Math.abs(dec[i]-v);});
  ok(err/sine.length<0.03,'voice chunk roundtrip fehler klein');
  ok(voiceDecodeChunk('!!!kein-base64!!!')===null||
     voiceDecodeChunk('')===null,'voice muell abgelehnt');
  const silence=voiceEncodeChunk(new Array(800).fill(0));
  ok(silence.lvl===0,'voice stille pegel 0 (gate sendet nicht)');
  console.log(`online.mjs voice: ${n} Checks gesamt`);
}

// KI-Stimme (online-122)
{
  ok(sanitizeTtsText('  Hallo Leon,  ich höre dich im Spiel. ')==='Hallo Leon, ich höre dich im Spiel.','tts testphrase');
  ok(sanitizeTtsText('')===null&&sanitizeTtsText('   ')===null,'tts leer null');
  ok(sanitizeTtsText('x'.repeat(500)).length===TTS_MAX_CHARS,'tts laenge gedeckelt');
  ok(!sanitizeTtsText('a\u0007b').includes('\u0007'),'tts steuerzeichen raus');
  console.log(`online.mjs tts: ${n} Checks gesamt`);
}

// online-122 Leon-Playtest: eigenes/fremdes Sprech-Feedback
// direkt an Namensschild+HUD, kein separates Symbol, iOS-Audio-
// Unlock in Nutzer-Geste, TTS-Fallback + Empfangsbestaetigung.
{
  const {readFileSync}=await import('node:fs');
  const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
  const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(menus.includes("showVoiceIndicator('me'"),
    'eigenes Sprechen markiert me');
  ok(menus.includes("showVoiceIndicator('remote'"),
    'fremdes/KI Sprechen markiert remote');
  ok(!menus.includes("el.textContent='🎙️ '+who+' spricht'"),
    'kein separates Sprech-Symbol mehr');
  ok(menus.includes('renderLobbyNamePlates()'),
    'Namensschild sofort aktualisiert');
  ok(menus.includes('unlockVoiceAudio')&&
    menus.includes("'pointerdown'")&&menus.includes("'touchend'"),
    'iOS Audio-Unlock in Nutzer-Geste');
  ok(menus.includes("type:'voice-ack'")&&
    menus.includes("'fallback'"),
    'TTS Empfangsbestaetigung + Ersatzton');
  ok(menus.includes('ttsPlayButton')&&
    menus.includes('KI-Stimme anhören')&&
    menus.includes('pendingTts'),
    'iOS TTS Anhoeren-Knopf spricht in Nutzer-Geste');
  ok(menus.includes("SpeechSynthesisUtterance('Start')"),
    'TTS-Priming echtes Wort statt Leerzeichen');
  ok(!menus.includes('playKiPhrase')&&
    !menus.includes('ki-voice.js')&&
    !menus.includes('synthesizeGerman'),
    'Keine KI-Phrase/Formant-Audio mehr (online-122)');
  ok(menus.includes('ttsQueue')&&menus.includes('pumpTtsQueue')&&
    menus.includes('transcript')&&
    menus.includes('startTranscriptRelay'),
    'Live-Time Warteschlange + Transkript-Relay');
  ok(menus.includes('updateSpeakerStatus')&&
    menus.includes('applySpeakerSelection')&&
    menus.includes('selectAudioOutput'),
    'Lautsprecher Status/Auswahl/Testton');
  ok(basic.includes('voiceHud.level'),
    'HUD-Ring pegelabhaengig an Muenzen/Sprites-Anzeige');
  console.log(`online.mjs online-122 voice-feedback: ${n} Checks gesamt`);
}

// Live-TTS (online-122, Leon): eigene deutsche Formant-Synthese,
// beliebiger Text -> echte Audio-Chunks -> 443-Kanal -> WebAudio.
{
  const { synthesizeGerman, germanPhonemes, chunkTtsAudio,
    createTtsAssembler, TTS_SAMPLE_RATE } =
    await import('../src/live-tts.js');
  const phrase = 'Hallo Leon, wir reden jetzt live miteinander.';
  const ph = germanPhonemes(phrase).map(p => p.p).join(' ');
  ok(ph.includes('l e: ɔ n'), 'TTS Leon Phoneme: ' + ph);
  ok(ph.includes('v i: ɐ') && ph.includes('j ɛ ts t'),
    'TTS wir/jetzt Phoneme');
  ok(ph.includes('l aɪ f'), 'TTS live englisch laif');
  ok(germanPhonemes('Ich höre dich im Spiel.')
    .map(p => p.p).join(' ').includes('ʃ p i: l'),
    'TTS Spiel schp');
  const de = germanPhonemes(
    'Hallo Leon, wir reden jetzt live miteinander. Ich freue mich.');
  ok(de.map(p=>p.p).join(' ').includes('h a l o:') &&
     de.map(p=>p.p).join(' ').includes('l e: ɔ n'),
     'TTS Hallo/Leon deutsche Vokallaenge');
  ok(de.some(p=>p.p==='ʁ') && !de.some(p=>p.p==='r'),
     'TTS deutsches R statt franzoesischem Liquid');
  ok(de.filter(p=>['m','n','ŋ'].includes(p.p))
       .every(p=>p.dur<=68),
     'TTS Nasale kurz, keine Nasalierung');
  ok(germanPhonemes('Morgen startet der Spaß.')
       .map(p=>p.p).join(' ').includes('m ɔ ɐ g') &&
     germanPhonemes('Morgen startet der Spaß.')
       .map(p=>p.p).join(' ').includes('ʃ t a ɐ t') &&
     germanPhonemes('Morgen startet der Spaß.')
       .map(p=>p.p).join(' ').includes('ʃ p a: s'),
     'TTS Morgen/startet/Spass Vokallaenge');
  ok(germanPhonemes('Achtung, gleich startet die Runde.')
    .map(p => p.p).join(' ').includes('a x t ʊ ŋ'),
    'TTS Achtung ach-Laut + ng');
  const t0 = Date.now();
  const samples = synthesizeGerman(phrase);
  const synthMs = Date.now() - t0;
  const dur = samples.length / TTS_SAMPLE_RATE;
  ok(dur > 2.2 && dur < 4.5, 'TTS Dauer plausibel ' + dur.toFixed(2));
  ok(synthMs < 1500, 'TTS Synthese schnell ' + synthMs + 'ms');
  let peak = 0, sum = 0;
  for (const v of samples) { peak = Math.max(peak, Math.abs(v));
    sum += v * v; }
  const rms = Math.sqrt(sum / samples.length);
  ok(peak <= 0.95 && peak > 0.3, 'TTS Peak ohne Clipping ' + peak.toFixed(2));
  ok(rms > 0.03, 'TTS RMS hoerbar ' + rms.toFixed(3));
  // Deterministisch + beliebiger Text klingt verschieden
  const again = synthesizeGerman(phrase);
  ok(again.length === samples.length &&
     Math.abs(again[5000] - samples[5000]) < 1e-9,
    'TTS deterministisch');
  const other = synthesizeGerman('Guten Morgen, wie geht es dir?');
  ok(other.length !== samples.length, 'TTS beliebiger Text');
  ok(synthesizeGerman('').length === 0, 'TTS leer kein Audio');
  ok(synthesizeGerman('Runde 3 startet in 10 Sekunden.').length > 0,
    'TTS Zahlen werden gesprochen');
  // Zwei Sessions: Sender chunked, Transport mischt + dupliziert,
  // Empfaenger setzt erst komplett zusammen (Ack danach).
  const chunks = chunkTtsAudio(samples, voiceEncodeChunk);
  ok(chunks.length > 20, 'TTS viele Chunks ' + chunks.length);
  const assembler = createTtsAssembler(voiceDecodeChunk);
  const wire = chunks.map(c => ({ type: 'tts-audio', id: 'test1',
    text: phrase, seq: c.seq, total: chunks.length, d: c.d }));
  const shuffled = [...wire].reverse();
  let done = null, early = 0;
  for (const msg of shuffled) {
    const r = assembler.push(msg);
    if (r && msg.seq !== 0) early++;
    if (r) done = r;
    assembler.push(msg); // Duplikat darf nichts kaputt machen
  }
  ok(early === 0 && done && done.text === phrase,
    'TTS Assembler erst komplett fertig');
  ok(done.samples.length === samples.length,
    'TTS Empfaenger Sample-Laenge gleich');
  let err = 0;
  for (let i = 0; i < samples.length; i += 37)
    err += Math.abs(done.samples[i] - samples[i]);
  ok(err / Math.ceil(samples.length / 37) < 0.03,
    'TTS Chunk-Roundtrip Fehler klein');
  ok(assembler.push({ id: 'x', seq: 0, total: 9999, d: 'AAAA' }) === null,
    'TTS Assembler Obergrenze');
  const { readFileSync } = await import('node:fs');
  const menus = readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  ok(menus.includes("case 'tts-audio'") &&
     menus.includes('sendDeviceTts') &&
     menus.includes('receiveTtsAudioChunk') &&
     menus.includes('Audio wird'),
    'Alt-Client: Audio ignoriert, nur Text lokal gesprochen');
  // online-122: echte deutsche Geraete-Stimme als Hauptweg
  const dev = await import('../src/device-tts.js');
  ok(dev.pickGermanVoice([
      {name:'Microsoft Hedda',lang:'de-DE',localService:true},
      {name:'Anna',lang:'de-DE',localService:true},
      {name:'Samantha',lang:'en-US'}])?.name==='Anna',
    'Geraete-Stimme waehlt Anna de-DE');
  ok(dev.pickGermanVoice([{name:'Samantha',lang:'en-US'}])===null,
    'keine de-Stimme -> null (ehrlich blockiert)');
  ok(dev.pickGermanVoice([
      {name:'Google Deutsch',lang:'de-DE'},
      {name:'Anna (Compact)',lang:'de-DE',localService:true}
    ])?.name==='Google Deutsch',
    'Compact-Roboterstimme gemieden');
  const parts=dev.splitTtsSentences(
    'Hallo Leon, wir reden jetzt live miteinander. '+
    'Ich freue mich, mit dir zu spielen! Geht es dir gut?');
  ok(parts.length===3&&parts[0].startsWith('Hallo Leon'),
    'Satzstuecke fuer iOS/Chrome geteilt');
  ok(menus.includes("engine:'device'")&&
     menus.includes("type:'tts',id,text"),
    'Sender schickt nur Text, Empfaenger spricht lokal');
  ok(menus.includes('pickGermanVoice')&&
     menus.includes('splitTtsSentences')&&
     menus.includes('DEVICE_TTS_PITCH'),
    'Geraete-Stimme Auswahl/Tempo/Tonhoehe verdrahtet');
  ok(!menus.includes('synthesizeGerman')&&
     !menus.includes('live-tts.js'),
    'Kein Formant-Fallback mehr (online-122)');
  ok(menus.includes('window.__snrDeviceVoice'),
    'Geraete-Stimme Diagnose');
  ok(menus.includes('window.__snrSendLiveTts') &&
     menus.includes('window.__snrLiveTts'),
    'TTS Muse kann beliebigen Text senden');
  ok(menus.includes("case 'tts-stop'") &&
     menus.includes('stopTtsPlayback'),
    'TTS Unterbrechen');
  ok(menus.includes("ack('tts')")&&menus.includes('utter.onend'),
    'TTS Ack erst nach Geraete-Stimme-Ende');
  ok(html.includes('voiceTtsStop') && html.includes('KI-Stimme'),
    'TTS UI Senden + Unterbrechen');
  console.log(`online.mjs live-tts: ${n} Checks gesamt, ` +
    `Phrase ${dur.toFixed(2)}s, ${chunks.length} Chunks, ` +
    `Synthese ${synthMs}ms`);
}

// Desync-Resync + Verlassen-Bestaetigung (online-122, Leon
// Test 3NQY7A): kein Match-Stopp, Host-Snapshot, Ja/Nein.
{
  const { readFileSync } = await import('node:fs');
  const menus = readFileSync(new URL('../src/menus.js', import.meta.url), 'utf8');
  const basic = readFileSync(new URL('../src/basic.js', import.meta.url), 'utf8');
  const online = readFileSync(new URL('../src/online.js', import.meta.url), 'utf8');
  ok(online.includes('* 50') && !online.includes('* 1000);'),
    'Checksum grob quantisiert gegen Float-Rauschen');
  ok(basic.includes('mismatchStreak >= 2'),
    'Desync erst nach 2 Mismatches');
  ok(basic.includes('applyOnlineSnapshot') &&
     basic.includes('resetOnlineEpoch') &&
     basic.includes('onlineSnapshot'),
    'Snapshot-Resync Hooks');
  ok(menus.includes("type:'snapshot-request'") &&
     menus.includes("case 'snapshot':") &&
     menus.includes('sendOnlineSnapshot'),
    'Snapshot Anfrage/Antwort verdrahtet');
  ok(!menus.includes('Desync – Match gestoppt') &&
     menus.includes('Match läuft weiter'),
    'Kein Match-Stopp bei Desync');
  ok(menus.includes('pkt.e=onlineEpoch') &&
     menus.includes('msg.e!==onlineEpoch'),
    'Input-Epoche filtert alte Pakete nach Resync');
  // Drei Optionen (Leon online-122)
  ok(menus.includes('function showLeaveOptions') &&
     menus.includes('In Lobby und Spiel bleiben') &&
     menus.includes('Nur in der Lobby bleiben') &&
     menus.includes('Lobby und Spiel verlassen'),
    'Drei Verlassen-Optionen vorhanden');
  ok((menus.match(/showLeaveOptions/g) || []).length >= 10,
    'Drei Optionen an allen Online-Verlassen-Wegen');
  ok(menus.includes("type:'to-lobby'") &&
     menus.includes("case 'to-lobby':") &&
     menus.includes("type:'reconnect-request'") &&
     menus.includes("case 'reconnect-request':"),
    'Nur-Lobby + Reconnect Protokoll');
  ok(menus.includes('Bereit – wieder ins Spiel') &&
     menus.includes('im Spiel'),
    'Bereit=Reconnect + im-Spiel-Markierung');
  // Lange Saetze fluessig: mehr Zeichen, Pausen natuerlich
  const { synthesizeGerman, germanPhonemes } =
    await import('../src/live-tts.js');
  const long = 'Hallo Leon, das ist ein längerer Satz. ' +
    'Wir können jetzt richtig miteinander reden, ' +
    'während wir spielen und Spaß am Spiel haben!';
  const t0 = Date.now();
  const samples = synthesizeGerman(long);
  const dur = samples.length / 16000;
  ok(long.length > 120 && dur > 5 && dur < 14,
    'TTS langer Satz Dauer ' + dur.toFixed(1) + 's');
  ok(Date.now() - t0 < 2500, 'TTS langer Satz Synthese schnell');
  const pauses = germanPhonemes(long)
    .filter(p => p.p.startsWith('pause'));
  ok(pauses.every(p => p.dur <= 330),
    'TTS Satzpausen natuerlich (online-122 laenger)');
  console.log(`online.mjs resync-confirm: ${n} Checks gesamt`);
}
