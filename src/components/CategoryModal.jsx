import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { Loader2, Trash2, Tags, Layers, Plus } from 'lucide-react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

const CategoryModal = ({ open, onOpenChange, onCategoriesUpdated }) => {
  const { companyId } = useAuth();
  const [categories, setCategories] = useState([]);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newSubCategoryName, setNewSubCategoryName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [loading, setLoading] = useState(false);
  
  const fetchCategories = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from('categories').select('*, subcategories(*)').eq('company_id', companyId).order('name');
    if (error) toast.error('Failed to load categories.'); else setCategories(data || []);
    setLoading(false);
  }, [companyId]); 

  useEffect(() => { if (open) fetchCategories(); }, [open, fetchCategories]); 

  const handleAddCategory = async () => {
    if (!newCategoryName.trim()) return toast.error('Name is required.');
    setLoading(true);
    const { error } = await supabase.from('categories').insert({ name: newCategoryName, company_id: companyId });
    if (error) toast.error('Failed to add category.');
    else { toast.success('Category added!'); setNewCategoryName(''); fetchCategories(); onCategoriesUpdated(); }
    setLoading(false);
  };

  const handleDeleteCategory = async (id) => {
    if (!confirm('Delete this category? Ensure no sub-categories or products are linked.')) return;
    setLoading(true);
    const { error } = await supabase.from('categories').delete().eq('id', id);
    if (error) toast.error('Delete failed. Dependencies might exist.');
    else { toast.success('Category removed.'); setSelectedCategory(null); fetchCategories(); onCategoriesUpdated(); }
    setLoading(false);
  };

  const handleAddSub = async () => {
    if (!newSubCategoryName.trim() || !selectedCategory) return;
    setLoading(true);
    const { error } = await supabase.from('subcategories').insert({ name: newSubCategoryName, category_id: selectedCategory.id });
    if (error) toast.error('Failed to add sub-category.');
    else { toast.success('Sub-category added!'); setNewSubCategoryName(''); fetchCategories(); onCategoriesUpdated(); }
    setLoading(false);
  };

  const handleDeleteSub = async (id) => {
    if (!confirm('Delete this sub-category?')) return;
    setLoading(true);
    const { error } = await supabase.from('subcategories').delete().eq('id', id);
    if (error) toast.error('Delete failed.');
    else { toast.success('Sub-category removed.'); fetchCategories(); onCategoriesUpdated(); }
    setLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={v => { onOpenChange(v); if (!v) setSelectedCategory(null); }}>
      <DialogContent className="max-w-4xl p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl max-h-[90vh] overflow-y-auto custom-scrollbar">
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-slate-900 text-white rounded-2xl"><Layers className="h-6 w-6" /></div> Taxonomy Manager</DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Structure your catalog with deep hierarchy and distinct classes.</DialogDescription>
        </DialogHeader>
        
        <div className="space-y-10">
          <div className="bg-slate-50 p-8 rounded-[2.5rem] border border-slate-100 space-y-6">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">New Root Class</Label><div className="flex gap-3"><Input value={newCategoryName} onChange={e => setNewCategoryName(e.target.value)} className="h-14 bg-white border-slate-100 rounded-2xl font-bold px-6 shadow-sm" placeholder="e.g. Beverages, Apparel, Electronics..." /><Button onClick={handleAddCategory} disabled={loading} className="h-14 bg-primary text-white font-black px-8 rounded-2xl shadow-xl shadow-orange-100"><Plus className="h-5 w-5 mr-2" /> Create</Button></div></div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
            <div className="space-y-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Tags className="h-4 w-4" /> Root Categories</p>
                <div className="overflow-hidden rounded-[2rem] border border-slate-100 shadow-sm">
                    <Table>
                        <TableHeader className="bg-slate-50/50"><TableRow className="border-0 h-12"><TableHead className="pl-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">Class Name</TableHead><TableHead className="text-right pr-6 text-[10px] font-bold uppercase tracking-widest text-slate-400">Manage</TableHead></TableRow></TableHeader>
                        <TableBody>
                            {categories.map(c => (
                                <TableRow key={c.id} onClick={() => setSelectedCategory(c)} className={cn("h-16 border-b border-slate-50 last:border-0 cursor-pointer transition-all", selectedCategory?.id === c.id ? "bg-orange-50/50" : "hover:bg-slate-50/30")}>
                                    <TableCell className="pl-6 font-bold text-slate-900 text-sm">{c.name}<span className="ml-2 text-[10px] font-medium text-slate-300">({c.subcategories.length} subs)</span></TableCell>
                                    <TableCell className="text-right pr-6"><Button variant="ghost" size="icon" onClick={e => { e.stopPropagation(); handleDeleteCategory(c.id); }} className="h-9 w-9 text-slate-300 hover:text-rose-500 rounded-xl"><Trash2 className="h-4 w-4" /></Button></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <div className="space-y-6">
                <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Layers className="h-4 w-4" /> Sub-Hierarchy</p>
                {!selectedCategory ? (
                    <div className="h-[300px] flex flex-col items-center justify-center bg-slate-50 border-2 border-dashed border-slate-100 rounded-[2.5rem] text-center p-8"><Layers className="h-12 w-12 text-slate-200 mb-4" /><p className="text-sm font-bold text-slate-300">Select a root class to manage its sub-hierarchy.</p></div>
                ) : (
                    <div className="space-y-6 animate-in fade-in slide-in-from-right-4">
                        <div className="p-6 bg-slate-900 text-white rounded-[2rem] space-y-4">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 italic">Editing Hierarchy for: <span className="text-white not-italic">{selectedCategory.name}</span></p>
                            <div className="flex gap-2"><Input value={newSubCategoryName} onChange={e => setNewSubCategoryName(e.target.value)} className="h-11 bg-white/5 border-0 text-white placeholder:text-slate-600 rounded-xl" placeholder="Add sub-class..." /><Button onClick={handleAddSub} disabled={loading} className="h-11 bg-primary text-white font-bold rounded-xl px-4 shadow-lg"><Plus className="h-4 w-4" /></Button></div>
                        </div>
                        <div className="overflow-hidden rounded-[2rem] border border-slate-100 bg-white shadow-sm">
                            <Table>
                                <TableBody>
                                    {!selectedCategory.subcategories.length ? (
                                        <TableRow><TableCell className="py-12 text-center text-slate-300 font-medium italic">No sub-classes defined.</TableCell></TableRow>
                                    ) : selectedCategory.subcategories.map(s => (
                                        <TableRow key={s.id} className="h-14 border-b border-slate-50 last:border-0"><TableCell className="pl-6 font-medium text-slate-600 text-sm">{s.name}</TableCell><TableCell className="text-right pr-6"><Button variant="ghost" size="icon" onClick={() => handleDeleteSub(s.id)} className="h-8 w-8 text-slate-200 hover:text-rose-500 rounded-lg"><Trash2 className="h-3.5 w-3.5" /></Button></TableCell></TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}
            </div>
          </div>
        </div>
        <DialogFooter className="mt-10 pt-6 border-t border-slate-50">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-12 px-8 font-bold text-slate-400 hover:text-slate-900 rounded-xl">Dismiss</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CategoryModal;