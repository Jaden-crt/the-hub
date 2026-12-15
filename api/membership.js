import { createClient } from '@supabase/supabase-js';
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end();
 const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,''); if(!token)return res.status(401).json({member:false});
 const auth=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_ANON_KEY);const {data:{user},error}=await auth.auth.getUser(token);if(error||!user)return res.status(401).json({member:false});
 const admin=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error:e}=await admin.from('subscriptions').select('status,current_period_end').eq('user_id',user.id).maybeSingle();if(e)return res.status(500).json({error:'Membership lookup failed'});
 const member=!!data&&['active','trialing','non-renewing'].includes(data.status)&&new Date(data.current_period_end)>new Date();return res.status(200).json({member,renewsAt:data?.current_period_end||null});
}
