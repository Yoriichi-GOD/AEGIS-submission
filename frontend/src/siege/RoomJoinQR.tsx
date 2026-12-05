import { useMemo } from 'react';
import QRCode from 'qrcode';
export function RoomJoinQR({url,code}:{url:string;code:string}){
 const phoneReady=(()=>{try{const parsed=new URL(url);return parsed.protocol==='https:'&&!['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);}catch{return false;}})();
 const matrix=useMemo(()=>QRCode.create(url,{errorCorrectionLevel:'M'}).modules,[url]);
 const path=useMemo(()=>{let d='';for(let row=0;row<matrix.size;row++)for(let col=0;col<matrix.size;col++)if(matrix.data[row*matrix.size+col])d+=`M${col+4},${row+4}h1v1h-1z`;return d;},[matrix]);
 return <div className="siege-join-code">{phoneReady?<svg role="img" aria-label={`Scan to join room ${code}`} viewBox={`0 0 ${matrix.size+8} ${matrix.size+8}`} shapeRendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d={path} fill="#111"/></svg>:<p className="siege-local-room" role="status">Local rehearsal room. Phones cannot join until public hosting is connected.</p>}<strong>{code}</strong><a href={url} target="_blank" rel="noreferrer">{url}</a></div>;
}
