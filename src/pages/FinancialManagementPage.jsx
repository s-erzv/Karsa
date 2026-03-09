import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from 'react-hot-toast';
import { Loader2, Plus, Trash, FileText, PiggyBank, Download, ListOrdered, Shield, ImageIcon, Check, ChevronsUpDown } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge'; // Ditambahkan: Import Badge
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import * as XLSX from 'xlsx';
import { format } from 'date-fns'; // Ditambahkan: Import format

const MAX_FILE_SIZE = 1 * 1024 * 1024; 
const TARGET_SIZE_MB = 0.5;

const compressImage = (file, targetMB) => {
    return new Promise((resolve, reject) => {
        if (!file.type.startsWith('image/')) return resolve(file);
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (event) => {
            const img = new Image();
            img.src = event.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                const maxDim = 1600;
                if (width > maxDim || height > maxDim) {
                    const ratio = Math.min(maxDim / width, maxDim / height);
                    width = Math.round(width * ratio);
                    height = Math.round(height * ratio);
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                let quality = 0.8;
                let blob;
                const checkSize = () => {
                    const dataUrl = canvas.toDataURL('image/jpeg', quality);
                    const parts = dataUrl.split(',');
                    const binaryString = atob(parts[1]);
                    const uint8Array = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) uint8Array[i] = binaryString.charCodeAt(i);
                    blob = new Blob([uint8Array], { type: 'image/jpeg' });
                    if (blob.size / 1024 / 1024 > targetMB && quality > 0.1) {
                        quality -= 0.1;
                        checkSize();
                    } else {
                        resolve(new File([blob], file.name.replace(/\.[^/.]+$/, "") + '.jpeg', { type: 'image/jpeg' }));
                    }
                };
                checkSize();
            };
        };
        reader.onerror = (error) => reject(error);
    });
};

const formatCurrency = (amount) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);

const PermissionSettings = ({ companyId }) => {
    const [allUsers, setAllUsers] = useState([]);
    const [allowedUsers, setAllowedUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedUser, setSelectedUser] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchSettingsData = useCallback(async () => {
        setLoading(true);
        try {
            const { data: u } = await supabase.from('profiles').select('id, full_name, role').eq('company_id', companyId).in('role', ['user', 'courier']);
            setAllUsers(u || []);
            const { data: p } = await supabase.from('financial_page_permissions').select('user_id, profiles(id, full_name)').eq('company_id', companyId);
            setAllowedUsers(p?.map(item => item.profiles).filter(Boolean) || []); 
        } catch (e) { toast.error("Failed to load permissions."); } finally { setLoading(false); }
    }, [companyId]);

    useEffect(() => { if (companyId) fetchSettingsData(); }, [companyId, fetchSettingsData]);

    const handleAdd = async () => {
        if (!selectedUser) return;
        setIsSubmitting(true);
        try {
            const { error } = await supabase.from('financial_page_permissions').insert({ company_id: companyId, user_id: selectedUser });
            if (error) throw error;
            toast.success("Permission granted."); fetchSettingsData(); setSelectedUser('');
        } catch (e) { toast.error("Update failed."); } finally { setIsSubmitting(false); }
    };

    const handleRemove = async (uid) => {
        if (!confirm("Revoke access for this user?")) return;
        try { await supabase.from('financial_page_permissions').delete().eq('company_id', companyId).eq('user_id', uid); toast.success("Access revoked."); fetchSettingsData(); }
        catch (e) { toast.error("Update failed."); }
    };

    if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

    return (
        <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
            <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
                <CardTitle className="text-xl font-bold text-slate-900">Access Control</CardTitle>
                <CardDescription className="text-sm font-medium text-slate-400">Manage which staff members can view and record financial data.</CardDescription>
            </CardHeader>
            <CardContent className="p-8 space-y-8">
                <div className="flex gap-3">
                    <Select value={selectedUser} onValueChange={setSelectedUser}>
                        <SelectTrigger className="h-12 bg-white border-slate-100 rounded-xl font-bold text-slate-900 shadow-sm"><SelectValue placeholder="Select Staff Member" /></SelectTrigger>
                        <SelectContent className="rounded-xl p-2">{allUsers.filter(u => !allowedUsers.find(au => au.id === u.id)).map(u => (<SelectItem key={u.id} value={u.id} className="rounded-lg">{u.full_name} ({u.role})</SelectItem>))}</SelectContent>
                    </Select>
                    <Button onClick={handleAdd} disabled={isSubmitting || !selectedUser} className="h-12 bg-slate-900 text-white font-bold px-8 rounded-xl hover:bg-slate-800 transition-all shadow-lg">Grant Access</Button>
                </div>
                <div className="overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
                    <Table>
                        <TableHeader className="bg-slate-50/50"><TableRow className="border-0 h-12"><TableHead className="pl-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">Name</TableHead><TableHead className="text-right pr-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">Actions</TableHead></TableRow></TableHeader>
                        <TableBody>
                            {!allowedUsers.length ? (
                                <TableRow><TableCell colSpan={2} className="py-12 text-center text-slate-300 font-medium italic">No custom permissions set.</TableCell></TableRow>
                            ) : allowedUsers.map(u => (
                                <TableRow key={u.id} className="h-16 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-colors">
                                    <TableCell className="pl-6 font-bold text-slate-900">{u.full_name}</TableCell>
                                    <TableCell className="text-right pr-6"><Button variant="ghost" size="icon" onClick={() => handleRemove(u.id)} className="h-10 w-10 text-rose-400 hover:bg-rose-50 hover:text-rose-600 rounded-xl"><Trash className="h-4 w-4" /></Button></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>
        </Card>
    );
};

const FinancialManagementPage = () => {
  const { companyId, userProfile } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('expense');
  const [mainTab, setMainTab] = useState('management'); 
  const [isAllowed, setIsAllowed] = useState(false); 
  const [pageLoading, setPageLoading] = useState(true); 
  const [finCategories, setFinCategories] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [openCat, setOpenCat] = useState(false);
  const [openSub, setOpenSub] = useState(false);
  const [isQuickCatOpen, setIsQuickCatOpen] = useState(false);
  const [isQuickSubOpen, setIsQuickSubOpen] = useState(false);
  const [quickCatName, setQuickCatName] = useState('');
  const [quickSubName, setQuickSubName] = useState('');
  const [newTransaction, setNewTransaction] = useState({ type: 'expense', amount: '', adminFee: '0', description: '', payment_method_id: '', category_id: '', subcategory_id: '', proof: null });

  const isPrivileged = userProfile?.role === 'admin' || userProfile?.role === 'super_admin';

  const fetchCategories = useCallback(async () => {
    const { data } = await supabase.from('financial_categories').select('*, financial_subcategories(*)').eq('company_id', companyId);
    setFinCategories(data || []);
  }, [companyId]);

  const fetchData = useCallback(async () => {
    setLoading(true); await fetchCategories();
    const { data: m } = await supabase.from('payment_methods').select('*').eq('company_id', companyId).eq('is_active', true);
    setPaymentMethods(m || []);
    const { data: fin, error } = await supabase.from('financial_transactions').select(`*, payment_method:payment_method_id (method_name), category:category_id (name), subcategory:subcategory_id (name)`).eq('company_id', companyId).order('transaction_date', { ascending: false });
    if (error) toast.error("Registry load failed.");
    setTransactions(fin?.map(t => ({ id: t.id, date: t.transaction_date, type: t.type, amount: t.amount, description: t.description, category: t.category?.name || 'Uncategorized', subcategory: t.subcategory?.name || '-', method: t.payment_method?.method_name || '-', source: t.source_table || 'Manual', proofUrl: t.proof_url })) || []);
    setLoading(false);
  }, [companyId, fetchCategories]);

  useEffect(() => {
    const check = async () => {
        setPageLoading(true);
        if (isPrivileged) { setIsAllowed(true); await fetchData(); }
        else {
            const { data } = await supabase.from('financial_page_permissions').select('user_id').eq('company_id', companyId).eq('user_id', userProfile?.id).limit(1);
            if (data?.length > 0) { setIsAllowed(true); await fetchData(); }
            else setIsAllowed(false);
        }
        setPageLoading(false);
    };
    if (companyId && userProfile) check();
  }, [companyId, userProfile, isPrivileged, fetchData]);

  const handleFormChange = (f, v) => setNewTransaction(p => { const up = { ...p, [f]: v }; if (f === 'category_id') up.subcategory_id = ''; return up; });

  const handleQuickAddCategory = async () => {
      if (!quickCatName) return;
      setIsSubmitting(true);
      try {
          const { data, error } = await supabase.from('financial_categories').insert({ company_id: companyId, name: quickCatName, type: activeTab }).select().single();
          if (error) throw error;
          await fetchCategories(); handleFormChange('category_id', data.id); setIsQuickCatOpen(false); setQuickCatName('');
          toast.success("New category added!");
      } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleQuickAddSub = async () => {
      if (!quickSubName || !newTransaction.category_id) return;
      setIsSubmitting(true);
      try {
          const { data, error } = await supabase.from('financial_subcategories').insert({ category_id: newTransaction.category_id, name: quickSubName }).select().single();
          if (error) throw error;
          await fetchCategories(); handleFormChange('subcategory_id', data.id); setIsQuickSubOpen(false); setQuickSubName('');
          toast.success("Sub-category added!");
      } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleSubmit = async (e) => {
      e.preventDefault(); setIsSubmitting(true);
      const amount = parseFloat(newTransaction.amount.replace(/\D/g, ''));
      const fee = parseFloat(newTransaction.adminFee.replace(/\D/g, '')) || 0;
      if (isNaN(amount) || amount <= 0) { toast.error("Invalid amount"); setIsSubmitting(false); return; }
      try {
        let pUrl = null; let file = newTransaction.proof;
        if (file) {
          if (file.type.startsWith('image/') && file.size > MAX_FILE_SIZE) {
            toast.loading(`Compressing receipt...`, { id: 'comp-fin' });
            file = await compressImage(file, TARGET_SIZE_MB);
            toast.success('Compressed!', { id: 'comp-fin' });
          }
          const path = `${companyId}/fin/${Date.now()}_${file.name}`;
          await supabase.storage.from('proofs').upload(path, file);
          const { data } = supabase.storage.from('proofs').getPublicUrl(path);
          pUrl = data.publicUrl;
        }
        const payload = [{ company_id: companyId, type: newTransaction.type, amount, description: newTransaction.description, payment_method_id: newTransaction.payment_method_id, category_id: newTransaction.category_id || null, subcategory_id: newTransaction.subcategory_id || null, proof_url: pUrl, source_table: 'manual_transaction', transaction_date: new Date() }];
        if (fee > 0) payload.push({ company_id: companyId, type: 'expense', amount: fee, description: `[Admin Fee] ${newTransaction.description}`, payment_method_id: newTransaction.payment_method_id, source_table: 'admin_fee', transaction_date: new Date() });
        const { error } = await supabase.from('financial_transactions').insert(payload);
        if (error) throw error;
        toast.success("Transaction recorded!"); setNewTransaction({ type: activeTab, amount: '', adminFee: '0', description: '', payment_method_id: '', category_id: '', subcategory_id: '', proof: null });
        fetchData();
      } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleExport = () => {
    const rows = transactions.map(t => ({ Date: format(new Date(t.date), 'MMM d, yyyy'), Type: t.type, Category: t.category, Amount: t.amount, Description: t.description, Method: t.method }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Financials");
    XLSX.writeFile(wb, `Financial_Records_${Date.now()}.xlsx`);
  };

  if (pageLoading) return <div className="flex justify-center items-center h-screen bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;
  if (!isAllowed) return <div className="flex h-screen items-center justify-center text-slate-400 font-bold">Access Denied. Contact Admin.</div>;

  const fCats = finCategories.filter(c => c.type === activeTab);
  const sCatData = finCategories.find(c => c.id === newTransaction.category_id);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><PiggyBank className="h-8 w-8 text-primary" /> Financial Center</h1>
          <p className="text-sm text-slate-400 font-medium">Record expenses, income, and manage treasury permissions.</p>
        </div>
      </div>
      
      <Tabs value={mainTab} onValueChange={setMainTab} className="space-y-8">
        <TabsList className="bg-slate-100/50 p-1 rounded-2xl h-14 w-full sm:w-fit grid grid-cols-2">
          <TabsTrigger value="management" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=management]:bg-white data-[state=management]:text-slate-900 transition-all"><ListOrdered className="h-4 w-4 mr-2" /> Ledger</TabsTrigger>
          {isPrivileged && <TabsTrigger value="settings" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=settings]:bg-white data-[state=settings]:text-slate-900 transition-all"><Shield className="h-4 w-4 mr-2" /> Permissions</TabsTrigger>}
        </TabsList>
        
        <TabsContent value="management" className="space-y-10">
            <Card className="border-0 shadow-2xl shadow-orange-100 bg-white rounded-[2.5rem] overflow-hidden">
              <CardHeader className="p-8 bg-primary text-white border-b border-white/10">
                <CardTitle className="text-xl font-bold flex items-center gap-3"><Plus className="h-6 w-6" /> New Entry</CardTitle>
                <CardDescription className="text-orange-100/80 font-medium">Capture a manual transaction for your ledger.</CardDescription>
              </CardHeader>
              <CardContent className="p-8">
                <div className="bg-slate-50/50 p-1 rounded-2xl mb-8 w-full sm:w-fit mx-auto grid grid-cols-2 h-12">
                    <button type="button" onClick={() => { setActiveTab('expense'); handleFormChange('type', 'expense'); }} className={cn("px-8 rounded-xl font-bold text-xs uppercase tracking-widest transition-all", activeTab === 'expense' ? "bg-rose-500 text-white shadow-lg" : "text-slate-400")}>Expense</button>
                    <button type="button" onClick={() => { setActiveTab('income'); handleFormChange('type', 'income'); }} className={cn("px-8 rounded-xl font-bold text-xs uppercase tracking-widest transition-all", activeTab === 'income' ? "bg-emerald-500 text-white shadow-lg" : "text-slate-400")}>Income</button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                    <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Primary Category</Label>
                        <Popover open={openCat} onOpenChange={setOpenCat}>
                            <PopoverTrigger asChild>
                                <Button variant="ghost" className="w-full h-12 justify-between bg-slate-50 border-slate-100 rounded-xl font-bold text-slate-900 px-4">
                                    {newTransaction.category_id ? fCats.find(c => c.id === newTransaction.category_id)?.name : "Choose Category..."}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-30" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[300px] p-0 rounded-2xl shadow-2xl border-slate-50 z-50">
                                <Command>
                                    <CommandInput placeholder="Search categories..." />
                                    <CommandList>
                                        <CommandEmpty>No results.</CommandEmpty>
                                        <CommandGroup>
                                            {fCats.map(c => (
                                                <CommandItem key={c.id} value={c.name} onSelect={() => { handleFormChange('category_id', c.id); setOpenCat(false); }} className="rounded-lg m-1 font-medium">
                                                    <Check className={cn("mr-2 h-4 w-4 text-primary", newTransaction.category_id === c.id ? "opacity-100" : "opacity-0")} />
                                                    {c.name}
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                                <Separator />
                                <div className="p-2">
                                    <Button type="button" variant="ghost" className="w-full justify-start h-10 text-primary font-bold text-xs rounded-xl" onClick={() => { setOpenCat(false); setIsQuickCatOpen(true); }}>
                                        <Plus className="mr-2 h-4 w-4" /> Create New Category
                                    </Button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                    
                    <div className="space-y-2">
                        <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sub-Category</Label>
                        <Popover open={openSub} onOpenChange={setOpenSub}>
                            <PopoverTrigger asChild>
                                <Button variant="ghost" disabled={!newTransaction.category_id} className="w-full h-12 justify-between bg-slate-50 border-slate-100 rounded-xl font-bold text-slate-900 px-4">
                                    {newTransaction.subcategory_id ? sCatData?.financial_subcategories?.find(s => s.id === newTransaction.subcategory_id)?.name : "Choose Sub..."}
                                    <ChevronsUpDown className="ml-2 h-4 w-4 opacity-30" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[300px] p-0 rounded-2xl shadow-2xl border-slate-50 z-50">
                                <Command>
                                    <CommandInput placeholder="Search sub-categories..." />
                                    <CommandList>
                                        <CommandEmpty>No results.</CommandEmpty>
                                        <CommandGroup>
                                            {sCatData?.financial_subcategories?.map(s => (
                                                <CommandItem key={s.id} value={s.name} onSelect={() => { handleFormChange('subcategory_id', s.id); setOpenSub(false); }} className="rounded-lg m-1 font-medium">
                                                    <Check className={cn("mr-2 h-4 w-4 text-primary", newTransaction.subcategory_id === s.id ? "opacity-100" : "opacity-0")} />
                                                    {s.name}
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                                <Separator />
                                <div className="p-2">
                                    <Button type="button" variant="ghost" className="w-full justify-start h-10 text-primary font-bold text-xs rounded-xl" onClick={() => { setOpenSub(false); setIsQuickSubOpen(true); }}>
                                        <Plus className="mr-2 h-4 w-4" /> Create New Sub
                                    </Button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>

                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Principal Amount</Label><Input type="text" placeholder="0" value={newTransaction.amount} onChange={e => handleFormChange('amount', e.target.value.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, "."))} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-lg px-4" /></div>
                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Admin Fee (Optional)</Label><Input type="text" placeholder="0" value={newTransaction.adminFee} onChange={e => handleFormChange('adminFee', e.target.value.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, "."))} className="h-12 bg-slate-50 border-slate-100 rounded-xl px-4" /></div>
                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Funding Source</Label><Select value={newTransaction.payment_method_id} onValueChange={v => handleFormChange('payment_method_id', v)}><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Select Method" /></SelectTrigger><SelectContent className="rounded-xl">{paymentMethods.map(m => <SelectItem key={m.id} value={m.id} className="rounded-lg">{m.method_name}</SelectItem>)}</SelectContent></Select></div>
                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Receipt Attachment</Label><Input type="file" onChange={e => setNewTransaction(prev => ({...prev, proof: e.target.files[0]}))} accept="image/*" className="h-12 bg-slate-50 border-slate-100 rounded-xl pt-2.5 px-4" /></div>
                  </div>
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Memo / Description</Label><Input type="text" placeholder="Explain the purpose of this transaction..." value={newTransaction.description} onChange={e => handleFormChange('description', e.target.value)} className="h-14 bg-slate-50 border-slate-100 rounded-2xl px-6 italic" /></div>
                  <Button type="submit" className="w-full h-16 bg-primary text-white font-black text-lg rounded-[1.5rem] shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]" disabled={isSubmitting}>{isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Finalize Entry'}</Button>
                </form>
              </CardContent>
            </Card>

            <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
                <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30 flex flex-row items-center justify-between">
                    <div>
                      <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-3"><FileText className="h-6 w-6 text-slate-400" /> Transaction Ledger</CardTitle>
                      <CardDescription className="text-sm font-medium text-slate-400">Historical log of all verified transactions.</CardDescription>
                    </div>
                    <Button onClick={handleExport} variant="ghost" size="sm" disabled={!transactions.length} className="h-11 bg-slate-50 text-slate-600 font-bold px-5 rounded-xl hover:bg-slate-100"><Download className="h-4 w-4 mr-2" /> Export</Button>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[600px] custom-scrollbar">
                        <Table>
                            <TableHeader className="bg-slate-50/50 sticky top-0 z-10">
                                <TableRow className="border-0 h-14">
                                    <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Classification</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Amount</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Details</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Source</TableHead>
                                    <TableHead className="pr-8 text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Proof</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {!transactions.length ? (
                                    <TableRow><TableCell colSpan={6} className="py-24 text-center text-slate-300 font-medium italic">No ledger entries found.</TableCell></TableRow>
                                ) : transactions.map(t => (
                                    <TableRow key={t.id} className="h-20 border-b border-slate-50 hover:bg-slate-50/30 transition-all">
                                        <TableCell className="pl-8 font-bold text-slate-900 text-xs">{format(new Date(t.date), 'MMM d, yyyy')}</TableCell>
                                        <TableCell>
                                            <div className="flex flex-col gap-1">
                                                <Badge className={cn("w-fit border-0 px-2 py-0.5 text-[9px] font-bold uppercase", t.type === 'income' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600")}>{t.type}</Badge>
                                                <span className="font-bold text-[11px] text-slate-700">{t.category}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className={cn("font-black text-sm", t.type === 'income' ? "text-emerald-600" : "text-slate-900")}>{formatCurrency(t.amount)}</TableCell>
                                        <TableCell className="max-w-[250px]"><p className="text-xs font-medium text-slate-500 italic leading-relaxed truncate">{t.description}</p></TableCell>
                                        <TableCell><div className="flex flex-col gap-0.5"><span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{t.method}</span><span className="text-[9px] font-medium text-slate-300 italic">{t.source.replace(/_/g, ' ')}</span></div></TableCell>
                                        <TableCell className="pr-8 text-right">{t.proofUrl && <a href={t.proofUrl} target="_blank" rel="noreferrer" className="inline-flex h-10 w-10 items-center justify-center bg-slate-50 text-slate-400 hover:bg-primary hover:text-white rounded-xl transition-all"><ImageIcon className="h-4 w-4" /></a>}</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </TabsContent>
        <TabsContent value="settings"><PermissionSettings companyId={companyId} /></TabsContent>
      </Tabs>

      {/* Quick Category Dialog */}
      <Dialog open={isQuickCatOpen} onOpenChange={setIsQuickCatOpen}>
          <DialogContent className="sm:max-w-md rounded-[2rem] border-0 shadow-2xl p-8 bg-white/90 backdrop-blur-xl">
              <DialogHeader><DialogTitle className="text-2xl font-bold flex items-center gap-3"><PiggyBank className="h-6 w-6 text-primary" /> New Category</DialogTitle></DialogHeader>
              <div className="space-y-6 py-6">
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Category Name</Label><Input placeholder="e.g. Marketing & Advertising" value={quickCatName} onChange={e => setQuickCatName(e.target.value)} className="h-12 rounded-xl font-bold" /></div>
              </div>
              <DialogFooter><Button onClick={handleQuickAddCategory} disabled={isSubmitting} className="w-full h-12 bg-primary text-white font-bold rounded-xl shadow-lg shadow-orange-100">{isSubmitting ? <Loader2 className="animate-spin h-4 w-4" /> : 'Register Category'}</Button></DialogFooter>
          </DialogContent>
      </Dialog>

      {/* Quick Sub-Category Dialog */}
      <Dialog open={isQuickSubOpen} onOpenChange={setIsQuickSubOpen}>
          <DialogContent className="sm:max-w-md rounded-[2rem] border-0 shadow-2xl p-8 bg-white/90 backdrop-blur-xl">
              <DialogHeader><DialogTitle className="text-2xl font-bold flex items-center gap-3"><ListOrdered className="h-6 w-6 text-primary" /> New Sub-Category</DialogTitle></DialogHeader>
              <div className="space-y-6 py-6"><p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Adding to: <span className="text-slate-900">{sCatData?.name}</span></p><div className="space-y-2"><Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Sub-Category Name</Label><Input placeholder="e.g. Social Media Ads" value={quickSubName} onChange={e => setQuickSubName(e.target.value)} className="h-12 rounded-xl font-bold" /></div></div>
              <DialogFooter><Button onClick={handleQuickAddSub} disabled={isSubmitting} className="w-full h-12 bg-primary text-white font-bold rounded-xl shadow-lg shadow-orange-100">{isSubmitting ? <Loader2 className="animate-spin h-4 w-4" /> : 'Register Sub-Category'}</Button></DialogFooter>
          </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default FinancialManagementPage;