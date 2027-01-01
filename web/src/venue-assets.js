// PGS owner-authored scene contract. Strict v1; no player uploads, text,
// external URLs, programs, remote textures or arbitrary glTF extensions.
export const VENUE_SCHEMA=1;
export const styles=['Victorian','Mid-century','Art Deco','Modern','Parisian','Minimalist','Garden','Japanese'];
export const kinds=['Hotel lobby','Café','Restaurant','Gallery','Studio','Boutique','Garden'];
export const shapes=['box','sphere','cylinder','torus','arch','column','sofa','chandelier','plant','rug','window','table','lamp','mesh'];
export const finishes=['matte','wood','marble','metal','velvet','glass'];
export const allowedAssetId=/^venue-[a-z0-9-]{3,60}$/;
const isRecord=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const only=(v,keys)=>isRecord(v)&&Object.keys(v).every(k=>keys.includes(k));
const within=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
const vec=(v,min,max)=>Array.isArray(v)&&v.length===3&&v.every(n=>within(n,min,max));
const colour=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v);
export const sceneName=scene=>scene.theme+' '+scene.kind;
export function validateVenueAsset(asset){
 if(!only(asset,['schema','id','revision','theme','kind','background','objects','lighting'])||asset.schema!==VENUE_SCHEMA||!allowedAssetId.test(asset.id??'')||!Number.isInteger(asset.revision)||!within(asset.revision,1,1000000)||!styles.includes(asset.theme)||!kinds.includes(asset.kind)||!colour(asset.background))return false;
 if(!Array.isArray(asset.objects)||!asset.objects.length||asset.objects.length>240)return false;
 let vertices=0,faces=0;
 for(const o of asset.objects){
   if(!only(o,['shape','at','size','rotation','color','finish','vertices','triangles'])||!shapes.includes(o.shape)||!vec(o.at,-15,15)||!vec(o.size,.005,20)||!vec(o.rotation??[0,0,0],-360,360)||!colour(o.color)||!finishes.includes(o.finish))return false;
   if(o.shape==='mesh'){
     if(!Array.isArray(o.vertices)||o.vertices.length%3||o.vertices.length<9||o.vertices.length>12000||!o.vertices.every(v=>within(v,-10,10)))return false;
     const n=o.vertices.length/3;
     if(!Array.isArray(o.triangles)||o.triangles.length%3||o.triangles.length<3||o.triangles.length>24000||!o.triangles.every(i=>Number.isInteger(i)&&i>=0&&i<n))return false;
     vertices+=n;faces+=o.triangles.length/3;
   }else if(o.vertices!==undefined||o.triangles!==undefined)return false;
 }
 if(vertices>8000||faces>12000)return false;
 const lighting=asset.lighting??[];
 return Array.isArray(lighting)&&lighting.length<=6&&lighting.every(l=>only(l,['at','color','intensity','distance'])&&vec(l.at,-15,15)&&colour(l.color)&&within(l.intensity,0,6)&&within(l.distance,1,15));
}
export function validateVenueManifest(manifest){
 if(!only(manifest,['schema','assets'])||manifest.schema!==VENUE_SCHEMA||!Array.isArray(manifest.assets)||manifest.assets.length>40||!manifest.assets.every(validateVenueAsset))return false;
 const refs=new Set();for(const a of manifest.assets){const key=a.id+':'+a.revision;if(refs.has(key))return false;refs.add(key);}
 return true;
}
export function findVenueAsset(manifest,id,revision){
 if(!validateVenueManifest(manifest))return undefined;
 return manifest.assets.filter(a=>a.id===id&&(revision===undefined||a.revision===revision)).sort((a,b)=>b.revision-a.revision)[0];
}
export function latestVenueAssets(manifest){
 if(!validateVenueManifest(manifest))return [];
 const ids=new Set(manifest.assets.map(a=>a.id));return [...ids].map(id=>findVenueAsset(manifest,id));
}
