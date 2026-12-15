/** Run only on a trusted publisher backend. Never ship the signing key to a browser. */
import {createHmac} from 'node:crypto';
export function cohortToken({signingKey,publisherId,gender='all',ageGroup='all',consent=false}) {
  if (!consent) return ''; // Unknown visitors use general ads.
  if (!['all','male','female'].includes(gender) || !['all','18-25','26-35','36-50'].includes(ageGroup)) throw new Error('Unsupported cohort');
  const body=Buffer.from(JSON.stringify({v:1,publisherId,gender,ageGroup,consent:true,exp:Date.now()+3600000})).toString('base64url');
  return body+'.'+createHmac('sha256',signingKey).update(body).digest('base64url');
}
// Populate gender and ageGroup from consented, self-declared first-party data.
// Add the token to the iframe ?audience=... parameter or script data-audience-token attribute.
// Do not infer demographics from browsing history, content categories, or user-agent strings.
