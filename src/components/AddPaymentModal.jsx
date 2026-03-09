import { useEffect, useState, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { Loader2, CreditCard, Banknote, Percent, DollarSign, Check, X, ShieldCheck, TicketPercent, Wallet, Receipt } from 'lucide-react'; 
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const AddPaymentModal = ({ isOpen, onOpenChange, order, onPaymentAdded, onDiscountApplied }) => {
  const { session, user, companyId } = useAuth();
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submittingDiscount, setSubmittingDiscount] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethodId, setPaymentMethodId] = useState('');
  const [paymentProofFile, setPaymentProofFile] = useState(null);
  const [discountType, setDiscountType] = useState('amount'); 
  const [discountValue, setDiscountValue] = useState('0');
  const [orderSubtotal, setOrderSubtotal] = useState(0); 
  const [currentOrderGrandTotal, setCurrentOrderGrandTotal] = useState(order?.grand_total || 0);
  const [currentOrderPayments, setCurrentOrderPayments] = useState(order?.payments || []);
  const [currentOrderTransportCost, setCurrentOrderTransportCost] = useState(order?.transport_cost || 0);
  const [currentInvoice, setCurrentInvoice] = useState(null); 

  const totalPaid = useMemo(() => currentOrderPayments?.reduce((s, p) => s + (Number(p.amount) || 0), 0) || 0, [currentOrderPayments]);
  const remainingDue = Math.max(0, currentOrderGrandTotal - totalPaid);
  const selectedMethod = useMemo(() => paymentMethods.find(m => String(m.id) === String(paymentMethodId)), [paymentMethods, paymentMethodId]);
  const formatCurrency = (val) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);

  const fetchOrderDetails = useCallback(async () => {
    if (!order?.id) return;
    if (String(order.id).startsWith('PAYOUT-') || order.isVirtual) {
        setOrderSubtotal(order.grand_total || 0); setCurrentOrderGrandTotal(order.grand_total || 0);
        setCurrentOrderPayments([]); setCurrentOrderTransportCost(0); setLoading(false); return;
    }
    const { data, error } = await supabase.from('orders').select(`*, order_items(*), payments(*), invoices(*)`).eq('id', order.id).single();
    if (error) return toast.error('Failed to load transaction details.');
    const itemsTotal = data.order_items.reduce((s, i) => s + (Number(i.qty) * Number(i.price)), 0);
    setOrderSubtotal(itemsTotal);
    const inv = Array.isArray(data.invoices) ? data.invoices[0] : data.invoices;
    setCurrentOrderGrandTotal(Number(data.grand_total) || 0); setCurrentOrderPayments(data.payments || []); setCurrentOrderTransportCost(Number(data.transport_cost) || 0);
    if (inv) { setCurrentInvoice(inv); setDiscountValue((Number(inv.total_discount) || 0).toString()); }
  }, [order?.id]);

  const fetchMethods = async () => {
    const { data } = await supabase.from('payment_methods').select('*').eq('company_id', companyId).eq('is_active', true);
    setPaymentMethods(data || []);
    if (data?.length && !paymentMethodId) setPaymentMethodId(data[0].id);
  };

  useEffect(() => { if (isOpen && companyId) { setLoading(true); Promise.all([fetchMethods(), fetchOrderDetails()]).then(() => setLoading(false)); } }, [isOpen, companyId]);
  useEffect(() => { setPaymentAmount(remainingDue > 0 ? remainingDue.toString() : '0'); }, [isOpen, remainingDue]);

  const discountDetails = useMemo(() => {
      const val = parseFloat(discountValue) || 0;
      let amt = discountType === 'percent' ? (orderSubtotal * val) / 100 : val;
      if (amt > orderSubtotal) amt = orderSubtotal;
      return { amt, newTotal: orderSubtotal - amt + currentOrderTransportCost };
  }, [orderSubtotal, discountType, discountValue, currentOrderTransportCost]);

  const handleApplyDiscount = async () => {
    setSubmittingDiscount(true);
    try {
        await supabase.from('orders').update({ grand_total: discountDetails.newTotal }).eq('id', order.id);
        await supabase.from('invoices').update({ subtotal: orderSubtotal, total_discount: discountDetails.amt, grand_total: discountDetails.newTotal, balance_due: discountDetails.newTotal - totalPaid }).eq('order_id', order.id);
        toast.success(`Discount of ${formatCurrency(discountDetails.amt)} applied!`);
        if (onDiscountApplied) onDiscountApplied(discountDetails.newTotal, discountDetails.amt);
        await fetchOrderDetails();
    } catch (e) { toast.error('Failed to apply discount.'); } finally { setSubmittingDiscount(false); }
  };

  const handleAddPayment = async () => {
    const amt = parseFloat(paymentAmount) || 0;
    if (amt <= 0 || !paymentMethodId) return toast.error('Check inputs.');
    if (amt > remainingDue + 1) return toast.error('Payment exceeds balance.');
    if (selectedMethod?.type === 'transfer' && !paymentProofFile) return toast.error('Receipt required.');
    setSubmitting(true);
    try {
        let path = null;
        if (selectedMethod?.type === 'transfer' && paymentProofFile) {
            path = `${order.company_id}/payments/${order.id}/${Date.now()}.${paymentProofFile.name.split('.').pop()}`;
            await supabase.storage.from('proofs').upload(path, paymentProofFile);
        }
      if (order.isVirtual) { onPaymentAdded({ amount: amt, paymentMethodId, proofUrl: path }); }
      else {
        await supabase.from('payments').insert({ order_id: order.id, amount: amt, payment_method_id: paymentMethodId, paid_at: new Date().toISOString(), company_id: order.company_id, received_by: user?.id, received_by_name: user?.full_name, proof_url: path });
        const isPaid = (totalPaid + amt) >= (currentOrderGrandTotal - 100);
        await supabase.from('orders').update({ payment_status: isPaid ? 'paid' : 'partial' }).eq('id', order.id);
        toast.success(isPaid ? 'Settled in full!' : 'Partial payment recorded.');
        onPaymentAdded();
      }
      onOpenChange(false);
    } catch (e) { toast.error(e.message); } finally { setSubmitting(false); }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl max-h-[95vh] overflow-y-auto custom-scrollbar"> 
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg shadow-slate-200"><Wallet className="h-6 w-6" /></div> Settlement Portal</DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Manage order adjustments and record funding inflows.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="py-24 flex justify-center"><Loader2 className="h-12 w-12 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-10"> 
            <div className="p-8 bg-slate-50 rounded-[2rem] border border-slate-100 space-y-6">
                <div className="grid grid-cols-2 gap-6">
                    <div className="space-y-1"><p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Subtotal</p><p className="font-black text-slate-700 text-xs">{formatCurrency(orderSubtotal)}</p></div>
                    <div className="space-y-1"><p className="text-[9px] font-bold uppercase tracking-widest text-slate-400">Logistics</p><p className="font-black text-slate-700 text-xs">{formatCurrency(currentOrderTransportCost)}</p></div>
                </div>
                <Separator className="bg-slate-200/50" />
                <div className="flex justify-between items-end">
                    <div className="space-y-1"><p className="text-[10px] font-bold uppercase tracking-widest text-primary">Liability Total</p><p className="text-2xl font-black text-slate-900 tracking-tight">{formatCurrency(currentOrderGrandTotal)}</p></div>
                    {Number(currentInvoice?.total_discount) > 0 && <Badge className="bg-rose-50 text-rose-500 border-0 font-black text-[10px]">-{formatCurrency(Number(currentInvoice.total_discount))} Credit</Badge>}
                </div>
            </div>
            
            <div className="space-y-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><TicketPercent className="h-4 w-4" /> Adjustment Logic</p>
                <div className="p-6 bg-white border border-slate-100 rounded-[2rem] shadow-sm space-y-6">
                    <div className="flex gap-3">
                        <Select value={discountType} onValueChange={setDiscountType}><SelectTrigger className="w-32 h-11 bg-slate-50 border-0 rounded-xl font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="amount" className="font-bold">Value ($)</SelectItem><SelectItem value="percent" className="font-bold">Ratio (%)</SelectItem></SelectContent></Select>
                        <Input type="number" value={discountValue} onChange={e => setDiscountValue(e.target.value)} className="h-11 bg-slate-50 border-0 rounded-xl font-black text-center" min="0" />
                    </div>
                    <div className="flex justify-between items-center px-2">
                        <p className="text-[10px] font-bold text-slate-400 uppercase">Projected Total</p>
                        <p className="font-black text-primary text-base">{formatCurrency(discountDetails.newTotal)}</p>
                    </div>
                    <Button onClick={handleApplyDiscount} className="w-full h-12 bg-slate-900 text-white font-black rounded-xl shadow-lg hover:bg-slate-800 transition-all" disabled={submittingDiscount}>{submittingDiscount ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />} Apply Adjustment</Button>
                </div>
            </div>

            <div className="space-y-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Banknote className="h-4 w-4" /> Final Payout</p>
                <div className="p-8 bg-slate-900 text-white rounded-[2.5rem] space-y-8 shadow-xl">
                    <div className="space-y-1"><p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Balance Outstanding</p><p className="text-3xl font-black text-rose-400 tracking-tight">{formatCurrency(remainingDue)}</p></div>
                    <div className="space-y-4">
                        <div className="space-y-2"><Label className="text-[9px] font-bold uppercase tracking-widest text-slate-500 ml-2">Capture Amount</Label><Input type="number" value={paymentAmount} onChange={e => setPaymentAmount(e.target.value)} className="h-14 bg-white/5 border-0 text-white font-black text-xl rounded-2xl px-6 focus:ring-primary/20" /></div>
                        <div className="space-y-2"><Label className="text-[9px] font-bold uppercase tracking-widest text-slate-500 ml-2">Funding Channel</Label><Select value={paymentMethodId} onValueChange={setPaymentMethodId}><SelectTrigger className="h-14 bg-white/5 border-0 text-white font-bold rounded-2xl px-6"><SelectValue /></SelectTrigger><SelectContent className="rounded-2xl p-2">{paymentMethods.map(m => <SelectItem key={m.id} value={String(m.id)} className="rounded-xl font-medium">{m.method_name} {m.type === 'transfer' ? `(${m.account_name})` : ''}</SelectItem>)}</SelectContent></Select></div>
                        {selectedMethod?.type === 'transfer' && <div className="space-y-2 pt-2"><Label className="text-[9px] font-bold uppercase tracking-widest text-primary ml-2 flex items-center gap-2"><Receipt className="h-3 w-3" /> External Proof Registry</Label><Input type="file" onChange={e => setPaymentProofFile(e.target.files[0])} accept="image/*" className="h-12 bg-white/5 border-0 text-white pt-3 px-4 rounded-xl cursor-pointer" /></div>}
                    </div>
                    <Button onClick={handleAddPayment} disabled={submitting || remainingDue <= 0 || submittingDiscount} className="w-full h-16 bg-primary text-white font-black text-lg rounded-3xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">{submitting ? <Loader2 className="h-6 w-6 animate-spin" /> : 'Authorize Settlement'}</Button>
                </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddPaymentModal;