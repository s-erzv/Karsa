import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { toast } from 'react-hot-toast';
import { Loader2, ShieldAlert, Search, MapPin, UserPlus, Check, ChevronsUpDown, UserCheck, Phone, Navigation } from 'lucide-react';
import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from '@react-google-maps/api';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import AddDropshipperModal from './AddDropshipperModal';
import { motion, AnimatePresence } from 'framer-motion';

const LIBRARIES = ['places'];
const DEFAULT_CENTER = { lat: -6.200000, lng: 106.816666 };

const LocationPicker = ({ onLocationSelect, initialLocation }) => {
    const [map, setMap] = useState(null);
    const [markerPos, setMarkerPos] = useState(initialLocation || DEFAULT_CENTER);
    const autocompleteRef = useRef(null);

    const handlePlaceChanged = () => {
        const place = autocompleteRef.current.getPlace();
        if (place.geometry?.location) {
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            const pos = { lat, lng };
            setMarkerPos(pos); map.panTo(pos); map.setZoom(17);
            onLocationSelect({ address: place.formatted_address, latitude: lat, longitude: lng });
        }
    };

    return (
        <div className="space-y-4">
            <Autocomplete onLoad={ref => autocompleteRef.current = ref} onPlaceChanged={handlePlaceChanged}>
                <div className="relative group">
                    <Navigation className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300 group-focus-within:text-primary transition-colors" />
                    <Input placeholder="Locate address on map..." className="pl-12 h-12 bg-white border-slate-100 rounded-2xl font-bold shadow-sm focus:ring-primary/10 transition-all" />
                </div>
            </Autocomplete>
            <div className="h-[250px] w-full rounded-[2.5rem] overflow-hidden border border-slate-100 shadow-inner bg-slate-50">
                <GoogleMap mapContainerStyle={{ width: '100%', height: '100%' }} center={markerPos} zoom={15} onLoad={setMap} onClick={e => { const pos = { lat: e.latLng.lat(), lng: e.latLng.lng() }; setMarkerPos(pos); onLocationSelect({ latitude: pos.lat, longitude: pos.lng }); }} options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false }}>
                    <Marker position={markerPos} draggable onDragEnd={e => { const pos = { lat: e.latLng.lat(), lng: e.latLng.lng() }; setMarkerPos(pos); onLocationSelect({ latitude: pos.lat, longitude: pos.lng }); }} />
                </GoogleMap>
            </div>
        </div>
    );
};

const CustomerForm = ({ isOpen, onOpenChange, onCustomerAdded, initialDropshipperId }) => {
  const { companyId, userRole, userId } = useAuth();
  const [customerStatuses, setCustomerStatuses] = useState([]);
  const [validDsStatuses, setValidDsStatuses] = useState([]);
  const [dropshippers, setDropshippers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isDsPickerOpen, setIsDsPickerOpen] = useState(false);
  const [isAddDsModalOpen, setIsAddDsModalOpen] = useState(false);
  const { isLoaded } = useJsApiLoader({ id: 'google-map-script', googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY, libraries: LIBRARIES });
  const [formData, setFormData] = useState({ name: '', phone: '', address: '', latitude: null, longitude: null, customer_status: '', default_transport_cost: 0, dropshipper_id: userRole === 'dropship' ? userId : (initialDropshipperId || null) });

  const fetchData = useCallback(async () => {
    if (!companyId) return;
    const { data: s } = await supabase.from('customer_statuses').select('status_name').eq('company_id', companyId).order('sort_order');
    setCustomerStatuses(s?.map(item => item.status_name) || []);
    if (userRole !== 'dropship') { const { data: d } = await supabase.from('profiles').select('id, full_name').eq('company_id', companyId).eq('role', 'dropship').order('full_name'); setDropshippers(d || []); }
    if (userRole === 'dropship') { const { data: ds } = await supabase.from('dropshipper_settings').select('customer_status').eq('dropshipper_id', userId).gt('commission_value', 0); setValidDsStatuses(Array.from(new Set(ds?.map(i => i.customer_status) || []))); }
  }, [companyId, userRole, userId]);

  useEffect(() => { if (isOpen) fetchData(); }, [isOpen, fetchData]);

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const { data, error } = await supabase.from('customers').insert([{ ...formData, company_id: companyId, default_transport_cost: parseFloat(formData.default_transport_cost) || 0 }]).select().single();
      if (error) throw error;
      toast.success('Client profile synchronized!');
      if (onCustomerAdded) onCustomerAdded(data);
      setFormData({ name: '', phone: '', address: '', latitude: null, longitude: null, customer_status: '', default_transport_cost: 0, dropshipper_id: userRole === 'dropship' ? userId : null });
      onOpenChange(false);
    } catch (e) { toast.error(e.message); } finally { setLoading(false); }
  };

  const displayStatuses = customerStatuses.filter(s => userRole !== 'dropship' || validDsStatuses.includes(s));

  return (
    <>
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl w-[95vw] p-0 rounded-[3rem] border-0 shadow-2xl bg-white/95 backdrop-blur-xl overflow-hidden flex flex-col max-h-[95vh]">
        <DialogHeader className="p-10 bg-slate-900 text-white border-b border-white/5 shrink-0">
          <div className="flex items-center gap-4">
              <div className="p-3 bg-white/5 rounded-2xl shadow-inner text-primary"><UserPlus className="h-8 w-8" /></div>
              <div className="space-y-1">
                  <DialogTitle className="text-3xl font-black tracking-tight">Onboard New Client</DialogTitle>
                  <DialogDescription className="text-slate-400 font-medium italic">Define identity, geographic location, and classification tier.</DialogDescription>
              </div>
          </div>
        </DialogHeader>
        
        <div className="flex-1 overflow-y-auto p-10 space-y-10 custom-scrollbar bg-slate-50/30">
            {userRole === 'dropship' && !validDsStatuses.length && (
                <Alert className="bg-rose-50 border-rose-100 rounded-3xl p-6 shadow-sm flex items-start gap-4">
                    <ShieldAlert className="h-6 w-6 text-rose-500 shrink-0" />
                    <div><p className="text-rose-900 font-black mb-1">Commission Matrix Inactive</p><p className="text-rose-700/80 font-medium text-xs">Your affiliate profile lacks an active commission manifest from the administrator. Client onboarding is restricted.</p></div>
                </Alert>
            )}

            <form id="client-form" onSubmit={handleSubmit} className="space-y-10">
                <div className="space-y-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><UserCheck className="h-4 w-4" /> Core Identity</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
                        <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Legal/Business Name</Label><Input value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. John's Wholesale" required className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold px-4" /></div>
                        <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">WhatsApp Contact</Label><div className="relative"><Phone className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-300" /><Input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} placeholder="+62..." className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold pl-12" /></div></div>
                    </div>
                </div>

                <div className="space-y-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><MapPin className="h-4 w-4" /> Geographic Node</p>
                    <div className="p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                        {isLoaded ? <LocationPicker onLocationSelect={({address, latitude, longitude}) => setFormData(p => ({...p, address: address || p.address, latitude, longitude}))} initialLocation={formData.latitude ? { lat: formData.latitude, lng: formData.longitude } : null} /> : <div className="h-[250px] bg-slate-100 animate-pulse rounded-[2.5rem]" />}
                        <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Physical Address Detail</Label><Textarea value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} placeholder="Building, unit, or navigation landmarks..." className="min-h-[100px] bg-slate-50 border-slate-100 rounded-2xl font-medium p-6 italic shadow-inner" /></div>
                    </div>
                </div>

                <div className="space-y-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><Check className="h-4 w-4" /> Operational Params</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
                        <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Pricing Class</Label><Select value={formData.customer_status} onValueChange={v => setFormData({...formData, customer_status: v})} required><SelectTrigger className="h-12 bg-slate-50 border-slate-100 rounded-xl font-bold"><SelectValue placeholder="Select Class" /></SelectTrigger><SelectContent className="rounded-xl p-2">{displayStatuses.map(s => <SelectItem key={s} value={s} className="rounded-lg">{s}</SelectItem>)}{!displayStatuses.length && <SelectItem disabled value="none">No classes available</SelectItem>}</SelectContent></Select></div>
                        <div className="space-y-2"><Label className="text-[10px] font-bold uppercase tracking-widest text-slate-400 ml-2">Default Logistics Overhead</Label><div className="relative"><span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 font-bold text-sm">Rp</span><Input type="number" value={formData.default_transport_cost} onChange={e => setFormData({...formData, default_transport_cost: e.target.value})} className="h-12 bg-slate-50 border-slate-100 rounded-xl font-black text-right pr-4" /></div></div>
                    </div>
                </div>

                {(userRole === 'admin' || userRole === 'super_admin') && (
                    <div className="space-y-6">
                        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 px-2 flex items-center gap-2"><UserCheck className="h-4 w-4" /> Ownership Attribution</p>
                        <div className="p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm">
                            <Popover open={isDsPickerOpen} onOpenChange={setIsDsPickerOpen}>
                                <PopoverTrigger asChild><Button variant="ghost" className="w-full h-14 justify-between bg-slate-50 border-slate-100 rounded-xl font-bold text-slate-900 px-6">{formData.dropshipper_id ? dropshippers.find(d => d.id === formData.dropshipper_id)?.full_name : "Direct Organization Client"}<ChevronsUpDown className="ml-2 h-4 w-4 opacity-30 shrink-0" /></Button></PopoverTrigger>
                                <PopoverContent className="w-[400px] p-0 rounded-[2rem] shadow-2xl border-slate-50 z-50"><Command><CommandInput placeholder="Search affiliate registry..." /><CommandList><CommandEmpty>Identity not found.</CommandEmpty><CommandGroup className="p-2"><CommandItem onSelect={() => { setFormData(p => ({...p, dropshipper_id: null})); setIsDsPickerOpen(false); }} className="rounded-xl p-3 mb-1 cursor-pointer font-bold"><Check className={cn("mr-2 h-4 w-4 text-primary", !formData.dropshipper_id ? "opacity-100" : "opacity-0")} /> Direct Organization</CommandItem>{dropshippers.map(ds => (<CommandItem key={ds.id} onSelect={() => { setFormData(p => ({...p, dropshipper_id: ds.id})); setIsDsPickerOpen(false); }} className="rounded-xl p-3 mb-1 cursor-pointer font-bold"><Check className={cn("mr-2 h-4 w-4 text-primary", formData.dropshipper_id === ds.id ? "opacity-100" : "opacity-0")} /> {ds.full_name}</CommandItem>))}</CommandGroup><Separator /><div className="p-2"><Button variant="ghost" className="w-full justify-start h-10 text-primary font-bold text-xs rounded-xl" onClick={() => { setIsDsPickerOpen(false); setIsAddDsModalOpen(true); }}><UserPlus className="mr-2 h-4 w-4" /> Add New Affiliate</Button></div></CommandList></Command></PopoverContent>
                            </Popover>
                        </div>
                    </div>
                )}
            </form>
        </div>

        <DialogFooter className="p-8 bg-slate-50 border-t border-slate-100 shrink-0 flex gap-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} className="h-14 px-10 font-bold text-slate-400 rounded-2xl">Abort</Button>
          <Button type="submit" form="client-form" disabled={loading || (userRole === 'dropship' && !validDsStatuses.length)} className="h-14 bg-primary text-white font-black px-12 rounded-2xl shadow-xl shadow-orange-100 hover:bg-primary/90 transition-all active:scale-[0.99]">{loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : "Deploy Client Profile"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <AddDropshipperModal isOpen={isAddDsModalOpen} onOpenChange={setIsAddDsModalOpen} companyId={companyId} onSuccess={id => { fetchData(); setFormData(p => ({...p, dropshipper_id: id})); toast.success("New affiliate linked."); }} />
    </>
  );
};

export default CustomerForm;