import { useEffect, useState, useCallback } from 'react';
import CryptoJS from 'crypto-js';
import { supabase } from '../../lib/supabase';
import WhatsappTemplateSettingsModal from '@/components/WhatsappTemplateSettingsModal';
import { useNavigate, useLocation } from 'react-router-dom'; 
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import {
  Loader2,
  Package,
  MapPin,
  Clock,
  CheckCircle2,
  TruckIcon,
  AlertCircle,
  User,
  Phone,
  History,
  Banknote,
  Pencil,
  Trash2,
  Plus,
  Search,
  Image as ImageIcon,
  Info,
  Zap,
  ReceiptText,
  MessageSquareText,
  ListOrdered,
  Settings
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import AddPaymentModal from '@/components/AddPaymentModal';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'fallback-key-proyek-rahasia';
 
const ImageProof = ({ orderId, status, proofUrl }) => {
  const [publicUrl, setPublicUrl] = useState(null);
  const [loadingProof, setLoadingProof] = useState(true); 

  useEffect(() => {
    setLoadingProof(true); 
    if (proofUrl) { 
      const { data } = supabase.storage
        .from('proofs')
        .getPublicUrl(proofUrl);
      setPublicUrl(data?.publicUrl);
    }
    setLoadingProof(false); 
  }, [proofUrl]);
 
    const PROOF_HEIGHT_CLASSES = "min-h-[8rem] h-40";
    
  if (loadingProof) {
    return (
       <div className={`flex items-center justify-center w-full bg-slate-50 rounded-2xl ${PROOF_HEIGHT_CLASSES}`}>
         <Loader2 className="h-6 w-6 animate-spin text-primary" />
       </div>
    );
  }

  if (publicUrl) {
    return (
      <a href={publicUrl} target="_blank" rel="noopener noreferrer" className={`block w-full overflow-hidden rounded-2xl border border-slate-100 hover:opacity-90 transition-opacity ${PROOF_HEIGHT_CLASSES}`}>
        <img
          src={publicUrl}
          alt={`Delivery Proof #${orderId.slice(0, 8)}`}
          className="object-cover w-full h-full"
        />
      </a>
    );
  }

  if (!proofUrl && (status === 'draft' || status === 'sent')) {
    return (
      <div className={`flex flex-col items-center justify-center w-full bg-slate-50 rounded-2xl p-4 text-slate-400 text-xs font-medium text-center ${PROOF_HEIGHT_CLASSES}`}>
        <div className="p-3 bg-white rounded-xl mb-2 shadow-sm">
          <ImageIcon className="h-5 w-5" />
        </div>
        No delivery proof yet
      </div>
    );
  }
  
  if (!proofUrl && status === 'completed') {
    return (
        <div className={`flex flex-col items-center justify-center w-full bg-slate-50 rounded-2xl p-4 text-slate-400 text-xs font-medium text-center ${PROOF_HEIGHT_CLASSES}`}>
          <ImageIcon className="h-5 w-5 mb-2" />
          Missing delivery proof
        </div>
    );
  }

  if (status === 'completed' && proofUrl && !publicUrl) {
    return (
      <div className={`flex flex-col items-center justify-center w-full bg-rose-50 border border-rose-100 rounded-2xl p-4 text-rose-600 text-xs font-bold text-center ${PROOF_HEIGHT_CLASSES}`}>
        <AlertCircle className="h-5 w-5 mb-2" />
        Error loading proof
      </div>
    );
  }

  return null;
};

const LAST_ACTIVE_DASHBOARD_TAB = 'lastActiveDashboardTab';
const LAST_SEARCH_QUERY = 'lastSearchQuery';
const LAST_DELIVERY_FILTER = 'lastDeliveryFilter';
const LAST_PAYMENT_FILTER = 'lastPaymentFilter';

const UserDashboard = ({ userId: propUserId, isAllOrdersMode = false }) => {
  const navigate = useNavigate();
  const location = useLocation(); 
  const { session, companyId, companyName, userId } = useAuth();
  
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processingWA, setProcessingWA] = useState({}); 
  const [activeTab, setActiveTab] = useState(() => localStorage.getItem(LAST_ACTIVE_DASHBOARD_TAB) || 'active');
  const [couriers, setCouriers] = useState([]);
  const [courierFilter, setCourierFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState(() => localStorage.getItem(LAST_SEARCH_QUERY) || '');
  const [deliveryFilter, setDeliveryFilter] = useState(() => localStorage.getItem(LAST_DELIVERY_FILTER) || 'all');
  const [paymentFilter, setPaymentFilter] = useState(() => localStorage.getItem(LAST_PAYMENT_FILTER) || 'all');
  
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [selectedOrderForPayment, setSelectedOrderForPayment] = useState(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState({});
  const [isSendingInvoice, setIsSendingInvoice] = useState(false);
  
  const dashboardTitle = isAllOrdersMode ? 'All Assignments' : 'Staff Workspace';

  const fetchActiveTemplates = async () => {
    if (!companyId) return;
    const { data } = await supabase.from('whatsapp_templates').select('template_name, template_text').eq('company_id', companyId);
    if (data) {
      const map = {};
      data.forEach(t => { map[t.template_name] = t.template_text; });
      setActiveTemplates(map);
    }
  };

  useEffect(() => {
    if (companyId && session) fetchActiveTemplates();
  }, [companyId, session]);

  const fetchData = useCallback(async (id, isAllMode) => {
    if (!id) return;
    setLoading(true);
    try {
      let query = supabase
        .from('orders')
        .select(`
          *,
          customers (name, address, phone),
          order_items (product_id, qty, price, item_type, products(name, is_returnable, company_id, empty_bottle_price)),
          payments (*, payment_method:payment_methods(id, method_name, type, account_name, account_number)),
          order_couriers(courier_id),
          order_galon_items(*, products(id, name, empty_bottle_price)),
          invoices(public_link)
        `)
        .eq('company_id', companyId) 
        .order('created_at', { ascending: false });

      const { data: couriersData } = await supabase.from('profiles').select('id, full_name').eq('company_id', companyId).eq('role', 'user');
      setCouriers(couriersData || []);

      const { data: ordersData, error: ordersError } = await query;
      if (ordersError) throw ordersError;

      const finalTasks = (ordersData || []).map(task => {
        const itemsTotal = (task.order_items || []).reduce((sum, item) => sum + (item.qty * item.price), 0);
        const calculatedGrandTotal = (task.grand_total || 0) > 0 ? task.grand_total : itemsTotal + (task.transport_cost || 0);
        const totalPaid = (task.payments || []).reduce((sum, payment) => sum + (payment.amount || 0), 0);

        return {
          ...task,
          total: calculatedGrandTotal,
          total_paid: totalPaid,
          remaining_due: Math.max(0, calculatedGrandTotal - totalPaid),
          invoice_public_link: task.invoices?.[0]?.public_link || null,
        };
      });

      setTasks(finalTasks);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load assignment data.');
      setTasks([]);
    } finally {
      setLoading(false);
    }
  }, [companyId]); 

  useEffect(() => {
    if (propUserId) fetchData(propUserId, isAllOrdersMode);
  }, [propUserId, fetchData, isAllOrdersMode]); 
  
  useEffect(() => {
    localStorage.setItem(LAST_ACTIVE_DASHBOARD_TAB, activeTab);
    localStorage.setItem(LAST_SEARCH_QUERY, searchQuery);
    localStorage.setItem(LAST_DELIVERY_FILTER, deliveryFilter);
    localStorage.setItem(LAST_PAYMENT_FILTER, paymentFilter);
  }, [activeTab, searchQuery, deliveryFilter, paymentFilter]);
  
  const handleScrollToCard = useCallback(() => {
      if (location.hash) {
          const element = document.getElementById(location.hash.substring(1));
          if (element) element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
  }, [location.hash]);
  
  useEffect(() => {
      const timer = setTimeout(handleScrollToCard, 100);
      return () => clearTimeout(timer);
  }, [tasks, activeTab, handleScrollToCard]); 

  const handleDeleteClick = async (orderId) => {
    if (!window.confirm('Permanently delete this order?')) return;
    setLoading(true);
    try {
        const { error } = await supabase.functions.invoke('delete-order', {
            method: 'DELETE',
            body: { orderId, companyId },
        });
        if (error) throw error;
        toast.success('Order deleted successfully.');
        fetchData(propUserId, isAllOrdersMode); 
    } catch (error) {
        toast.error('Failed to delete order: ' + error.message);
    } finally {
        setLoading(false);
    }
  };

  const updateOrderStatus = async (order, newStatus) => {
    if (order.status === 'completed') {
      toast.error('Completed orders cannot be modified.');
      return;
    }
    setLoading(true);
    try {
      if (newStatus === 'sent') {
        const soldItems = (order.order_items || []).filter((item) => item.item_type === 'beli');
        const { data: existingMoves } = await supabase.from('stock_movements').select('id').eq('order_id', order.id).eq('type', 'keluar');

        if (!existingMoves?.length) {
          for (const item of soldItems) {
            const { data: p } = await supabase.from('products').select('stock').eq('id', item.product_id).single();
            if (p) {
              await supabase.from('products').update({ stock: p.stock - item.qty }).eq('id', item.product_id);
              await supabase.from('stock_movements').insert({
                  type: 'keluar', qty: item.qty, notes: `Dispatch Goods #${order.invoice_number || order.id.slice(0,8)}`,
                  order_id: order.id, user_id: userId, product_id: item.product_id, company_id: companyId,
              });
            }
          }
        }
      }
      const { error } = await supabase.from('orders').update({ status: newStatus, updated_by: userId }).eq('id', order.id);
      if (error) throw error;
      toast.success('Status updated successfully!');
      fetchData(propUserId, isAllOrdersMode); 
    } catch (e) {
      toast.error('Update failed: ' + e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePrintInvoice = async (order) => {
    if (!order || !session) return;
    setIsSendingInvoice(true);
    const tid = toast.loading('Generating invoice...');
    try {
      const { data, error } = await supabase.functions.invoke('create-invoice-pdf', {
        body: { order_id: order.id, orderData: { ...order, grand_total: order.total, remaining_due: order.remaining_due } }
      });
      if (error) throw error;
      const uniqueUrl = `${data.pdfUrl}?t=${Date.now()}`;
      setTasks(prev => prev.map(t => t.id === order.id ? { ...t, invoice_public_link: uniqueUrl } : t));
      window.open(uniqueUrl, '_blank');
      toast.success('Invoice generated!', { id: tid });
    } catch (err) {
      toast.error(err.message, { id: tid });
    } finally {
      setIsSendingInvoice(false);
    }
  };

  const handleShareInvoice = async (order) => {
    if (!order || !session || processingWA[order.id]) return;
    if (!order.invoice_public_link) return toast.error('Please generate invoice first.');

    setProcessingWA(prev => ({ ...prev, [order.id]: true }));
    const tid = toast.loading('Preparing WhatsApp message...');
    try {
      const template = activeTemplates['payment_reminder'];
      if (!template) throw new Error("Template not configured.");

      const productsListWithPrice = (order.order_items || []).map(i => `* ${i.products.name} (${i.qty}) x ${formatCurrency(i.price)}`).join('\n');
      const msg = template
        .replace(/{{customerName}}/g, order.customers?.name)
        .replace(/{{invoiceNo}}/g, order.invoice_number || order.id.slice(0,8))
        .replace(/{{totalHarga}}/g, formatCurrency(order.total))
        .replace(/{{sisaTagihan}}/g, formatCurrency(order.remaining_due))
        .replace(/{{productsList}}/g, productsListWithPrice)
        .replace(/{{invoiceLink}}/g, order.invoice_public_link)
        .replace(/{{companyName}}/g, companyName);

      const phone = order.customers?.phone.replace(/[^\d]/g, '');
      const whatsappUrl = `https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(msg)}`;
      window.open(whatsappUrl, '_blank');
      toast.success('Message prepared!', { id: tid });
    } catch (err) {
      toast.error(err.message, { id: tid });
    } finally {
      setTimeout(() => setProcessingWA(prev => ({ ...prev, [order.id]: false })), 2000);
    }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = task.customers?.name?.toLowerCase().includes(searchQuery.toLowerCase()) || task.id.includes(searchQuery);
    const matchesDelivery = deliveryFilter === 'all' || task.status === deliveryFilter;
    const dbStatus = (task.payment_status || '').toLowerCase();
    const matchesPayment = paymentFilter === 'all' || (paymentFilter === 'paid' && dbStatus === 'paid') || (paymentFilter === 'partial' && dbStatus === 'partial') || (paymentFilter === 'unpaid' && (dbStatus === 'unpaid' || dbStatus === 'pending'));
    const matchesCourier = courierFilter === 'all' || task.order_couriers.some(oc => oc.courier_id === courierFilter);
    return matchesSearch && matchesDelivery && matchesPayment && matchesCourier;
  });

  const activeTasks = filteredTasks.filter(t => t.status !== 'completed' || t.remaining_due > 0.01);
  const historyTasks = filteredTasks.filter(t => t.status === 'completed' && t.remaining_due <= 0.01);

  const getStatusBadge = (status) => {
    const config = {
      'draft': { icon: Clock, label: 'Pending', className: 'bg-slate-100 text-orange-600' },
      'sent': { icon: TruckIcon, label: 'In Delivery', className: 'bg-primary text-white shadow-sm' },
      'completed': { icon: CheckCircle2, label: 'Completed', className: 'bg-emerald-500 text-white shadow-sm' }
    };
    const c = config[status] || config.draft;
    return <Badge className={`gap-1.5 border-0 px-2 py-1 text-[10px] font-bold uppercase tracking-wider ${c.className}`}><c.icon className="h-3 w-3" />{c.label}</Badge>;
  };

  const getPaymentBadge = (status) => {
    const badgeClass = "gap-1.5 px-2 py-1 text-[10px] font-bold uppercase tracking-wider border-0 shadow-sm";
    switch ((status || '').toLowerCase()) {
      case 'paid': return <Badge className={`bg-emerald-500 text-white ${badgeClass}`}><CheckCircle2 className="h-3 w-3" /> Paid</Badge>;
      case 'partial': return <Badge className={`bg-amber-400 text-amber-950 ${badgeClass}`}><AlertCircle className="h-3 w-3" /> Partial</Badge>;
      default: return <Badge className={`bg-rose-500 text-white ${badgeClass}`}><AlertCircle className="h-3 w-3" /> Unpaid</Badge>;
    }
  };

  const formatCurrency = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);
  const formatDateString = (d) => format(new Date(d), 'MMM d, yyyy');

  const TaskCard = ({ task }) => (
    <motion.div layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}>
      <Card id={`card-${task.id}`} className="border-white/50 shadow-lg shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden hover:shadow-2xl transition-all group">
        <CardHeader className="p-8 pb-4 relative">
          <div className="flex justify-between items-start">
            <div className="space-y-1">
              <CardTitle className="text-xl font-bold text-slate-900 tracking-tight">#{task.invoice_number || task.id.slice(0,8)}</CardTitle>
              <CardDescription className="flex items-center gap-2 text-slate-500 font-bold">
                <User className="h-4 w-4" /> {task.customers?.name}
              </CardDescription>
            </div>
            <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); navigate(`/orders/edit/${task.id}`); }} className="h-9 w-9 rounded-xl bg-slate-50 text-slate-400 hover:text-primary transition-all"><Pencil className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" onClick={(e) => { e.stopPropagation(); handleDeleteClick(task.id); }} className="h-9 w-9 rounded-xl bg-rose-50 text-rose-400 hover:bg-rose-500 hover:text-white transition-all"><Trash2 className="h-4 w-4" /></Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-8 pt-0 space-y-6">
          <ImageProof orderId={task.id} status={task.status} proofUrl={task.proof_of_delivery_url} />
          <div className="flex flex-wrap gap-2">{getStatusBadge(task.status)}{getPaymentBadge(task.payment_status)}</div>
          <div className="space-y-3">
            <div className="flex items-start gap-3"><MapPin className="h-4 w-4 text-slate-300 mt-0.5" /><p className="text-sm text-slate-500 font-medium leading-relaxed">{task.customers?.address || 'No address'}</p></div>
            {task.customers?.phone && <div className="flex items-center gap-3"><Phone className="h-4 w-4 text-slate-300" /><p className="text-sm font-bold text-slate-700">{task.customers?.phone}</p></div>}
            <div className="flex items-center gap-3"><Clock className="h-4 w-4 text-slate-300" /><p className="text-sm text-slate-400 font-medium">Order Date: {formatDateString(task.planned_date)}</p></div>
          </div>
          {task.notes && (
            <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-100/50 space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-400">Internal Notes</p>
              <p className="text-xs text-orange-700 italic font-medium leading-relaxed">{task.notes}</p>
            </div>
          )}
          <Separator className="bg-slate-50" />
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Amount Due</p>
              <p className="text-2xl font-bold text-slate-900 tracking-tight">{formatCurrency(task.total)}</p>
            </div>
            {task.remaining_due > 0.01 && <p className="text-xs font-bold text-rose-500 bg-rose-50 px-3 py-1 rounded-full">Balance: {formatCurrency(task.remaining_due)}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 pt-4">
            {task.status === 'draft' && <Button onClick={() => updateOrderStatus(task, 'sent')} className="h-12 rounded-2xl bg-primary text-white font-bold shadow-lg shadow-orange-100 hover:bg-primary/90">Dispatch</Button>}
            {task.status === 'sent' && <Button onClick={() => navigate(`/complete-delivery/${task.id}`)} className="h-12 rounded-2xl bg-emerald-500 text-white font-bold shadow-lg shadow-emerald-100 hover:bg-emerald-600">Finalize</Button>}
            {task.remaining_due > 0.01 && <Button onClick={() => { setSelectedOrderForPayment(task); setIsPaymentModalOpen(true); }} className="h-12 rounded-2xl bg-slate-900 text-white font-bold hover:bg-slate-800">Payment</Button>}
            {task.status === 'completed' && (
              <>
                <Button variant="outline" onClick={() => handleGeneratePrintInvoice(task)} className="h-12 rounded-2xl border-slate-100 font-bold text-slate-600 hover:bg-slate-50">Invoice</Button>
                <Button onClick={() => handleShareInvoice(task)} className="h-12 rounded-2xl bg-emerald-500 text-white font-bold hover:bg-emerald-600">WhatsApp</Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">{dashboardTitle}</h1>
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button onClick={() => navigate('/orders/add')} className="flex-1 h-12 bg-primary text-white font-bold rounded-xl px-6"><Plus className="h-4 w-4 mr-2" /> New Order</Button>
          <Button onClick={() => setIsTemplateModalOpen(true)} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-bold rounded-xl px-6">Settings</Button>
        </div>
      </div>

      <Card className="p-6 border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white/70 backdrop-blur-xl rounded-[2rem]">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="relative md:col-span-2"><Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" /><Input placeholder="Search orders or customers..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="pl-12 h-12 bg-white border-slate-100 rounded-2xl focus:bg-white transition-all shadow-sm" /></div>
          <Select value={deliveryFilter} onValueChange={setDeliveryFilter}><SelectTrigger className="h-12 bg-white border-slate-100 rounded-2xl"><SelectValue placeholder="Delivery" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All Deliveries</SelectItem><SelectItem value="draft">Pending</SelectItem><SelectItem value="sent">Shipping</SelectItem><SelectItem value="completed">Delivered</SelectItem></SelectContent></Select>
          <Select value={paymentFilter} onValueChange={setPaymentFilter}><SelectTrigger className="h-12 bg-white border-slate-100 rounded-2xl"><SelectValue placeholder="Payment" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All Payments</SelectItem><SelectItem value="paid">Settled</SelectItem><SelectItem value="partial">Partial</SelectItem><SelectItem value="unpaid">Outstanding</SelectItem></SelectContent></Select>
        </div>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
        <TabsList className="bg-slate-100/50 p-1 rounded-2xl h-14 w-full sm:w-fit grid grid-cols-2">
          <TabsTrigger value="active" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=active]:bg-white data-[state=active]:text-slate-900 transition-all">Active ({activeTasks.length})</TabsTrigger>
          <TabsTrigger value="history" className="rounded-xl px-8 font-bold text-xs uppercase tracking-widest text-slate-400 data-[state=active]:bg-white data-[state=active]:text-slate-900 transition-all">History ({historyTasks.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="active" className="space-y-8">
          <div className="grid gap-8 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>{activeTasks.map(t => <TaskCard key={t.id} task={t} />)}</AnimatePresence>
          </div>
          {!activeTasks.length && <div className="text-center py-20"><div className="p-6 bg-slate-50 rounded-full w-fit mx-auto mb-4"><Package className="h-10 w-10 text-slate-200" /></div><p className="text-lg font-bold text-slate-400">All clear!</p></div>}
        </TabsContent>
        <TabsContent value="history" className="space-y-8">
          <div className="grid gap-8 grid-cols-1 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>{historyTasks.map(t => <TaskCard key={t.id} task={t} />)}</AnimatePresence>
          </div>
          {!historyTasks.length && <div className="text-center py-20"><History className="h-10 w-10 text-slate-200 mx-auto mb-4" /><p className="font-bold text-slate-400">No past activities.</p></div>}
        </TabsContent>
      </Tabs>
      <AddPaymentModal isOpen={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen} order={selectedOrderForPayment} onPaymentAdded={() => fetchData(propUserId, isAllOrdersMode)} />
      <WhatsappTemplateSettingsModal isOpen={isTemplateModalOpen} onOpenChange={o => { setIsTemplateModalOpen(o); if (!o) fetchActiveTemplates(); }} />
    </div>
  );
};

export default UserDashboard;