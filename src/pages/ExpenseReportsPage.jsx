import { useEffect, useState, useMemo } from 'react';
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
import { toast } from 'react-hot-toast';
import { Loader2, Plus, Trash, Eye, FileText, Calendar, User as UserIcon, CreditCard, CheckCircle, Clock, AlertCircle, Send, Pencil, Trash2, TrendingDown } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { PiggyBank } from 'lucide-react';

const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);

const ExpenseReportsPage = () => {
  const { companyId, userProfile, session } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [expenseItems, setExpenseItems] = useState([{ type: 'bensin', description: '', amount: '' }]);
  const [employees, setEmployees] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [adminPhone, setAdminPhone] = useState(null);
  const [submitterId, setSubmitterId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [paymentTo, setPaymentTo] = useState('');
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState(null);
  const [isRecordPaymentModalOpen, setIsRecordPaymentModalOpen] = useState(false);
  const [newPaymentAmount, setNewPaymentAmount] = useState('');
  const [newPaymentMethodId, setNewPaymentMethodId] = useState('');
  const [adminFee, setAdminFee] = useState(0); 
  const [expenseDescriptionsHistory, setExpenseDescriptionsHistory] = useState([]);
  const expenseTypes = ['Bongkar', 'Bensin', 'Makan', 'Kasbon', 'Lainnya'];
  const currentSubmitter = useMemo(() => employees.find(emp => emp.id === submitterId), [employees, submitterId]);

  const fetchData = async () => {
    if (!companyId) return;
    setLoading(true);
    try {
      const { data: rd, error: re } = await supabase.from('expense_reports').select(`*, user:user_id(full_name, rekening), items:expense_report_items(*)`).eq('company_id', companyId).order('report_date', { ascending: false });
      if (re) throw re;
      const rIds = rd?.map(r => r.id) || [];
      const { data: tx } = await supabase.from('financial_transactions').select('source_id, amount, id').in('source_id', rIds).eq('source_table', 'expense_reports').eq('type', 'expense');
      const pByR = (tx || []).reduce((acc, t) => { acc[t.source_id] = (acc[t.source_id] || 0) + parseFloat(t.amount || 0); return acc; }, {});
      setReports(rd.map(r => ({ ...r, total_paid: pByR[r.id] || 0, remaining_due: Math.max(0, r.total_amount - (pByR[r.id] || 0)), payment_status: r.status })));
      const { data: ed } = await supabase.from('profiles').select('id, full_name, rekening').eq('company_id', companyId).order('full_name');
      setEmployees(ed || []);
      const { data: md } = await supabase.from('payment_methods').select('*').eq('company_id', companyId);
      setPaymentMethods(md || []);
      const { data: hd } = await supabase.from('expense_report_items').select('description').eq('type', 'lainnya').neq('description', '');
      setExpenseDescriptionsHistory(Array.from(new Set((hd || []).map(i => i.description))));
    } catch (e) { toast.error("Failed to load reports."); } finally { setLoading(false); }
  };

  useEffect(() => { if (companyId) { fetchData(); const fAp = async () => { const { data: a } = await supabase.from('profiles').select('phone').eq('company_id', companyId).eq('role', 'admin').limit(1); if (a?.length) setAdminPhone(a[0].phone); }; fAp(); } }, [companyId]);

  const handleAddItem = () => setExpenseItems([...expenseItems, { type: 'bensin', description: '', amount: '' }]);
  const handleRemoveItem = (i) => setExpenseItems(expenseItems.filter((_, idx) => idx !== i));
  const handleItemChange = (i, f, v) => { const n = [...expenseItems]; n[i][f] = v; if (f === 'type' && v !== 'lainnya') n[i].description = ''; setExpenseItems(n); };
  const calcTotal = () => expenseItems.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);

  const handleSubmit = async (e) => {
    e.preventDefault(); setIsSubmitting(true);
    if (expenseItems.some(i => i.type === 'lainnya' && !i.description?.trim())) { toast.error("Description required for 'Other' type."); return setIsSubmitting(false); }
    const total = calcTotal();
    try {
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/submit-expense-report', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ expenseReport: { company_id: companyId, user_id: submitterId, report_date: new Date().toISOString().slice(0, 10), total_amount: total, payment_method: paymentMethod, payment_to_account: paymentTo, status: 'pending' }, expenseItems: expenseItems.map(i => ({ type: i.type, description: i.type === 'lainnya' ? i.description : '', amount: parseFloat(i.amount) || 0 })) })
      });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Report submitted!'); setExpenseItems([{ type: 'bensin', description: '', amount: '' }]); setSubmitterId(''); setPaymentTo(''); setPaymentMethod(''); fetchData();
    } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleOpenPaymentModal = (report) => {
    setSelectedReport(report);
    setNewPaymentAmount(report.remaining_due || '');
    setNewPaymentMethodId('');
    setAdminFee(0);
    setIsRecordPaymentModalOpen(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault(); setIsSubmitting(true);
    try {
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/manage-expense-report', {
        method: 'PUT', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
        body: JSON.stringify({ reportId: selectedReport.id, expenseReport: { user_id: submitterId, total_amount: calcTotal(), payment_method: paymentMethod, payment_to_account: paymentTo }, expenseItems: expenseItems.map(i => ({ type: i.type, description: i.description, amount: parseFloat(i.amount) || 0 })) })
      });
      if (!res.ok) throw new Error(await res.text());
      await supabase.from('expense_reports').update({ status: 'pending' }).eq('id', selectedReport.id);
      toast.success('Report updated!'); setIsEditModalOpen(false); fetchData();
    } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleDelete = async (rid) => {
    if (!confirm('Delete this report? Payments will be reversed.')) return;
    setLoading(true);
    try {
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/manage-expense-report', { method: 'DELETE', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` }, body: JSON.stringify({ reportId: rid, companyId }) });
      if (!res.ok) throw new Error(await res.text());
      toast.success('Report deleted.'); fetchData();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    const amount = parseFloat(newPaymentAmount) || 0; const f = parseFloat(adminFee) || 0; const total = amount + f;
    if (!newPaymentMethodId || !selectedReport || total <= 0) return toast.error('Check your inputs.');
    setLoading(true); setIsRecordPaymentModalOpen(false);
    try {
      const { error: ie } = await supabase.from('financial_transactions').insert({ company_id: companyId, type: 'expense', amount: total, description: `Reimbursement: ${selectedReport.user?.full_name} (Base: ${formatCurrency(amount)} + Fee: ${formatCurrency(f)})`, payment_method_id: newPaymentMethodId, source_table: 'expense_reports', source_id: selectedReport.id, transaction_date: new Date().toISOString() });
      if (ie) throw ie;
      const isFull = (selectedReport.total_paid + amount) >= (selectedReport.total_amount - 1);
      await supabase.from('expense_reports').update({ status: isFull ? 'paid' : 'pending' }).eq('id', selectedReport.id);
      toast.success(isFull ? 'Paid in full!' : 'Partial payment recorded.'); fetchData();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-white"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>;

  const pending = reports.filter(r => r.payment_status === 'pending');
  const paid = reports.filter(r => r.payment_status === 'paid');

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><FileText className="h-8 w-8 text-primary" /> Expense Reimbursements</h1>
        <p className="text-sm text-slate-400 font-medium">Manage and process staff expense claims efficiently.</p>
      </div>

      <Card className="border-0 shadow-2xl shadow-orange-100 bg-white rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-8 bg-primary text-white border-b border-white/10">
          <CardTitle className="text-xl font-bold flex items-center gap-3"><Plus className="h-6 w-6" /> New Claim</CardTitle>
          <CardDescription className="text-orange-100/80 font-medium">Fill out the form to submit a new reimbursement request.</CardDescription>
        </CardHeader>
        <CardContent className="p-8">
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="space-y-4">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Expense Line Items</p>
              <div className="grid gap-4">
                {expenseItems.map((item, idx) => (
                  <Card key={idx} className="border-slate-100 bg-slate-50/50 rounded-2xl shadow-sm overflow-hidden">
                    <CardContent className="p-6 grid grid-cols-1 md:grid-cols-4 gap-6 items-end">
                      <div className="space-y-2"><Label className="text-[10px] font-bold text-slate-400 uppercase">Type</Label><Select value={item.type} onValueChange={v => handleItemChange(idx, 'type', v)}><SelectTrigger className="h-11 bg-white rounded-xl"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl">{expenseTypes.map(t => <SelectItem key={t} value={t.toLowerCase()}>{t}</SelectItem>)}</SelectContent></Select></div>
                      {item.type === 'lainnya' && <div className="md:col-span-2 space-y-2"><Label className="text-[10px] font-bold text-slate-400 uppercase">Description</Label><Input value={item.description} onChange={e => handleItemChange(idx, 'description', e.target.value)} className="h-11 bg-white rounded-xl" placeholder="Purpose of expense..." required list={`hist-${idx}`} /><datalist id={`hist-${idx}`}>{expenseDescriptionsHistory.map(d => <option key={d} value={d} />)}</datalist></div>}
                      <div className={cn("space-y-2", item.type !== 'lainnya' && "md:col-span-3")}><Label className="text-[10px] font-bold text-slate-400 uppercase">Amount (IDR)</Label><div className="flex gap-2"><Input type="number" value={item.amount} onChange={e => handleItemChange(idx, 'amount', e.target.value)} className="h-11 bg-white rounded-xl font-bold" placeholder="0" required />{expenseItems.length > 1 && <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(idx)} className="h-11 w-11 text-rose-400 hover:bg-rose-50 rounded-xl"><Trash2 className="h-4 w-4" /></Button>}</div></div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Button type="button" variant="ghost" className="w-full h-12 border-2 border-dashed border-slate-200 text-slate-400 font-bold hover:bg-slate-50 rounded-2xl transition-all" onClick={handleAddItem}><Plus className="h-4 w-4 mr-2" /> Add Another Item</Button>
            </div>

            <Card className="border-0 shadow-lg bg-slate-900 text-white rounded-3xl p-8 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16"></div>
              <div className="flex justify-between items-center relative z-10">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Claim Value</p>
                <p className="text-3xl font-black text-primary tracking-tight">{formatCurrency(calcTotal())}</p>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Staff Member</Label><Select value={submitterId} onValueChange={setSubmitterId} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Select Submitter" /></SelectTrigger><SelectContent className="rounded-xl">{employees.map(e => <SelectItem key={e.id} value={e.id} className="rounded-lg">{e.full_name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Preferred Method</Label><Select value={paymentMethod} onValueChange={v => { setPaymentMethod(v); setPaymentTo(v === 'transfer' ? (currentSubmitter?.rekening || '') : ''); }} disabled={!submitterId} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Select Method" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="cash" className="rounded-lg">Cash</SelectItem><SelectItem value="transfer" disabled={!currentSubmitter?.rekening} className="rounded-lg">Transfer ({currentSubmitter?.rekening || 'No details'})</SelectItem></SelectContent></Select></div>
            </div>

            <Button type="submit" className="w-full h-16 bg-primary text-white font-black text-lg rounded-[1.5rem] shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]" disabled={isSubmitting}>{isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Dispatch Report'}</Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
          <CardTitle className="text-xl font-bold text-slate-900 flex items-center gap-3"><History className="h-6 w-6 text-slate-400" /> Claims History</CardTitle>
        </CardHeader>
        <CardContent className="p-8">
          <Tabs defaultValue="pending" className="space-y-8">
            <TabsList className="bg-slate-100/50 p-1 rounded-2xl h-14 w-full sm:w-fit grid grid-cols-1 sm:grid-cols-2">
              <TabsTrigger value="pending" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=active]:bg-white data-[state=active]:text-slate-900 transition-all">Pending ({pending.length})</TabsTrigger>
              <TabsTrigger value="paid" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=active]:bg-white data-[state=active]:text-slate-900 transition-all">Settled ({paid.length})</TabsTrigger>
            </TabsList>
            <AnimatePresence mode="wait">
              <TabsContent value="pending" className="grid grid-cols-1 lg:grid-cols-1 sm:grid-cols-2 gap-6">
                {!pending.length ? <div className="col-span-full py-24 text-center text-slate-300 font-medium italic">No pending claims.</div> : pending.map(r => (
                  <motion.div key={r.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                    <Card onClick={() => { setSelectedReport(r); setIsDetailsModalOpen(true); }} className="border-slate-100 hover:border-primary shadow-lg hover:shadow-xl transition-all cursor-pointer rounded-[2rem] p-6 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-2 h-full bg-amber-400"></div>
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1"><p className="text-2xl font-black text-slate-900 tracking-tight">{formatCurrency(r.total_amount)}</p><div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-tighter"><UserIcon className="h-3 w-3" /> {r.user?.full_name}</div></div>
                        <Badge className={cn("border-0 px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest", r.payment_status === 'partial' ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-500")}>{r.payment_status}</Badge>
                      </div>
                      <div className="space-y-3 pt-4 border-t border-slate-50">
                        <div className="flex justify-between items-center text-xs"><span className="text-slate-400 font-medium">Report Date</span><span className="font-bold text-slate-700">{format(new Date(r.report_date), 'MMM d, yyyy')}</span></div>
                        <div className="flex justify-between items-center text-xs"><span className="text-slate-400 font-medium">Balance Due</span><span className="font-black text-rose-500">{formatCurrency(r.remaining_due)}</span></div>
                      </div>
                      <div className="flex justify-end gap-2 mt-6">
                        <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold h-9 rounded-xl shadow-md" onClick={e => { e.stopPropagation(); handleOpenPaymentModal(r); }}><Send className="h-3 w-3 mr-2" /> Pay</Button>
                        <Button size="icon" variant="ghost" className="h-9 w-9 text-slate-300 hover:text-rose-500 transition-all" onClick={e => { e.stopPropagation(); handleDelete(r.id); }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </TabsContent>
              <TabsContent value="paid" className="grid grid-cols-1 lg:grid-cols-1 sm:grid-cols-2 gap-6">
                {!paid.length ? <div className="col-span-full py-24 text-center text-slate-300 font-medium italic">No settled claims.</div> : paid.map(r => (
                  <motion.div key={r.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
                    <Card onClick={() => { setSelectedReport(r); setIsDetailsModalOpen(true); }} className="border-slate-100 hover:border-emerald-500 shadow-lg hover:shadow-xl transition-all cursor-pointer rounded-[2rem] p-6 relative overflow-hidden group">
                      <div className="absolute top-0 right-0 w-2 h-full bg-emerald-500"></div>
                      <div className="flex justify-between items-start mb-4">
                        <div className="space-y-1"><p className="text-2xl font-black text-slate-900 tracking-tight">{formatCurrency(r.total_amount)}</p><div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-tighter"><UserIcon className="h-3 w-3" /> {r.user?.full_name}</div></div>
                        <Badge className="bg-emerald-100 text-emerald-700 border-0 px-2.5 py-1 text-[9px] font-bold uppercase tracking-widest">Settled</Badge>
                      </div>
                      <div className="flex justify-end gap-2 mt-6">
                        <Button size="sm" variant="ghost" className="text-slate-400 font-bold h-9 rounded-xl" onClick={e => { e.stopPropagation(); setSelectedReport(r); setIsDetailsModalOpen(true); }}><Eye className="h-4 w-4 mr-2" /> Details</Button>
                        <Button size="icon" variant="ghost" className="h-9 w-9 text-slate-200 hover:text-rose-500 transition-all" onClick={e => { e.stopPropagation(); handleDelete(r.id); }}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </TabsContent>
            </AnimatePresence>
          </Tabs>
        </CardContent>
      </Card>

      {selectedReport && (
        <Dialog open={isDetailsModalOpen} onOpenChange={setIsDetailsModalOpen}>
          <DialogContent className="max-w-4xl p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
            <DialogHeader className="mb-8 border-b border-slate-50 pb-6">
              <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl"><FileText className="h-6 w-6" /></div> Claim Details</DialogTitle>
              <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Historical audit log for request submitted by <strong>{selectedReport.user?.full_name}</strong></DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-10">
                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100"><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Total Nominal</p><p className="text-2xl font-black text-slate-900 tracking-tight">{formatCurrency(selectedReport.total_amount)}</p></div>
                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100"><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Submitter</p><p className="text-lg font-bold text-slate-700 truncate">{selectedReport.user?.full_name}</p></div>
                <div className="p-6 bg-slate-50 rounded-[2rem] border border-slate-100"><p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Status</p><Badge className={cn("mt-1 border-0 px-3 py-1 font-black uppercase text-[10px]", selectedReport.payment_status === 'paid' ? "bg-emerald-500 text-white shadow-lg shadow-emerald-100" : "bg-amber-500 text-white shadow-lg shadow-amber-100")}>{selectedReport.payment_status}</Badge></div>
            </div>
            <div className="rounded-3xl border border-slate-100 overflow-hidden shadow-sm mb-10">
                <Table><TableHeader className="bg-slate-50/50 h-12"><TableRow className="border-0"><TableHead className="pl-8 text-[10px] font-bold uppercase text-slate-400 tracking-widest">Classification</TableHead><TableHead className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Narration</TableHead><TableHead className="pr-8 text-right text-[10px] font-bold uppercase text-slate-400 tracking-widest">Line Total</TableHead></TableRow></TableHeader>
                <TableBody>{selectedReport.items.map((i, idx) => (<TableRow key={idx} className="h-16 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-colors"><TableCell className="pl-8 font-bold text-primary text-xs uppercase">{i.type}</TableCell><TableCell className="text-xs font-medium text-slate-500 italic">{i.description || '-'}</TableCell><TableCell className="pr-8 text-right font-black text-slate-900">{formatCurrency(i.amount)}</TableCell></TableRow>))}</TableBody></Table>
            </div>
            {selectedReport.payment_transactions.length > 0 && (
                <div className="p-8 bg-slate-900 text-white rounded-[2.5rem] space-y-6">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Settlement Ledger</p>
                    <div className="space-y-4">{selectedReport.payment_transactions.map(t => (<div key={t.id} className="flex justify-between items-center border-b border-white/5 pb-4 last:border-0 last:pb-0"><div className="space-y-0.5"><p className="text-xs font-bold">{format(new Date(t.transaction_date), 'MMM d, yyyy')}</p><p className="text-[10px] font-medium text-slate-500 italic truncate max-w-full md:w-[250px]">{t.description}</p></div><p className="font-black text-emerald-400">{formatCurrency(t.amount)}</p></div>))}</div>
                    <Separator className="bg-white/5" /><div className="flex justify-between items-center text-lg font-black"><span>Outstanding Balance</span><span className="text-rose-400">{formatCurrency(selectedReport.remaining_due)}</span></div>
                </div>
            )}
            {userProfile?.role === 'admin' && selectedReport.payment_status !== 'paid' && (
                <div className="mt-10 flex flex-col sm:flex-row gap-4">
                    <Button className="h-14 bg-emerald-500 hover:bg-emerald-600 text-white font-black text-lg rounded-2xl flex-1 shadow-xl shadow-emerald-100" onClick={() => { 
                        if (adminPhone) {
                            const msg = `Hi Admin, reimbursement request for ${selectedReport.user?.full_name} (${format(new Date(selectedReport.report_date), 'MMM d, yyyy')}) total ${formatCurrency(selectedReport.remaining_due)} to account ${selectedReport.user?.rekening || '-'}.`;
                            window.open(`https://api.whatsapp.com/send?phone=${adminPhone}&text=${encodeURIComponent(msg)}`, '_blank');
                        } else toast.error("Admin phone not set.");
                    }}><Send className="h-5 w-5 mr-3" /> Wire & WhatsApp</Button>
                    <Button variant="ghost" className="h-14 bg-slate-900 text-white hover:bg-slate-800 font-black text-lg rounded-2xl flex-1 shadow-xl shadow-slate-200" onClick={() => handleOpenPaymentModal(selectedReport)}><CheckCircle className="h-5 w-5 mr-3" /> Post Payment</Button>
                </div>
            )}
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={isRecordPaymentModalOpen} onOpenChange={setIsRecordPaymentModalOpen}>
          <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
              <DialogHeader className="mb-8"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><PiggyBank className="h-6 w-6 text-primary" /> Record Disbursement</DialogTitle></DialogHeader>
              <form onSubmit={handleRecordPayment} className="space-y-8">
                  <div className="space-y-1"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Total Liability</Label><p className="text-2xl font-black text-rose-500 tracking-tight">{formatCurrency(selectedReport?.remaining_due)}</p></div>
                  <Separator className="bg-slate-50" />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Principal Pay</Label><Input type="number" value={newPaymentAmount} onChange={e => setNewPaymentAmount(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-lg" max={selectedReport?.remaining_due} required /></div>
                    <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Bank Fee</Label><Input type="number" value={adminFee} onChange={e => setAdminFee(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" /></div>
                  </div>
                  <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Funding Method</Label><Select value={newPaymentMethodId} onValueChange={setNewPaymentMethodId} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Choose Method" /></SelectTrigger><SelectContent className="rounded-xl">{paymentMethods.map(m => <SelectItem key={m.id} value={m.id} className="rounded-lg">{m.method_name} ({m.account_name})</SelectItem>)}</SelectContent></Select></div>
                  <Button type="submit" disabled={!newPaymentMethodId || isSubmitting || parseFloat(newPaymentAmount) <= 0} className="w-full h-16 bg-primary text-white font-black text-lg rounded-2xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all">{isSubmitting ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Confirm Payout'}</Button>
              </form>
          </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default ExpenseReportsPage;