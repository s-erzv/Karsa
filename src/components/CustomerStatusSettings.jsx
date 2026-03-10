import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'react-hot-toast';
import { Loader2, PlusCircle, Pencil, Trash2, ArrowUp, ArrowDown, Copy, ShieldCheck, TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const CustomerStatusSettings = () => {
  const { loading: authLoading, companyId } = useAuth();
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false); 
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentStatus, setCurrentStatus] = useState(null);
  const [statusName, setStatusName] = useState('');
  const [defaultPercentage, setDefaultPercentage] = useState('');
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [statusToDuplicate, setStatusToDuplicate] = useState(null);
  const [newDuplicateName, setNewDuplicateName] = useState('');

  const fetchStatuses = async (cid) => {
    setLoading(true);
    const { data, error } = await supabase.from('customer_statuses').select('*').eq('company_id', cid).order('sort_order', { ascending: true });
    if (error) toast.error('Failed to load statuses.'); else setStatuses(data || []);
    setLoading(false);
  };

  useEffect(() => { if (!authLoading && companyId) fetchStatuses(companyId); }, [authLoading, companyId]);

  const handleFormSubmit = async (e) => {
    e.preventDefault(); setProcessing(true);
    const pct = defaultPercentage === '' ? null : parseFloat(defaultPercentage);
    try {
      if (currentStatus) {
        const { error } = await supabase.from('customer_statuses').update({ status_name: statusName, default_percentage: pct }).eq('status_name', currentStatus.status_name).eq('company_id', companyId);
        if (error) throw error;
        toast.success('Status updated.');
      } else {
        const maxOrder = statuses.reduce((max, s) => s.sort_order > max ? s.sort_order : max, 0);
        const { error } = await supabase.from('customer_statuses').insert([{ status_name: statusName, company_id: companyId, sort_order: maxOrder + 1, default_percentage: pct }]);
        if (error) throw error;
        toast.success('Status created.');
      }
      await fetchStatuses(companyId); resetForm();
    } catch (err) { toast.error('Save failed: ' + err.message); } finally { setProcessing(false); }
  };
  
  const handleDuplicate = async (e) => {
    e.preventDefault(); if (!statusToDuplicate || !newDuplicateName) return;
    setProcessing(true);
    try {
        if (statuses.find(s => s.status_name.toLowerCase() === newDuplicateName.toLowerCase())) throw new Error('Status already exists.');
        const maxOrder = statuses.reduce((max, s) => s.sort_order > max ? s.sort_order : max, 0);
        const { error: isError } = await supabase.from('customer_statuses').insert([{ status_name: newDuplicateName, company_id: companyId, sort_order: maxOrder + 1, default_percentage: statusToDuplicate.default_percentage }]);
        if (isError) throw isError;
        const { data: op } = await supabase.from('product_prices').select('*').eq('company_id', companyId).eq('customer_status', statusToDuplicate.status_name);
        if (op?.length) await supabase.from('product_prices').insert(op.map(p => ({ company_id: companyId, product_id: p.product_id, customer_status: newDuplicateName, price: p.price })));
        toast.success(`Duplicated "${statusToDuplicate.status_name}" to "${newDuplicateName}".`);
        await fetchStatuses(companyId); setIsDuplicateModalOpen(false); setStatusToDuplicate(null); setNewDuplicateName('');
    } catch (err) { toast.error('Duplicate failed: ' + err.message); } finally { setProcessing(false); }
  };

  const handleReorder = async (index, dir) => {
    const neighborIdx = dir === 'up' ? index - 1 : index + 1;
    const curr = statuses[index]; const neigh = statuses[neighborIdx];
    try {
        await Promise.all([
            supabase.from('customer_statuses').update({ sort_order: neigh.sort_order }).eq('status_name', curr.status_name).eq('company_id', companyId),
            supabase.from('customer_statuses').update({ sort_order: curr.sort_order }).eq('status_name', neigh.status_name).eq('company_id', companyId)
        ]);
        fetchStatuses(companyId);
    } catch (e) { toast.error('Reorder failed.'); }
  };

  const handleDeleteClick = async (statusName) => {
    if (!confirm('Hapus status pelanggan ini?')) return;
    try {
        await supabase.from('customer_statuses').delete().eq('status_name', statusName).eq('company_id', companyId);
        toast.success('Status dihapus.');
        fetchStatuses(companyId);
    } catch (e) {
        toast.error('Gagal menghapus status.');
    }
  };

  const resetForm = () => { setCurrentStatus(null); setStatusName(''); setDefaultPercentage(''); setIsModalOpen(false); };

  if (authLoading || loading) return <div className="flex justify-center py-20"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
      <CardHeader className="p-8 bg-slate-900 text-white flex flex-col sm:flex-row justify-between items-center gap-6 border-b border-white/5">
        <div className="space-y-1 text-center sm:text-left">
            <CardTitle className="text-2xl font-black tracking-tight flex items-center gap-3 justify-center sm:justify-start"><ShieldCheck className="h-7 w-7 text-primary" /> Client Classification</CardTitle>
            <CardDescription className="text-slate-400 font-medium italic">Define pricing tiers and organizational status rules.</CardDescription>
        </div>
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger asChild><Button onClick={resetForm} className="h-12 bg-primary text-white font-black px-8 rounded-xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all"><PlusCircle className="h-4 w-4 mr-2" /> New Class</Button></DialogTrigger>
          <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
            <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900">Define Class</DialogTitle><DialogDescription className="text-sm font-medium text-slate-400 mt-2">Classify clients for distinct business logic and pricing.</DialogDescription></DialogHeader>
            <form onSubmit={handleFormSubmit} className="space-y-8">
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Class Name</Label><Input value={statusName} onChange={e => setStatusName(e.target.value)} required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" placeholder="e.g. Premium Distributor" /></div>
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Baseline Multiplier (%)</Label><div className='relative flex items-center'><Input type="number" placeholder="100" value={defaultPercentage} onChange={e => setDefaultPercentage(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-lg pr-10" min="0" step="0.01" /><span className="absolute right-4 text-slate-300 font-black">%</span></div><p className='text-[10px] font-bold text-slate-300 uppercase tracking-tighter ml-2'>Automates product pricing for this class.</p></div>
              <Button type="submit" className="w-full h-14 bg-primary text-white font-black rounded-2xl shadow-lg" disabled={processing}>{processing ? <Loader2 className="h-5 w-5 animate-spin" /> : (currentStatus ? 'Sync Changes' : 'Initialize Class')}</Button>
            </form>
          </DialogContent>
        </Dialog>
      </CardHeader>
      
      <CardContent className="p-0">
        {!statuses.length ? (
          <div className="py-24 text-center text-slate-300 font-medium italic">No client classes defined yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50 h-12">
                <TableRow className="border-0">
                  <TableHead className="pl-10 text-[10px] font-bold uppercase tracking-widest text-slate-400">Class Signature</TableHead>
                  <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Default Baseline</TableHead>
                  <TableHead className="text-right pr-10 text-[10px] font-bold uppercase tracking-widest text-slate-400">Manage Hierarchy & Duplication</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {statuses.map((s, i) => (
                  <TableRow key={s.status_name} className="h-20 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all group">
                    <TableCell className="pl-10 font-black text-slate-900 tracking-tight text-sm">{s.status_name}</TableCell>
                    <TableCell className="text-right font-bold text-primary">{s.default_percentage !== null ? `${s.default_percentage}%` : <span className="text-slate-200">Fixed</span>}</TableCell>
                    <TableCell className="pr-10 text-right">
                      <div className="flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                        <Button variant="ghost" size="icon" onClick={() => handleReorder(i, 'up')} disabled={i === 0} className="h-9 w-9 text-slate-400 hover:text-slate-900 rounded-xl"><ArrowUp className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleReorder(i, 'down')} disabled={i === statuses.length - 1} className="h-9 w-9 text-slate-400 hover:text-slate-900 rounded-xl"><ArrowDown className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => { setStatusToDuplicate(s); setNewDuplicateName(`${s.status_name} (Clone)`); setIsDuplicateModalOpen(true); }} className="h-9 w-9 text-slate-400 hover:text-emerald-500 rounded-xl"><Copy className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => { setCurrentStatus(s); setStatusName(s.status_name); setDefaultPercentage(s.default_percentage?.toString() ?? ''); setIsModalOpen(true); }} className="h-9 w-9 text-slate-400 hover:text-primary rounded-xl"><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(s.status_name)} className="h-9 w-9 text-slate-400 hover:text-rose-500 rounded-xl"><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={isDuplicateModalOpen} onOpenChange={setIsDuplicateModalOpen}>
        <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
            <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><Copy className="h-6 w-6 text-primary" /> Duplicate Signature</DialogTitle><DialogDescription className="text-sm font-medium text-slate-400 mt-2">This will clone <strong>{statusToDuplicate?.status_name}</strong> and all linked product price manifests.</DialogDescription></DialogHeader>
            <form onSubmit={handleDuplicate} className="space-y-8">
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">New Class Identifier</Label><Input value={newDuplicateName} onChange={e => setNewDuplicateName(e.target.value)} placeholder="e.g. VIP Wholesale" required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" /></div>
                <DialogFooter className="gap-3"><Button type="button" variant="ghost" className="h-12 font-bold text-slate-400" onClick={() => setIsDuplicateModalOpen(false)}>Abort</Button><Button type="submit" className="h-12 bg-primary text-white font-black px-8 rounded-xl shadow-lg" disabled={processing}>{processing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Confirm Clone'}</Button></DialogFooter>
            </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default CustomerStatusSettings;