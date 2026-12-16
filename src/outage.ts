// Match the night period in the campus album. The same window applies
// when booking, arriving, spectating or requesting a temporary outage.
export const outageHours=(hour:number)=>hour>=19&&hour<24||hour>=0&&hour<5
export const outageTime='夜间 19:00 至次日 05:00'
