import type {Recordings} from './recordings'

type Sample=Parameters<Recordings['detail']>[0]
// Local X/Z, primary recording, level, playback rate, optional second motion.
export type Fixture=[number,number,Sample,number,number,Sample?,number?]
export type Tone={
  decay:number;cut:number;room:number;air:number;period:number;details:Fixture[]
  voices?:[number,number,number]
  bed?:[number,number,'water'|'steam'|'vent'|'cooler',number]
  bells?:[number,number][]
  powered?:boolean
  open?:number
}

// All sources are local to the furniture or fitted equipment in each room.
// T60 (seconds), high-frequency damping (Hz), diffuse send and room noise
// are deliberately independent. A furnished tea shop should absorb more
// than a tiled showroom even when the two volumes are nearly identical.
export const acoustics:Record<string,Tone>={
  梅花园医务室:{
    decay:.56,cut:2060,room:.24,air:.038,period:10.3,bed:[-5,-2.7,'cooler',.033],
    details:[[0,-3.1,'paper',.071,.95,'ink',.59],[5,2.6,'flick',.042,.76],[-7,-.95,'drop',.038,.93]]
  },
  玄龙门执勤所:{
    decay:.89,cut:3150,room:.34,air:.055,period:5.7,
    details:[[0,-3.1,'ink',.114,.86,'paper',.39],[-5.1,-3.86,'paper',.088,.97],[4.94,2.68,'pour',.079,.94,'pot',.83]]
  },
  南埠车辆保管场:{
    decay:1.07,cut:3870,room:.4,air:.068,period:6.8,bed:[5,-2.8,'vent',.052],powered:true,
    details:[[4.93,-3.89,'metal',.105,.86,'detent',.26],[-5.16,-3.84,'wood',.087,.88,'paper',.51],[0,-3.1,'detent',.071,1.07]]
  },
  六和阁大厅:{
    decay:1.88,cut:3640,room:.57,air:.086,period:9.7,
    details:[[-4.9,-2.46,'paper',.086,.94,'ink',.41],[6.58,-2.46,'wood',.063,.86],[0,5.4,'detent',.06,.74,'metal',.18]]
  },
  六和阁观景层:{
    decay:1.13,cut:4460,room:.31,air:.046,period:13.3,open:.42,
    bells:[[-1.51,13.64],[1.51,-13.64]],
    details:[[-6.64,-3.52,'bamboo',.072,.81],[7.64,3.18,'paper',.079,1.06]]
  },
  梅花园教室:{
    decay:.71,cut:2680,room:.31,air:.058,period:4.9,voices:[-2,-1.45,.047],
    details:[[-7.56,-3.11,'paper',.144,1.04,'ink',.47],[3.79,-2.88,'ink',.153,1.1],
      [-.46,-2.88,'paper',.116,.9],[-7.56,3.44,'wood',.061,1.35,'ink',.34]]
  },
  玄武珍藏馆:{
    decay:1.49,cut:2880,room:.43,air:.049,period:8.2,
    details:[[0,-4.63,'ink',.108,.83,'paper',.38],[12.38,-.66,'paper',.122,.91],[-12.38,5.44,'paper',.128,1.09]]
  },
  炼丹术研究所:{
    decay:1.1,cut:3080,room:.39,air:.074,period:3.93,bed:[6.48,-.21,'water',.074],
    details:[[6.48,-.21,'bubble',.121,.93,'drop',.24],[-3.8,-4.403,'pot',.083,1.17],[-7.92,-4.403,'wood',.08,.89,'pot',.22]]
  },
  丹鼎观测室:{
    decay:.88,cut:3370,room:.28,air:.055,period:6.1,open:.24,bells:[[0,7.77]],
    bed:[-1.92,.17,'steam',.052],
    details:[[-1.92,.17,'bubble',.104,.76,'drop',.35],[1.92,3.307,'paper',.086,1.12],[-5.68,-2.976,'ink',.077,.95]]
  },
  鱼跃面馆:{
    decay:.94,cut:3930,room:.36,air:.075,period:3.5,voices:[-4.24,-.22,.143],bed:[6.93,-1.576,'steam',.083],
    details:[[-4.24,-2.35,'pot',.132,1.08,'wood',.28],[6.84,1.19,'metal',.074,1.31,'pot',.4],
      [-4.24,1.95,'pour',.086,1.13,'pot',.88],[3.65,-.27,'pot',.138,.96]]
  },
  锦云服装店:{
    decay:.57,cut:2150,room:.27,air:.047,period:7.3,voices:[0,-3.48,.026],
    details:[[-3.07,-.03,'flick',.094,.86,'bead',.18],[3.07,-.03,'flick',.086,1.2],[0,-3.48,'bag',.072,1.03]]
  },
  校园便利店:{
    decay:.78,cut:4210,room:.34,air:.065,period:4.6,voices:[0,-3.46,.061],
    bed:[4.56,-5.36,'cooler',.108],powered:true,
    details:[[0,-3.46,'detent',.093,1.14,'coin',.19],[6.28,1.18,'pour',.081,.97],[-6.28,1.18,'pot',.092,1.24]]
  },
  南埠改装店:{
    decay:1.52,cut:4810,room:.52,air:.081,period:4.1,bed:[-5.33,-5.06,'vent',.105],powered:true,
    details:[[5.748,.03,'metal',.117,.87,'detent',.4],[-2.886,.03,'detent',.132,.89,'metal',.27],[0,-4.83,'wood',.094,1.22]]
  },
  南埠车行:{
    decay:1.35,cut:4670,room:.43,air:.054,period:9.6,voices:[-5.7,5.65,.051],
    details:[[0,-4.83,'paper',.109,1.08,'ink',.63],[5.39,.03,'detent',.09,.93],[-5.7,5.65,'bag',.074,.81]]
  },
  南埠转运仓:{
    decay:1.38,cut:4230,room:.46,air:.082,period:5.9,bed:[4.5,-2,'vent',.094],powered:true,voices:[3.51,7.8,.055],
    details:[[3.51,8.76,'paper',.113,1.03,'ink',.51],[-4.5,-2,'detent',.105,1.12,'metal',.4],[4.5,2.6,'bag',.091,.83]]
  },
  青瓷家具店:{
    decay:.66,cut:2210,room:.29,air:.051,period:8.7,
    details:[[-4.34,3.07,'pot',.082,.93],[4.61,3.13,'bag',.069,.74],[0,-4.42,'paper',.089,1.09]]
  },
  春山茶楼:{
    decay:.73,cut:2380,room:.3,air:.057,period:5.1,voices:[3.59,3.7,.084],
    details:[[-3.59,3.7,'pour',.122,.93,'pot',.97],[3.59,3.7,'pot',.102,1.08],
      [3.59,-1.69,'wood',.079,1.66,'wood',.31],[-3.59,-1.69,'pot',.072,1.41,'wood',.22]]
  },
  西市点心房:{
    decay:1.04,cut:4050,room:.39,air:.078,period:3.88,bed:[1.86,-.99,'steam',.109],
    details:[[-1.86,-.99,'wood',.117,1.08,'pot',.29],[2.75,-5.32,'pour',.097,1.22],[.51,-.99,'pot',.111,1.15]]
  },
  百草炼丹房:{
    decay:1.19,cut:3100,room:.41,air:.066,period:3.69,bed:[0,-.71,'steam',.094],
    details:[[0,-.71,'bubble',.134,.72,'bubble',.28],[-4.97,.09,'drop',.129,.99,'pot',.19],[4.97,.09,'pour',.084,1.35]]
  },
  星光游戏厅:{
    decay:.86,cut:3070,room:.34,air:.079,period:3.52,voices:[6.68,2.33,.09],powered:true,bed:[-3.23,-3.68,'cooler',.073],
    details:[[-6.9,-1.63,'coin',.122,1.24,'detent',.28],[6.9,-1.63,'detent',.119,1.21,'coin',.45],
      [-3.23,-3.68,'ball',.081,1.38,'detent',.27],[3.23,-3.68,'detent',.103,1.4,'detent',.23]]
  },
  银幕体育馆:{
    decay:2.22,cut:4270,room:.63,air:.092,period:4.1,voices:[-17.29,.01,.09],
    details:[[8.32,-2.55,'ball',.166,.84,'ball',.42],[-6.84,4.1,'pivot',.096,1.5,'ball',.23],
      [11.75,12.32,'detent',.101,.87,'metal',.24]]
  },
  星海照相馆:{
    decay:.47,cut:1950,room:.25,air:.042,period:11.7,
    details:[[-4.87,2.58,'paper',.112,1.14,'paper',.67],[0,1.87,'detent',.083,1.35],[3.17,-1.84,'flick',.072,.89]]
  },
  妃咲休息室:{
    decay:.52,cut:1870,room:.24,air:.039,period:13.1,
    details:[[-4.14,4.32,'paper',.068,.84],[4.05,3.92,'flick',.059,.68]]
  }
}
