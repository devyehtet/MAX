import type {Campaign, Publisher, Placement} from './api';
export function campaignPublishers(campaign:Campaign, publishers:Publisher[], placements:Placement[]):Publisher[];
export function campaignClients(campaigns:Campaign[]):{value:string;label:string}[];
export function matchesCampaignDirectory(campaign:Campaign, filters:{query:string;publisherId:string;client:string}, publishers:Publisher[], placements:Placement[]):boolean;
