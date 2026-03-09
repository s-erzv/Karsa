import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { Loader2, PlusCircle, Pencil, Trash2, Tags, Package, ShoppingBag, Search, ChevronLeft, ChevronRight, GripVertical, List, ImageIcon, Filter, CheckCircle2 } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import CategoryModal from './CategoryModal';
import SupplierModal from './SupplierModal';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { motion, AnimatePresence } from 'framer-motion';
import { Badge } from '@/components/ui/badge';

const ProductSettings = () => {
  const { userProfile, loading: authLoading, companyId } = useAuth(); 
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isSupplierModalOpen, setIsSupplierModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('__all__'); 
  const [selectedSubcategory, setSelectedSubcategory] = useState('__all__'); 
  const [selectedSupplier, setSelectedSupplier] = useState('__all__'); 
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10); 
  const isShowAll = itemsPerPage === 9999;
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);

  const fetchFilters = async (cid) => {
    if (!cid) return;
    try {
        const { data: c } = await supabase.from('categories').select(`id, name, subcategories(id, name)`).eq('company_id', cid).order('name');
        setCategories(c || []);
        setSubcategories(c?.flatMap(cat => cat.subcategories.map(s => ({ ...s, category_id: cat.id }))) || []);
        const { data: s } = await supabase.from('suppliers').select('id, name').eq('company_id', cid).order('name');
        setSuppliers(s || []);
    } catch (e) { toast.error('Failed to load filters.'); }
  };

  const fetchData = async (cid, s, cat, sub, sup) => {
    setLoading(true);
    let q = supabase.from('products').select(`*, category:category_id(id, name), subcategory:subcategory_id(id, name), supplier:supplier_id(id, name)`).eq('company_id', cid);
    if (s) q = q.ilike('name', `%${s}%`);
    if (cat && cat !== '__all__') q = q.eq('category_id', cat);
    if (sub && sub !== '__all__') q = q.eq('subcategory_id', sub);
    if (sup && sup !== '__all__') q = q.eq('supplier_id', sup);
    const { data, error } = await q.order('sort_order', { ascending: true });
    if (error) toast.error('Failed to load product catalog.'); else setProducts(data || []);
    setLoading(false);
  };
  
  useEffect(() => { if (!authLoading && companyId) fetchFilters(companyId); }, [authLoading, companyId]);
  useEffect(() => { if (companyId) { const t = setTimeout(() => fetchData(companyId, searchTerm, selectedCategory, selectedSubcategory, selectedSupplier), 300); return () => clearTimeout(t); } }, [companyId, searchTerm, selectedCategory, selectedSubcategory, selectedSupplier]);
  
  const paginated = useMemo(() => products.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage), [products, currentPage, itemsPerPage]);
  const totalPages = Math.ceil(products.length / itemsPerPage);

  const handleDelete = async (id) => {
    if (!confirm('Permanently delete this product? All historical links will remain but the item will be removed from future transactions.')) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      toast.success('Product removed.'); fetchData(companyId, searchTerm, selectedCategory, selectedSubcategory, selectedSupplier);
    } catch (e) { toast.error('Delete failed: ' + e.message); } finally { setLoading(false); }
  };
  
  const handleDragEnd = async (res) => {
    if (!res.destination) return;
    const items = Array.from(products);
    const sIdx = (currentPage - 1) * itemsPerPage + res.source.index;
    const eIdx = (currentPage - 1) * itemsPerPage + res.destination.index;
    const [moved] = items.splice(sIdx, 1); items.splice(eIdx, 0, moved);
    setProducts(items);
    try {
      const { error } = await supabase.from('products').upsert(items.map((p, i) => ({ id: p.id, sort_order: i + 1, company_id: companyId, name: p.name })), { onConflict: 'id' });
      if (error) throw error;
      toast.success('Order synchronized!');
    } catch (e) { toast.error('Sort failed.'); fetchData(companyId, searchTerm, selectedCategory, selectedSubcategory, selectedSupplier); }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-0 space-y-10 font-sans">
      <Card className="border-0 shadow-2xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
        <CardHeader className="p-10 border-b border-slate-50 bg-slate-50/30 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-8">
          <div className="space-y-1">
              <CardTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3"><Package className="h-8 w-8 text-primary" /> Global Catalog</CardTitle>
              <CardDescription className="text-sm font-medium text-slate-400">Manage your organization's product hierarchy and inventory defaults.</CardDescription>
          </div>
          <div className="flex gap-3 flex-wrap w-full xl:w-auto">
              <Button variant="ghost" className="h-12 bg-white text-slate-600 font-bold px-6 rounded-xl border border-slate-100 hover:bg-slate-50 shadow-sm" onClick={() => setIsCategoryModalOpen(true)}><Tags className="h-4 w-4 mr-2 text-primary" /> Classes</Button>
              <Button variant="ghost" className="h-12 bg-white text-slate-600 font-bold px-6 rounded-xl border border-slate-100 hover:bg-slate-50 shadow-sm" onClick={() => setIsSupplierModalOpen(true)}><ShoppingBag className="h-4 w-4 mr-2 text-primary" /> Suppliers</Button>
              <Button className="h-12 bg-primary text-white font-bold rounded-xl px-8 shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all" onClick={() => navigate('/products/add')}><PlusCircle className="h-4 w-4 mr-2" /> Add Product</Button>
          </div>
        </CardHeader>
        <CardContent className="p-10 space-y-8">
          <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 p-6 bg-slate-50/50 rounded-[2rem] border border-slate-100">
              <div className="xl:col-span-2 relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-300" />
                  <Input placeholder="Search catalog..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-12 h-12 bg-white border-slate-100 rounded-2xl font-medium focus:ring-primary/20 shadow-sm" />
              </div>
              <div className="grid grid-cols-2 md:flex gap-3">
                  <Select value={selectedCategory} onValueChange={v => { setSelectedCategory(v); setSelectedSubcategory('__all__'); }}><SelectTrigger className="h-12 bg-white border-slate-100 rounded-xl font-bold text-slate-900"><SelectValue placeholder="Class" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="__all__" className="font-bold">All Classes</SelectItem>{categories.map(c => <SelectItem key={c.id} value={c.id} className="rounded-lg">{c.name}</SelectItem>)}</SelectContent></Select>
                  <Select value={selectedSupplier} onValueChange={setSelectedSupplier}><SelectTrigger className="h-12 bg-white border-slate-100 rounded-xl font-bold text-slate-900"><SelectValue placeholder="Supplier" /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="__all__" className="font-bold">All Suppliers</SelectItem>{suppliers.map(s => <SelectItem key={s.id} value={s.id} className="rounded-lg">{s.name}</SelectItem>)}</SelectContent></Select>
                  <Button variant="ghost" onClick={() => { setSearchTerm(''); setSelectedCategory('__all__'); setSelectedSubcategory('__all__'); setSelectedSupplier('__all__'); }} className="h-12 w-12 text-slate-300 hover:text-rose-500 rounded-xl hover:bg-rose-50 transition-all"><Trash2 className="h-5 w-5" /></Button>
              </div>
          </div>

          <div className="flex justify-between items-center px-4">
             <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Inventory View: <span className="text-slate-900">{products.length} Items</span></div>
             <Button variant="ghost" size="sm" onClick={() => setItemsPerPage(isShowAll ? 10 : 9999)} className={cn("h-10 px-5 rounded-xl font-bold text-xs uppercase transition-all shadow-sm", isShowAll ? "bg-primary text-white hover:bg-primary/90 shadow-orange-100" : "bg-slate-50 text-slate-600 border border-slate-100 hover:bg-slate-100")}><List className="h-4 w-4 mr-2" /> {isShowAll ? "Finish Sorting" : "Sort Manifest (View All)"}</Button>
          </div>

          <div className="overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-sm">
              <DragDropContext onDragEnd={handleDragEnd}>
                  <Table>
                      <TableHeader className="bg-slate-50/50 h-14">
                          <TableRow className="border-0">
                              <TableHead className="w-[60px]"></TableHead>
                              <TableHead className="w-[100px] text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">Media</TableHead>
                              <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Identity</TableHead>
                              <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Class & Origin</TableHead>
                              <TableHead className="text-center text-[10px] font-bold uppercase tracking-widest text-slate-400">Units</TableHead>
                              <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-slate-400">Purchase</TableHead>
                              <TableHead className="w-[120px] text-right pr-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Manage</TableHead>
                          </TableRow>
                      </TableHeader>
                      <Droppable droppableId="products">
                          {(provided) => (
                              <TableBody {...provided.droppableProps} ref={provided.innerRef}>
                                  {paginated.map((p, i) => (
                                      <Draggable key={p.id} draggableId={p.id} index={i} isDragDisabled={!isShowAll}>
                                          {(prov, snap) => (
                                              <TableRow ref={prov.innerRef} {...prov.draggableProps} className={cn("h-24 border-b border-slate-50 last:border-0 transition-all", snap.isDragging ? "bg-orange-50/50 shadow-2xl scale-[1.01] z-50 rounded-2xl" : "hover:bg-slate-50/30")}>
                                                  <TableCell {...prov.dragHandleProps} className="pl-6 text-slate-200 group-hover:text-slate-400 transition-colors"><GripVertical className="h-5 w-5" /></TableCell>
                                                  <TableCell className="text-center"><div className="w-14 h-14 rounded-2xl border border-slate-100 bg-slate-50 overflow-hidden flex items-center justify-center mx-auto shadow-sm">{p.image_url ? <img src={p.image_url} className="w-full h-full object-cover" /> : <ImageIcon className="h-6 w-6 text-slate-200" />}</div></TableCell>
                                                  <TableCell><div className="space-y-1"><p onClick={() => navigate(`/products/${p.id}`)} className="font-black text-slate-900 text-base tracking-tight cursor-pointer hover:text-primary transition-all line-clamp-1">{p.name}</p><Badge className="bg-slate-100 text-slate-400 text-[9px] font-black uppercase border-0">{p.sku || 'No SKU'}</Badge></div></TableCell>
                                                  <TableCell><div className="space-y-1"><p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">{p.category?.name || 'No Class'}</p><p className="text-[10px] font-medium text-slate-300 italic">{p.supplier?.name || 'No Supplier'}</p></div></TableCell>
                                                  <TableCell className="text-center"><Badge className={cn("border-0 px-3 py-1 font-black text-xs", p.stock <= 5 ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-emerald-600 shadow-sm")}>{p.stock} units</Badge></TableCell>
                                                  <TableCell className="text-right font-black text-slate-900 text-sm">{p.purchase_price ? `Rp${parseFloat(p.purchase_price).toLocaleString('en-US')}` : 'N/A'}</TableCell>
                                                  <TableCell className="pr-8 text-right"><div className="flex justify-end gap-2"><Button variant="ghost" size="icon" className="h-10 w-10 text-slate-400 hover:text-primary hover:bg-orange-50 rounded-xl transition-all" onClick={() => navigate(`/products/edit/${p.id}`)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="icon" className="h-10 w-10 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4" /></Button></div></TableCell>
                                              </TableRow>
                                          )}
                                      </Draggable>
                                  ))}
                                  {provided.placeholder}
                              </TableBody>
                          )}
                      </Droppable>
                  </Table>
              </DragDropContext>
          </div>
          
          {!isShowAll && (
            <div className="flex flex-col sm:flex-row justify-between items-center gap-6 px-4">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Entry {Math.min(products.length, (currentPage - 1) * itemsPerPage + 1)} - {Math.min(products.length, currentPage * itemsPerPage)} of {products.length}</p>
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-100 shadow-sm hover:bg-white" onClick={() => setCurrentPage(p => Math.max(p - 1, 1))} disabled={currentPage === 1}><ChevronLeft className="h-4 w-4 text-slate-600" /></Button>
                <div className="text-sm font-black text-slate-900 px-4 h-10 flex items-center bg-white border border-slate-100 rounded-xl shadow-inner">{currentPage} / {totalPages}</div>
                <Button variant="ghost" size="sm" className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-100 shadow-sm hover:bg-white" onClick={() => setCurrentPage(p => Math.min(p + 1, totalPages))} disabled={currentPage === totalPages}><ChevronRight className="h-4 w-4 text-slate-600" /></Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <CategoryModal open={isCategoryModalOpen} onOpenChange={setIsCategoryModalOpen} onCategoriesUpdated={() => fetchFilters(companyId)} />
      <SupplierModal open={isSupplierModalOpen} onOpenChange={setIsSupplierModalOpen} onSuppliersUpdated={() => fetchFilters(companyId)} />
    </motion.div>
  );
};

export default ProductSettings;