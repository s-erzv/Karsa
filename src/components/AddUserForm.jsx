import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { Loader2, UserPlus, ShieldCheck } from 'lucide-react';
import { Label } from '@/components/ui/label';

const AddUserForm = ({ open, onOpenChange, onUserAdded }) => {
  const { companyId } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rekening, setRekening] = useState(''); 
  const [baseSalary, setBaseSalary] = useState(''); 
  const [loading, setLoading] = useState(false);

  const handleAddUser = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) throw new Error('Authentication required.');
      
      const salary = baseSalary ? parseFloat(baseSalary) : null;
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ email, password, role: 'user', companyId, full_name: fullName, rekening, base_salary: salary }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Provisioning failed.');

      toast.success('User provisioned successfully!');
      onUserAdded({ id: data.userId, email, full_name: fullName, rekening, role: 'user', base_salary: salary });
      setEmail(''); setPassword(''); setFullName(''); setRekening(''); setBaseSalary(''); 
      onOpenChange(false);
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg shadow-slate-200"><UserPlus className="h-6 w-6" /></div> Onboard User</DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Provision a new staff account with specific payroll defaults.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleAddUser} className="space-y-6">
          <div className="space-y-4">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Legal Name</Label><Input value={fullName} onChange={e => setFullName(e.target.value)} required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" placeholder="e.g. Jane Doe" /></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Access Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" placeholder="jane@company.com" /></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Initial Password</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" placeholder="••••••••" /></div>
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Account No.</Label><Input value={rekening} onChange={e => setRekening(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" placeholder="Bank Info" /></div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Base Salary</Label><Input type="number" value={baseSalary} onChange={e => setBaseSalary(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" placeholder="0" /></div>
            </div>
          </div>
          <Button type="submit" disabled={loading} className="w-full h-16 bg-primary text-white font-black text-lg rounded-2xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">{loading ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Confirm Provisioning'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default AddUserForm;