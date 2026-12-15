export function localDate(n){const d=new Date(n);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
// A minute-resolution input must not round an untouched schedule on creative edits.
export function campaignSchedule(form,existing){
 const value=(input,original,empty)=>original!=null&&input===localDate(original)?new Date(original).toISOString():input?new Date(input).toISOString():empty;
 return{startsAt:value(form.startsAt,existing?.starts_at,undefined),endsAt:value(form.endsAt,existing?.ends_at,null)};
}
