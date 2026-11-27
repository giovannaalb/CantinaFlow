import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { request } from '../services/api';
export interface Account { id: string; name: string; email: string; role: 'Customer' | 'Admin' }
interface Auth { user: Account | null; loading: boolean; login: (email:string,password:string)=>Promise<Account>; register:(name:string,email:string,password:string)=>Promise<Account>; logout:()=>Promise<void> }
const Context = createContext<Auth | null>(null);
export function AuthProvider({children}:{children:ReactNode}) {
  const [user,setUser]=useState<Account|null>(null);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{const c=new AbortController(); request<Account>('/auth/me',{signal:c.signal}).then(setUser).catch(()=>{if(!c.signal.aborted)setUser(null);}).finally(()=>{if(!c.signal.aborted)setLoading(false);});return ()=>c.abort();},[]);
  useEffect(()=>{const expire=()=>setUser(null);window.addEventListener('cantina:session-expired',expire);return()=>window.removeEventListener('cantina:session-expired',expire);},[]);
  async function authenticate(path:string,body:object){const a=await request<Account>(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});setUser(a);return a;}
  return <Context.Provider value={{user,loading,login:(email,password)=>authenticate('/auth/login',{email,password}),register:(name,email,password)=>authenticate('/auth/register',{name,email,password}),logout:async()=>{await request('/auth/logout',{method:'POST'});setUser(null);}}}>{children}</Context.Provider>;
}
export function useAuth(){const a=useContext(Context);if(!a)throw new Error('AuthProvider ausente');return a;}
