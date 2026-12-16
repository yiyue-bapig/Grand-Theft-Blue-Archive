import type {Batch} from './geometry'
import {schoolHair} from './student-hair-school'
import {dutyHair} from './student-hair-duty'
import {studentHalo} from './student-head-halo'
import {schoolStyle} from './student-cloth-style'
import {studentFace} from './student-head-form'
import {studentEyes} from './student-head-eyes'

// Hairstyles, facial landmarks, lashes and halos follow the same four
// reference sheets, independently of the activity or extra clothing.
export function referencePortrait(b:Batch,role:number,bind:(n:number)=>void){
  const columns=studentFace(b,role,0)
  studentEyes(b,role,0,columns)
  studentHalo(b,role)
  bind(2)
  if(role<2)schoolHair(b,role,bind,schoolStyle(role))
  else dutyHair(b,role,bind,0)
}
