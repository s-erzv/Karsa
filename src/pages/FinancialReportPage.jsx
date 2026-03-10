import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import WhatsappTemplateSettingsModal from '@/components/WhatsappTemplateSettingsModal';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { 
  Loader2, 
  Banknote, 
  CreditCard, 
  PiggyBank, 
  RefreshCcw, 
  ArrowRightLeft, 
  FileText, 
  Eye, 
  Download,  
  CalendarDays,
  Clock,
  ChevronRight,
  Trash2,
  MessageSquareText,
  Settings,
  ClipboardList,
  ArrowUpCircle,
  ArrowDownCircle,
  TrendingUp,
  Wallet
} from 'lucide-react'; 
import { toast } from 'react-hot-toast';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import CryptoJS from 'crypto-js';
import AddPaymentModal from '@/components/AddPaymentModal';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'fallback-key-proyek-rahasia';
const SUPABASE_PROJECT_REF = 'wzmgcainyratlwxttdau';
const SUPABASE_STORAGE_URL = `https://${SUPABASE_PROJECT_REF}.supabase.co/storage/v1/object/public/proofs/`;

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
                let width = img.width; let height = img.height;
                const maxDim = 1600;
                if (width > maxDim || height > maxDim) {
                    const ratio = Math.min(maxDim / width, maxDim / height);
                    width = Math.round(width * ratio); height = Math.round(height * ratio);
                }
                canvas.width = width; canvas.height = height;
                const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, width, height);
                let quality = 0.8; let blob;
                do {
                    const dataUrl = canvas.toDataURL('image/jpeg', quality);
                    const parts = dataUrl.split(',');
                    const base64Data = parts[1];
                    const binaryString = atob(base64Data);
                    const uint8Array = new Uint8Array(binaryString.length);
                    for (let i = 0; i < binaryString.length; i++) uint8Array[i] = binaryString.charCodeAt(i);
                    blob = new Blob([uint8Array], { type: 'image/jpeg' });
                    if (blob.size / 1024 / 1024 <= targetMB || quality < 0.1) break;
                    quality -= 0.1;
                } while (quality > 0.05);
                resolve(new File([blob], file.name.replace(/\.[^/.]+$/, "") + '.jpeg', { type: 'image/jpeg', lastModified: Date.now() }));
            };
        };
        reader.onerror = (error) => reject(error);
    });
};

const FinancialReportPage = () => {
  const { companyId, userId, userRole, companyName, session } = useAuth();
  const [loading, setLoading] = useState(true);
  const [allMethods, setAllMethods] = useState([]);
  const [reportData, setReportData] = useState({ totalBalance: 0, balances: [] });
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [totalPending, setTotalPending] = useState(0);
  const [isPendingExpanded, setIsPendingExpanded] = useState(false);
  const [draftOrders, setDraftOrders] = useState([]);
  const [totalDraftProjection, setTotalDraftProjection] = useState(0);
  const [isDraftExpanded, setIsDraftExpanded] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState({});
  const [processingWA, setProcessingWA] = useState({});
  const [payoutRequests, setPayoutRequests] = useState([]);
  const [isPayoutExpanded, setIsPayoutExpanded] = useState(false);
  const [totalPayoutPending, setTotalPayoutPending] = useState(0);
  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [selectedPayoutRequest, setSelectedPayoutRequest] = useState(null);
  const [transferForm, setTransferForm] = useState({ amount: '', from_method_id: '', to_method_id: '', description: '', admin_fee: '', proof_file: null });
  const [selectedMethodDailyRecord, setSelectedMethodDailyRecord] = useState(null);
  const today = new Date().toISOString().split('T')[0];
  const [dailyRecordStartDate, setDailyRecordStartDate] = useState(today);
  const [dailyRecordEndDate, setDailyRecordEndDate] = useState(today);
  const [loadingDailyRecord, setLoadingDailyRecord] = useState(false); 
  const [expandedMethodId, setExpandedMethodId] = useState(null); 
  const [methodTransactions, setMethodTransactions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);
  const formatDateString = (d) => d ? format(new Date(d), 'MMM d, yyyy') : '-';
  const getProofUrl = (path) => path ? (path.startsWith('http') ? path : `${SUPABASE_STORAGE_URL}${path}`) : null;

  const fetchData = async () => {
    setLoading(true);
    try {
      const isPrivileged = userRole === 'admin' || userRole === 'super_admin';
      const { data: am, error: me } = await supabase.from('payment_methods').select('*').eq('company_id', companyId);
      if (me) throw me;
      setAllMethods(am || []);
      const vm = (am || []).filter(m => isPrivileged || (m.view_permissions && m.view_permissions.includes(userId)));
      setPaymentMethods(vm);
      const vmIds = vm.map(m => m.id);

      if (vmIds.length) {
        const [{ data: tx }, { data: pm }] = await Promise.all([
          supabase.from('financial_transactions').select('amount, type, payment_method_id').eq('company_id', companyId).in('payment_method_id', vmIds),
          supabase.from('payments').select('amount, payment_method_id').eq('company_id', companyId).in('payment_method_id', vmIds)
        ]);
        const bMap = vm.reduce((acc, m) => { acc[m.id] = { ...m, income: 0, expense: 0, balance: 0 }; return acc; }, {});
        pm?.forEach(p => { if (bMap[p.payment_method_id]) bMap[p.payment_method_id].income += parseFloat(p.amount || 0); });
        tx?.forEach(t => { if (bMap[t.payment_method_id]) { if (t.type === 'income') bMap[t.payment_method_id].income += parseFloat(t.amount || 0); else bMap[t.payment_method_id].expense += parseFloat(t.amount || 0); } });
        let total = 0;
        const finalB = Object.values(bMap).map(i => { const b = i.income - i.expense; total += b; return { ...i, balance: b }; });
        setReportData({ totalBalance: total, balances: finalB });
      }

      const { data: up } = await supabase.from('orders').select(`*, customers(name, phone), invoices(public_link)`).eq('company_id', companyId).eq('payment_status', 'unpaid').not('status', 'in', '("cancelled","draft","pending")').order('planned_date', { ascending: true });
      setPendingOrders(up || []);
      setTotalPending((up || []).reduce((s, o) => s + parseFloat(o.grand_total || 0), 0));

      const { data: dr } = await supabase.from('orders').select(`*, customers(name, phone)`).eq('company_id', companyId).eq('payment_status', 'unpaid').in('status', ['draft', 'pending']).order('created_at', { ascending: false });
      setDraftOrders(dr || []);
      setTotalDraftProjection((dr || []).reduce((s, o) => s + parseFloat(o.grand_total || 0), 0));
    } catch (e) { toast.error("Treasury load failed."); } finally { setLoading(false); }
  };

  const fetchActiveTemplates = async () => {
    const { data } = await supabase.from('whatsapp_templates').select('template_name, template_text').eq('company_id', companyId);
    if (data) setActiveTemplates(data.reduce((acc, t) => { acc[t.template_name] = t.template_text; return acc; }, {}));
  };

  const fetchPayoutRequests = async () => {
    const { data } = await supabase.from('payout_requests').select(`*, profiles:dropshipper_id(full_name, rekening)`).eq('company_id', companyId).eq('status', 'pending').order('created_at', { ascending: true });
    setPayoutRequests(data || []);
    setTotalPayoutPending(data?.reduce((s, r) => s + parseFloat(r.amount), 0) || 0);
  };

  useEffect(() => { if (companyId) { fetchData(); fetchActiveTemplates(); fetchPayoutRequests(); } }, [companyId]);

  const handleReminderWA = async (order) => {
    const phone = (order.customers?.phone || '').replace(/[^\d]/g, '');
    if (!phone) return toast.error("No WhatsApp number.");
    if (processingWA[order.id]) return;
    setProcessingWA(p => ({ ...p, [order.id]: true }));
    const tid = toast.loading(`Preparing reminder...`);
    try {
        const tmpl = activeTemplates['payment_reminder_finance'] || activeTemplates['payment_reminder'] || `Payment due for #{{invoiceNo}}: {{sisaTagihan}}`;
        const msg = tmpl.replace(/{{customerName}}/g, order.customers?.name).replace(/{{invoiceNo}}/g, order.invoice_number).replace(/{{sisaTagihan}}/g, formatCurrency(order.grand_total)).replace(/{{companyName}}/g, companyName);
        const { data: co } = await supabase.from('companies').select('fonnte_token').eq('id', companyId).single();
        let token = co?.fonnte_token;
        if (token) { try { const b = CryptoJS.AES.decrypt(token, ENCRYPTION_KEY); token = b.toString(CryptoJS.enc.Utf8) || token; } catch (e) {} }
        if (token?.trim()) {
            const res = await fetch('https://api.fonnte.com/send', { method: 'POST', headers: { 'Authorization': token }, body: new URLSearchParams({ 'target': phone, 'message': msg, 'countryCode': '62' }) });
            const result = await res.json();
            if (result.status === true) toast.success(`Reminder sent!`, { id: tid });
            else throw new Error(result.reason);
        } else {
            toast.dismiss(tid); window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`, '_blank');
        }
    } catch (e) { toast.error("Dispatch failed", { id: tid }); }
    finally { setTimeout(() => setProcessingWA(p => ({ ...p, [order.id]: false })), 3000); }
  };

  const handleTransfer = async (e) => {
    e.preventDefault(); setIsSubmitting(true);
    const { amount, from_method_id, to_method_id, description, admin_fee, proof_file } = transferForm;
    if (from_method_id === to_method_id) { toast.error('Source and destination cannot be identical.'); return setIsSubmitting(false); }
    try {
        let path = null; let file = proof_file;
        if (file) {
            if (file.size > MAX_FILE_SIZE) file = await compressImage(file, TARGET_SIZE_MB);
            const name = `transfer_${Date.now()}_${file.name}`;
            const fPath = `${companyId}/${name}`;
            await supabase.storage.from('proofs').upload(fPath, file);
            path = fPath;
        }
        const val = parseFloat(amount);
        const fee = parseFloat(admin_fee || 0);
        const targetName = allMethods.find(m => m.id === to_method_id)?.method_name;
        const sourceName = paymentMethods.find(m => m.id === from_method_id)?.method_name;
        await supabase.from('financial_transactions').insert([
            { company_id: companyId, type: 'expense', amount: val, description: `Transfer to ${targetName}. ${description}`, payment_method_id: from_method_id, source_table: 'transfer', proof_url: path },
            { company_id: companyId, type: 'income', amount: val, description: `Transfer from ${sourceName}. ${description}`, payment_method_id: to_method_id, source_table: 'transfer', proof_url: path }
        ]);
        if (fee > 0) await supabase.from('financial_transactions').insert({ company_id: companyId, type: 'expense', amount: fee, description: `Admin Fee: Transfer to ${targetName}`, payment_method_id: from_method_id, source_table: 'transfer_fee' });
        toast.success('Transfer complete!'); setIsTransferModalOpen(false); setTransferForm({ amount: '', from_method_id: '', to_method_id: '', description: '', admin_fee: '', proof_file: null }); fetchData();
    } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const fetchHistory = async (mid) => {
    setLoadingHistory(true);
    try {
        const [{ data: ft }, { data: p }] = await Promise.all([
            supabase.from('financial_transactions').select('*').eq('payment_method_id', mid),
            supabase.from('payments').select(`*, orders:order_id(invoice_number, customers(name))`).eq('payment_method_id', mid)
        ]);
        let c = [];
        ft?.forEach(t => c.push({ id: t.id, date: t.transaction_date, type: t.type, amount: parseFloat(t.amount), description: t.description, source: t.source_table, proof: t.proof_url }));
        p?.forEach(item => c.push({ id: item.id, date: item.paid_at || item.created_at, type: 'income', amount: parseFloat(item.amount), description: `Payment #${item.orders?.invoice_number} - ${item.orders?.customers?.name}`, source: 'payments', proof: item.proof_url }));
        c.sort((a,b) => new Date(a.date) - new Date(b.date));
        const finalB = reportData.balances.find(b => b.id === mid)?.balance || 0;
        let running = finalB - c.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0);
        setMethodTransactions(c.map(t => { const start = running; running += (t.type === 'income' ? t.amount : -t.amount); return { ...t, startingBalance: start, runningBalance: running }; }).reverse());
    } catch (e) { toast.error("Mutations load failed."); } finally { setLoadingHistory(false); }
  };

  const handleCardToggle = (mid) => {
    setIsPendingExpanded(false); setIsDraftExpanded(false); setIsPayoutExpanded(false);
    if (expandedMethodId === mid) { setExpandedMethodId(null); setMethodTransactions([]); }
    else { setExpandedMethodId(mid); fetchHistory(mid); }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><PiggyBank className="h-8 w-8 text-primary" /> Treasury & Liquidity</h1>
          <p className="text-sm text-slate-400 font-medium">Real-time overview of cash positions and aging accounts.</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full xl:w-auto">
            <Button onClick={fetchData} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-bold rounded-xl px-6 hover:bg-slate-100 transition-all shadow-sm"><RefreshCcw className="h-4 w-4 mr-2" /> Sync</Button>
            <Button onClick={() => setIsTransferModalOpen(true)} className="h-12 bg-slate-900 text-white font-bold rounded-xl px-8 hover:bg-slate-800 transition-all shadow-xl"><ArrowRightLeft className="h-4 w-4 mr-2" /> Internal Transfer</Button>
            <Button variant="ghost" onClick={() => setIsTemplateModalOpen(true)} className="h-12 bg-slate-50 text-slate-600 font-bold rounded-xl px-6 hover:bg-slate-100 transition-all shadow-sm"><Settings className="h-4 w-4" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="border-0 shadow-2xl shadow-orange-100 bg-primary text-white rounded-[2.5rem] p-8 overflow-hidden relative group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110"></div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-orange-100/80 mb-2 relative z-10">Net Liquidity</p>
            <p className="text-3xl font-black tracking-tight relative z-10">{formatCurrency(reportData.totalBalance)}</p>
            <p className="text-[10px] font-medium text-orange-100/60 mt-4 relative z-10 flex items-center gap-1.5"><Wallet className="h-3 w-3" /> Total verifiable cash on hand.</p>
          </Card>

          <Card onClick={() => { setIsPendingExpanded(!isPendingExpanded); setIsDraftExpanded(false); setIsPayoutExpanded(false); setExpandedMethodId(null); }} className={cn("border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] p-8 cursor-pointer transition-all hover:scale-[1.02]", isPendingExpanded && "ring-2 ring-primary bg-orange-50/30")}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Accounts Receivable</p>
            <p className="text-3xl font-black text-slate-900 tracking-tight">{formatCurrency(totalPending)}</p>
            <div className="flex justify-between items-center mt-4">
                <Badge className="bg-orange-100 text-primary border-0 font-bold text-[9px]">{pendingOrders.length} Invoices</Badge>
                <span className="text-[10px] font-bold text-primary flex items-center">Details <ChevronRight className="h-3 w-3 ml-1" /></span>
            </div>
          </Card>

          <Card onClick={() => { setIsDraftExpanded(!isDraftExpanded); setIsPendingExpanded(false); setIsPayoutExpanded(false); setExpandedMethodId(null); }} className={cn("border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] p-8 cursor-pointer transition-all hover:scale-[1.02]", isDraftExpanded && "ring-2 ring-purple-500 bg-purple-50/30")}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Projected Pipeline</p>
            <p className="text-3xl font-black text-purple-600 tracking-tight">{formatCurrency(totalDraftProjection)}</p>
            <div className="flex justify-between items-center mt-4">
                <Badge className="bg-purple-100 text-purple-600 border-0 font-bold text-[9px]">{draftOrders.length} Drafts</Badge>
                <span className="text-[10px] font-bold text-purple-600 flex items-center">Vision <ChevronRight className="h-3 w-3 ml-1" /></span>
            </div>
          </Card>

          <Card onClick={() => { setIsPayoutExpanded(!isPayoutExpanded); setIsPendingExpanded(false); setIsDraftExpanded(false); setExpandedMethodId(null); }} className={cn("border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] p-8 cursor-pointer transition-all hover:scale-[1.02]", isPayoutExpanded && "ring-2 ring-rose-500 bg-rose-50/30")}>
            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-2">Payout Queue</p>
            <p className="text-3xl font-black text-rose-600 tracking-tight">{formatCurrency(totalPayoutPending)}</p>
            <div className="flex justify-between items-center mt-4">
                <Badge className="bg-rose-100 text-rose-600 border-0 font-bold text-[9px]">{payoutRequests.length} Requests</Badge>
                <span className="text-[10px] font-bold text-rose-600 flex items-center">Process <ChevronRight className="h-3 w-3 ml-1" /></span>
            </div>
          </Card>
      </div>

      <AnimatePresence>
        {isPendingExpanded && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Card className="border-0 shadow-xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden mb-10">
                <CardHeader className="p-8 bg-orange-50 border-b border-orange-100 flex flex-row items-center justify-between">
                    <CardTitle className="text-lg font-bold text-orange-900 flex items-center gap-3"><Clock className="h-5 w-5" /> Aging Receivables</CardTitle>
                    <Button variant="ghost" size="icon" onClick={() => setIsPendingExpanded(false)} className="rounded-full text-orange-400 hover:bg-orange-100"><X className="h-4 w-4" /></Button>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                      <Table>
                          <TableHeader className="bg-orange-50/30 h-12">
                              <TableRow className="border-0"><TableHead className="pl-8 text-[10px] font-bold uppercase text-orange-400 tracking-widest">Planned Date</TableHead><TableHead className="text-[10px] font-bold uppercase text-orange-400 tracking-widest">Invoice</TableHead><TableHead className="text-[10px] font-bold uppercase text-orange-400 tracking-widest">Client</TableHead><TableHead className="text-right text-[10px] font-bold uppercase text-orange-400 tracking-widest">Outstanding</TableHead><TableHead className="pr-8 text-right text-[10px] font-bold uppercase text-orange-400 tracking-widest">Actions</TableHead></TableRow>
                          </TableHeader>
                          <TableBody>
                              {pendingOrders.map(o => (
                                  <TableRow key={o.id} className="h-16 border-b border-orange-50 hover:bg-orange-50/20 transition-all">
                                      <TableCell className="pl-8 font-bold text-slate-900 text-xs">{formatDateString(o.planned_date)}</TableCell>
                                      <TableCell className="font-black text-slate-400 text-[10px]">#{o.invoice_number}</TableCell>
                                      <TableCell className="font-bold text-slate-700 text-sm truncate max-w-[150px]">{o.customers?.name}</TableCell>
                                      <TableCell className="text-right font-black text-primary text-sm">{formatCurrency(o.grand_total)}</TableCell>
                                      <TableCell className="pr-8 text-right">
                                          <div className="flex gap-2 justify-end">
                                              <Link to={`/orders/${o.id}`}><Button variant="ghost" size="icon" className="h-9 w-9 bg-white text-slate-400 hover:text-primary rounded-xl shadow-sm"><Eye className="h-4 w-4"/></Button></Link>
                                              <Button variant="ghost" size="icon" className={cn("h-9 w-9 bg-emerald-50 text-emerald-500 hover:bg-emerald-500 hover:text-white rounded-xl transition-all", processingWA[o.id] && "opacity-50")} onClick={() => handleReminderWA(o)} disabled={processingWA[o.id]}>{processingWA[o.id] ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />}</Button>
                                          </div>
                                      </TableCell>
                                  </TableRow>
                              ))}
                          </TableBody>
                      </Table>
                    </div>
                </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><ArrowRightLeft className="h-7 w-7 text-primary" /> Source Breakdowns</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {reportData.balances.map(m => (
            <Card key={m.id} onClick={() => handleCardToggle(m.id)} className={cn("border-white/50 shadow-xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] p-8 cursor-pointer transition-all hover:scale-[1.02] relative overflow-hidden group", expandedMethodId === m.id && "ring-4 ring-primary/10 border-primary shadow-orange-100")}>
              <div className="flex justify-between items-start mb-6">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{m.method_name}</p>
                  <p className="text-2xl font-black text-slate-900 tracking-tight">{formatCurrency(m.balance)}</p>
                </div>
                <div className="h-12 w-12 bg-slate-50 text-slate-400 rounded-2xl flex items-center justify-center transition-colors group-hover:bg-primary group-hover:text-white shadow-sm">{m.type === 'cash' ? <Banknote className="h-6 w-6" /> : <CreditCard className="h-6 w-6" />}</div>
              </div>
              <div className="grid grid-cols-2 gap-4 border-t border-slate-50 pt-6">
                <div className="space-y-0.5"><p className="text-[9px] font-bold uppercase text-slate-300">Total In</p><p className="font-bold text-xs text-emerald-500">{formatCurrency(m.income)}</p></div>
                <div className="space-y-0.5 text-right"><p className="text-[9px] font-bold uppercase text-slate-300">Total Out</p><p className="font-bold text-xs text-rose-500">{formatCurrency(m.expense)}</p></div>
              </div>
              {m.type === 'transfer' && <p className="text-[9px] font-bold text-slate-300 mt-4 italic truncate">{m.account_name} • {m.account_number}</p>}
            </Card>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {expandedMethodId && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-8 mt-12">
            <Card className="border-0 shadow-2xl shadow-slate-100 bg-slate-900 text-white rounded-[2.5rem] overflow-hidden">
                <CardHeader className="p-10 border-b border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
                    <div className="space-y-1 text-center md:text-left">
                        <CardTitle className="text-2xl font-bold flex items-center gap-3 justify-center md:justify-start"><FileText className="h-7 w-7 text-primary" /> Ledger: {allMethods.find(m => m.id === expandedMethodId)?.method_name}</CardTitle>
                        <CardDescription className="text-slate-400 font-medium">Detailed historical logs for this funding source.</CardDescription>
                    </div>
                    <Button onClick={() => {
                        const rows = methodTransactions.map(t => ({ Date: formatDateString(t.date), Type: t.type, Amount: t.amount, Balance: t.runningBalance, Details: t.description }));
                        const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Statement");
                        saveAs(new Blob([XLSX.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/octet-stream' }), `Statement_${Date.now()}.xlsx`);
                    }} variant="ghost" className="h-12 bg-white/5 text-white font-bold rounded-xl px-6 hover:bg-white/10 transition-all"><Download className="h-4 w-4 mr-2" /> Export CSV</Button>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[600px] custom-scrollbar">
                    {loadingHistory ? (
                        <div className="py-24 flex justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
                    ) : (
                        <Table>
                            <TableHeader className="bg-white/5 sticky top-0 z-10 h-14 border-0">
                                <TableRow className="border-0">
                                    <TableHead className="pl-10 text-[10px] font-bold uppercase tracking-widest text-slate-500">Timestamp</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Credit/Debit</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Balance</TableHead>
                                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Narration</TableHead>
                                    <TableHead className="pr-10 text-right text-[10px] font-bold uppercase tracking-widest text-slate-500">Proof</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {methodTransactions.map(t => (
                                    <TableRow key={t.id} className="h-20 border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                                        <TableCell className="pl-10 font-bold text-slate-400 text-xs">{formatDateString(t.date)}</TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center shadow-sm", t.type === 'income' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500")}>{t.type === 'income' ? <ArrowDownCircle className="h-4 w-4" /> : <ArrowUpCircle className="h-4 w-4" />}</div>
                                                <span className={cn("font-black text-sm", t.type === 'income' ? "text-emerald-400" : "text-rose-400")}>{t.type === 'income' ? '+' : '-'}{formatCurrency(t.amount)}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="font-bold text-white text-sm">{formatCurrency(t.runningBalance)}</TableCell>
                                        <TableCell className="max-w-[300px] truncate italic text-slate-400 text-xs">{t.description}</TableCell>
                                        <TableCell className="pr-10 text-right">
                                          <div className="flex gap-2 justify-end">
                                            {t.proof && <a href={getProofUrl(t.proof)} target="_blank" rel="noreferrer"><Button variant="ghost" size="icon" className="h-10 w-10 bg-white/5 text-slate-400 hover:text-white rounded-xl"><Eye className="h-4 w-4"/></Button></a>}
                                            {(userRole === 'admin' || userRole === 'super_admin') && t.source !== 'payments' && <Button variant="ghost" size="icon" className="h-10 w-10 text-rose-500 hover:bg-rose-500/10 rounded-xl" onClick={() => {
                                                if (confirm("Permanently delete this entry? Balance will adjust automatically.")) {
                                                    supabase.from('financial_transactions').delete().eq('id', t.id).then(() => { toast.success("Entry deleted."); fetchData(); fetchHistory(expandedMethodId); });
                                                }
                                            }}><Trash2 className="h-4 w-4"/></Button>}
                                          </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                    </div>
                </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      <Dialog open={isTransferModalOpen} onOpenChange={setIsTransferModalOpen}>
        <DialogContent className="sm:max-w-xl rounded-[2.5rem] border-0 shadow-2xl p-10 bg-white/90 backdrop-blur-xl">
            <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><ArrowRightLeft className="h-7 w-7 text-primary" /> Internal Liquidity Transfer</DialogTitle></DialogHeader>
            <form onSubmit={handleTransfer} className="space-y-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Source</Label><Select value={transferForm.from_method_id} onValueChange={v => setTransferForm(p => ({ ...p, from_method_id: v }))} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Origin" /></SelectTrigger><SelectContent className="rounded-xl">{paymentMethods.map(m => <SelectItem key={m.id} value={m.id} className="rounded-lg">{m.method_name}</SelectItem>)}</SelectContent></Select></div>
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Destination</Label><Select value={transferForm.to_method_id} onValueChange={v => setTransferForm(p => ({ ...p, to_method_id: v }))} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Target" /></SelectTrigger><SelectContent className="rounded-xl">{allMethods.map(m => <SelectItem key={m.id} value={m.id} className="rounded-lg">{m.method_name}</SelectItem>)}</SelectContent></Select></div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Principal</Label><Input type="number" value={transferForm.amount} onChange={e => setTransferForm(p => ({ ...p, amount: e.target.value }))} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-lg" required /></div>
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Processing Fee</Label><Input type="number" value={transferForm.admin_fee} onChange={e => setTransferForm(p => ({ ...p, admin_fee: e.target.value }))} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" /></div> 
                </div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Description / Memo</Label><Input value={transferForm.description} onChange={e => setTransferForm(p => ({ ...p, description: e.target.value }))} className="h-14 bg-slate-50 border-slate-100 rounded-2xl px-6 italic" placeholder="Reason for transfer (e.g. Bank Deposit)" /></div>
                <Button type="submit" disabled={isSubmitting} className="w-full h-16 bg-primary text-white font-black text-lg rounded-[1.5rem] shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">{isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Finalize Transfer'}</Button>
            </form>
        </DialogContent>
      </Dialog>

      <WhatsappTemplateSettingsModal isOpen={isTemplateModalOpen} onOpenChange={(o) => { setIsTemplateModalOpen(o); if (!o) fetchActiveTemplates(); }} />
    </motion.div>
  );
};

export default FinancialReportPage;