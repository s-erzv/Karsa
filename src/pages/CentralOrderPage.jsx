import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'react-hot-toast';
import { Loader2, PlusCircle, Clock, PackageCheck, Pencil, Trash2, DollarSign, ChevronDown, X, Download, Filter, ShoppingCart, CheckCircle2, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount);
};

const getOrderStatusBadge = (status) => {
  const config = {
    'draft': { label: 'In Progress', className: 'bg-slate-100 text-slate-500', icon: Clock },
    'received': { label: 'Received', className: 'bg-emerald-500 text-white shadow-sm', icon: PackageCheck }
  };
  const c = config[status] || config.draft;
  return <Badge className={`gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border-0 ${c.className}`}><c.icon className="h-3 w-3" />{c.label}</Badge>;
};

const getPaymentStatusBadge = (status) => {
  const config = {
    'paid': { label: 'Settled', className: 'bg-emerald-500 text-white' },
    'partial': { label: 'Partial', className: 'bg-amber-400 text-amber-950' },
    'unpaid': { label: 'Unpaid', className: 'bg-rose-500 text-white' }
  };
  const c = config[status] || config.unpaid;
  return <Badge className={`gap-1.5 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider border-0 shadow-sm ${c.className}`}>{c.label}</Badge>;
};

const CentralOrderPage = () => {
  const { companyId, session, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastViewedCentralOrder, setLastViewedCentralOrder] = useState(null); 
  const [selectedProductId, setSelectedProductId] = useState('all');

  useEffect(() => {
    if (!authLoading && companyId) {
      fetchCentralOrders();
      fetchProducts();
      const stored = localStorage.getItem('lastViewedCentralOrder');
      if (stored) {
          const data = JSON.parse(stored);
          if (new Date(data.timestamp) > new Date(Date.now() - 3600000)) setLastViewedCentralOrder(data);
          else localStorage.removeItem('lastViewedCentralOrder');
      }
    }
  }, [authLoading, companyId]);

  const fetchProducts = async () => {
    const { data } = await supabase.from('products').select('id, name').eq('company_id', companyId).order('name');
    if (data) setProducts(data);
  };
  
  const fetchCentralOrders = async () => {
    setLoading(true);
    if (!companyId) return;
    try {
      const { data: oData, error: oErr } = await supabase.from('central_orders').select('*, user:user_id(full_name), items:central_order_items(qty, price, received_qty, product:product_id(id, name), sold_empty_price)').eq('company_id', companyId).order('created_at', { ascending: false });
      if (oErr) throw oErr;
      
      const { data: txData } = await supabase.from('financial_transactions').select('amount, source_id').eq('company_id', companyId).eq('source_table', 'central_orders').eq('type', 'expense');
      const pByO = (txData || []).reduce((acc, tx) => {
          const cid = tx.source_id.split('_')[0]; 
          acc[cid] = (acc[cid] || 0) + parseFloat(tx.amount || 0);
          return acc;
      }, {});

      setOrders(oData.map(o => {
          const itemVal = o.items.reduce((s, i) => s + (i.qty * i.price), 0);
          const emptyVal = (o.sold_empty_to_central ? Object.keys(o.sold_empty_to_central) : []).reduce((s, pid) => {
              const i = o.items.find(item => item.product.id === pid);
              return s + ((parseFloat(o.sold_empty_to_central[pid]) || 0) * (parseFloat(i?.sold_empty_price || 0)));
          }, 0);
          const total = itemVal + emptyVal + (parseFloat(o.admin_fee) || 0) + (parseFloat(o.driver_tip) || 0);
          const paid = pByO[o.id] || 0;
          let pStat = 'unpaid';
          if (paid >= total && total > 0) pStat = 'paid'; else if (paid > 0) pStat = 'partial';
          return { ...o, calculated_total: total, total_paid: paid, payment_status: pStat };
      }));
    } catch (e) { toast.error('Failed to load procurement history.'); }
    finally { setLoading(false); }
  };
  
  const handleUpdatePaymentStatus = async (oid, ord, type) => {
    setLoading(true);
    try {
      if (type === 'paid') {
        const val = ord.items.reduce((s, i) => s + (i.qty * i.price), 0);
        const fee = parseFloat(ord.admin_fee) || 0;
        await supabase.from('financial_transactions').upsert({ source_id: oid, company_id: companyId, type: 'expense', amount: val, description: `Procurement Goods #${oid.slice(0,8)}`, source_table: 'central_orders' }, { onConflict: 'source_id,description' });
        if (fee > 0) await supabase.from('financial_transactions').upsert({ source_id: oid, company_id: companyId, type: 'expense', amount: fee, description: `Admin Fee for Procurement #${oid.slice(0,8)}`, source_table: 'central_orders' }, { onConflict: 'source_id,description' });
      } else {
        await supabase.from('financial_transactions').delete().eq('source_id', oid).eq('source_table', 'central_orders');
      }
      toast.success('Payment status updated.'); fetchCentralOrders();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleDelete = async (oid) => {
    if (!window.confirm('Delete this procurement order? Stock changes will be reversed.')) return;
    setLoading(true);
    try {
        const res = await supabase.functions.invoke('manage-central-order-galons', { method: 'DELETE', body: { orderId: oid, companyId } });
        if (res.error) throw res.error;
        toast.success('Procurement deleted successfully.'); fetchCentralOrders();
    } catch (e) { toast.error('Delete failed: ' + e.message); } finally { setLoading(false); }
  };

  const exportToExcel = () => {
    if (!filteredOrders.length) return toast.error('No data to export.');
    const rows = filteredOrders.map(o => ({
        'Date': o.order_date, 'Note Number': o.central_note_number || '-', 'Status': o.status, 'Payment': o.payment_status,
        'Value': o.calculated_total, 'Executor': o.user?.full_name || 'System'
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Procurement");
    const buf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([buf], { type: 'application/octet-stream' }), `Procurement_Report_${Date.now()}.xlsx`);
  };

  const filteredOrders = orders.filter(o => selectedProductId === 'all' || o.items.some(i => i.product?.id === selectedProductId));

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><ShoppingCart className="h-8 w-8 text-primary" /> Procurement Center</h1>
            <p className="text-sm text-slate-400 font-medium">Manage stock orders and logistics from the central hub.</p>
          </div>
          <div className="flex flex-wrap gap-3 w-full md:w-auto">
            <Button onClick={exportToExcel} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-bold rounded-xl px-6 hover:bg-slate-100 transition-all shadow-sm"><Download className="h-4 w-4 mr-2" /> Export</Button>
            <Button onClick={() => navigate('/central-order/new-form')} className="h-12 bg-primary text-white font-bold rounded-xl px-8 shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all"><PlusCircle className="h-4 w-4 mr-2" /> Create Order</Button>
          </div>
        </div>

        <Card className="p-6 border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white/70 backdrop-blur-xl rounded-[2rem] flex items-center gap-6">
            <div className="flex items-center gap-3 text-xs font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap"><Filter className="h-4 w-4 text-primary" /> Product Filter:</div>
            <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                <SelectTrigger className="w-full md:w-[300px] h-11 bg-white border-slate-100 rounded-xl font-bold text-slate-900"><SelectValue placeholder="All Products" /></SelectTrigger>
                <SelectContent className="rounded-xl p-2">{products.map(p => <SelectItem key={p.id} value={p.id} className="rounded-lg">{p.name}</SelectItem>)}<SelectItem value="all">All Products</SelectItem></SelectContent>
            </Select>
        </Card>

        {lastViewedCentralOrder && (
            <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} className="relative group">
              <Card onClick={() => navigate(`/central-order/${lastViewedCentralOrder.id}`)} className="border-0 shadow-lg bg-slate-900 text-white rounded-3xl p-8 cursor-pointer hover:scale-[1.01] transition-all overflow-hidden">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16 transition-transform group-hover:scale-110"></div>
                  <div className="flex justify-between items-center mb-4 relative z-10">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">Jump Back In</p>
                      <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); localStorage.removeItem('lastViewedCentralOrder'); setLastViewedCentralOrder(null); }} className="h-8 w-8 text-slate-500 hover:text-white transition-colors"><X className="h-4 w-4" /></Button>
                  </div>
                  <div className="flex justify-between items-end relative z-10">
                      <div className="space-y-1">
                          <h3 className="text-2xl font-bold tracking-tight">#{lastViewedCentralOrder.id.slice(0,8)}</h3>
                          <p className="text-sm font-medium text-slate-400 italic">Last viewed by {lastViewedCentralOrder.userName}</p>
                      </div>
                      <div className="text-right">
                          <p className="text-3xl font-black text-primary">{formatCurrency(lastViewedCentralOrder.calculatedTotal)}</p>
                          <div className="flex gap-2 justify-end mt-2">{getOrderStatusBadge(lastViewedCentralOrder.status)}{getPaymentStatusBadge(lastViewedCentralOrder.paymentStatus)}</div>
                      </div>
                  </div>
              </Card>
            </motion.div>
        )}

        <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-3"><History className="h-5 w-5 text-slate-400" /> Order Registry</CardTitle>
              <CardDescription className="text-xs font-medium text-slate-400 mt-1">Found {filteredOrders.length} matching transactions.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-slate-50/50">
                  <TableRow className="border-0 h-14"> 
                    <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Progress</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Payment</TableHead> 
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Gross Total</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Manifest</TableHead> 
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-right pr-8">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!filteredOrders.length ? (
                    <TableRow><TableCell colSpan={6} className="py-20 text-center text-slate-300 font-medium italic">No procurement logs found.</TableCell></TableRow>
                  ) : (
                    filteredOrders.map(o => (
                      <TableRow key={o.id} onClick={() => navigate(`/central-order/${o.id}`)} className="h-20 cursor-pointer hover:bg-slate-50/50 transition-all border-b border-slate-50">
                        <TableCell className="pl-8 font-bold text-slate-900">{o.order_date}</TableCell>
                        <TableCell>{getOrderStatusBadge(o.status)}</TableCell>
                        <TableCell onClick={e => e.stopPropagation()}>
                          <Popover>
                            <PopoverTrigger asChild><div className="cursor-pointer transition-transform hover:scale-105">{getPaymentStatusBadge(o.payment_status)}</div></PopoverTrigger>
                            <PopoverContent className="w-48 p-2 rounded-2xl border-slate-100 shadow-2xl">
                              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3 px-3 py-1">Quick Actions</p>
                              <div className="space-y-1">
                                <Button variant="ghost" className="w-full justify-start h-10 text-xs font-bold text-emerald-600 hover:bg-emerald-50 rounded-xl" onClick={() => handleUpdatePaymentStatus(o.id, o, 'paid')}><CheckCircle2 className="h-4 w-4 mr-2" /> Mark as Paid</Button>
                                <Button variant="ghost" className="w-full justify-start h-10 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl" onClick={() => handleUpdatePaymentStatus(o.id, o, 'unpaid')}><X className="h-4 w-4 mr-2" /> Mark as Unpaid</Button>
                              </div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="font-black text-slate-900">{formatCurrency(o.calculated_total)}</TableCell>
                        <TableCell>
                          <Popover>
                            <PopoverTrigger asChild><Button variant="outline" size="sm" className="h-8 rounded-lg border-slate-100 font-bold text-[10px] text-primary hover:bg-orange-50" onClick={e => e.stopPropagation()}>Items ({o.items.length}) <ChevronDown className="ml-1.5 h-3 w-3" /></Button></PopoverTrigger>
                            <PopoverContent className="w-72 p-4 rounded-2xl shadow-2xl border-slate-50">
                              <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-4 border-b border-slate-50 pb-2">Order Summary</p>
                              <div className="space-y-3">{o.items.map((i, idx) => (<div key={idx} className="flex justify-between items-start gap-2"><p className="text-xs font-bold text-slate-700">{i.product?.name}</p><div className="text-right"><p className="text-[10px] font-black text-slate-900">{i.qty} units</p>{i.received_qty > 0 && <p className="text-[9px] font-bold text-emerald-500">Rec: {i.received_qty}</p>}</div></div>))}</div>
                            </PopoverContent>
                          </Popover>
                        </TableCell>
                        <TableCell className="pr-8 text-right" onClick={e => e.stopPropagation()}>
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="icon" onClick={() => navigate(`/central-order/${o.id}`)} className="h-10 w-10 text-slate-400 hover:text-primary rounded-xl hover:bg-orange-50 transition-all"><Pencil className="h-4 w-4" /></Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(o.id)} className="h-10 w-10 text-slate-400 hover:text-rose-500 rounded-xl hover:bg-rose-50 transition-all"><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </motion.div>
  );
};

export default CentralOrderPage;