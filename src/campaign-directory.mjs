const normalize = value => String(value || '').trim().toLowerCase();

// Directory membership follows configured inventory, even for paused campaigns.
// It is not a claim that the visitor meets age, interest, schedule or budget rules.
export function campaignPublishers(campaign, publishers, placements) {
  const inventory = campaign.inventory || {scope: 'single', include: [], exclude: []};
  const excluded = new Set(inventory.exclude || []);
  if (inventory.scope !== 'network') {
    const anchor = placements.find(p => p.id === campaign.placement_id);
    return publishers.filter(p => p.id === anchor?.publisher_id && !excluded.has(p.id));
  }
  const included = new Set(inventory.include || []);
  const matchingSites = new Set(placements.filter(p => p.width === campaign.width && p.height === campaign.height).map(p => p.publisher_id));
  return publishers.filter(p => matchingSites.has(p.id) && !excluded.has(p.id) && (!included.size || included.has(p.id)));
}

export function campaignClients(campaigns) {
  const clients = new Map();
  for (const campaign of campaigns) {
    const label = String(campaign.brand || '').trim(), value = normalize(label);
    if (value && !clients.has(value)) clients.set(value, {value, label});
  }
  return [...clients.values()].sort((a, b) => a.label.localeCompare(b.label));
}

export function matchesCampaignDirectory(campaign, filters, publishers, placements) {
  if (filters.client && normalize(campaign.brand) !== filters.client) return false;
  const sites = campaignPublishers(campaign, publishers, placements);
  if (filters.publisherId && !sites.some(p => p.id === filters.publisherId)) return false;
  const terms = normalize(filters.query).split(/\s+/).filter(Boolean);
  const haystack = normalize([campaign.name, campaign.brand, ...sites.flatMap(p => [p.name, p.origin])].join(' '));
  return terms.every(term => haystack.includes(term));
}
