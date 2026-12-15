import {newGame,interact,act} from '../src/story.js'
import assert from 'node:assert/strict'

// Reach the encounter via the same choices available on a fresh shift.
export function checkpoint(seed,stage){
  const s=newGame(seed)
  const use=(id,...choices)=>{
    interact(s,id)
    for(const choice of choices){
      assert(s.dialog?.choices.some(c=>c.id===choice),id+' / '+choice)
      act(s,choice)
    }
    if(s.dialog)act(s,'close')
  }
  use('mess')
  for(const n of s.npcs.filter(n=>n.room==='mess'))use(n.id)
  use('shop','relay')
  if(stage>=3){
    use('gen','section:'+s.section,'bus:'+s.bus,'respond:help')
    use('heater');use('med','thaw');use('medkit');use('lab')
  }
  if(stage>=4){use('log');use('garage')}
  if(stage>=5){
    use('gen','start');use(s.incident,'save:hand')
    use('cold');use('tracks');use('walk')
    use('radio','freq:'+s.freq,'count:6')
  }
  assert.equal(s.stage,stage)
  s.events=[]
  return s
}
