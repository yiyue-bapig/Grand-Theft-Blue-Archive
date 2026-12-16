import './pack-sound.mjs'
import {preparePlayer} from './prepare-model.mjs'
import {checkInputs} from './release-assets.mjs'
import {credits} from './credits.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

checkInputs()
const player=preparePlayer()
const text=credits()
for(const label of ['Apache-2.0','ASSETS_LICENSE.md','Three.js','Dimforge','CC-BY-3.0','Poly Haven']){
  assert(text.includes(label),'Missing notice: '+label)
}
const sounds=JSON.parse(readFileSync('public/sound/index.json')).files
assert.equal(new Set(sounds).size,sounds.length)
console.log('Verified local assets:',player.format,player.levels.length,'model levels,',sounds.length,'sounds')
