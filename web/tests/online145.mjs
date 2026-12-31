import assert from 'node:assert';import fs from 'node:fs';
import {GRAB_POSE_SPEC,CHAR_POSE_SEQ} from '../src/art.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++};
for(const id of ['leon','bollec','cowboy','waldlaeuferin']){
 ok(GRAB_POSE_SPEC[id].join()=='66,67,68,69,70,71',id+' Grab offene Hand 66-71');
 ok(CHAR_POSE_SEQ[id].neutralkick.join()=='48,49,50,51,52,53',id+' Neutralkick echte Kickfolge');}
ok(CHAR_POSE_SEQ.bollec.dodge.join()=='78,79,80,81,82,83','Bollec Dodge Koerper statt Spiral');
ok(CHAR_POSE_SEQ.cowboy.hurt.join()=='84,85,86','Cowboy Hurt statt Salut');
ok(CHAR_POSE_SEQ.waldlaeuferin.idle.join()=='0,1,2,2,1,0','Waldlaeuferin Idle maskiert');
console.log('online145',n,'ok');
