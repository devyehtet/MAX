export function changeCampaignCreative<T extends {creativeId:string;placementId:string;sourceTarget:string}>(
  form:T,
  creativeId:string,
  creatives:{id:string;width:number;height:number}[],
  placements:{id:string;width:number;height:number;enabled:number}[]
):T;
