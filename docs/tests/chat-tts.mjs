// Chat mit /t-KI-Stimme (Leon online-130): T oeffnet in
// Lobby/Hintergrund-Lobby/Online-Spiel, normaler Text ist
// Chat, /t <Text> spricht die Geraete-KI-Stimme bei allen.
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseChatInput, sanitizeChatText, chatAvailable,
  appendChatMessage, CHAT_MAX_MESSAGES, visibleChatFeed,
  chatFeedOpacity, CHAT_FEED_MAX_LINES, CHAT_FEED_TTL_MS,
  chatMessageVisible, visibleChatMessages, chatButtonPlacement }
  from '../src/chat.js';
let n=0; const ok=(c,m)=>{assert(c,m);n++;};

ok(parseChatInput('Hallo zusammen').kind==='chat','normaler Chat');
ok(parseChatInput('Hallo zusammen').text==='Hallo zusammen',
  'Chat-Text erhalten');
ok(parseChatInput('/t Hallo zusammen').kind==='tts','/t = KI-Stimme');
ok(parseChatInput('/t Hallo zusammen').text==='Hallo zusammen',
  '/t Text ohne Befehl');
ok(parseChatInput('/T  Rede weiter mit mir').kind==='tts',
  '/T gross + Leerzeichen');
ok(parseChatInput('/t').kind==='error','/t ohne Text Fehler');
ok(parseChatInput('/test').kind==='chat','/test bleibt Chat');
ok(parseChatInput('   ').kind==='empty','leer');
ok(sanitizeChatText('a\n\t b').length===3,'Whitespace normalisiert');
ok(sanitizeChatText('x'.repeat(400)).length===240,'Chat gedeckelt');

ok(!chatAvailable({}),'ohne Session kein Chat');
ok(chatAvailable({hasSession:true,state:'waiting'}),
  'Lobby wartend Chat');
ok(chatAvailable({hasSession:true,state:'connecting'}),
  'Lobby verbindend Chat');
ok(chatAvailable({hasSession:true,state:'connected'}),
  'Lobby connected Chat');
ok(chatAvailable({hasSession:true,state:'connected',inMatch:true}),
  'Online-Spiel Chat');
ok(!chatAvailable({hasSession:true,state:'idle'}),
  'idle kein Chat');
let msgs=[];
for(let i=0;i<CHAT_MAX_MESSAGES+5;i++)
  msgs=appendChatMessage(msgs,{text:String(i)});
ok(msgs.length===CHAT_MAX_MESSAGES&&msgs[0].text==='5',
  'Chat-Verlauf gedeckelt');

// Feed online-130: max 6 Zeilen, 5 s, Fade, offen = kein Feed
const now=100000;
const feedMsgs=Array.from({length:9},(_,i)=>
  ({text:String(i),at:now-1000+i}));
const feed=visibleChatFeed(feedMsgs,now,false);
ok(feed.length===CHAT_FEED_MAX_LINES&&feed[0].text==='3'&&
   feed.at(-1).text==='8','Feed max 6, neueste unten');
ok(visibleChatFeed(feedMsgs,now,true).length===0,
  'Chat offen kein Feed');
ok(visibleChatFeed([{text:'alt',at:now-CHAT_FEED_TTL_MS}],now)
  .length===0,'Feed Zeile nach 5 s weg');
ok(visibleChatFeed([{text:'neu',at:now-100}],now).length===1,
  'Feed frische Zeile da');
ok(chatFeedOpacity({at:now-100},now)===1&&
   chatFeedOpacity({at:now-4750},now)===0.5&&
   chatFeedOpacity({at:now-5000},now)===0,'Feed Fade letzte 0,5 s');

const menus=readFileSync(new URL('../src/menus.js',import.meta.url),'utf8');
const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
ok(html.includes('id="chatToggle"')&&html.includes('id="chatPanel"')&&
   html.includes('id="chatInput"')&&html.includes('/t Text'),
  'Chat-Overlay + Touch-Knopf + /t-Hinweis');
ok(css.includes('.chat-panel')&&css.includes('.chat-toggle')&&
   css.includes('@media (min-width:1024px)'),
  'Chat Desktop/iPhone Layout');
ok(menus.includes('chatKeyBound(e.code)')&&menus.includes('openChat()'),
  'Belegte Chat-Taste (Standard T) oeffnet Chat');
ok(menus.includes("e.code==='Escape'")&&
   menus.includes("!$('chatInput')?.value"),
  'Esc/T leer schliesst Chat');
ok(menus.includes("type:'chat'")&&menus.includes("case 'chat':"),
  'Normaler Chat senden/empfangen');
ok(menus.includes("parsed.kind==='tts'")&&
   menus.includes('sendDeviceTts(parsed.text)'),
  '/t sendet Geraete-KI-Stimme');
ok(menus.includes("who:name+' (KI-Stimme)'"),
  '/t spricht auch beim Sender, klar markiert');
ok(menus.includes("(KI-Stimme)':'')+"),
  'KI-Stimme im Chat markiert');
ok(menus.includes("'chat-open'")&&menus.includes("'chat-send'")&&
   menus.includes("'chat-receive'")&&menus.includes("'chat-tts'"),
  'Chat-Sounds open/send/receive/tts');
ok(menus.includes('updateChatAvailability()')&&
   menus.includes('chatIsAvailable'),
  'Chat nur Lobby/Spiel verfuegbar');
ok(basic.includes('window.__snrChatOpen'),
  'Tippen loest keine Spiel-Inputs aus');
ok(html.includes('id="chatFeed"')&&css.includes('.chat-feed')&&
   css.includes('background:rgba(0,0,0,.72)')&&
   css.includes('border-radius:20px'),
  'Feed unten links + transparenter schwarzer Kasten rund');
ok(menus.includes('renderChatFeed()')&&
   menus.includes("$('chatFeed')?.addEventListener('click'"),
  'Feed rendern + per Touch antippen');
ok(menus.includes('closeChat(false,true)')&&
   menus.includes('Nach dem Abschicken fadet der Chat aus'),
  'Nach Senden fadet Chat aus');
ok(basic.includes("getElementById('chatToggle')")&&
   basic.includes('pause.x+pause.w+8'),
  'Chat-Knopf direkt rechts neben Pause');
ok(menus.includes("'Chat'")&&menus.includes("Chat:['KeyT']")&&
   menus.includes('Chat:[8]')&&basic.includes('Chat:[8]')&&
   menus.includes('bindings.pad[pl]?.Chat'),
  'Chat in Knopfbelegung Tastatur + Controller');
ok(menus.includes('transcript:true')&&
   menus.includes("type:'transcript'")&&
   menus.includes("case 'transcript':")&&
   menus.includes('keine Spracherkennung'),
  'Mikrofon-Transkript eigen+fremd im Chat, ehrlich ohne SR');
ok(basic.includes("{ id:'chatButton', label:'Chat-Knopf' }")&&
   basic.includes("{ id:'chatFeed', label:'Chat-Feed' }")&&
   basic.includes("id==='chatFeed'?cfg?.chat")&&
   menus.includes('applyChatHud()')&&
   menus.includes("'chatButton'")&&menus.includes("'chatFeed'")&&
   css.includes('.hud-preview-chatButton')&&
   css.includes('.hud-preview-chatFeed')&&
   css.includes('.chat-btn-hud-custom .chat-toggle')&&
   css.includes('--chat-btn-x'),
  'Chat-Knopf + Chat-Feed getrennt in HUD-Konfig, alte Konfig -> Feed');
ok(html.includes('id="chatClose"')&&html.includes('title="Chat schließen"')&&
   css.includes('.chat-panel.chat-fading')&&
   css.includes('transition:opacity .35s ease')&&
   menus.includes('chatCloseTimer=setTimeout')&&
   menus.includes('kein 5-Sekunden-Timer wie beim Feed'),
  'Offener Chat bleibt, X sichtbar, Fade nur X/Esc/T/Senden');
ok(html.includes('online-156')&&sw.includes('online-156')&&
   sw.includes('src/chat.js?v=online-156'),'Cache-Bust online-130');
ok(!menus.includes('synthesizeGerman')&&
   !menus.includes('live-tts.js')&&!menus.includes('ki-voice.js')&&
   menus.includes('enqueueDeviceTts')&&
   menus.includes("type:'tts',id,text")&&
   menus.includes("engine:'device'"),
  '/t nur Text, Geraete-Stimme lokal, kein Formant/Audio-Kanal');
ok(menus.includes("ack('blocked')")&&
   menus.includes('KI-Stimme anhören')&&
   !menus.includes('Ersatzton abgespielt'),
  'Blockiert: ehrlicher Status + Anhoeren, kein Ersatzton');
// Audio-Schalter online-130: STT einzeln, alle Chat, /t block
ok(chatMessageVisible({transcript:true},{}),
  'STT standard sichtbar');
ok(!chatMessageVisible({transcript:true},
   {showTranscriptMessages:false}),'STT einzeln ausgeblendet');
ok(chatMessageVisible({text:'hi'},
   {showTranscriptMessages:false}),'normaler Chat bleibt bei STT aus');
ok(!chatMessageVisible({text:'hi'},{showChatMessages:false})&&
   !chatMessageVisible({transcript:true},{showChatMessages:false}),
  'alle Chat-Nachrichten ausgeblendet');
ok(visibleChatMessages([{text:'a'},{transcript:true,text:'b'}],
   {showTranscriptMessages:false}).length===1,
  'Panel-Filter STT');
ok(visibleChatFeed([{text:'a',at:now},{transcript:true,text:'b',at:now}],
   now,false,{showTranscriptMessages:false}).length===1,
  'Feed-Filter STT');
ok(visibleChatFeed([{text:'a',at:now}],now,false,
   {showChatMessages:false}).length===0,'Feed-Filter alle aus');
ok(menus.includes("key:'showTranscriptMessages'")&&
   menus.includes("key:'showChatMessages'")&&
   menus.includes("key:'hearTts'")&&
   menus.includes('Speech-to-Text-Nachrichten')&&
   menus.includes('Alle Chat-Nachrichten')&&
   menus.includes('/t KI-Stimme')&&
   menus.includes("fmt:v=>v?'Hören':'Blockieren'"),
  'Drei Audio-Toggles STT/Chat//t');
ok(menus.includes('applyChatVisibilitySettings()')&&
   menus.includes('stopTtsPlayback()')&&
   menus.includes("selection.hearTts===false")&&
   menus.includes("'tts-blocked'"),
  '/t blockieren sofort + Ack');
ok(menus.includes('visibleChatMessages(chatMessages,selection)')&&
   menus.includes('visibleChatFeed(chatMessages,now,chatOpen,selection)'),
  'Panel+Feed sofort gefiltert');
console.log(`chat-tts tests ${n} ok`);

ok(html.includes('>💬 Chat<span')&&!html.includes('>T<span'),
  'Chat-Knopf beschriftet Chat statt T');
ok(css.includes('.chat-toggle')&&css.includes('border:3px solid #ff7a00')&&
   css.includes('radial-gradient(circle,rgba(255,255,255,.38)'),
  'Chat-Knopf gepunktete Leiste, orange Umrandung, Menue-Stil');

// online-130: Knopf ausserhalb Game oben LINKS, im Game
// neben Pause, gedrueckt/ausfadend ausgeblendet.
ok(chatButtonPlacement({available:true,inGame:false})==='corner',
  'Lobby/Menue: Chat-Knopf oben links Ecke');
ok(chatButtonPlacement({available:true,inGame:true})==='pause',
  'Game: Chat-Knopf neben Pause');
ok(chatButtonPlacement({available:true,open:true})==='hidden'&&
   chatButtonPlacement({available:true,fading:true,inGame:true})==='hidden'&&
   chatButtonPlacement({available:false})==='hidden',
  'Gedrueckt/Fade/keine Session: Knopf ausgeblendet');
ok(css.includes('.chat-toggle--corner')&&
   css.includes('left:calc(10px + var(--safe-l,0px))')&&
   css.includes('.chat-toggle--corner{right:auto;'),
  'Corner-Klasse oben links mit Safe-Area');
ok(menus.includes('chatButtonPlacement({available')&&
   menus.includes('chatFading=true')&&
   menus.includes('window.__snrChatInGame'),
  'Menus steuert Placement + Fade-Flag');
{
  const basic=readFileSync(new URL('../src/basic.js',import.meta.url),'utf8');
  ok(basic.includes('window.__snrChatInGame')&&
     basic.includes('chatToggleEl.style.left'),
    'basic positioniert Knopf nur im Game neben Pause');
}
console.log(`chat-button online-130 tests ok`);
