export const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export function fail(msg,status=400){throw Object.assign(Error(msg),{status});}
export const clean=(x,max=500)=>String(x??'').trim().slice(0,max);
export function required(x,label){const v=clean(x);if(!v)fail('Enter '+label+'.');return v;}
