import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNavigate } from 'react-router-dom';  
import { Loader2, Mail, Lock } from 'lucide-react';
import { Label } from '@/components/ui/label';

const LoginForm = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const navigate = useNavigate();  

  const handleLogin = async (e) => {
    e.preventDefault(); setLoading(true); setMessage('');
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.session) navigate('/dashboard');
    } catch (err) { setMessage(`Authentication Failed: ${err.message}`); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleLogin} className="space-y-8">
      <div className="space-y-6">
        <div className="space-y-2">
          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Access Email</Label>
          <div className="relative group">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300 group-focus-within:text-primary transition-colors" />
            <Input type="email" value={email} onChange={e => setEmail(e.target.value)} className="h-14 pl-12 bg-slate-50 border-slate-100 rounded-2xl font-bold focus:bg-white transition-all shadow-sm" placeholder="name@company.com" required />
          </div>
        </div>
        <div className="space-y-2">
          <Label className="text-[10px] font-black uppercase tracking-widest text-slate-400 ml-2">Secure Password</Label>
          <div className="relative group">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300 group-focus-within:text-primary transition-colors" />
            <Input type="password" value={password} onChange={e => setPassword(e.target.value)} className="h-14 pl-12 bg-slate-50 border-slate-100 rounded-2xl font-bold focus:bg-white transition-all shadow-sm" placeholder="••••••••" required />
          </div>
        </div>
      </div>
      <Button type="submit" className="w-full h-16 bg-slate-900 text-white font-black text-lg rounded-3xl shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all active:scale-[0.99]" disabled={loading}>
        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Authorize Terminal'}
      </Button>
      {message && <div className="p-4 rounded-2xl text-[10px] font-black uppercase tracking-tighter text-center bg-rose-50 text-rose-600 border border-rose-100">{message}</div>}
    </form>
  );
};

export default LoginForm;