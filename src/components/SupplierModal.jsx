import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { Loader2, Trash2, Pencil, ShoppingBag, Plus, Phone, MapPin, User as UserIcon } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const SupplierModal = ({ open, onOpenChange, onSuppliersUpdated }) => {
  const { companyId } = useAuth();
  const [suppliers, setSuppliers] = useState([]);
  const [newSupplierForm, setNewSupplierForm] = useState({ name: '', phone: '', location: '' });
  const [loading, setLoading] = useState(false);
  const [currentSupplier, setCurrentSupplier] = useState(null);
  
  const fetchSuppliers = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('suppliers').select('*').eq('company_id', companyId).order('name');
    if (error) toast.error('Failed to load suppliers.'); else setSuppliers(data || []);
    setLoading(false);
  }, [companyId]);

  useEffect(() => { if (open) fetchSuppliers(); }, [open, fetchSuppliers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newSupplierForm.name.trim()) return toast.error('Name is required.');
    setLoading(true);
    try {
      if (currentSupplier) {
        const { error } = await supabase.from('suppliers').update(newSupplierForm).eq('id', currentSupplier.id);
        if (error) throw error;
        toast.success('Supplier updated!');
      } else {
        const { error } = await supabase.from('suppliers').insert({ ...newSupplierForm, company_id: companyId });
        if (error) throw error;
        toast.success('Supplier added!');
      }
      setNewSupplierForm({ name: '', phone: '', location: '' });
      setCurrentSupplier(null);
      fetchSuppliers();
      onSuppliersUpdated();
    } catch (e) { toast.error('Save failed.'); } finally { setLoading(false); }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this supplier? Ensure no products are linked.')) return;
    setLoading(true);
    const { error } = await supabase.from('suppliers').delete().eq('id', id);
    if (error) toast.error('Delete failed. Dependencies might exist.');
    else { toast.success('Supplier removed.'); fetchSuppliers(); onSuppliersUpdated(); }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={v => { onOpenChange(v); if (!v) { setCurrentSupplier(null); setNewSupplierForm({ name: '', phone: '', location: '' }); } }}>
      <DialogContent className="max-w-4xl p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl"><ShoppingBag className="h-6 w-6" /></div> Supply Partners</DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Manage your vendor relationships and contact points.</DialogDescription>
        </DialogHeader>
        
        <div className="space-y-10">
          <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100">
            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Vendor Name</Label><Input name="name" value={newSupplierForm.name} onChange={e => setNewSupplierForm({...newSupplierForm, name: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-bold px-4 shadow-sm" placeholder="Global Supplies Co." required /></div>
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Contact Phone</Label><Input name="phone" value={newSupplierForm.phone} onChange={e => setNewSupplierForm({...newSupplierForm, phone: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-bold px-4 shadow-sm" placeholder="+62..." /></div>
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Main Location</Label><Input name="location" value={newSupplierForm.location} onChange={e => setNewSupplierForm({...newSupplierForm, location: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-bold px-4 shadow-sm" placeholder="City, Region" /></div>
              <Button type="submit" disabled={loading} className="md:col-span-3 h-14 bg-primary text-white font-black text-base rounded-2xl shadow-xl shadow-orange-100 mt-2 transition-all active:scale-[0.99]">{loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : (currentSupplier ? 'Update Partner Info' : 'Register New Partner')}</Button>
            </form>
          </div>

          <div className="space-y-6">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Plus className="h-4 w-4" /> Active Directory</p>
            <div className="overflow-hidden rounded-[2rem] border border-slate-100 shadow-sm bg-white">
                <Table>
                    <TableHeader className="bg-slate-50/50 h-12">
                        <TableRow className="border-0">
                            <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Partner</TableHead>
                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Communication</TableHead>
                            <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Geographic</TableHead>
                            <TableHead className="text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {!suppliers.length ? (
                            <TableRow><TableCell colSpan={4} className="py-20 text-center text-slate-300 font-medium italic">No supply partners registered yet.</TableCell></TableRow>
                        ) : suppliers.map(s => (
                            <TableRow key={s.id} className="h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all">
                                <TableCell className="pl-8"><div className="flex items-center gap-3"><div className="h-10 w-10 bg-slate-100 rounded-xl flex items-center justify-center text-slate-400"><UserIcon className="h-5 w-5" /></div><p className="font-black text-slate-900 text-sm tracking-tight">{s.name}</p></div></TableCell>
                                <TableCell><div className="flex items-center gap-2 text-xs font-bold text-slate-500"><Phone className="h-3 w-3 text-primary" /> {s.phone || 'N/A'}</div></TableCell>
                                <TableCell><div className="flex items-center gap-2 text-xs font-medium text-slate-400"><MapPin className="h-3 w-3 text-slate-300" /> {s.location || 'Unknown'}</div></TableCell>
                                <TableCell className="pr-8 text-right"><div className="flex justify-end gap-2"><Button variant="ghost" size="icon" onClick={() => { setCurrentSupplier(s); setNewSupplierForm({ name: s.name, phone: s.phone || '', location: s.location || '' }); }} className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-orange-50 rounded-xl transition-all"><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" onClick={() => handleDelete(s.id)} className="h-10 w-10 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"><Trash2 className="h-4 w-4" /></Button></div></TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </div>
          </div>
        </div>
        <DialogFooter className="mt-10 pt-6 border-t border-slate-50">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-12 px-8 font-bold text-slate-400 hover:text-slate-900 rounded-xl">Dismiss</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SupplierModal;