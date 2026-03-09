import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'react-hot-toast';
import { Loader2, Save, MessageSquare, Info, Smartphone, AlertCircle, Sparkles, Hash } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

const WhatsappTemplateSettingsModal = ({ isOpen, onOpenChange }) => {
  const { companyId } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('order_confirmation');
  
  const defaultTexts = {
    order_confirmation: `Hi {{customerName}},

Confirming your order scheduled for {{orderDate}}.
Details:
{{productsListWithPrice}}

Total: {{totalHarga}}

Please review your order. Thank you!

Best regards,
{{companyName}}`,

    payment_reminder: `Hi {{customerName}},

Please find the invoice for your order on {{orderDate}}:

Invoice No. {{invoiceNo}}
Total: {{totalHarga}}
Balance Due: *{{sisaTagihan}}*

Items:
{{productsListWithPrice}}

You can download your invoice here:
{{invoiceLink}}

Please settle via: 
*{{paymentMethod}}*

Best regards,
{{companyName}}`,

    payment_reminder_finance: `Hi {{customerName}},

Quick reminder for invoice {{invoiceNo}} with an outstanding balance of {{sisaTagihan}}.

Payment account:
{{paymentMethod}}

Thank you.`,

    nearby_info: `Hi {{customerName}},

Our delivery team is currently in your area! 🚚

If you need any restocks or additional items, we can deliver them immediately with no extra shipping fee.

Reply to this message if you're interested. Thanks!

Best regards,
{{companyName}}`,

    reminder_message: `Hi {{customerName}},

We hope you're having a great day!

Just a friendly check-in—if your supplies are running low, we're ready to help with your next restock.

Thank you for choosing {{companyName}}!`,

    procurement_order: `Final Order Request (#{{orderNo}})

Procurement Summary:
Date: {{orderDate}}

Manifest:
{{itemsListWithPrice}}

Grand Total: {{totalHarga}}

Thank you.`
  };

  const [templates, setTemplates] = useState({ ...defaultTexts });

  const categories = [
    { id: 'order_confirmation', label: 'Confirmation', desc: 'Used for order/draft verification.', vars: '{{customerName}}, {{orderDate}}, {{productsListWithPrice}}, {{totalHarga}}, {{companyName}}' },
    { id: 'payment_reminder', label: 'Invoice', desc: 'Send comprehensive invoice details.', vars: '{{customerName}}, {{orderDate}}, {{invoiceNo}}, {{totalHarga}}, {{sisaTagihan}}, {{productsListWithPrice}}, {{invoiceLink}}, {{paymentMethod}}, {{companyName}}' },
    { id: 'payment_reminder_finance', label: 'Billing', desc: 'Quick treasury payment reminder.', vars: '{{customerName}}, {{invoiceNo}}, {{sisaTagihan}}, {{paymentMethod}}' },
    { id: 'nearby_info', label: 'Proximity', desc: 'Alert nearby customers of courier presence.', vars: '{{customerName}}, {{companyName}}' },
    { id: 'reminder_message', label: 'Retention', desc: 'CRM repeat order reminder.', vars: '{{customerName}}, {{companyName}}' },
    { id: 'procurement_order', label: 'Logistics', desc: 'Procurement order to central hub.', vars: '{{orderNo}}, {{orderDate}}, {{itemsListWithPrice}}, {{totalHarga}}, {{companyName}}' }
  ];

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase.from('whatsapp_templates').select('template_name, template_text').eq('company_id', companyId);
    if (data?.length) {
      const map = { ...defaultTexts };
      data.forEach(t => { if (t.template_text) map[t.template_name] = t.template_text; });
      setTemplates(map);
    }
    setLoading(false);
  };

  useEffect(() => { if (isOpen && companyId) fetchAll(); }, [isOpen, companyId]);

  const handleSave = async (cat) => {
    setSaving(true);
    try {
      const { error } = await supabase.from('whatsapp_templates').upsert({ company_id: companyId, template_name: cat, template_text: templates[cat] }, { onConflict: 'company_id, template_name' });
      if (error) throw error;
      toast.success('Template synchronized.');
    } catch (e) { toast.error('Sync failed.'); } finally { setSaving(false); }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-10 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl max-h-[95vh] flex flex-col overflow-hidden">
        <DialogHeader className="mb-8">
          <DialogTitle className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-4"><div className="p-3 bg-emerald-500 text-white rounded-2xl shadow-lg shadow-emerald-100"><MessageSquare className="h-6 w-6" /></div> Automation Architect</DialogTitle>
          <DialogDescription className="text-sm font-medium text-slate-400 mt-2">Design your automated WhatsApp payloads for every touchpoint.</DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex flex-col justify-center items-center py-24 gap-4"><Loader2 className="h-12 w-12 animate-spin text-primary" /><p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">Retrieving manifest...</p></div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full flex-1 flex flex-col overflow-hidden">
            <TabsList className="bg-slate-100/50 p-1 rounded-2xl h-14 w-full grid grid-cols-3 lg:grid-cols-6 mb-8">
              {categories.map(cat => (
                <TabsTrigger key={cat.id} value={cat.id} className="rounded-xl font-black text-[9px] uppercase tracking-tighter transition-all data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm">
                  {cat.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <ScrollArea className="flex-1 pr-4 custom-scrollbar">
              {categories.map(cat => (
                <TabsContent key={cat.id} value={cat.id} className="mt-0 space-y-8 pb-10">
                  <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] relative overflow-hidden shadow-xl">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-16 -mt-16"></div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-4 flex items-center gap-2"><Sparkles className="h-3 w-3" /> Logic Context</p>
                    <p className="text-sm font-medium text-slate-300 leading-relaxed mb-6">{cat.desc}</p>
                    <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-500 mb-3">Available Injection Tokens</p>
                    <div className="flex flex-wrap gap-2">
                      {cat.vars.split(', ').map(v => (
                        <code key={v} className="text-[10px] bg-white/5 text-emerald-400 px-3 py-1 rounded-lg font-black border border-white/5 shadow-inner">
                          {v}
                        </code>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center px-4">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-2"><Smartphone className="h-3 w-3" /> Message Payload</p>
                        <Hash className="h-4 w-4 text-slate-100" />
                    </div>
                    <Textarea 
                      value={templates[cat.id]} 
                      onChange={(e) => setTemplates({ ...templates, [cat.id]: e.target.value })}
                      placeholder="Compose your automation logic..."
                      className="min-h-[350px] font-mono text-sm leading-relaxed p-8 bg-slate-50 border-slate-100 rounded-[2.5rem] focus:bg-white focus:ring-primary/10 transition-all shadow-inner custom-scrollbar"
                    />
                  </div>

                  <Button onClick={() => handleSave(cat.id)} disabled={saving} className="w-full h-16 bg-primary text-white font-black text-lg rounded-3xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">
                    {saving ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Save className="mr-2 h-6 w-6" />}
                    Deploy {cat.label} Configuration
                  </Button>
                </TabsContent>
              ))}
            </ScrollArea>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default WhatsappTemplateSettingsModal;