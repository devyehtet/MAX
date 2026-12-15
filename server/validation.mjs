export class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }
export function check(condition, message, status = 400) { if (!condition) throw new HttpError(status, message); }
export function text(value, name, max = 100) { check(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max, `${name} is required (maximum ${max} characters).`); return value.trim(); }
export function integer(value, name, min, max) { const n = Number(value); check(Number.isSafeInteger(n) && n >= min && n <= max, `${name} must be between ${min} and ${max}.`); return n; }
export function webUrl(value) { let u; try { u = new URL(value); } catch { throw new HttpError(400, 'Enter a valid HTTP or HTTPS URL.'); } check(['https:', 'http:'].includes(u.protocol) && !u.username && !u.password, 'Only HTTP(S) URLs without credentials are supported.'); return u; }
export function origin(value) { const u = webUrl(value); check((u.pathname === '/' || u.pathname === '') && !u.search && !u.hash, 'Publisher URL must be an origin without a path, query, or fragment.'); return u.origin; }
export function dimensions(bytes, mime) {
 let width, height;
 if (mime === 'image/png') {
  check(bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) && bytes.toString('ascii',12,16) === 'IHDR', 'Invalid PNG file.');
  width = bytes.readUInt32BE(16); height = bytes.readUInt32BE(20);
 } else if (mime === 'image/jpeg') {
  check(bytes[0] === 255 && bytes[1] === 216 && bytes[bytes.length-2] === 255 && bytes[bytes.length-1] === 217, 'Invalid JPEG file.');
  let i=2;
  while(i+3<bytes.length){if(bytes[i++]!==255)continue;while(bytes[i]===255)i++;const marker=bytes[i++];if(marker===0xda||marker===0xd9)break;if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;const len=bytes.readUInt16BE(i);check(len>=2&&i+len<=bytes.length,'Invalid JPEG segment.');if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){check(len>=7,'Invalid JPEG dimensions.');height=bytes.readUInt16BE(i+3);width=bytes.readUInt16BE(i+5);break;}i+=len;}
 } else if (mime === 'image/webp') {
  check(bytes.length>=30 && bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP','Invalid WebP file.');
  const kind=bytes.toString('ascii',12,16);
  if(kind==='VP8X'){width=1+bytes.readUIntLE(24,3);height=1+bytes.readUIntLE(27,3);check(!(bytes[20]&2),'Animated WebP is not supported.');}
  if(kind==='VP8 '){check(bytes[23]===0x9d&&bytes[24]===0x01&&bytes[25]===0x2a,'Invalid WebP frame.');width=bytes.readUInt16LE(26)&0x3fff;height=bytes.readUInt16LE(28)&0x3fff;}
  if(kind==='VP8L'){check(bytes[20]===0x2f,'Invalid WebP frame.');const bits=bytes.readUInt32LE(21);width=(bits&0x3fff)+1;height=((bits>>>14)&0x3fff)+1;}
 } else throw new HttpError(400,'Upload a PNG, JPEG, or WebP image.');
 check(Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&height>=1&&width<=4096&&height<=4096,'Image dimensions must be between 1 and 4096 pixels.');
 return {width,height};
}
export const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
