import {createHash} from 'node:crypto';
export const FEATURES=['food','travel','hotels','music','things'];
export const AUDIENCE_NOTICE='reach-model-2026-11-v1';
export const MODEL_RULES={minimumProfiles:200,minimumTrainPerClass:30,minimumValidationPerClass:10,minimumAcceptedPerClass:10,minimumBalancedAccuracy:.7,minimumAcceptedPrecision:.8,minimumCoverage:.2,scoreThreshold:.85,minimumEvents:5};
const sum=a=>a.reduce((x,y)=>x+y,0);
export function interests(counts={}){const total=sum(FEATURES.map(k=>Math.max(0,counts[k]||0)));return FEATURES.map(category=>({category,count:counts[category]||0,share:total?(counts[category]||0)/total:0})).filter(x=>x.count>=2&&x.share>=.2).sort((a,b)=>b.share-a.share).slice(0,2);}
function vector(counts){const a=FEATURES.map(k=>Math.max(0,Math.min(100,Number(counts[k])||0))),n=sum(a);return a.map(x=>n?x/n*5:0);}
function fit(rows,classes,field){const model={classes,priors:[],weights:[]};for(const label of classes){const members=rows.filter(x=>x[field]===label),counts=FEATURES.map(()=>1);for(const row of members)vector(row.counts).forEach((v,i)=>counts[i]+=v);const total=sum(counts);model.priors.push(Math.log((members.length+1)/(rows.length+classes.length)));model.weights.push(counts.map(n=>Math.log(n/total)));}return model;}
export function score(model,counts){if(!model)return{value:'unknown',score:0};const v=vector(counts),logs=model.classes.map((_,i)=>model.priors[i]+sum(v.map((n,j)=>n*model.weights[i][j]))),max=Math.max(...logs),p=logs.map(x=>Math.exp(x-max)),total=sum(p),i=p.indexOf(Math.max(...p));return{value:model.classes[i],score:p[i]/total};}
export function trainDimension(profiles,field,classes){
 const rules=MODEL_RULES,rows=profiles.filter(x=>classes.includes(x[field])&&sum(FEATURES.map(k=>x.counts[k]||0))>=rules.minimumEvents);
 const validation=rows.filter(x=>parseInt(createHash('sha256').update(x.id).digest('hex').slice(0,8),16)%5===0),train=rows.filter(x=>!validation.includes(x));
 const report={profiles:rows.length,train:train.length,validation:validation.length,ready:false,reasons:[],threshold:rules.scoreThreshold,classes:[]};
 if(rows.length<rules.minimumProfiles)report.reasons.push('At least 200 separately labelled browser profiles with five category views are required.');
 for(const label of classes){const a=train.filter(x=>x[field]===label).length,b=validation.filter(x=>x[field]===label).length;if(a<rules.minimumTrainPerClass||b<rules.minimumValidationPerClass)report.reasons.push('Insufficient independent training/validation profiles for '+label);}
 if(report.reasons.length)return{report,model:null};
 const model=fit(train,classes,field),predictions=validation.map(row=>({actual:row[field],...score(model,row.counts)}));
 for(const label of classes){const actual=predictions.filter(x=>x.actual===label),accepted=predictions.filter(x=>x.value===label&&x.score>=rules.scoreThreshold),correct=accepted.filter(x=>x.actual===label).length;report.classes.push({label,recall:actual.filter(x=>x.value===label).length/actual.length,accepted:accepted.length,precision:accepted.length?correct/accepted.length:0});}
 report.balancedAccuracy=sum(report.classes.map(x=>x.recall))/classes.length;report.coverage=predictions.filter(x=>x.score>=rules.scoreThreshold).length/predictions.length;
 if(report.balancedAccuracy<rules.minimumBalancedAccuracy)report.reasons.push('Held-out balanced accuracy is below 70%.');
 if(report.coverage<rules.minimumCoverage)report.reasons.push('Held-out prediction coverage is below 20%.');
 for(const c of report.classes)if(c.accepted<rules.minimumAcceptedPerClass||c.precision<rules.minimumAcceptedPrecision)report.reasons.push('Held-out accepted predictions for '+c.label+' do not meet sample/precision requirements.');
 report.ready=!report.reasons.length;return{report,model:report.ready?model:null};
}
export function trainAudience(profiles){return{gender:trainDimension(profiles,'gender',['male','female']),ageGroup:trainDimension(profiles,'ageGroup',['18-25','26-35','36-50'])};}
export function inferAudience(bundle,counts){const result={gender:'unknown',ageGroup:'unknown',scores:{},estimated:true};if(sum(FEATURES.map(k=>counts[k]||0))<MODEL_RULES.minimumEvents)return result;for(const field of ['gender','ageGroup'])if(bundle?.[field]?.report.ready){const prediction=score(bundle[field].model,counts);result.scores[field]=prediction.score;if(prediction.score>=MODEL_RULES.scoreThreshold)result[field]=prediction.value;}return result;}
