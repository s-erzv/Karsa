import { useState, useEffect } from 'react';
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
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { Loader2, UserCog, BadgeCheck, Phone, CreditCard, Banknote, ImageIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const EditUserForm = ({ open, onOpenChange, user, onUserUpdated }) => {
  const { userRole } = useAuth();
  const [fullName, setFullName] = useState('');
  const [rekening, setRekening] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [phone, setPhone] = useState(''); 
  const [logoFile, setLogoFile] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user && open) {
      setFullName(user.full_name || '');
      setRekening(user.rekening || '');
      setBaseSalary(user.base_salary || '');
      setPhone(user.phone || '');
    }
  }, [user, open]);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!user?.id) throw new Error('Identity mismatch.');
      const salary = baseSalary ? parseFloat(baseSalary) : null;
      const { error } = await supabase.from('profiles').update({ full_name: fullName, rekening, base_salary: salary, phone, updated_at: new Date().toISOString() }).eq('id', user.id);
      if (error) throw error;
      
      if (userRole === 'super_admin' && user.role === 'admin' && logoFile) {
        const path = `logos/${crypto.randomUUID()}.${logoFile.name.split('.').pop()}`;
        await supabase.storage.from('logos').upload(path, logoFile);
        const { data } = supabase.storage.from('logos').getPublicUrl(path);
        await supabase.from('companies').update({ logo_url: data.publicUrl }).eq('id', user.company_id);
      }

      toast.success('Personnel profile updated!');
      onUserUpdated(); onOpenChange(false);
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg shadow-slate-200"><UserCog className="h-6 w-6" /></div> Edit Profile</DialogTitle>
          <DialogDescription className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2 flex items-center gap-2"><BadgeCheck className="h-3.5 w-3.5 text-primary" /> Authority: {user?.role}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleUpdate} className="space-y-8">
          <div className="space-y-5">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Legal Full Name</Label><div className="relative"><Input value={fullName} onChange={e => setFullName(e.target.value)} required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" /></div></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Contact Protocol</Label><div className="relative"><Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input value={phone} onChange={e => setPhone(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold pl-12" placeholder="+62..." /></div></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Settlement Account</Label><div className="relative"><CreditCard className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input value={rekening} onChange={e => setRekening(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold pl-12" placeholder="Bank / Account Details" /></div></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Base Salary Projection</Label><div className="relative"><Banknote className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input type="number" value={baseSalary} onChange={e => setBaseSalary(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-lg pl-12" /></div></div>
            {userRole === 'super_admin' && user?.role === 'admin' && (
              <div className="space-y-2 pt-4 border-t border-slate-100"><Label className="text-[10px] font-bold uppercase tracking-widest text-primary ml-2 flex items-center gap-2"><ImageIcon className="h-3 w-3" /> Corporate Identity (Logo)</Label><Input type="file" onChange={e => setLogoFile(e.target.files[0])} accept="image/*" className="h-12 bg-slate-50 border-slate-100 rounded-xl pt-3 px-4" /></div>
            )}
          </div>
          <div className="flex gap-3 pt-4">
            <Button type="button" variant="ghost" className="flex-1 h-14 font-bold text-slate-400 rounded-2xl" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={loading} className="flex-[2] h-14 bg-primary text-white font-black text-lg rounded-2xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : 'Sync Profile'}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditUserForm;