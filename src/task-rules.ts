// These jobs take place in live traffic. Competitions, lessons and settings
// with their own pursuit rules stay isolated until explicitly opted in.
const street=/^(?:(?:careers|trial):.+|incidents:(?:gold|storm|drop|blackout|crash|beast|crown)|events:(?:fruit|taxi|cat|rescue|works|bag|rain|boat|food|paper)|challenge:(?:china|tow|shop|lamps|clean|ice|lost|move)|explore:stamps)$/
export const openTask=(id?:string)=>!!id&&street.test(id)

export type PerformanceScore={points:number;best:number;assisted:boolean}
