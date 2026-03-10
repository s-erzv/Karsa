import { useState, useEffect, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Loader2, DownloadCloud, CheckCircle2, Trash2, AlertTriangle, Plus, Pencil, Layers, PiggyBank } from 'lucide-react';
import { toast } from 'react-hot-toast';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

export const DEFAULT_FINANCIAL_ACCOUNTS = [ 
  {
    name: "Revenue",
    type: "income",
    subcategories: ["Online Sales", "Retail Sales", "Membership Fees", "Shipping Income", "Miscellaneous Income", "Sales Discounts", "Sales Returns", "Interest Income"]
  },
  {
    name: "Cost of Goods Sold",
    type: "expense",
    subcategories: ["COGS", "Marketplace Fees", "MDR Charges", "Customer Shipping Costs"]
  },
  {
    name: "Personnel Costs",
    type: "expense",
    subcategories: ["Base Salaries", "Transport Allowances", "Health Benefits", "Bonuses", "Overtime", "Insurance Premiums", "Recruitment Fees", "Uniforms & Gear", "Staff Training"]
  },
  {
    name: "Office Operations",
    type: "expense",
    subcategories: ["Business Travel", "Consumables", "Cloud Services", "Fuel & Parking", "Security & Cleaning", "Maintenance & Repairs", "R&D Costs"]
  },
  {
    name: "Marketing & Growth",
    type: "expense",
    subcategories: ["Promotions", "Entertainment", "Events & Sponsorships", "Digital Ads", "Subscriptions", "Print Materials", "Content Creation"]
  },
  {
    name: "Rent & Facilities",
    type: "expense",
    subcategories: ["Equipment Rental", "Facility Rent"]
  },
  {
    name: "Storage & Logistics",
    type: "expense",
    subcategories: ["Warehousing", "Packaging Materials"]
  },
  {
    name: "Utilities",
    type: "expense",
    subcategories: ["Electricity & Water", "ISP & Telecom"]
  },
  {
    name: "Miscellaneous Business",
    type: "expense",
    subcategories: ["Professional Fees", "Permits & Licenses", "Sharing Profit", "Bank Fees"]
  }
];

const FinancialCategorySettings = () => {
  const { companyId } = useAuth();
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [editingSub, setEditingSub] = useState(null);
  const [selectedParentId, setSelectedParentId] = useState('');
  const [catFormData, setCatFormData] = useState({ name: '', type: 'expense' });
  const [subFormData, setSubFormData] = useState({ name: '' });

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase.from('financial_categories').select(`*, financial_subcategories (*)`).eq('company_id', companyId).order('type', { ascending: false }).order('name', { ascending: true });
      if (error) throw error;
      setCategories(data || []);
    } catch (e) { toast.error('Failed to load chart of accounts.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (companyId) fetchCategories(); }, [companyId]);

  const isMissingDefaults = useMemo(() => {
    if (!categories?.length) return true;
    for (const defCat of DEFAULT_FINANCIAL_ACCOUNTS) {
      const existing = categories.find(c => c.name?.toLowerCase() === defCat.name.toLowerCase() && c.type === defCat.type);
      if (!existing) return true;
      for (const defSub of defCat.subcategories) {
        if (!existing.financial_subcategories?.find(s => s.name?.toLowerCase() === defSub.toLowerCase())) return true;
      }
    }
    return false;
  }, [categories]);

  const handleSubmitCat = async (e) => {
    e.preventDefault(); setIsSubmitting(true);
    try {
      if (editingCat) await supabase.from('financial_categories').update({ name: catFormData.name, type: catFormData.type }).eq('id', editingCat.id);
      else await supabase.from('financial_categories').insert({ company_id: companyId, name: catFormData.name, type: catFormData.type });
      toast.success("Classification saved."); setIsCatModalOpen(false); fetchCategories();
    } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleDeleteCat = async (id, name) => {
    if (!confirm(`Delete classification "${name}"? This may affect ledger consistency.`)) return;
    const { error } = await supabase.from('financial_categories').delete().eq('id', id);
    if (error) toast.error(error.message); else { toast.success("Removed."); fetchCategories(); }
  };

  const handleSubmitSub = async (e) => {
    e.preventDefault(); setIsSubmitting(true);
    try {
      if (editingSub) await supabase.from('financial_subcategories').update({ name: subFormData.name }).eq('id', editingSub.id);
      else await supabase.from('financial_subcategories').insert({ category_id: selectedParentId, name: subFormData.name });
      toast.success("Sub-account saved."); setIsSubModalOpen(false); fetchCategories();
    } catch (e) { toast.error(e.message); } finally { setIsSubmitting(false); }
  };

  const handleOpenSubModal = (catId, sub = null) => {
    setSelectedParentId(catId);
    if (sub) {
      setEditingSub(sub);
      setSubFormData({ name: sub.name });
    } else {
      setEditingSub(null);
      setSubFormData({ name: '' });
    }
    setIsSubModalOpen(true);
  };

  const handleDeleteSubcategory = async (id) => {
    if (!confirm('Remove this sub-account?')) return;
    try {
      await supabase.from('financial_subcategories').delete().eq('id', id);
      toast.success('Sub-account removed.');
      fetchCategories();
    } catch (e) {
      toast.error('Failed to remove sub-account.');
    }
  };

  const handleSync = async () => {
    setSyncing(true); const tid = toast.loading('Initializing standard ledger structure...');
    try {
      for (const defCat of DEFAULT_FINANCIAL_ACCOUNTS) {
        let cid;
        const { data: ex } = await supabase.from('financial_categories').select('id').eq('company_id', companyId).ilike('name', defCat.name).eq('type', defCat.type).maybeSingle();
        if (ex) cid = ex.id;
        else { const { data: nc } = await supabase.from('financial_categories').insert({ company_id: companyId, name: defCat.name, type: defCat.type }).select().single(); cid = nc.id; }
        if (cid) {
          const { data: es } = await supabase.from('financial_subcategories').select('name').eq('category_id', cid);
          const esNames = es?.map(s => s.name.toLowerCase()) || [];
          const toIns = defCat.subcategories.filter(n => !esNames.includes(n.toLowerCase())).map(n => ({ category_id: cid, name: n }));
          if (toIns.length) await supabase.from('financial_subcategories').insert(toIns);
        }
      }
      toast.success('Standard accounts synchronized!', { id: tid }); fetchCategories();
    } catch (e) { toast.error('Sync failed: ' + e.message, { id: tid }); } finally { setSyncing(false); }
  };

  if (loading) return <div className="py-24 flex justify-center"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-10 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="space-y-1">
          <h3 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3"><PiggyBank className="h-7 w-7 text-primary" /> Chart of Accounts</h3>
          <p className="text-sm font-medium text-slate-400">Classify every transaction into distinct financial buckets for accurate reporting.</p>
        </div>
        <div className="flex gap-3 flex-wrap w-full xl:w-auto">
          <Button onClick={() => { setEditingCat(null); setCatFormData({ name: '', type: 'expense' }); setIsCatModalOpen(true); }} variant="ghost" className="h-12 bg-white text-slate-600 font-bold px-6 rounded-xl border border-slate-100 hover:bg-slate-50 shadow-sm"><Plus className="w-4 h-4 mr-2" /> Custom Root</Button>
          {isMissingDefaults ? (
            <Button onClick={handleSync} disabled={syncing} className="h-12 bg-primary text-white font-black px-8 rounded-xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all">{syncing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <DownloadCloud className="w-4 h-4 mr-2" />} Initialize Standard Ledger</Button>
          ) : (
            <div className="h-12 flex items-center gap-2 bg-emerald-50 text-emerald-600 px-6 rounded-xl font-bold text-xs border border-emerald-100 shadow-sm"><CheckCircle2 className="w-4 h-4" /> Standard Structure Verified</div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {isMissingDefaults && categories.length > 0 && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Alert className="bg-amber-50 border-amber-100 rounded-3xl p-6 shadow-sm flex items-start gap-4">
              <AlertTriangle className="h-6 w-6 text-amber-500 shrink-0" />
              <div><AlertTitle className="text-amber-900 font-black mb-1">Standard Accounts Incomplete</AlertTitle><AlertDescription className="text-amber-700/80 font-medium text-sm leading-relaxed">Your ledger is missing some GAAP-standard classifications. We recommend running the initializer to ensure all automated reports function correctly.</AlertDescription></div>
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        {categories.map((c) => (
          <Card key={c.id} className={cn("border-0 shadow-xl shadow-slate-100 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden group border-l-[6px] transition-all hover:scale-[1.02]", c.type === 'income' ? "border-emerald-500" : "border-rose-500")}>
            <Accordion type="single" collapsible>
              <AccordionItem value={c.id} className="border-0">
                <div className="p-8">
                  <div className="flex justify-between items-start mb-6">
                    <div className="space-y-1">
                      <p className="font-black text-slate-900 text-lg leading-tight tracking-tight">{c.name}</p>
                      <Badge className={cn("border-0 px-2 py-0.5 text-[8px] font-black uppercase tracking-widest shadow-sm", c.type === 'income' ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600")}>{c.type}</Badge>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" onClick={() => { setEditingCat(c); setCatFormData({ name: c.name, type: c.type }); setIsCatModalOpen(true); }} className="h-9 w-9 text-slate-300 hover:text-primary rounded-xl"><Pencil className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon" onClick={() => handleDeleteCat(c.id, c.name)} className="h-9 w-9 text-slate-300 hover:text-rose-500 rounded-xl"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{c.financial_subcategories?.length || 0} Sub-accounts</p>
                    <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenSubModal(c.id)} className="h-8 bg-slate-50 text-slate-600 font-bold text-[10px] rounded-lg hover:bg-slate-100"><Plus className="w-3 h-3 mr-1.5" /> Define Sub</Button>
                        <AccordionTrigger className="p-0 h-8 w-8 rounded-lg bg-slate-50 hover:bg-slate-100 transition-all hover:no-underline" />
                    </div>
                  </div>
                </div>
                <AccordionContent className="px-8 pb-8 pt-0">
                  <div className="space-y-2 pt-4 border-t border-slate-50">
                    {c.financial_subcategories?.map(s => (
                      <div key={s.id} className="flex justify-between items-center p-3 bg-slate-50/50 rounded-xl group/sub hover:bg-white hover:shadow-md transition-all">
                        <span className="text-xs font-bold text-slate-600 tracking-tight">{s.name}</span>
                        <div className="flex gap-1 opacity-0 group-hover/sub:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" onClick={() => handleOpenSubModal(c.id, s)} className="h-7 w-7 text-slate-300 hover:text-primary rounded-lg"><Pencil className="h-3 w-3" /></Button>
                          <Button variant="ghost" size="icon" onClick={() => handleDeleteSubcategory(s.id)} className="h-7 w-7 text-slate-300 hover:text-rose-500 rounded-lg"><Trash2 className="h-3 w-3" /></Button>
                        </div>
                      </div>
                    ))}
                    {!c.financial_subcategories?.length && <p className="text-[10px] text-slate-300 font-medium italic text-center py-4">No sub-accounts defined.</p>}
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </Card>
        ))}
      </div>

      <Dialog open={isCatModalOpen} onOpenChange={setIsCatModalOpen}>
        <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
          <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><PiggyBank className="h-7 w-7 text-primary" /> Root Account</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmitCat} className="space-y-8">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Account Name</Label><Input value={catFormData.name} onChange={e => setCatFormData({ ...catFormData, name: e.target.value })} placeholder="e.g. Operating Expenses" required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" /></div>
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Ledger Position</Label><Select value={catFormData.type} onValueChange={v => setCatFormData({ ...catFormData, type: v })}><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue /></SelectTrigger><SelectContent className="rounded-xl"><SelectItem value="income" className="font-bold text-emerald-600">Income / Asset</SelectItem><SelectItem value="expense" className="font-bold text-rose-600">Expense / Liability</SelectItem></SelectContent></Select></div>
            <Button type="submit" disabled={isSubmitting} className="w-full h-14 bg-primary text-white font-black rounded-2xl shadow-lg">{isSubmitting ? <Loader2 className="animate-spin h-5 w-5" /> : 'Register Root'}</Button>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isSubModalOpen} onOpenChange={setIsSubModalOpen}>
        <DialogContent className="max-w-md p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl">
          <DialogHeader className="mb-6"><DialogTitle className="text-2xl font-black text-slate-900 flex items-center gap-3"><Layers className="h-7 w-7 text-primary" /> Sub-Account</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmitSub} className="space-y-8">
            <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Detail Identifier</Label><Input value={subFormData.name} onChange={e => setSubFormData({ name: e.target.value })} placeholder="e.g. Office Supplies" required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold" /></div>
            <Button type="submit" disabled={isSubmitting} className="w-full h-14 bg-primary text-white font-black rounded-2xl shadow-lg">{isSubmitting ? <Loader2 className="animate-spin h-5 w-5" /> : 'Register Sub'}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default FinancialCategorySettings;