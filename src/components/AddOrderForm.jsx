import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'react-hot-toast';
import { Loader2, Plus, X, ChevronsUpDown, Pencil, Check, ImageIcon, UserPlus, ShoppingCart, Truck, Calendar, MessageSquare, BadgeCheck } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import CustomerForm from './CustomerForm';
import { Separator } from '@/components/ui/separator';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { 
  AlertDialog, 
  AlertDialogAction, 
  AlertDialogCancel, 
  AlertDialogContent, 
  AlertDialogDescription, 
  AlertDialogFooter, 
  AlertDialogHeader, 
  AlertDialogTitle 
} from "@/components/ui/alert-dialog";
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';

const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);

const AddOrderForm = ({ onOrderSuccess, isQuickOrderMode = false }) => {
  const { session, companyId, userProfile } = useAuth();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [orderItems, setOrderItems] = useState([]);
  const [newItem, setNewItem] = useState({ product_id: '', qty: '', price: 0 });
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [isCustomerPopoverOpen, setIsCustomerPopoverOpen] = useState(false);
  const [isProductPopoverOpen, setIsProductPopoverOpen] = useState(false);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [tempItem, setTempItem] = useState({});
  const [showTransportDialog, setShowTransportDialog] = useState(false);
  const [pendingSubmitType, setPendingSubmitType] = useState('normal');
  const [orderForm, setOrderForm] = useState({ customer_id: '', planned_date: new Date().toISOString().split('T')[0], notes: '', courier_ids: [], transport_cost: 0 });

  const fetchInitial = async () => {
    setLoading(true);
    try {
      let cq = supabase.from('customers').select('*').eq('company_id', companyId);
      if (userProfile?.role === 'dropship') cq = cq.eq('dropshipper_id', userProfile.id);
      const { data: cd } = await cq;
      const { data: pd } = await supabase.from('products').select('*').eq('company_id', companyId).order('sort_order');
      const { data: pData } = await supabase.from('profiles').select('id, full_name').eq('role', 'user').eq('company_id', companyId);
      setCustomers(cd || []); setProducts(pd || []); setCouriers(pData || []);
    } catch (e) { toast.error("Resource fetch failed."); } finally { setLoading(false); }
  };

  useEffect(() => { if (companyId) fetchInitial(); }, [companyId]);

  const handleCustomerSelect = (val) => {
    const s = customers.find(c => c.id === val);
    setSelectedCustomerId(val);
    setOrderForm(prev => ({ ...prev, customer_id: val, transport_cost: s?.default_transport_cost || 0 }));
    setIsCustomerPopoverOpen(false); setOrderItems([]);
  };

  const handleProductSelect = async (val) => {
    setIsProductPopoverOpen(false);
    const s = customers.find(c => c.id === selectedCustomerId);
    if (!s) return toast.error("Select customer first.");
    const { data: p } = await supabase.from('product_prices').select('price').match({ product_id: val, customer_status: s.customer_status, company_id: companyId }).maybeSingle();
    setNewItem({ product_id: val, price: p?.price || 0, qty: '' });
    if (!p) toast.error(`Price not defined for ${s.customer_status}. Defaulting to 0.`);
  };

  const submitOrder = async (type = 'normal', syncDefault = false) => {
    setShowTransportDialog(false); setLoading(true);
    try {
      if (syncDefault) await supabase.from('customers').update({ default_transport_cost: parseFloat(orderForm.transport_cost) }).eq('id', selectedCustomerId);
      const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/create-order', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ orderForm: { ...orderForm, customer_id: selectedCustomerId, created_by: userProfile.id, company_id: companyId, is_quick_order: type === 'quick', transport_cost: parseFloat(orderForm.transport_cost) || 0 }, orderItems: orderItems.map(i => ({ product_id: i.product_id, qty: Number(i.qty), price: Number(i.price), item_type: 'beli' })) }),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Request failed.');
      toast.success('Order processed successfully!');
      if (onOrderSuccess) onOrderSuccess(result.orderId); else navigate('/orders');
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const addItem = () => {
    const q = parseFloat(newItem.qty) || 0;
    if (!newItem.product_id || q <= 0) return toast.error('Incomplete item data.');
    const p = products.find(prod => prod.id === newItem.product_id);
    setOrderItems([...orderItems, { product_id: p.id, product_name: p.name, image_url: p.image_url, qty: q, price: newItem.price }]);
    setNewItem({ product_id: '', qty: '', price: 0 });
  };

  const handlePreSubmit = (type) => {
    if (editingIndex !== -1) return toast.error('Finalize line item edits first.');
    if (!orderItems.length) return toast.error('Cart is empty.');
    const s = customers.find(c => c.id === selectedCustomerId);
    if (parseFloat(orderForm.transport_cost) !== (s?.default_transport_cost || 0)) { setPendingSubmitType(type); setShowTransportDialog(true); }
    else submitOrder(type, false);
  };

  const handleEditClick = (idx) => {
    setTempItem(orderItems[idx]);
    setEditingIndex(idx);
  };

  const handleSaveEdit = (idx) => {
    const newItems = [...orderItems];
    newItems[idx] = { ...tempItem, qty: parseFloat(tempItem.qty) || 1 };
    setOrderItems(newItems);
    setEditingIndex(-1);
  };

  const total = orderItems.reduce((s, i) => s + (i.qty * i.price), 0) + (parseFloat(orderForm.transport_cost) || 0);

  if (loading && !customers.length) return <div className="py-24 flex justify-center"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="container mx-auto p-4 md:p-8 max-w-3xl space-y-10 font-sans">
      <div className="flex justify-between items-end px-2">
        <div className="space-y-1">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3"><ShoppingCart className="h-8 w-8 text-primary" /> Order Entry</h1>
            <p className="text-sm font-medium text-slate-400">Initialize a new fulfillment request.</p>
        </div>
        <Button onClick={() => navigate('/orders')} variant="ghost" className="h-10 font-bold text-slate-400 hover:text-slate-900 rounded-xl">Discard</Button>
      </div>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-10 bg-slate-900 text-white border-b border-white/5">
          <CardTitle className="text-xl font-bold flex items-center gap-3"><BadgeCheck className="h-6 w-6 text-primary" /> Configuration Matrix</CardTitle>
          <CardDescription className="text-slate-400 font-medium italic">Define logistics and personnel parameters.</CardDescription>
        </CardHeader>

        <CardContent className="p-10 space-y-10">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Consignee (Customer)</Label>
                    <Popover open={isCustomerPopoverOpen} onOpenChange={setIsCustomerPopoverOpen}>
                        <PopoverTrigger asChild><Button variant="ghost" className="w-full h-14 justify-between bg-slate-50 border-slate-100 rounded-2xl font-bold text-slate-900 px-6">{customers.find(c => c.id === selectedCustomerId)?.name || "Identify Client..."}<ChevronsUpDown className="ml-2 h-4 w-4 opacity-30 shrink-0" /></Button></PopoverTrigger>
                        <PopoverContent className="w-[350px] p-0 rounded-2xl shadow-2xl border-slate-50 z-50"><Command><CommandInput placeholder="Search registry..." /><CommandList><CommandEmpty>Identity not found.</CommandEmpty><CommandGroup>{customers.map(c => (<CommandItem key={c.id} onSelect={() => handleCustomerSelect(c.id)} className="rounded-lg m-1 font-bold">{c.name}</CommandItem>))}</CommandGroup><Separator /><div className="p-2"><Button variant="ghost" className="w-full justify-start h-10 text-primary font-bold text-xs rounded-xl" onClick={() => setIsCustomerModalOpen(true)}><UserPlus className="mr-2 h-4 w-4" /> Register New Client</Button></div></CommandList></Command></PopoverContent>
                    </Popover>
                </div>
                <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Deployment Date</Label><div className="relative"><Calendar className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input type="date" value={orderForm.planned_date} onChange={e => setOrderForm({...orderForm, planned_date: e.target.value})} className="h-14 bg-slate-50 border-slate-100 rounded-2xl font-bold pl-12" /></div></div>
            </div>

            <div className="space-y-4">
                <div className="flex justify-between items-center px-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2"><Truck className="h-3 w-3" /> Logistics Team</p>
                    <button onClick={() => setOrderForm(p => ({ ...p, courier_ids: p.courier_ids.length === couriers.length ? [] : couriers.map(c => c.id) }))} className="text-[9px] font-black uppercase text-primary hover:underline">{orderForm.courier_ids.length === couriers.length ? 'Revoke All' : 'Assign All'}</button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3 p-6 bg-slate-50 rounded-[2rem] border border-slate-100 shadow-inner">
                    {couriers.map(c => (
                        <div key={c.id} className="flex items-center gap-3">
                            <Checkbox id={c.id} checked={orderForm.courier_ids.includes(c.id)} onCheckedChange={checked => setOrderForm(p => ({ ...p, courier_ids: checked ? [...p.courier_ids, c.id] : p.courier_ids.filter(id => id !== c.id) }))} className="rounded-lg border-slate-200 data-[state=checked]:bg-slate-900" />
                            <Label htmlFor={c.id} className="text-xs font-bold text-slate-600 cursor-pointer">{c.full_name?.split(' ')[0]}</Label>
                        </div>
                    ))}
                </div>
            </div>

            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Manifest Notes</Label><div className="relative"><MessageSquare className="absolute left-4 top-4 h-4 w-4 text-slate-300" /><Input value={orderForm.notes} onChange={e => setOrderForm({...orderForm, notes: e.target.value})} placeholder="e.g. Leave at front desk..." className="h-14 bg-slate-50 border-slate-100 rounded-2xl font-medium pl-12 italic" /></div></div>

            <Separator className="bg-slate-50" />

            <div className="space-y-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Plus className="h-4 w-4" /> Item Capture</p>
                <div className="flex flex-col md:flex-row gap-3">
                    <Popover open={isProductPopoverOpen} onOpenChange={setIsProductPopoverOpen}>
                        <PopoverTrigger asChild><Button variant="ghost" disabled={!selectedCustomerId} className="flex-1 h-16 justify-between bg-slate-50 border-slate-100 rounded-2xl font-black text-slate-900 px-6">{newItem.product_id ? <div className="flex items-center gap-3"><div className="h-10 w-10 rounded-xl border border-white bg-white overflow-hidden shadow-sm">{products.find(p => p.id === newItem.product_id)?.image_url ? <img src={products.find(p => p.id === newItem.product_id).image_url} className="w-full h-full object-cover" /> : <ImageIcon className="h-4 w-4 text-slate-200 m-3" />}</div><span className="truncate">{products.find(p => p.id === newItem.product_id)?.name}</span></div> : "Select Product Line..."}<ChevronsUpDown className="h-4 w-4 opacity-30 shrink-0" /></Button></PopoverTrigger>
                        <PopoverContent className="w-[400px] p-0 rounded-[2rem] shadow-2xl border-slate-50 z-50"><Command><CommandInput placeholder="Search catalog..." /><CommandList><CommandGroup className="p-2">{products.map(p => (<CommandItem key={p.id} onSelect={() => handleProductSelect(p.id)} className="rounded-xl p-3 mb-1 cursor-pointer"><div className="flex items-center gap-4"><div className="h-12 w-12 rounded-xl bg-slate-50 overflow-hidden border border-slate-100">{p.image_url ? <img src={p.image_url} className="w-full h-full object-cover" /> : <ImageIcon className="h-4 w-4 text-slate-200 m-4" />}</div><div className="flex flex-col"><span className="font-black text-slate-900">{p.name}</span><span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">SKU: {p.sku || 'N/A'}</span></div></div></CommandItem>))}</CommandGroup></CommandList></Command></PopoverContent>
                    </Popover>
                    <div className="flex gap-3"><Input type="number" value={newItem.qty} onChange={e => setNewItem({...newItem, qty: e.target.value})} placeholder="Qty" className="w-24 h-16 bg-slate-50 border-slate-100 rounded-2xl font-black text-xl text-center" /><Button onClick={addItem} disabled={!newItem.product_id || !newItem.qty} className="h-16 w-16 bg-primary text-white rounded-2xl shadow-lg shadow-orange-100 hover:bg-primary/90 transition-all active:scale-90"><Plus className="h-6 w-6" /></Button></div>
                </div>
                <AnimatePresence>{newItem.product_id && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-[10px] font-black uppercase tracking-widest text-primary ml-2">Market Price: {formatCurrency(newItem.price)}</motion.p>}</AnimatePresence>
            </div>

            <div className="space-y-4">
                {orderItems.map((item, idx) => (
                  <motion.div layout key={idx} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className={cn("p-6 border rounded-[2rem] transition-all flex items-center justify-between gap-6", editingIndex === idx ? "bg-orange-50/50 border-primary/20" : "bg-white border-slate-100 shadow-sm")}>
                    {editingIndex === idx ? (
                      <div className="flex items-center gap-4 w-full">
                        <Input type="number" value={tempItem.qty} onChange={e => setTempItem({...tempItem, qty: e.target.value})} className="h-12 w-24 bg-white rounded-xl font-black text-lg" /><span className="text-xs font-bold text-slate-400 uppercase">× {formatCurrency(item.price)}</span>
                        <div className="ml-auto flex gap-2"><Button onClick={() => handleSaveEdit(idx)} className="h-10 w-10 bg-emerald-500 text-white rounded-xl shadow-lg"><Check className="h-4 w-4" /></Button><Button onClick={() => setEditingIndex(-1)} variant="ghost" className="h-10 w-10 text-slate-400 rounded-xl"><X className="h-4 w-4" /></Button></div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-4 flex-1">
                           <div className="h-14 w-14 rounded-2xl border border-slate-100 bg-slate-50 overflow-hidden shrink-0 shadow-sm">{item.image_url ? <img src={item.image_url} className="w-full h-full object-cover" /> : <ImageIcon className="h-6 w-6 text-slate-200 m-4" />}</div>
                           <div className="space-y-0.5"><p className="font-black text-slate-900 tracking-tight leading-tight">{item.product_name}</p><p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{item.qty} units × {formatCurrency(item.price)}</p></div>
                        </div>
                        <div className="flex items-center gap-6">
                            <span className="font-black text-slate-900 text-sm">{formatCurrency(item.qty * item.price)}</span>
                            <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity"><Button onClick={() => handleEditClick(idx)} variant="ghost" size="icon" className="h-9 w-9 text-slate-300 hover:text-primary rounded-xl"><Pencil className="h-4 w-4" /></Button><Button onClick={() => setOrderItems(orderItems.filter((_, i) => i !== idx))} variant="ghost" size="icon" className="h-9 w-9 text-slate-300 hover:text-rose-500 rounded-xl"><X className="h-4 w-4" /></Button></div>
                        </div>
                      </>
                    )}
                  </motion.div>
                ))}
            </div>

            <div className="p-8 bg-slate-50 rounded-[2.5rem] border border-slate-100 flex justify-between items-center">
                <div className="space-y-1"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Logistics Fee</Label><p className="text-[10px] font-medium text-slate-300 italic ml-2">Synchronized with client profile defaults.</p></div>
                <div className="relative w-40"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-bold text-sm">Rp</span><Input type="number" value={orderForm.transport_cost} onChange={e => setOrderForm({...orderForm, transport_cost: e.target.value})} className="h-12 bg-white border-slate-100 rounded-xl font-black text-right pr-4 focus:ring-primary/10" /></div>
            </div>

            <div className="p-10 bg-slate-900 text-white rounded-[3rem] space-y-8 shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -mr-20 -mt-20"></div>
                <div className="flex justify-between items-end relative z-10">
                    <div className="space-y-1"><p className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Checkout Payload</p><p className="text-sm font-bold text-slate-400">Total volume + logistics overhead</p></div>
                    <p className="text-4xl font-black text-primary tracking-tighter">{formatCurrency(total)}</p>
                </div>
                <Button onClick={() => handlePreSubmit(isQuickOrderMode ? 'quick' : 'normal')} disabled={loading || !orderItems.length || !selectedCustomerId} className={cn("w-full h-16 font-black text-lg rounded-2xl shadow-xl transition-all active:scale-[0.99] relative z-10", isQuickOrderMode ? "bg-emerald-500 hover:bg-emerald-600 shadow-emerald-900/20" : "bg-primary hover:bg-primary/90 shadow-orange-900/20")}>{loading ? <Loader2 className="animate-spin h-6 w-6" /> : (isQuickOrderMode ? 'Deploy Immediate Delivery' : 'Finalize Request')}</Button>
            </div>
        </CardContent>
      </Card>

      <AlertDialog open={showTransportDialog} onOpenChange={setShowTransportDialog}>
        <AlertDialogContent className="rounded-[2.5rem] p-10 border-0 shadow-2xl bg-white/95 backdrop-blur-xl max-w-md">
          <AlertDialogHeader className="mb-6"><AlertDialogTitle className="text-2xl font-black text-slate-900 tracking-tight">Sync Default Logistics?</AlertDialogTitle><AlertDialogDescription className="text-sm font-medium text-slate-400 mt-2">You modified the fee to <strong>{formatCurrency(orderForm.transport_cost)}</strong>. Should this become the new baseline for this client?</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter className="flex gap-3 pt-4"><AlertDialogCancel onClick={() => submitOrder(pendingSubmitType, false)} className="flex-1 h-12 font-bold text-slate-400 rounded-xl border-slate-100">One-time override</AlertDialogCancel><AlertDialogAction onClick={() => submitOrder(pendingSubmitType, true)} className="flex-[2] h-12 bg-primary text-white font-black rounded-xl shadow-lg shadow-orange-100 hover:bg-primary/90 transition-all">Update Client Default</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CustomerForm isOpen={isCustomerModalOpen} onOpenChange={setIsCustomerModalOpen} initialDropshipperId={userProfile?.role === 'dropship' ? userProfile.id : null} onCustomerAdded={c => { setCustomers([...customers, c]); handleCustomerSelect(c.id); setIsCustomerModalOpen(false); toast.success("Client onboarded."); }} />
    </motion.div>
  );
};

export default AddOrderForm;