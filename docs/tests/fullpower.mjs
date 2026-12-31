import assert from 'node:assert';import {FULLPOWER_SPEC,LEON_MOVE_AUDIT,CHAR_IDS} from '../src/art.js';
assert.equal(FULLPOWER_SPEC.allCharacters,19);assert.equal(CHAR_IDS.length,19);
assert.ok(Object.keys(LEON_MOVE_AUDIT).length>=22);assert.ok(FULLPOWER_SPEC.parallaxMax<0.5);
console.log('fullpower ok');
