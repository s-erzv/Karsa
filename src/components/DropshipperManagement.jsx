import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { 
  Settings, Loader2, Save, UserPlus, Trash2, Pencil, 
  BarChart3, Users, Wallet, Calendar, ArrowUpRight,
  ExternalLink, CreditCard, Landmark, Package, Mail, Phone, Lock, ChevronRight, UserCheck
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { Separator } from './ui/separator';
import { Badge } from '@/components/ui/badge';
import { motion, AnimatePresence } from 'framer-motion';

const DropshipperManagement = ({ companyId }) => {
  const [dropshippers, setDropshippers] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [isModalAddOpen, setIsModalAddOpen] = useState(false);
  const [isModalEditOpen, setIsModalEditOpen] = useState(false);
  const [isModalStatsOpen, setIsModalStatsOpen] = useState(false);
  const [selectedDs, setSelectedDs] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [dsStats, setDsStats] = useState({ totalCommission: 0, totalOrders: 0, totalCustomers: 0, recentOrders: [] });
  const [formData, setFormData] = useState({ fullName: '', email: '', password: '', phone: '', rekening: '' });
  const [commissions, setCommissions] = useState({}); 

  const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);

  const fetchInitial = async () => {
    setLoading(true);
    const [resDs, resSt, resPr] = await Promise.all([
      supabase.from('profiles').select('*').eq('company_id', companyId).eq('role', 'dropship').order('full_name'),
      supabase.from('customer_statuses').select('status_name').eq('company_id', companyId).order('sort_order'),
      supabase.from('products').select('id, name').eq('company_id', companyId).eq('is_active', true).order('name')
    ]);
    setDropshippers(resDs.data || []); setStatuses(resSt.data || []); setProducts(resPr.data || []);
    setLoading(false);
  };

  useEffect(() => { if (companyId) fetchInitial(); }, [companyId]);

  const handleCommissionChange = (status, prodId, field, value) => {
    setCommissions(prev => ({ ...prev, [status]: { ...prev[status], [prodId]: { ...prev[status][prodId], [field]: value } } }));
  };

  const handleViewStats = async (ds) => {
    setSelectedDs(ds); setIsModalStatsOpen(true); setLoading(true);
    try {
        const { count: cCount } = await supabase.from('customers').select('*', { count: 'exact', head: true }).eq('dropshipper_id', ds.id);
        const { data: ord, error } = await supabase.from('orders').select('*, customers(name)').eq('dropshipper_id', ds.id).order('created_at', { ascending: false });
        if (error) throw error;
        setDsStats({ totalCommission: ord.reduce((s, o) => s + parseFloat(o.dropshipper_commission || 0), 0), totalOrders: ord.length, totalCustomers: cCount || 0, recentOrders: ord.slice(0, 10) });
    } catch (e) { toast.error("Failed to load metrics."); } finally { setLoading(false); }
  };

  const handleAdd = async (e) => {
    e.preventDefault(); setIsSaving(true);
    try {
      const { data: auth } = await supabase.auth.getSession();
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/create-user', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${auth.session?.access_token}` },
        body: JSON.stringify({ ...formData, role: 'dropship', companyId })
      });
      const result = await res.json(); if (!res.ok) throw new Error(result.error);
      await supabase.from('profiles').update({ rekening: formData.rekening }).eq('id', result.userId);
      const settings = [];
      Object.entries(commissions).forEach(([status, prodMap]) => {
        Object.entries(prodMap).forEach(([prodId, config]) => {
          if (parseFloat(config.value) > 0) settings.push({ company_id: companyId, dropshipper_id: result.userId, customer_status: status, product_id: prodId, commission_value: parseFloat(config.value) || 0, commission_type: config.type });
        });
      });
      if (settings.length) await supabase.from('dropshipper_settings').insert(settings);
      toast.success("Dropshipper activated!"); setIsModalAddOpen(false); resetForm(); fetchInitial();
    } catch (e) { toast.error(e.message); } finally { setIsSaving(false); }
  };

  const handleEditClick = async (ds) => {
    setSelectedDs(ds); setFormData({ fullName: ds.full_name || '', email: '', password: '', phone: ds.phone || '', rekening: ds.rekening || '' });
    setLoading(true);
    try {
      const { data } = await supabase.from('dropshipper_settings').select('*').eq('dropshipper_id', ds.id);
      const matrix = {};
      statuses.forEach(s => {
        matrix[s.status_name] = {};
        products.forEach(p => {
          const found = data?.find(d => d.customer_status === s.status_name && d.product_id === p.id);
          matrix[s.status_name][p.id] = { value: found ? found.commission_value : 0, type: found ? found.commission_type : 'percentage' };
        });
      });
      setCommissions(matrix); setIsModalEditOpen(true);
    } catch (e) { toast.error("Failed to load commission matrix."); } finally { setLoading(false); }
  };

  const handleUpdate = async () => {
    setIsSaving(true);
    try {
      await supabase.from('profiles').update({ full_name: formData.fullName, phone: formData.phone, rekening: formData.rekening }).eq('id', selectedDs.id);
      const updates = [];
      Object.entries(commissions).forEach(([status, prodMap]) => {
        Object.entries(prodMap).forEach(([prodId, config]) => {
          if (prodId && prodId !== 'undefined') updates.push({ company_id: companyId, dropshipper_id: selectedDs.id, customer_status: status, product_id: prodId, commission_value: parseFloat(config.value) || 0, commission_type: config.type || 'percentage' });
        });
      });
      const { error } = await supabase.from('dropshipper_settings').upsert(updates, { onConflict: 'dropshipper_id,customer_status,product_id' });
      if (error) throw error;
      toast.success("Profile and matrix updated!"); setIsModalEditOpen(false); fetchInitial();
    } catch (e) { toast.error(e.message); } finally { setIsSaving(false); }
  };

  function resetForm() {
    setFormData({ fullName: '', email: '', password: '', phone: '', rekening: '' });
    const matrix = {}; statuses.forEach(s => { matrix[s.status_name] = {}; products.forEach(p => { matrix[s.status_name][p.id] = { value: 0, type: 'percentage' }; }); });
    setCommissions(matrix);
  }

  if (loading && !dropshippers.length) return <div className="py-24 flex justify-center"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 px-2">
        <div className="space-y-1">
            <h3 className="text-2xl font-semibold text-slate-900 tracking-tight flex items-center gap-3"><Users className="h-7 w-7 text-primary" /> Affiliate & Network</h3>
            <p className="text-sm font-medium text-slate-400">Scale your reach by managing external sales partners and their payout structures.</p>
        </div>
        <Button onClick={() => { resetForm(); setIsModalAddOpen(true); }} className="h-12 bg-primary text-slate-50 font-semibold rounded-xl px-8 shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all"><UserPlus className="h-4 w-4 mr-2" /> Provision Affiliate</Button>
      </div>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
        <Table>
          <TableHeader className="bg-slate-50/50 h-14">
            <TableRow className="border-0">
              <TableHead className="pl-10 text-[10px] font-medium uppercase tracking-widest text-slate-400">Partner Details</TableHead>
              <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Communication</TableHead>
              <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Settlement Info</TableHead>
              <TableHead className="text-right pr-10 text-[10px] font-medium uppercase tracking-widest text-slate-400">Management</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!dropshippers.length ? (
                <TableRow><TableCell colSpan={4} className="py-24 text-center text-slate-300 font-medium italic">No affiliates currently registered.</TableCell></TableRow>
            ) : dropshippers.map(ds => (
              <TableRow key={ds.id} className="h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all group">
                <TableCell className="pl-10 font-semibold text-slate-900 text-sm tracking-tight">{ds.full_name}</TableCell>
                <TableCell><div className="flex items-center gap-2 text-xs font-medium text-slate-500"><Phone className="h-3 w-3 text-primary" /> {ds.phone || 'N/A'}</div></TableCell>
                <TableCell><div className="flex items-center gap-2 text-[10px] font-medium text-slate-400 italic"><Landmark className="h-3 w-3 text-slate-300" /> {ds.rekening || 'No account data'}</div></TableCell>
                <TableCell className="text-right pr-10">
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="icon" onClick={() => navigate(`/dropship-dashboard?as=${ds.id}`)} className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-orange-50 rounded-xl transition-all"><ExternalLink className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handleViewStats(ds)} className="h-10 w-10 text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 rounded-xl transition-all"><BarChart3 className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => handleEditClick(ds)} className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-orange-50 rounded-xl transition-all"><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => { if(confirm("Permanently delete this affiliate?")) supabase.functions.invoke('delete-user', { body: { userId: ds.id } }).then(() => fetchInitial()); }} className="h-10 w-10 text-slate-200 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={isModalStatsOpen} onOpenChange={setIsModalStatsOpen}>
        <DialogContent className="max-w-4xl p-0 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl overflow-hidden flex flex-col max-h-[90vh]">
          <DialogHeader className="p-10 bg-slate-800 text-slate-50 flex flex-row items-center justify-between border-b border-white/5">
            <div className="space-y-1 text-left">
              <DialogTitle className="text-2xl font-semibold flex items-center gap-3"><BarChart3 className="h-7 w-7 text-primary" /> Performance: {selectedDs?.full_name}</DialogTitle>
              <DialogDescription className="text-slate-400 font-medium italic">Aggregate contribution and real-time ledger audit.</DialogDescription>
            </div>
            <div className="h-14 w-14 bg-white/5 rounded-2xl flex items-center justify-center text-primary shadow-inner"><BarChart3 className="h-8 w-8" /></div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-10 custom-scrollbar space-y-10">
            {loading ? (
                <div className="py-24 flex justify-center"><Loader2 className="animate-spin h-10 w-10 text-primary" /></div>
            ) : (
                <div className="space-y-10">
                    <div className="grid grid-cols-3 gap-6">
                        <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-sm"><p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest mb-1">Lifetime Commission</p><p className="text-2xl font-semibold text-emerald-600 tracking-tight">{formatCurrency(dsStats.totalCommission)}</p></div>
                        <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-sm"><p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest mb-1">Orders Processed</p><p className="text-2xl font-semibold text-slate-900 tracking-tight">{dsStats.totalOrders}</p></div>
                        <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-sm"><p className="text-[10px] font-medium text-slate-400 uppercase tracking-widest mb-1">Lead Conversion</p><p className="text-2xl font-semibold text-primary tracking-tight">{dsStats.totalCustomers} Clients</p></div>
                    </div>
                    <div className="space-y-6">
                        <p className="text-xs font-medium uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><History className="h-4 w-4" /> Recent Settlements</p>
                        <div className="overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-sm">
                            <Table>
                                <TableHeader className="bg-slate-50/50"><TableRow className="border-0 h-12"><TableHead className="pl-8 text-[10px] font-medium uppercase text-slate-400">Timestamp</TableHead><TableHead className="text-[10px] font-medium uppercase text-slate-400">Client</TableHead><TableHead className="text-[10px] font-medium uppercase text-slate-400">Volume</TableHead><TableHead className="text-right pr-8 text-[10px] font-medium uppercase text-slate-400">Earnings</TableHead></TableRow></TableHeader>
                                <TableBody>
                                    {dsStats.recentOrders.map(o => (
                                        <TableRow key={o.id} className="h-16 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all">
                                            <TableCell className="pl-8 text-xs font-medium text-slate-400">{format(new Date(o.created_at), 'MMM d, yy')}</TableCell>
                                            <TableCell className="font-medium text-slate-700 text-sm">{o.customers?.name}</TableCell>
                                            <TableCell className="font-medium text-slate-400 text-xs">{formatCurrency(o.grand_total)}</TableCell>
                                            <TableCell className="text-right pr-8 font-semibold text-emerald-500">+{formatCurrency(o.dropshipper_commission)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </div>
            )}
          </div>
          <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100"><Button onClick={() => setIsModalStatsOpen(false)} variant="ghost" className="w-full h-12 font-semibold text-slate-400 hover:text-slate-900 rounded-xl transition-all">Dismiss Monitor</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isModalAddOpen} onOpenChange={setIsModalAddOpen}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl overflow-hidden">
          <DialogHeader className="p-10 bg-primary text-slate-50 border-b border-white/10">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-white/20 rounded-2xl shadow-inner"><UserPlus className="h-8 w-8 text-slate-50" /></div>
                <div className="space-y-1">
                    <DialogTitle className="text-3xl font-semibold tracking-tight">Onboard New Affiliate</DialogTitle>
                    <DialogDescription className="text-orange-100/80 font-medium italic">Establish identity and define commission logic matrix.</DialogDescription>
                </div>
            </div>
          </DialogHeader>
          <form onSubmit={handleAdd} className="flex-1 overflow-hidden flex flex-col">
            <div className="flex-1 overflow-y-auto p-10 space-y-12 custom-scrollbar">
                <div className="space-y-6">
                    <p className="text-xs font-medium uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><UserCheck className="h-4 w-4" /> Core Identity</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 p-8 bg-slate-50 rounded-[2.5rem] border border-slate-100">
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Legal Full Name</Label><Input required value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-medium px-4" /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">WhatsApp Protocol</Label><Input required value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-medium px-4" placeholder="+62..." /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Access Email</Label><Input required type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-medium px-4" /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Secure Password</Label><Input required type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-medium px-4" /></div>
                        <div className="md:col-span-2 space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Settlement Account (Bank/E-Wallet)</Label><div className="relative"><Landmark className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input value={formData.rekening} onChange={e => setFormData({...formData, rekening: e.target.value})} placeholder="e.g. Chase 1234... (John Doe)" className="h-12 bg-white border-slate-100 rounded-xl font-medium pl-12" /></div></div>
                    </div>
                </div>

                <div className="space-y-6">
                    <p className="text-xs font-medium uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Package className="h-4 w-4" /> Commission Architecture</p>
                    <Tabs defaultValue={statuses[0]?.status_name} className="w-full border-0 rounded-[2.5rem] overflow-hidden bg-slate-50/50 shadow-inner">
                        <TabsList className="w-full justify-start rounded-none h-14 bg-white border-b border-slate-100 p-0 overflow-x-auto custom-scrollbar">
                            {statuses.map(s => <TabsTrigger key={s.status_name} value={s.status_name} className="h-full rounded-none px-10 text-[10px] font-semibold uppercase tracking-widest data-[state=active]:bg-orange-50 data-[state=active]:text-primary transition-all">{s.status_name}</TabsTrigger>)}
                        </TabsList>
                        {statuses.map(s => (
                            <TabsContent key={s.status_name} value={s.status_name} className="m-0 p-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {products.map(p => (
                                        <div key={p.id} className="bg-white border border-slate-100 p-6 rounded-[2rem] flex items-center justify-between gap-6 shadow-sm hover:border-primary/20 transition-all group">
                                            <p className="text-sm font-semibold text-slate-700 truncate flex-1 group-hover:text-primary transition-colors">{p.name}</p>
                                            <div className="flex items-center gap-3">
                                                <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200">
                                                    <button type="button" onClick={() => handleCommissionChange(s.status_name, p.id, 'type', 'percentage')} className={cn("px-3 py-1.5 text-[10px] font-semibold rounded-lg transition-all", commissions[s.status_name]?.[p.id]?.type !== 'nominal' ? "bg-primary text-slate-50 shadow-md" : "text-slate-400")}>%</button>
                                                    <button type="button" onClick={() => handleCommissionChange(s.status_name, p.id, 'type', 'nominal')} className={cn("px-3 py-1.5 text-[10px] font-semibold rounded-lg transition-all", commissions[s.status_name]?.[p.id]?.type === 'nominal' ? "bg-emerald-500 text-slate-50 shadow-md" : "text-slate-400")}>$</button>
                                                </div>
                                                <div className="relative w-32"><Input type="number" className="h-11 text-right font-semibold text-sm pr-8 rounded-xl border-slate-100 focus:ring-primary/10" value={commissions[s.status_name]?.[p.id]?.value || ''} onChange={e => handleCommissionChange(s.status_name, p.id, 'value', e.target.value)} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-300 font-semibold">{commissions[s.status_name]?.[p.id]?.type === 'nominal' ? '' : '%'}</span></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </TabsContent>
                        ))}
                    </Tabs>
                </div>
            </div>
            <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 flex justify-end gap-4">
                <Button type="button" variant="ghost" onClick={() => setIsModalAddOpen(false)} className="h-12 px-8 font-medium text-slate-400 rounded-xl">Discard</Button>
                <Button type="submit" disabled={isSaving} className="h-12 bg-primary text-slate-50 font-semibold px-12 rounded-xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all">{isSaving ? <Loader2 className="animate-spin h-5 w-5 mr-2" /> : <Save className="h-5 w-5 mr-2" />} Authorize Affiliate</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isModalEditOpen} onOpenChange={setIsModalEditOpen}>
        <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl overflow-hidden">
          <DialogHeader className="p-10 bg-slate-800 text-slate-50 border-b border-white/5">
            <div className="flex items-center gap-4">
                <div className="p-3 bg-white/5 rounded-2xl shadow-inner text-primary"><Settings className="h-8 w-8" /></div>
                <div className="space-y-1">
                    <DialogTitle className="text-3xl font-semibold tracking-tight text-slate-50">Reconfigure Affiliate</DialogTitle>
                    <DialogDescription className="text-slate-400 font-medium italic">Update partner profile and recalibrate commission manifests.</DialogDescription>
                </div>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-10 space-y-12 custom-scrollbar bg-slate-50/30">
                <div className="space-y-6">
                    <p className="text-xs font-medium uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><UserCog className="h-4 w-4" /> Personnel Profile</p>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8 p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Full Name</Label><Input value={formData.fullName} onChange={e => setFormData({...formData, fullName: e.target.value})} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium px-4" /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">WhatsApp Contact</Label><Input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium px-4" /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Account Registry</Label><Input value={formData.rekening} onChange={e => setFormData({...formData, rekening: e.target.value})} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium px-4" /></div>
                    </div>
                </div>

                <div className="space-y-6">
                    <p className="text-xs font-medium uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Package className="h-4 w-4" /> Active Commission Matrix</p>
                    <Tabs defaultValue={statuses[0]?.status_name} className="w-full border-0 rounded-[2.5rem] overflow-hidden bg-white shadow-sm border border-slate-100">
                        <TabsList className="w-full justify-start rounded-none h-14 bg-slate-50 border-b border-slate-100 p-0 overflow-x-auto custom-scrollbar">
                            {statuses.map(s => <TabsTrigger key={s.status_name} value={s.status_name} className="h-full rounded-none px-10 text-[10px] font-semibold uppercase tracking-widest data-[state=active]:bg-white data-[state=active]:text-primary transition-all">{s.status_name}</TabsTrigger>)}
                        </TabsList>
                        {statuses.map(s => (
                            <TabsContent key={s.status_name} value={s.status_name} className="m-0 p-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {products.map(p => (
                                        <div key={p.id} className="bg-slate-50/50 border border-slate-100 p-6 rounded-[2rem] flex items-center justify-between gap-6 hover:bg-white hover:border-primary/20 transition-all group">
                                            <p className="text-sm font-semibold text-slate-700 truncate flex-1 group-hover:text-primary transition-colors">{p.name}</p>
                                            <div className="flex items-center gap-3">
                                                <div className="flex bg-white p-1 rounded-xl border border-slate-200 shadow-sm">
                                                    <button type="button" onClick={() => handleCommissionChange(s.status_name, p.id, 'type', 'percentage')} className={cn("px-3 py-1.5 text-[10px] font-semibold rounded-lg transition-all", commissions[s.status_name]?.[p.id]?.type !== 'nominal' ? "bg-primary text-slate-50 shadow-md" : "text-slate-400")}>%</button>
                                                    <button type="button" onClick={() => handleCommissionChange(s.status_name, p.id, 'type', 'nominal')} className={cn("px-3 py-1.5 text-[10px] font-semibold rounded-lg transition-all", commissions[s.status_name]?.[p.id]?.type === 'nominal' ? "bg-emerald-500 text-slate-50 shadow-md" : "text-slate-400")}>$</button>
                                                </div>
                                                <div className="relative w-32"><Input type="number" className="h-11 text-right font-semibold text-sm pr-8 rounded-xl border-slate-100 bg-white" value={commissions[s.status_name]?.[p.id]?.value || ''} onChange={e => handleCommissionChange(s.status_name, p.id, 'value', e.target.value)} /><span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-300 font-semibold">{commissions[s.status_name]?.[p.id]?.type === 'nominal' ? '' : '%'}</span></div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </TabsContent>
                        ))}
                    </Tabs>
                </div>
            </div>
            <DialogFooter className="p-8 bg-white border-t border-slate-100 flex justify-end gap-4 shrink-0">
                <Button variant="ghost" onClick={() => setIsModalEditOpen(false)} className="h-12 px-8 font-medium text-slate-400 rounded-xl">Cancel</Button>
                <Button onClick={handleUpdate} disabled={isSaving} className="h-12 bg-slate-800 text-slate-50 font-semibold px-12 rounded-xl shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all">{isSaving ? <Loader2 className="animate-spin h-5 w-5 mr-2" /> : <Save className="h-5 w-5 mr-2" />} Sync Matrix Updates</Button>
            </DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default DropshipperManagement;