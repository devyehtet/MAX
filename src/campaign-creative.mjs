/** Keep the campaign's anchor and source targeting when the new creative fits. */
export function changeCampaignCreative(form, creativeId, creatives, placements) {
  const creative = creatives.find(c => c.id === creativeId);
  const placement = placements.find(p => p.id === form.placementId);
  const compatible = creative && placement && placement.enabled &&
    creative.width === placement.width && creative.height === placement.height;
  return {
    ...form,
    creativeId,
    placementId: compatible ? form.placementId : '',
    sourceTarget: compatible ? form.sourceTarget : '',
  };
}
