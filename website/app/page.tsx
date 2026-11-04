import { requireChatGPTUser } from './chatgpt-auth';
import Shell from './shell';
export const dynamic='force-dynamic';
export default async function Page(){await requireChatGPTUser('/');return <Shell/>;}
