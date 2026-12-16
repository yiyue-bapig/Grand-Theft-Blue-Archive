import {readFileSync} from 'node:fs'

const read=path=>readFileSync(path,'utf8')
export function credits(){
  const materials=JSON.parse(read('public/art/materials.json'))
  // Ship a complete local copy in each HTML so file:// needs no GitHub access.
  return [
    'Grand Theft Blue Archive  /  GTA：山海经',
    'https://github.com/yiyue-bapig/Grand-Theft-Blue-Archive',
    read('public/local/credits.txt'),
    read('NOTICE'),
    'ASSETS_LICENSE.md',read('ASSETS_LICENSE.md'),
    '场景与音效来源',
    '16 组实时场景材质由程序生成。预渲染地图与环境反射沿用旧工程的烘焙数据，保留 Poly Haven 素材来源。',
    'Poly Haven · CC0 1.0 · https://polyhaven.com/license',
    ...materials.maps.map(m=>m.name+' / '+m.authors.join(', ')+' / '+m.page),
    read('public/sound/credits.txt'),
    'Third-party software',
    'Three.js (MIT)',read('node_modules/three/LICENSE'),
    'Rapier 3D · @dimforge/rapier3d-compat · Copyright 2020 Dimforge EURL',
    'Project code and Rapier 3D · Apache-2.0',read('LICENSE')
  ].join('\n')
}
