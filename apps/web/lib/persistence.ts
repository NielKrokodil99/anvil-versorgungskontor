import { env } from 'cloudflare:workers';
import { Domain, initialState, AppError } from './domain.mjs';
type State = ReturnType<typeof initialState>;
export async function readState():Promise<{revision:number,state:State}>{
 if(!env.DB)throw new AppError('Die gemeinsame Datenbank ist noch nicht verbunden.',503);
 await env.DB.prepare('INSERT OR IGNORE INTO kontor_state(id,revision,payload) VALUES (?,0,?)').bind('kontor',JSON.stringify(initialState())).run();
 const row=await env.DB.prepare('SELECT revision,payload FROM kontor_state WHERE id=?').bind('kontor').first<{revision:number,payload:string}>();
 if(!row)throw new AppError('Kontordaten nicht verfügbar.',503);return {revision:row.revision,state:JSON.parse(row.payload)};
}
export async function mutate<T>(operation:(domain:Domain)=>T):Promise<T>{
 for(let attempt=0;attempt<8;attempt++){const {revision,state}=await readState();const domain=new Domain(state),result=operation(domain),payload=JSON.stringify(state);if(new TextEncoder().encode(payload).length>1600000)throw new AppError('Das Auftragsbuch ist zu groß. Bitte Daten exportieren und archivieren.',409);
 const update=await env.DB!.prepare('UPDATE kontor_state SET payload=?,revision=revision+1 WHERE id=? AND revision=?').bind(payload,'kontor',revision).run();if(update.meta.changes===1)return result;}
 throw new AppError('Der Auftrag wurde gleichzeitig geändert. Bitte erneut laden.',409);
}
export async function owner(user:{userId:string}){await mutate(d=>{if(!d.data.owner)d.data.owner=user.userId;if(d.data.owner!==user.userId)throw new AppError('Dieses Kontor ist privat und nur für die Kontorleitung freigegeben.',403);});}
