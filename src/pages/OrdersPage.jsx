import { useEffect, useState, useCallback, useMemo } from 'react';
import { supabase } from '../lib/supabase';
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
import { 
  Loader2, Download, Plus, ListOrdered, Filter, TruckIcon, 
  CheckCircle2, AlertCircle, Zap, ChevronsUpDown, Clock, X, 
  MessageSquareText, MoreVertical, Printer, ExternalLink, 
  Pencil, Trash2, CreditCard, Settings,
  FileText, History, UserCheck
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import CryptoJS from 'crypto-js';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { Badge } from '@/components/ui/badge';
import { useNavigate, useSearchParams } from 'react-router-dom'; 
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import AddPaymentModal from '@/components/AddPaymentModal';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Separator } from '@/components/ui/separator';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import WhatsappTemplateSettingsModal from '@/components/WhatsappTemplateSettingsModal';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'fallback-key-proyek-rahasia';

const getStatusBadge = (status) => {
  const config = {
    'draft': { label: 'Pending', className: 'bg-slate-100 text-slate-500', icon: Clock },
    'sent': { label: 'Dispatch', className: 'bg-primary text-white shadow-sm', icon: TruckIcon },
    'completed': { label: 'Settled', className: 'bg-emerald-500 text-white shadow-sm', icon: CheckCircle2 }
  };
  const c = config[status] || config.draft;
  return <Badge className={cn("gap-1.5 px-2.5 py-1 text-[9px] font-medium uppercase tracking-wider border-0 shadow-sm", c.className)}><c.icon className="h-3 w-3" />{c.label}</Badge>;
};

const getPaymentBadge = (status) => {
  const config = {
    'paid': { label: 'Paid', className: 'bg-emerald-500 text-white' },
    'partial': { label: 'Partial', className: 'bg-amber-400 text-amber-950' },
    'unpaid': { label: 'Unpaid', className: 'bg-rose-500 text-white' },
    'pending': { label: 'Unpaid', className: 'bg-rose-500 text-white' }
  };
  const c = config[(status || 'unpaid').toLowerCase()] || config.unpaid;
  return <Badge className={cn("gap-1.5 px-2.5 py-1 text-[9px] font-medium uppercase tracking-wider border-0 shadow-sm", c.className)}>{c.label}</Badge>;
};

const OrdersPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { userRole, companyId, session, companyName, userId } = useAuth();
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [couriers, setCouriers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState(searchParams.get('payment_status') || 'all');
  const [courierFilter, setCourierFilter] = useState(searchParams.get('courier') || 'all');
  const [customerFilter, setCustomerFilter] = useState(searchParams.get('customer') ? searchParams.get('customer').split(',') : []);
  const [plannedDateStart, setPlannedDateStart] = useState(searchParams.get('planned_start') || '');
  const [plannedDateEnd, setPlannedDateEnd] = useState(searchParams.get('planned_end') || '');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isCustomerFilterOpen, setIsCustomerFilterOpen] = useState(false);
  const [isCourierFilterOpen, setIsCourierFilterOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedOrderForPayment, setSelectedOrderForPayment] = useState(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState({});
  const [processingWA, setProcessingWA] = useState({}); 

  const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount || 0);

  const fetchOrders = useCallback(async (filters = {}) => {
    setLoading(true); if (!companyId) return;
    let query = supabase.from('orders').select(`*, customers (*), order_couriers (courier:courier_id(id, full_name)), order_items (*, products(*)), dropshipper:dropshipper_id(id, full_name), invoices (*)`).eq('company_id', companyId);
    if (userRole === 'dropship') query = query.eq('dropshipper_id', userId);
    const f = { ...filters };
    if (f.status && f.status !== 'all') query = query.eq('status', f.status);
    if (f.paymentStatus && f.paymentStatus !== 'all') query = query.eq('payment_status', f.paymentStatus);
    if (f.customer?.length) query = query.in('customer_id', Array.isArray(f.customer) ? f.customer : f.customer.split(','));
    if (f.plannedDateStart) query = query.gte('planned_date', f.plannedDateStart);
    if (f.plannedDateEnd) query = query.lte('planned_date', f.plannedDateEnd);
    const { data: oData, error: oErr } = await query.order('created_at', { ascending: false });
    const { data: cData } = await supabase.from('customers').select('id, name').eq('company_id', companyId);
    const { data: pData } = await supabase.from('profiles').select('id, full_name').eq('role', 'user').eq('company_id', companyId);
    if (oErr) toast.error('Personnel registry failed.'); else { setOrders(oData || []); setCustomers(cData || []); setCouriers(pData || []); }
    setLoading(false);
  }, [companyId, userRole, userId]);

  useEffect(() => {
    const f = { status: searchParams.get('status') || 'all', paymentStatus: searchParams.get('payment_status') || 'all', courier: searchParams.get('courier') || 'all', customer: searchParams.get('customer') || '', plannedDateStart: searchParams.get('planned_start') || '', plannedDateEnd: searchParams.get('planned_end') || '' };
    if (companyId) { fetchOrders(f); supabase.from('whatsapp_templates').select('template_name, template_text').eq('company_id', companyId).then(({ data }) => data && setActiveTemplates(data.reduce((acc, t) => { acc[t.template_name] = t.template_text; return acc; }, {}))); }
  }, [searchParams, companyId, fetchOrders]);

  const updateStatus = async (order, next) => {
    setLoading(true);
    try {
      if (next === 'sent') {
        const sold = (order.order_items || []).filter(i => i.item_type === 'beli');
        for (const i of sold) {
          const { data: p } = await supabase.from('products').select('stock').eq('id', i.product_id).single();
          if (p) {
            await supabase.from('products').update({ stock: p.stock - i.qty }).eq('id', i.product_id);
            await supabase.from('stock_movements').insert({ type: 'keluar', qty: i.qty, notes: `Inventory Dispatch #${order.invoice_number}`, order_id: order.id, user_id: userId, product_id: i.product_id, company_id: companyId });
          }
        }
      }
      await supabase.from('orders').update({ status: next, updated_by: userId }).eq('id', order.id);
      toast.success('Logistics state updated.'); fetchOrders();
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const handleExportExcel = () => {
    const rows = orders.map(o => ({ 'Invoice': o.invoice_number, 'Client': o.customers?.name, 'Date': o.planned_date, 'Status': o.status, 'Payment': o.payment_status, 'Total': o.grand_total }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Orders");
    XLSX.writeFile(wb, `Order_Export_${Date.now()}.xlsx`);
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-slate-900 tracking-tight flex items-center gap-3"><ListOrdered className="h-8 w-8 text-primary" /> Order Manifest</h1>
          <p className="text-sm font-medium text-slate-400">Streamline logistics, invoicing, and receivable tracking.</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full xl:w-auto">
          <Button onClick={() => setIsFilterModalOpen(true)} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-medium px-6 rounded-xl border border-slate-100 hover:bg-slate-100 transition-all shadow-sm"><Filter className="h-4 w-4 mr-2" /> Scoping</Button>
          <Button onClick={handleExportExcel} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-medium px-6 rounded-xl border border-slate-100 hover:bg-slate-100 transition-all shadow-sm"><Download className="h-4 w-4 mr-2" /> Manifest</Button>
          <Button onClick={() => navigate('/quick-order')} className="h-12 bg-slate-900 text-white font-medium rounded-xl px-8 shadow-xl shadow-slate-200 hover:bg-slate-800 transition-all"><Zap className="h-4 w-4 mr-2" /> Direct Entry</Button>
          <Button onClick={() => navigate('/orders/add')} className="h-12 bg-primary text-white font-semibold rounded-xl px-8 shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all"><Plus className="h-4 w-4 mr-2" /> New Request</Button>
        </div>
      </div>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-slate-50/50 h-14">
                <TableRow className="border-0">
                  <TableHead className="pl-10 text-[10px] font-medium uppercase tracking-widest text-slate-400">Registry</TableHead>
                  <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Consignee</TableHead>
                  <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Timeline</TableHead>
                  <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Workflow</TableHead>
                  <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Ledger</TableHead>
                  <TableHead className="text-[10px] font-medium uppercase tracking-widest text-slate-400">Gross Total</TableHead>
                  <TableHead className="pr-10 text-right text-[10px] font-medium uppercase tracking-widest text-slate-400">Manage</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={7} className="py-24 text-center"><Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" /></TableCell></TableRow>
                ) : !orders.length ? (
                  <TableRow><TableCell colSpan={7} className="py-24 text-center text-slate-300 font-medium italic">No transactions found in this manifest.</TableCell></TableRow>
                ) : orders.map(o => (
                  <TableRow key={o.id} className="h-24 border-b border-slate-50 last:border-0 hover:bg-slate-50/30 transition-all group" onClick={() => navigate(`/orders/${o.id}`)}>
                    <TableCell className="pl-10 font-semibold text-slate-900 text-sm tracking-tight">#{o.invoice_number}</TableCell>
                    <TableCell><div className="space-y-1"><p className="font-medium text-slate-700 text-sm leading-tight">{o.customers?.name}</p><Badge className="bg-slate-100 text-slate-400 border-0 text-[8px] font-semibold uppercase tracking-widest">{o.customers?.customer_status || 'REGULAR'}</Badge></div></TableCell>
                    <TableCell className="text-xs font-medium text-slate-400 uppercase tracking-tighter">{format(new Date(o.planned_date), 'MMM d, yyyy')}</TableCell>
                    <TableCell>{getStatusBadge(o.status)}</TableCell>
                    <TableCell>{getPaymentBadge(o.payment_status)}</TableCell>
                    <TableCell className="font-semibold text-slate-900 text-sm">{formatCurrency(o.grand_total)}</TableCell>
                    <TableCell className="pr-10 text-right" onClick={e => e.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" className="h-10 w-10 p-0 rounded-xl hover:bg-white hover:shadow-md transition-all"><MoreVertical className="h-5 w-5 text-slate-300" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-64 rounded-[1.5rem] p-2 border-slate-100 shadow-2xl bg-white/95 backdrop-blur-xl">
                          <p className="text-[9px] font-medium uppercase tracking-widest text-slate-400 px-4 py-2">Lifecycle Management</p>
                          {o.status === 'draft' && <DropdownMenuItem onClick={() => updateStatus(o, 'sent')} className="rounded-xl px-4 py-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-3"><TruckIcon className="h-4 w-4 text-primary" /> Dispatch Logistics</DropdownMenuItem>}
                          {o.status === 'sent' && <DropdownMenuItem onClick={() => navigate(`/complete-delivery/${o.id}`)} className="rounded-xl px-4 py-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-3"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Confirm Delivery</DropdownMenuItem>}
                          <DropdownMenuItem onClick={() => navigate(`/orders/${o.id}`)} className="rounded-xl px-4 py-3 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer flex items-center gap-3"><ExternalLink className="h-4 w-4 text-slate-400" /> Analysis Portal</DropdownMenuItem>
                          <DropdownMenuSeparator className="bg-slate-50 mx-2" />
                          <DropdownMenuItem onClick={() => { if(confirm("Terminate this order?")) supabase.functions.invoke('delete-order', { method: 'DELETE', body: { orderId: o.id, companyId } }).then(fetchOrders); }} className="rounded-xl px-4 py-3 text-xs font-medium text-rose-500 hover:bg-rose-50 cursor-pointer flex items-center gap-3"><Trash2 className="h-4 w-4" /> Purge Request</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <AddPaymentModal isOpen={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen} order={selectedOrderForPayment} onPaymentAdded={fetchOrders} />
      <WhatsappTemplateSettingsModal isOpen={isTemplateModalOpen} onOpenChange={o => { setIsTemplateModalOpen(o); if(!o) supabase.from('whatsapp_templates').select('*').eq('company_id', companyId).then(({ data }) => data && setActiveTemplates(data.reduce((acc, t) => { acc[t.template_name] = t.template_text; return acc; }, {}))); }} />

      <Dialog open={isFilterModalOpen} onOpenChange={setIsFilterModalOpen}>
        <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
          <DialogHeader className="mb-8"><DialogTitle className="text-3xl font-semibold text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl shadow-lg"><Filter className="h-6 w-6" /></div> Scoping Engine</DialogTitle></DialogHeader>
          <div className="space-y-6 py-2">
            <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Workflow Progress</Label><Select value={statusFilter} onValueChange={setStatusFilter}><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All States</SelectItem><SelectItem value="draft">Pending</SelectItem><SelectItem value="sent">Dispatch</SelectItem><SelectItem value="completed">Settled</SelectItem></SelectContent></Select></div>
            <div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">Ledger Status</Label><Select value={paymentStatusFilter} onValueChange={setPaymentStatusFilter}><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All Tiers</SelectItem><SelectItem value="paid">Paid</SelectItem><SelectItem value="partial">Partial</SelectItem><SelectItem value="unpaid">Outstanding</SelectItem></SelectContent></Select></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4"><div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">From Date</Label><Input type="date" value={plannedDateStart} onChange={e => setPlannedDateStart(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium" /></div><div className="space-y-2"><Label className="text-[10px] font-medium uppercase tracking-widest text-slate-400 ml-2">To Date</Label><Input type="date" value={plannedDateEnd} onChange={e => setPlannedDateEnd(e.target.value)} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-medium" /></div></div>
          </div>
          <DialogFooter className="mt-8 pt-6 border-t border-slate-50 flex gap-3"><Button variant="ghost" onClick={() => { setSearchParams({}); setIsFilterModalOpen(false); }} className="flex-1 h-12 font-medium text-slate-400 rounded-xl">Clear All</Button><Button onClick={() => { setSearchParams({ status: statusFilter, payment_status: paymentStatusFilter, planned_start: plannedDateStart, planned_end: plannedDateEnd }); setIsFilterModalOpen(false); }} className="flex-[2] h-12 bg-primary text-white font-semibold rounded-xl shadow-lg shadow-orange-100 hover:bg-primary/90 transition-all">Apply Scoping</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default OrdersPage;