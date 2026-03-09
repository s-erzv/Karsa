import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loader2, ChevronDown, Building2, UserCircle, ShieldCheck, ImageIcon } from 'lucide-react'; 
import { toast } from 'react-hot-toast'; 
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const AccordionItem = ({ title, children, isOpen, onToggle, icon: Icon }) => (
    <div className={cn("border rounded-3xl transition-all duration-500 overflow-hidden", isOpen ? "border-primary/20 bg-orange-50/30 shadow-inner" : "border-slate-100 bg-white/50 hover:bg-white hover:shadow-md")}>
        <button type="button" onClick={onToggle} className="flex justify-between items-center w-full p-6 text-[10px] font-black uppercase tracking-widest text-slate-400">
            <span className="flex items-center gap-3">{Icon && <Icon className={cn("h-4 w-4", isOpen ? "text-primary" : "text-slate-300")} />}{title}</span>
            <ChevronDown className={cn("h-4 w-4 transition-transform duration-500", isOpen && "rotate-180 text-primary")} />
        </button>
        <AnimatePresence>
            {isOpen && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}>
                    <div className="px-6 pb-8 space-y-6">{children}</div>
                </motion.div>
            )}
        </AnimatePresence>
    </div>
);

const SignUpForm = ({ onSignUpSuccess }) => {
  const [companyName, setCompanyName] = useState('');
  const [companyAddress, setCompanyAddress] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(''); 
  const [logoFile, setLogoFile] = useState(null); 
  const [loading, setLoading] = useState(false);
  const [openSection, setOpenSection] = useState('company'); 

  const handleSignUp = async (e) => {
    e.preventDefault(); setLoading(true);
    if (!companyName || !companyAddress) { toast.error('Complete company info.'); setOpenSection('company'); return setLoading(false); }
    if (!fullName || !phoneNumber || !email || !password) { toast.error('Complete admin info.'); setOpenSection('admin'); return setLoading(false); }

    try {
      let lUrl = null;
      if (logoFile) {
        const path = `logos/${crypto.randomUUID()}.${logoFile.name.split('.').pop()}`;
        const { data: ud, error: ue } = await supabase.storage.from('logos').upload(path, logoFile);
        if (!ue) { const { data: p } = supabase.storage.from('logos').getPublicUrl(ud.path); lUrl = p.publicUrl; }
      }
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/create-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'apikey': supabase.supabaseKey, 'Authorization': `Bearer ${supabase.supabaseKey}` },
        body: JSON.stringify({ email, password, role: 'admin', companyName, companyAddress, full_name: fullName, phone: phoneNumber, logoUrl: lUrl }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed.');
      toast.success('Enterprise registered! Authorize now.');
      if (onSignUpSuccess) onSignUpSuccess();
    } catch (err) { toast.error(err.message); } finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSignUp} className="space-y-4"> 
      <div className="space-y-3">
        <AccordionItem title="Business Profile" isOpen={openSection === 'company'} onToggle={() => setOpenSection(openSection === 'company' ? null : 'company')} icon={Building2}>
            <div className="space-y-4">
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Enterprise Name</Label><Input value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="e.g. Acme Distribution" required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Global Headquarters</Label><Input value={companyAddress} onChange={e => setCompanyAddress(e.target.value)} placeholder="Street, City, Country" required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
            </div>
        </AccordionItem>

        <AccordionItem title="Administrative Access" isOpen={openSection === 'admin'} onToggle={() => setOpenSection(openSection === 'admin' ? null : 'admin')} icon={UserCircle}>
            <div className="space-y-4"> 
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Primary Contact Name</Label><Input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Full Name" required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">WhatsApp Protocol</Label><Input type="tel" value={phoneNumber} onChange={e => setPhoneNumber(e.target.value)} placeholder="+62..." required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Access Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="admin@enterprise.com" required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Security Key</Label><Input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required className="h-12 bg-white border-slate-100 rounded-xl font-bold" /></div>
            </div>
        </AccordionItem>
        
        <AccordionItem title="Identity Assets" isOpen={openSection === 'optional'} onToggle={() => setOpenSection(openSection === 'optional' ? null : 'optional')} icon={ImageIcon}>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Corporate Logo</Label><Input type="file" onChange={e => setLogoFile(e.target.files[0])} accept="image/*" className="h-12 bg-white border-slate-100 rounded-xl pt-3 px-4 shadow-inner" /></div>
        </AccordionItem>
      </div>

      <Button type="submit" className="w-full h-16 bg-slate-900 text-white font-black text-lg rounded-[2rem] shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all active:scale-[0.99] mt-8" disabled={loading}>
        {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Launch Organization'}
      </Button>
    </form>
  );
};

export default SignUpForm;