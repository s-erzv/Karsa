import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Loader2, TrendingUp, Package, History, BarChart as BarIcon, ArrowUpDown, FileDown, Layers, Filter } from "lucide-react";
import StockReconciliationHistoryTable from '@/components/reports/StockReconciliationHistoryTable';
import { toast } from 'react-hot-toast';
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import * as XLSX from 'xlsx';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const ReportsPage = () => {
  const { companyId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reportData, setReportData] = useState({ products: [], productChartData: [], galonChartData: [], demand: [], diff: [], reconciliations: [] });
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]); 
  const [selectedCategoryId, setSelectedCategoryId] = useState('all');
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState('all');
  const [selectedSupplierId, setSelectedSupplierId] = useState('all'); 
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize); handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchFilters = async () => {
    if (!companyId) return;
    const [{ data: cData }, { data: sData }] = await Promise.all([
        supabase.from('categories').select('*, subcategories(*)').eq('company_id', companyId),
        supabase.from('suppliers').select('id, name').eq('company_id', companyId).order('name')
    ]);
    setCategories(cData || []); setSuppliers(sData || []);
    const sel = cData?.find(c => String(c.id) === String(selectedCategoryId));
    setSubCategories(sel?.subcategories || []);
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      let pq = supabase.from("products").select("*").eq("company_id", companyId).order('sort_order');
      if (selectedCategoryId !== 'all') pq = pq.eq('category_id', selectedCategoryId);
      if (selectedSubCategoryId !== 'all') pq = pq.eq('subcategory_id', selectedSubCategoryId);
      if (selectedSupplierId !== 'all') pq = pq.eq('supplier_id', selectedSupplierId);
      const { data: pData } = await pq;
      const safeP = (pData || []).map(p => ({ ...p, stock: Number(p.stock) || 0, empty_bottle_stock: Number(p.empty_bottle_stock) || 0 }));
      const pIds = safeP.map(p => p.id);

      const { data: co } = await supabase.from("central_orders").select("id").eq("company_id", companyId).in("status", ["draft", "pending"]);
      const coIds = (co || []).map(o => o.id);
      let incoming = {};
      if (coIds.length && pIds.length) {
          const { data: items } = await supabase.from("central_order_items").select(`product_id, qty`).in("central_order_id", coIds).in("product_id", pIds);
          incoming = (items || []).reduce((acc, i) => { acc[i.product_id] = (acc[i.product_id] || 0) + Number(i.qty); return acc; }, {});
      }

      const { data: rec } = await supabase.from('stock_reconciliations').select(`*, user:user_id(full_name)`).eq('company_id', companyId).order('reconciliation_date', { ascending: false });
      const { data: drafts } = await supabase.from("orders").select("id").eq("company_id", companyId).eq('status', 'draft');
      const dIds = (drafts || []).map(o => o.id);

      let demand = {}; let emptyDemand = {};
      if (dIds.length && pIds.length) {
        const [{ data: items }, { data: galons }] = await Promise.all([
          supabase.from("order_items").select(`product_id, qty`).in("order_id", dIds).in("product_id", pIds),
          supabase.from("order_galon_items").select(`product_id, returned_qty, purchased_empty_qty`).in("order_id", dIds).in("product_id", pIds)
        ]);
        demand = (items || []).reduce((acc, i) => { acc[i.product_id] = (acc[i.product_id] || 0) + Number(i.qty); return acc; }, {});
        emptyDemand = (galons || []).reduce((acc, g) => { acc[g.product_id] = (acc[g.product_id] || 0) + Number(g.purchased_empty_qty); return acc; }, {});
      }

      const productChartData = safeP.map(p => ({ id: p.id, name: p.name, stock: p.stock, incoming_qty: incoming[p.id] || 0, demand: demand[p.id] || 0, future_stock: p.stock + (incoming[p.id] || 0), type: p.is_returnable ? 'Returnable' : 'Non-Returnable' }));
      const galonChartData = safeP.filter(p => p.is_returnable).map(p => ({ id: p.id, name: p.name, stock: p.empty_bottle_stock, incoming_qty: incoming[p.id] || 0, demand: emptyDemand[p.id] || 0, future_empty_stock: Math.max(0, p.empty_bottle_stock - (incoming[p.id] || 0)) }));

      setReportData({ products: safeP, productChartData, galonChartData, demand: safeP.map(p => ({ name: p.name, demand: p.is_returnable ? emptyDemand[p.id] || 0 : demand[p.id] || 0 })), diff: productChartData.sort((a,b) => a.stock - b.stock), reconciliations: rec || [] });
    } catch (e) { toast.error('Reports load failed.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (companyId) { fetchFilters(); fetchReports(); } }, [companyId, selectedCategoryId, selectedSubCategoryId, selectedSupplierId]);

  const handleExport = () => {
    const rows = reportData.productChartData.map(r => ({ Product: r.name, Type: r.type, 'Current Stock': r.stock, 'Incoming (Procurement)': r.incoming_qty, 'Demand (Drafts)': r.demand, 'Net Projected': r.future_stock - r.demand }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Inventory_Audit");
    XLSX.writeFile(wb, `Inventory_Report_${Date.now()}.xlsx`);
  };

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3"><BarIcon className="h-8 w-8 text-primary" /> Analytics Engine</h1>
          <p className="text-sm font-medium text-slate-400">Synthesize demand signals, procurement flows, and stock thresholds.</p>
        </div>
        <Button onClick={handleExport} variant="ghost" className="h-12 bg-slate-50 text-slate-600 font-bold px-6 rounded-xl border border-slate-100 hover:bg-slate-100 transition-all shadow-sm"><FileDown className="mr-2 h-4 w-4" /> Export Audit</Button>
      </div>
 
      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
          <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-3"><Filter className="h-5 w-5 text-slate-400" /> Data Scoping</CardTitle>
        </CardHeader>
        <CardContent className="p-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6"> 
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Class</Label><Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}><SelectTrigger className="h-11 bg-white border-slate-100 rounded-xl font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl p-2"><SelectItem value="all" className="rounded-lg">All Classes</SelectItem>{categories.map(c => <SelectItem key={c.id} value={String(c.id)} className="rounded-lg">{c.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sub-Hierarchy</Label><Select value={selectedSubCategoryId} onValueChange={setSelectedSubCategoryId} disabled={selectedCategoryId === 'all'}><SelectTrigger className="h-11 bg-white border-slate-100 rounded-xl font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl p-2"><SelectItem value="all" className="rounded-lg">Full Hierarchy</SelectItem>{subCategories.map(s => <SelectItem key={s.id} value={String(s.id)} className="rounded-lg">{s.name}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Origin Partner</Label><Select value={selectedSupplierId} onValueChange={setSelectedSupplierId}><SelectTrigger className="h-11 bg-white border-slate-100 rounded-xl font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl p-2"><SelectItem value="all" className="rounded-lg">All Suppliers</SelectItem>{suppliers.map(s => <SelectItem key={s.id} value={String(s.id)} className="rounded-lg">{s.name}</SelectItem>)}</SelectContent></Select></div>
          </div>
        </CardContent>
      </Card>
       
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        <Card className="border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader className="p-8 border-b border-slate-50"><CardTitle className="text-lg font-black text-slate-900 flex items-center gap-3"><Package className="h-6 w-6 text-primary" /> Inventory Equilibrium</CardTitle><CardDescription className="text-xs font-medium text-slate-400 mt-1">Correlation between available stock, pending procurement, and draft demand.</CardDescription></CardHeader>
          <CardContent className="p-8 h-[450px]">
            <ResponsiveContainer width="100%" height="100%"><ComposedChart data={reportData.productChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" /><XAxis dataKey="name" hide /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#cbd5e1' }} /><Tooltip contentStyle={{ borderRadius: '1.5rem', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)' }} /><Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ paddingBottom: 20, fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }} /><Line type="monotone" dataKey="stock" name="On Hand" stroke="#94a3b8" strokeWidth={3} dot={false} /><Line type="step" dataKey="future_stock" name="Projected" stroke="#f97316" strokeWidth={4} dot={false} /><Line type="monotone" dataKey="demand" name="Signal" stroke="#ef4444" strokeWidth={2} strokeDasharray="4 4" dot={false} /></ComposedChart></ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden">
          <CardHeader className="p-8 border-b border-slate-50"><CardTitle className="text-lg font-black text-slate-900 flex items-center gap-3"><Layers className="h-6 w-6 text-primary" /> Packaging Retention</CardTitle><CardDescription className="text-xs font-medium text-slate-400 mt-1">Returnable container lifecycle and predicted supply chain impact.</CardDescription></CardHeader>
          <CardContent className="p-8 h-[450px]">
            <ResponsiveContainer width="100%" height="100%"><ComposedChart data={reportData.galonChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" /><XAxis dataKey="name" hide /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fontWeight: 700, fill: '#cbd5e1' }} /><Tooltip contentStyle={{ borderRadius: '1.5rem', border: 'none', boxShadow: '0 20px 50px rgba(0,0,0,0.1)' }} /><Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ paddingBottom: 20, fontSize: 10, fontWeight: 800, textTransform: 'uppercase' }} /><Line type="monotone" dataKey="stock" name="Empty Units" stroke="#f97316" strokeWidth={4} dot={false} /><Line type="monotone" dataKey="future_empty_stock" name="After Exchange" stroke="#cbd5e1" strokeWidth={2} strokeDasharray="6 6" dot={false} /></ComposedChart></ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
 
      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30"><CardTitle className="text-xl font-black text-slate-900 flex items-center gap-3"><TrendingUp className="h-6 w-6 text-slate-400" /> Quantitative Matrix</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse table-auto">
              <thead className="bg-slate-50/50">
                <tr className="h-14">
                  <th className="text-left pl-10 border-b border-slate-100 text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Inventory Metric</th> 
                  {reportData.productChartData.map(p => (<th key={p.name} className="text-center p-4 border-b border-slate-100 min-w-[120px] text-[10px] font-black uppercase tracking-tighter text-slate-600">{p.name}</th>))}
                </tr>
              </thead>
              <tbody className="bg-white">
                <tr className="h-20 hover:bg-slate-50/30 transition-colors border-b border-slate-50"><th className="text-left pl-10 font-bold text-slate-400 uppercase text-[9px] tracking-widest">Physical Count</th>{reportData.productChartData.map(p => <td key={p.name} className="p-4 text-center font-black text-slate-900">{p.stock}</td>)}</tr>
                <tr className="h-20 hover:bg-slate-50/30 transition-colors border-b border-slate-50"><th className="text-left pl-10 font-bold text-slate-400 uppercase text-[9px] tracking-widest">Procurement Pipeline</th>{reportData.productChartData.map(p => <td key={p.name} className="p-4 text-center text-primary font-black">{p.incoming_qty}</td>)}</tr>
                <tr className="h-20 hover:bg-slate-50/30 transition-colors last:border-0"><th className="text-left pl-10 font-bold text-slate-400 uppercase text-[9px] tracking-widest">Draft Commitments</th>{reportData.productChartData.map(p => <td key={p.name} className="p-4 text-center font-bold text-slate-300">{p.demand}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="border-0 shadow-2xl shadow-slate-100 bg-slate-900 text-white rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-10 border-b border-white/5 flex flex-row items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-2xl font-black flex items-center gap-3"><History className="h-7 w-7 text-primary" /> Audit Trail</CardTitle>
            <CardDescription className="text-slate-400 font-medium italic">Comprehensive logs of all manual stock reconciliations.</CardDescription>
          </div>
        </CardHeader>
        <CardContent className="p-0 bg-white shadow-inner">
          <StockReconciliationHistoryTable reconciliations={reportData.reconciliations} products={reportData.products} />
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ReportsPage;