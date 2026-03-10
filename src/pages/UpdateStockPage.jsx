import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { format, subDays, addDays } from 'date-fns';
import { enUS } from 'date-fns/locale';
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    CardDescription,
} from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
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
import { Loader2, Box, Save, History, Package, X, Search, FileText, CheckCircle2, TrendingDown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';

const getStartOf30Days = () => format(subDays(new Date(), 29), 'yyyy-MM-dd');
const getTodayDate = () => format(new Date(), 'yyyy-MM-dd');

const formatCurrency = (amount) => 
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);

const formatDecimal = (amount) => 
    new Intl.NumberFormat('en-US', { style: 'decimal', minimumFractionDigits: 0 }).format(amount ?? 0);

const DailyStockMovementModal = ({ isOpen, onClose, record, productMap }) => {
    const { companyId } = useAuth();
    const [movements, setMovements] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchMovementDetails = useCallback(async () => {
        if (!record || !record.date || !companyId) return;
        setLoading(true);
        try {
            const { data, error } = await supabase
                .from('stock_movements')
                .select('product_id, type, qty, notes, movement_date, user:user_id(full_name)')
                .eq('company_id', companyId)
                .gte('movement_date', record.date)
                .lt('movement_date', format(addDays(new Date(record.date), 1), 'yyyy-MM-dd'))
                .order('movement_date', { ascending: true });

            if (error) throw error;
            const productIdsInRecord = record.products.map(p => p.id);
            setMovements(data.filter(m => productIdsInRecord.includes(m.product_id) && m.type !== 'pengembalian'));
        } catch (e) {
            toast.error('Failed to load movement details.');
        } finally { setLoading(false); }
    }, [record, companyId]);

    useEffect(() => { if (isOpen && record) fetchMovementDetails(); }, [isOpen, record, fetchMovementDetails]);

    const getMovementDirection = (type) => {
        const increaseTypes = ['masuk_rekonsiliasi', 'masuk_dari_pusat', 'masuk_edit_pesanan', 'manual_adjustment_in'];
        return increaseTypes.includes(type) ? 'IN' : 'OUT';
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl p-8 rounded-[2.5rem] border-0 shadow-2xl bg-white/90 backdrop-blur-xl">
                <DialogHeader className="mb-6">
                    <DialogTitle className="text-2xl font-bold text-slate-900 flex items-center gap-3">
                        <div className="p-2 bg-orange-50 rounded-xl text-primary"><History className="h-5 w-5" /></div>
                        Stock Logs: {record?.date ? format(new Date(record.date), 'MMM d, yyyy') : 'Unknown Date'}
                    </DialogTitle>
                </DialogHeader>
                <div className="max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                    {loading ? (
                        <div className="flex justify-center items-center py-20"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>
                    ) : movements.length > 0 ? (
                        <div className="overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
                            <Table>
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow className="border-0 h-12">
                                        <TableHead className="pl-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">Time</TableHead>
                                        <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Product</TableHead>
                                        <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">Type</TableHead>
                                        <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Qty</TableHead>
                                        <TableHead className="pr-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">User</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {movements.map((m, i) => (
                                        <TableRow key={i} className="border-b border-slate-50 h-14 hover:bg-slate-50/50 transition-colors">
                                            <TableCell className="pl-6 text-xs font-medium text-slate-500">{format(new Date(m.movement_date), 'HH:mm')}</TableCell>
                                            <TableCell className="font-bold text-slate-900 text-sm">{productMap[m.product_id]?.name}</TableCell>
                                            <TableCell className="text-center">
                                                <Badge className={`border-0 px-2 py-0.5 text-[10px] font-bold uppercase tracking-tighter ${getMovementDirection(m.type) === 'IN' ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
                                                    {m.type.replace(/_/g, ' ')}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className={`text-right font-black ${getMovementDirection(m.type) === 'IN' ? 'text-emerald-600' : 'text-rose-600'}`}>
                                                {getMovementDirection(m.type) === 'OUT' ? '-' : '+'}{m.qty}
                                            </TableCell>
                                            <TableCell className="pr-6 text-xs font-bold text-slate-400 uppercase tracking-tighter">{m.user?.full_name?.split(' ')[0] || 'System'}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="text-center py-20 bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-100 text-slate-400 font-medium italic">No movement logs found for this date.</div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
};

const UpdateStockPage = () => {
    const { companyId, userProfile, session } = useAuth();
    const [products, setProducts] = useState([]);
    const [reconciliations, setReconciliations] = useState([]);
    const [categories, setCategories] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [subcategories, setSubcategories] = useState([]);
    const [isMovementModalOpen, setIsMovementModalOpen] = useState(false);
    const [selectedDailyRecord, setSelectedDailyRecord] = useState(null);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [selectedSubcategoryInput, setSelectedSubcategoryInput] = useState('all');
    const [dailyRecordStartDate, setDailyRecordStartDate] = useState(getStartOf30Days());
    const [dailyRecordEndDate, setDailyRecordEndDate] = useState(getTodayDate());
    const [selectedDailyCategory, setSelectedDailyCategory] = useState('all');
    const [selectedDailySubcategory, setSelectedDailySubcategory] = useState('all');
    const [selectedDailySupplier, setSelectedDailySupplier] = useState('all');
    const [dailyStockRecords, setDailyStockRecords] = useState([]);
    const [loadingDailyRecords, setLoadingDailyRecords] = useState(false);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [manualProductCounts, setManualProductCounts] = useState({}); 
    const [manualEmptyBottleCounts, setManualEmptyBottleCounts] = useState({}); 
    const [stockDifferences, setStockDifferences] = useState([]);
    
    const productMapForModal = useMemo(() => products.reduce((acc, p) => { acc[p.id] = { name: p.name }; return acc; }, {}), [products]);

    useEffect(() => { if (companyId) { fetchCategories(); fetchSuppliers(); fetchReconciliationsHistory(); } }, [companyId]);
    useEffect(() => { if (companyId) fetchProducts(); }, [companyId, selectedCategory, selectedSubcategoryInput]);
    useEffect(() => { if (companyId) fetchDailyStockRecords(); }, [companyId, dailyRecordStartDate, dailyRecordEndDate, selectedDailyCategory, selectedDailySubcategory, selectedDailySupplier]);

    useEffect(() => {
        if (products.length > 0) {
            setManualProductCounts(prev => products.reduce((acc, p) => { acc[p.id] = prev[p.id] ?? String(p.stock ?? 0); return acc; }, {}));
            setManualEmptyBottleCounts(prev => products.reduce((acc, p) => { if (p.is_returnable) acc[p.id] = prev[p.id] ?? String(p.empty_bottle_stock ?? 0); return acc; }, {}));
            setStockDifferences([]);
        }
    }, [products]);

    const fetchCategories = async () => {
        const { data, error } = await supabase.from('categories').select('id, name, subcategories(id, name)').eq('company_id', companyId).order('name', { ascending: true });
        if (error) toast.error('Failed to load categories.');
        else { setCategories(data || []); setSubcategories(data.flatMap(cat => cat.subcategories || [])); }
    };

    const fetchSuppliers = async () => {
        const { data } = await supabase.from('suppliers').select('id, name').eq('company_id', companyId).order('name', { ascending: true });
        setSuppliers(data || []);
    };

    const fetchProducts = async () => {
        setLoading(true);
        let q = supabase.from('products').select('*').eq('company_id', companyId).order('name', { ascending: true });
        if (selectedCategory !== 'all') q = q.eq('category_id', selectedCategory);
        if (selectedSubcategoryInput !== 'all') q = q.eq('subcategory_id', selectedSubcategoryInput);
        const { data, error } = await q;
        if (error) toast.error('Failed to load products.'); else setProducts(data || []);
        setLoading(false);
    };

    const fetchDailyStockRecords = useCallback(async () => {
        if (!companyId) return;
        setLoadingDailyRecords(true);
        try {
            let pq = supabase.from('products').select('id, name, purchase_price').eq('company_id', companyId);
            if (selectedDailyCategory !== 'all') pq = pq.eq('category_id', selectedDailyCategory);
            if (selectedDailySubcategory !== 'all') pq = pq.eq('subcategory_id', selectedDailySubcategory);
            if (selectedDailySupplier !== 'all') pq = pq.eq('supplier_id', selectedDailySupplier);
            const { data: fp } = await pq;
            if (!fp?.length) { setDailyStockRecords([]); return; }
            const pIds = fp.map(p => p.id);
            const pMap = fp.reduce((acc, p) => { acc[p.id] = { name: p.name, price: parseFloat(p.purchase_price) || 0 }; return acc; }, {});
            const { data: dr, error: de } = await supabase.from('daily_stock_records').select('*').eq('company_id', companyId).gte('record_date', dailyRecordStartDate).lte('record_date', dailyRecordEndDate).in('product_id', pIds).order('record_date', { ascending: false });
            if (de) throw de;
            const pivoted = dr.reduce((acc, r) => {
                if (!acc[r.record_date]) acc[r.record_date] = { date: r.record_date, products: [], totalCogsDaily: 0 };
                const qty = parseFloat(r.stock_qty) || 0;
                const val = qty * (pMap[r.product_id]?.price || 0);
                acc[r.record_date].products.push({ id: r.product_id, name: pMap[r.product_id]?.name, endStock: qty, inventoryValue: val });
                acc[r.record_date].totalCogsDaily += val;
                return acc;
            }, {});
            setDailyStockRecords(Object.values(pivoted).sort((a,b) => new Date(b.date) - new Date(a.date)));
        } catch (e) { toast.error('Failed to load daily stock history.'); } finally { setLoadingDailyRecords(false); }
    }, [companyId, dailyRecordStartDate, dailyRecordEndDate, selectedDailyCategory, selectedDailySubcategory, selectedDailySupplier]);

    const fetchReconciliationsHistory = async () => {
        const { data, error } = await supabase.from('stock_reconciliations').select('*, user:user_id(full_name)').eq('company_id', companyId).order('reconciliation_date', { ascending: false });
        if (error) toast.error('Failed to load adjustment history.'); else setReconciliations(data || []);
    };

    const handleReconcile = (e) => {
        e.preventDefault();
        const diffs = [];
        products.forEach(p => {
            const mQty = parseFloat(manualProductCounts[p.id]) || 0;
            const sQty = parseFloat(p.stock) || 0;
            if (mQty !== sQty) diffs.push({ product_id: p.id, name: p.name, system_stock: sQty, physical_count: mQty, difference: mQty - sQty, stock_type: 'product_stock' });
            if (p.is_returnable) {
                const meQty = parseFloat(manualEmptyBottleCounts[p.id]) || 0;
                const seQty = parseFloat(p.empty_bottle_stock) || 0;
                if (meQty !== seQty) diffs.push({ product_id: p.id, name: p.name, system_stock: seQty, physical_count: meQty, difference: meQty - seQty, stock_type: 'empty_bottle_stock' });
            }
        });
        setStockDifferences(diffs);
        if (!diffs.length) toast.success('Inventory matches system records!');
    };

    const handleAutomaticAdjustment = async () => {
        setIsSubmitting(true);
        try {
            const res = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/adjust-stock-reconciliation', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
                body: JSON.stringify({ reconciliationItems: stockDifferences, companyId, userId: userProfile.id }),
            });
            if (!res.ok) throw new Error('Adjustment failed');
            toast.success('Inventory synced successfully!');
            setStockDifferences([]); fetchProducts(); fetchReconciliationsHistory();
        } catch (e) { toast.error('Failed to sync inventory.'); } finally { setIsSubmitting(false); }
    };

    const handleManualProductCountChange = (id, val) => setManualProductCounts(prev => ({ ...prev, [id]: val }));
    const handleManualEmptyBottleCountChange = (id, val) => setManualEmptyBottleCounts(prev => ({ ...prev, [id]: val }));

    if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

    return (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
            <DailyStockMovementModal isOpen={isMovementModalOpen} onClose={() => setIsMovementModalOpen(false)} record={selectedDailyRecord} productMap={productMapForModal} />
            <div className="space-y-1">
                <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><Package className="h-8 w-8 text-primary" /> Inventory Reconciliation</h1>
                <p className="text-sm text-slate-400 font-medium">Audit physical stock levels and sync with system records.</p>
            </div>

            <form onSubmit={handleReconcile}>
                <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2.5rem] overflow-hidden">
                    <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
                        <CardTitle className="text-lg font-bold text-slate-900 flex items-center gap-3"><Search className="h-5 w-5 text-slate-400" /> Physical Audit Entry</CardTitle>
                    </CardHeader>
                    <CardContent className="p-8">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Category Filter</Label>
                                <Select value={selectedCategory} onValueChange={(v) => { setSelectedCategory(v); setSelectedSubcategoryInput('all'); }}><SelectTrigger className="h-12 bg-slate-50/50 border-slate-100 rounded-xl focus:bg-white transition-all"><SelectValue placeholder="All Categories" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All Categories</SelectItem>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Subcategory Filter</Label>
                                <Select value={selectedSubcategoryInput} onValueChange={setSelectedSubcategoryInput} disabled={selectedCategory === 'all'}><SelectTrigger className="h-12 bg-slate-50/50 border-slate-100 rounded-xl focus:bg-white transition-all"><SelectValue placeholder="All Subcategories" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All Subcategories</SelectItem>{subcategories.filter(s => selectedCategory === 'all' || categories.find(c => c.id === selectedCategory)?.subcategories?.some(sub => sub.id === s.id)).map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select>
                            </div>
                        </div>

                        <div className="overflow-x-auto rounded-3xl border border-slate-100">
                            <Table className="min-w-max">
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow className="border-0 h-14">
                                        <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Metric Type</TableHead>
                                        {products.map(p => <TableHead key={p.id} className="text-center font-bold text-slate-900 text-sm px-6">{p.name}</TableHead>)}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableRow className="h-16 border-b border-slate-50 hover:bg-slate-50/30 transition-colors">
                                        <TableCell className="pl-8 font-bold text-slate-500">System (Full)</TableCell>
                                        {products.map(p => <TableCell key={p.id} className="text-center font-bold text-slate-900">{p.stock}</TableCell>)}
                                    </TableRow>
                                    <TableRow className="h-16 border-b border-slate-50 bg-slate-50/20">
                                        <TableCell className="pl-8 font-bold text-primary">Physical (Full)</TableCell>
                                        {products.map(p => <TableCell key={p.id} className="px-4 text-center"><Input type="number" value={manualProductCounts[p.id] || ''} onChange={e => handleManualProductCountChange(p.id, e.target.value)} className="w-20 h-10 text-center mx-auto bg-white rounded-xl border-slate-200 font-bold focus:ring-primary/20" /></TableCell>)}
                                    </TableRow>
                                    <TableRow className="h-16 border-b border-slate-50 hover:bg-slate-50/30 transition-colors">
                                        <TableCell className="pl-8 font-bold text-slate-500">System (Empty)</TableCell>
                                        {products.map(p => <TableCell key={p.id} className="text-center font-medium text-slate-400">{p.is_returnable ? p.empty_bottle_stock : '-'}</TableCell>)}
                                    </TableRow>
                                    <TableRow className="h-16 border-b border-slate-50 bg-slate-50/20">
                                        <TableCell className="pl-8 font-bold text-primary">Physical (Empty)</TableCell>
                                        {products.map(p => <TableCell key={p.id} className="px-4 text-center">{p.is_returnable ? <Input type="number" value={manualEmptyBottleCounts[p.id] || ''} onChange={e => handleManualEmptyBottleCountChange(p.id, e.target.value)} className="w-20 h-10 text-center mx-auto bg-white rounded-xl border-slate-200 font-bold focus:ring-primary/20" /> : <span className="text-slate-200">-</span>}</TableCell>)}
                                    </TableRow>
                                    <AnimatePresence>
                                        {stockDifferences.length > 0 && (
                                            <motion.tr initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="h-16 bg-amber-50/50">
                                                <TableCell className="pl-8 font-bold text-amber-600">Discrepancies</TableCell>
                                                {products.map(p => {
                                                    const d = stockDifferences.find(diff => diff.product_id === p.id && diff.stock_type === 'product_stock')?.difference || 0;
                                                    return <TableCell key={p.id} className={`text-center font-black ${d > 0 ? 'text-emerald-600' : d < 0 ? 'text-rose-600' : 'text-slate-300'}`}>{d > 0 ? `+${d}` : d}</TableCell>;
                                                })}
                                            </motion.tr>
                                        )}
                                    </AnimatePresence>
                                </TableBody>
                            </Table>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4 mt-10">
                            <Button type="submit" disabled={isSubmitting} className="h-14 bg-primary text-white hover:bg-primary/90 font-bold rounded-2xl px-10 shadow-xl shadow-orange-100 transition-all active:scale-[0.98]"><Box className="h-5 w-5 mr-3" /> Compare Stock</Button>
                            {stockDifferences.length > 0 && (
                                <Button onClick={handleAutomaticAdjustment} disabled={isSubmitting} variant="ghost" className="h-14 bg-slate-900 text-white hover:bg-slate-800 font-bold rounded-2xl px-10 shadow-xl shadow-slate-200 transition-all active:scale-[0.98]"><Save className="h-5 w-5 mr-3" /> Sync Inventory</Button>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </form>
             
            <div className="mt-16">
                <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 text-slate-900"><TrendingDown className="h-7 w-7 text-primary" /> COGS & Inventory Valuation</h2>
                <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2.5rem] overflow-hidden">
                    <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
                        <CardTitle className="text-lg font-bold text-slate-900">Historical Snapshot</CardTitle>
                        <CardDescription className="text-sm font-medium text-slate-400 mt-1">Daily snapshot of total inventory value and stock levels recorded at midnight.</CardDescription>
                    </CardHeader>
                    <CardContent className="p-8">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
                            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">From Date</Label><Input type="date" value={dailyRecordStartDate} onChange={e => setDailyRecordStartDate(e.target.value)} className="h-12 bg-slate-50/50 border-slate-100 rounded-xl px-4" /></div>
                            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400">To Date</Label><Input type="date" value={dailyRecordEndDate} onChange={e => setDailyRecordEndDate(e.target.value)} className="h-12 bg-slate-50/50 border-slate-100 rounded-xl px-4" /></div>
                        </div>
                        <div className="flex flex-wrap gap-4 mb-8">
                            <div className="flex-1 min-w-[150px] space-y-2"><Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Category</Label><Select value={selectedDailyCategory} onValueChange={setSelectedDailyCategory}><SelectTrigger className="h-11 bg-slate-50/50 border-slate-100 rounded-xl"><SelectValue placeholder="All" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All</SelectItem>{categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
                            <div className="flex-1 min-w-[150px] space-y-2"><Label className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Supplier</Label><Select value={selectedDailySupplier} onValueChange={setSelectedDailySupplier}><SelectTrigger className="h-11 bg-slate-50/50 border-slate-100 rounded-xl"><SelectValue placeholder="All" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="all">All</SelectItem>{suppliers.map(s => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent></Select></div>
                        </div>

                        {loadingDailyRecords ? (
                            <div className="py-20 flex flex-col items-center gap-4"><Loader2 className="h-10 w-10 animate-spin text-primary" /><p className="text-slate-400 font-medium">Crunching data...</p></div>
                        ) : dailyStockRecords.length > 0 ? (
                            <div className="overflow-x-auto rounded-3xl border border-slate-100">
                                <Table>
                                    <TableHeader className="bg-slate-50/50">
                                        <TableRow className="border-0 h-14">
                                            <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                                            {dailyStockRecords[0].products.map(p => <TableHead key={p.id} className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 px-6">{p.name}</TableHead>)}
                                            <TableHead className="pr-8 text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Daily Value</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {dailyStockRecords.map(row => (
                                            <TableRow key={row.date} onClick={() => { setSelectedDailyRecord(row); setIsMovementModalOpen(true); }} className="h-20 cursor-pointer hover:bg-slate-50/50 transition-all border-b border-slate-50">
                                                <TableCell className="pl-8 font-bold text-slate-900">{format(new Date(row.date), 'MMM d, yyyy')}</TableCell>
                                                {row.products.map(p => (
                                                    <TableCell key={p.id} className="text-center">
                                                        <p className="font-bold text-slate-900 text-sm">{formatDecimal(p.endStock)}</p>
                                                        <p className="text-[10px] font-bold text-slate-400 mt-0.5 tracking-tighter">{formatCurrency(p.inventoryValue)}</p>
                                                    </TableCell>
                                                ))}
                                                <TableCell className="pr-8 text-right font-black text-emerald-600 text-base">{formatCurrency(row.totalCogsDaily)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        ) : (
                            <div className="py-20 text-center text-slate-300 font-medium italic border-2 border-dashed border-slate-100 rounded-3xl">No stock data found for selected period.</div>
                        )}
                    </CardContent>
                </Card>
            </div> 

            <div className="mt-16"> 
                <h2 className="text-2xl font-bold mb-6 flex items-center gap-3 text-slate-900"><History className="h-7 w-7 text-primary" /> Adjustment Logs</h2>
                <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2.5rem] overflow-hidden">
                    <CardHeader className="p-8 border-b border-slate-50 bg-slate-50/30">
                        <CardTitle className="text-lg font-bold text-slate-900">Audit History</CardTitle>
                    </CardHeader>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto max-h-[500px]">
                            <Table>
                                <TableHeader className="bg-slate-50/50 sticky top-0 z-10">
                                    <TableRow className="border-0 h-14">
                                        <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                                        <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Executor</TableHead>
                                        {products.map(p => <TableHead key={p.id} className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400 px-6">{p.name}</TableHead>)}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reconciliations.length > 0 ? (
                                        reconciliations.map(rec => (
                                            <TableRow key={rec.id} className="h-16 border-b border-slate-50 hover:bg-slate-50/30 transition-all">
                                                <TableCell className="pl-8 font-bold text-slate-900">{format(new Date(rec.reconciliation_date), 'MMM d, yyyy')}</TableCell>
                                                <TableCell className="font-bold text-slate-400 text-xs uppercase tracking-tighter">{rec.user?.full_name?.split(' ')[0] || 'N/A'}</TableCell>
                                                {products.map(p => {
                                                    const i = rec.items.find(item => item.product_id === p.id && item.stock_type === 'product_stock');
                                                    if (!i) return <TableCell key={p.id} className="text-center text-slate-200">-</TableCell>;
                                                    return <TableCell key={p.id} className="text-center">
                                                        <p className="font-bold text-slate-900 text-sm">{i.physical_count}</p>
                                                        {i.difference !== 0 && <p className={`text-[10px] font-bold mt-0.5 ${i.difference > 0 ? 'text-emerald-500' : 'text-rose-500'}`}>{i.difference > 0 ? `+${i.difference}` : i.difference}</p>}
                                                    </TableCell>;
                                                })}
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow><TableCell colSpan={products.length + 2} className="py-20 text-center text-slate-300 font-medium italic">No audit history found.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </motion.div>
    );
};

export default UpdateStockPage;