import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow, Circle } from '@react-google-maps/api';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Loader2, MessageSquareText, MapPin, Navigation, ScanSearch, Search, RefreshCw, Settings } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Badge } from '@/components/ui/badge';
import { geocodeAddress } from '../lib/MapsUtils';
import WhatsappTemplateSettingsModal from '@/components/WhatsappTemplateSettingsModal';
import CryptoJS from 'crypto-js'; 
import { motion, AnimatePresence } from 'framer-motion';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'fallback-key-proyek-rahasia';
const containerStyle = { width: '100%', height: '650px', borderRadius: '2.5rem' };
const defaultCenter = { lat: -6.200000, lng: 106.816666 };
const LIBRARIES = ['places'];

const MapsPage = () => {
  const { companyId, companyName } = useAuth();
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES
  });

  const [map, setMap] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [nearbyCustomers, setNearbyCustomers] = useState([]);
  const [radius, setRadius] = useState(2);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [activeTemplates, setActiveTemplates] = useState({});
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationProgress, setMigrationProgress] = useState({ current: 0, total: 0 });
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const searchContainerRef = useRef(null);
  const [processingWA, setProcessingWA] = useState({});

  const sendViaFonnte = async (targetPhone, message) => {
    try {
      const { data: companyData, error: coErr } = await supabase.from('companies').select('fonnte_token').eq('id', companyId).single();
      if (coErr || !companyData?.fonnte_token) return false;
      const encryptedToken = companyData.fonnte_token;
      let finalToken = null;
      try {
        const bytes = CryptoJS.AES.decrypt(encryptedToken, ENCRYPTION_KEY);
        finalToken = bytes.toString(CryptoJS.enc.Utf8) || encryptedToken;
      } catch (e) { finalToken = encryptedToken; }
      if (!finalToken?.trim()) return false;
      const response = await fetch('https://api.fonnte.com/send', {
        method: 'POST',
        headers: { 'Authorization': finalToken },
        body: new URLSearchParams({ 'target': targetPhone.replace(/[^\d]/g, ''), 'message': message, 'countryCode': '62' })
      });
      const result = await response.json();
      return result.status === true;
    } catch (err) { console.error("Fonnte API Error:", err); return false; }
  };

  useEffect(() => {
    if (companyId) { fetchCustomers(); fetchActiveTemplates(); }
  }, [companyId]);

  useEffect(() => {
    if (searchTerm.trim() === '') { setSearchResults([]); return; }
    const delayDebounceFn = setTimeout(() => {
        const lower = searchTerm.toLowerCase();
        setSearchResults(customers.filter(c => c.name.toLowerCase().includes(lower) || (c.phone && c.phone.includes(searchTerm))));
    }, 300);
    return () => clearTimeout(delayDebounceFn);
  }, [searchTerm, customers]);

  const fetchActiveTemplates = async () => {
    const { data } = await supabase.from('whatsapp_templates').select('template_name, template_text').eq('company_id', companyId);
    if (data) {
      const map = {};
      data.forEach(t => { map[t.template_name] = t.template_text; });
      setActiveTemplates(map);
    }
  };

  const fetchCustomers = async () => {
    const { data } = await supabase.from('customers').select('id, name, address, phone, latitude, longitude, customer_status').eq('company_id', companyId);
    setCustomers(data || []);
  };

  const handleBatchGeocode = async () => {
    const targetCustomers = customers.filter(c => (!c.latitude || !c.longitude) && c.address && c.address.length > 5);
    if (targetCustomers.length === 0) { toast.success("All customers already have coordinates!"); return; }
    if (!confirm(`Found ${targetCustomers.length} customers missing coordinates. Proceed with geocoding?`)) return;

    setIsMigrating(true);
    setMigrationProgress({ current: 0, total: targetCustomers.length });
    let successCount = 0;
    for (let i = 0; i < targetCustomers.length; i++) {
        const cust = targetCustomers[i];
        setMigrationProgress({ current: i + 1, total: targetCustomers.length });
        const coords = await geocodeAddress(cust.address);
        if (coords) {
            await supabase.from('customers').update({ latitude: coords.lat, longitude: coords.lng }).eq('id', cust.id);
            successCount++;
        }
        await new Promise(r => setTimeout(r, 200));
    }
    setIsMigrating(false);
    toast.success(`Completed! ${successCount} customers updated.`);
    fetchCustomers();
  };

  const handleFindNearby = async (centerCustomer) => {
    if (!centerCustomer?.latitude || !centerCustomer?.longitude) return;
    setLoadingNearby(true);
    try {
        const { data, error } = await supabase.rpc('get_nearby_customers', {
            p_lat: centerCustomer.latitude, p_lng: centerCustomer.longitude, p_radius_km: parseFloat(radius), p_company_id: companyId, p_exclude_id: centerCustomer.id
        });
        if (error) throw error;
        setNearbyCustomers(data || []);
        if((data || []).length > 0) toast.success(`Found ${(data || []).length} nearby customers!`);
        else toast('No other customers found in this area.');
    } catch (err) { console.error(err); toast.error("Failed to load nearby data."); } finally { setLoadingNearby(false); }
  };

  const handleContact = async (cust) => {
        if (processingWA[cust.id]) return;
        setProcessingWA(prev => ({ ...prev, [cust.id]: true }));
        const tid = toast.loading(`Preparing message for ${cust.name}...`);
        try {
            const phone = (cust.phone || '').replace(/[^\d]/g, '');
            const template = activeTemplates['nearby_info'] || `Hello {{customerName}}, we are currently in your area...`;
            const whatsappMessage = template.replace(/{{companyName}}/g, companyName || 'Our Store').replace(/{{customerName}}/g, cust.name);
            const isAutoSent = await sendViaFonnte(phone, whatsappMessage);
            if (isAutoSent) { toast.success(`Message sent to ${cust.name}!`, { id: tid }); }
            else { toast.dismiss(tid); window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(whatsappMessage)}`, '_blank'); }
        } catch (err) { toast.error('Failed: ' + err.message, { id: tid }); }
        finally { setTimeout(() => setProcessingWA(prev => ({ ...prev, [cust.id]: false })), 3000); }
    };

  const handleSelectSearchResult = (cust) => {
    if (!cust.latitude || !cust.longitude) { toast.error("This customer has no coordinates."); setSearchTerm(''); return; }
    setSelectedCustomer(cust);
    handleFindNearby(cust);
    setSearchTerm('');
    setSearchResults([]);
    if (map) { map.panTo({ lat: cust.latitude, lng: cust.longitude }); map.setZoom(15); }
  };

  const onLoad = useCallback((map) => {
    const validCustomers = customers.filter(c => c.latitude && c.longitude);
    if (validCustomers.length > 0) {
        const bounds = new window.google.maps.LatLngBounds();
        validCustomers.forEach(c => bounds.extend({ lat: c.latitude, lng: c.longitude }));
        map.fitBounds(bounds);
    }
    setMap(map);
  }, [customers]);

  if (!isLoaded) return <div className="flex h-screen items-center justify-center bg-slate-50"><Loader2 className="h-10 w-10 animate-spin text-primary" /></div>;

  const mapCustomers = customers.filter(c => c.latitude && c.longitude);

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="container mx-auto p-4 md:p-8 max-w-7xl space-y-10 font-sans">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-6">
        <div className="space-y-1">
            <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3"><MapPin className="h-8 w-8 text-primary"/> Customer Distribution Map</h1>
            <p className="text-sm text-slate-400 font-medium">Total: {customers.length} | Mapped: {mapCustomers.length}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full xl:w-auto items-center">
            {isMigrating && <div className="flex items-center gap-2 bg-orange-50 px-4 py-2.5 rounded-xl text-xs font-bold text-primary shadow-sm border border-orange-100"><Loader2 className="h-3 w-3 animate-spin"/> Processing {migrationProgress.current}/{migrationProgress.total}...</div>}
            {!isMigrating && <Button variant="ghost" size="sm" onClick={handleBatchGeocode} className="h-11 bg-slate-50 text-slate-600 font-bold px-5 rounded-xl hover:bg-slate-100 transition-all shadow-sm"><RefreshCw className="h-4 w-4 mr-2" /> Sync Coordinates</Button>}
            <Button variant="ghost" size="sm" onClick={() => setIsTemplateModalOpen(true)} className="h-11 bg-slate-50 text-slate-600 font-bold px-5 rounded-xl hover:bg-slate-100 transition-all shadow-sm"><Settings className="h-4 w-4 mr-2" /> Templates</Button>
            <div className="relative w-full sm:w-72" ref={searchContainerRef}>
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input placeholder="Search customer..." className="pl-10 h-11 bg-white border-slate-100 rounded-xl focus:ring-primary/20 transition-all shadow-sm text-sm" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
                <AnimatePresence>
                  {searchResults.length > 0 && (
                      <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }} className="absolute top-full mt-2 w-full bg-white/90 backdrop-blur-xl border border-slate-100 rounded-2xl shadow-2xl z-50 max-h-[250px] overflow-y-auto p-2">
                          {searchResults.map(cust => (
                              <div key={cust.id} className="p-3 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors border-b border-slate-50 last:border-0" onClick={() => handleSelectSearchResult(cust)}>
                                  <p className="font-bold text-slate-900 text-sm">{cust.name}</p>
                                  <p className="text-[10px] text-slate-400 font-medium truncate">{cust.address || 'No address'}</p>
                                  {!cust.latitude && <span className="text-[10px] text-rose-500 font-bold italic">Unmapped</span>}
                              </div>
                          ))}
                      </motion.div>
                  )}
                </AnimatePresence>
            </div>
            <div className="flex items-center gap-3 bg-white/70 backdrop-blur-md px-4 h-11 rounded-xl border border-slate-100 shadow-sm">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Radius:</span>
                <Input type="number" value={radius} onChange={(e) => setRadius(e.target.value)} className="h-7 w-12 border-0 bg-transparent shadow-none p-0 text-center font-bold text-slate-900 focus:ring-0" min="0.1" />
                <span className="text-xs font-bold text-slate-400">KM</span>
            </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
            <Card className="p-1 border-white/50 shadow-2xl shadow-slate-200 overflow-hidden bg-white/50 backdrop-blur-xl rounded-[3rem]">
                <GoogleMap mapContainerStyle={containerStyle} center={defaultCenter} zoom={10} onLoad={onLoad} onUnmount={() => setMap(null)} options={{ mapTypeControl: false, streetViewControl: false, fullscreenControl: true, styles: [{ featureType: "all", elementType: "labels.text.fill", stylers: [{ saturation: 36 }, { color: "#333333" }, { lightness: 40 }] }] }}>
                    {mapCustomers.map(cust => (
                        <Marker key={cust.id} position={{ lat: cust.latitude, lng: cust.longitude }} onClick={() => { setSelectedCustomer(cust); handleFindNearby(cust); }} />
                    ))}
                    {selectedCustomer && (
                        <InfoWindow position={{ lat: selectedCustomer.latitude, lng: selectedCustomer.longitude }} onCloseClick={() => { setSelectedCustomer(null); setNearbyCustomers([]); }}>
                            <div className="p-2 min-w-[180px] font-sans">
                                <h3 className="font-bold text-sm text-slate-900 mb-1">{selectedCustomer.name}</h3>
                                <Badge variant="secondary" className="text-[9px] font-bold uppercase bg-primary/10 text-primary border-0 mb-3">{selectedCustomer.customer_status || 'Regular'}</Badge>
                                <p className="text-[10px] text-slate-500 font-medium mb-4 leading-relaxed">{selectedCustomer.address}</p>
                                <Button size="sm" className="w-full h-8 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-lg text-[10px]" onClick={() => handleContact(selectedCustomer)} disabled={processingWA[selectedCustomer.id]}>
                                    {processingWA[selectedCustomer.id] ? <Loader2 className="h-3 w-3 animate-spin mr-2" /> : <MessageSquareText className="h-3 w-3 mr-2" />}
                                    Contact Client
                                </Button>
                            </div>
                        </InfoWindow>
                    )}
                    {selectedCustomer && <Circle center={{ lat: selectedCustomer.latitude, lng: selectedCustomer.longitude }} radius={radius * 1000} options={{ fillColor: "#f97316", fillOpacity: 0.1, strokeColor: "#f97316", strokeOpacity: 0.3, strokeWeight: 1 }} />}
                </GoogleMap>
            </Card>
        </div>
        <div>
            <Card className="h-[650px] flex flex-col border-0 shadow-2xl shadow-slate-200 bg-white/70 backdrop-blur-xl rounded-[2.5rem] overflow-hidden">
                <CardHeader className="p-8 bg-slate-900 text-white"><CardTitle className="text-xl font-bold flex items-center gap-3"><ScanSearch className="h-6 w-6 text-primary" /> Radar Insights</CardTitle></CardHeader>
                <CardContent className="flex-1 overflow-y-auto p-8 space-y-8">
                    {!selectedCustomer ? (
                        <div className="flex flex-col items-center justify-center h-full text-center text-slate-300 space-y-4 opacity-60"><Navigation className="h-16 w-16 opacity-20" /><p className="text-sm font-bold">Select a customer marker or search to explore nearby leads.</p></div>
                    ) : (
                        <>
                            <div className="p-6 bg-orange-50 rounded-3xl border border-orange-100/50 space-y-4">
                                <div>
                                  <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-1">Center Point</p>
                                  <p className="font-bold text-slate-900 text-lg leading-tight">{selectedCustomer.name}</p>
                                  <p className="text-xs text-slate-400 font-medium mt-1">{selectedCustomer.phone}</p>
                                </div>
                                <Button size="sm" variant="ghost" className="w-full h-10 text-xs bg-white text-primary hover:bg-primary hover:text-white font-bold rounded-xl transition-all shadow-sm" onClick={() => handleFindNearby(selectedCustomer)} disabled={loadingNearby}>{loadingNearby ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Refresh Radar'}</Button>
                            </div>
                            <div className="space-y-6">
                                <div className="text-xs font-bold text-slate-400 uppercase tracking-widest flex justify-between items-center px-2"><span>Within {radius} KM</span><Badge className="bg-primary text-white border-0 font-bold">{nearbyCustomers.length}</Badge></div>
                                {nearbyCustomers.length === 0 ? <div className="text-center py-12 text-xs text-slate-300 font-medium border-2 border-dashed border-slate-100 rounded-3xl">No other customers found in this radius.</div> : (
                                    <div className="space-y-3">
                                        {nearbyCustomers.map(nc => (
                                            <div key={nc.id} className="p-4 border border-slate-50 rounded-2xl hover:bg-white hover:shadow-xl hover:scale-[1.02] transition-all flex justify-between items-center group bg-white/50">
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900 group-hover:text-primary transition-colors">{nc.name}</p>
                                                    <div className="flex items-center gap-1 text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-tighter"><Navigation className="h-3 w-3 text-primary" />{nc.distance_km.toFixed(2)} km away</div>
                                                </div>
                                                <Button size="icon" variant="ghost" className="h-10 w-10 text-emerald-500 bg-emerald-50 hover:bg-emerald-500 hover:text-white rounded-xl transition-all" onClick={() => handleContact(nc)} disabled={processingWA[nc.id]}>
                                                    {processingWA[nc.id] ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />}
                                                </Button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </>
                    )}
                </CardContent>
            </Card>
        </div>
      </div>
      <WhatsappTemplateSettingsModal isOpen={isTemplateModalOpen} onOpenChange={(o) => { setIsTemplateModalOpen(o); if (!o) fetchActiveTemplates(); }} />
    </motion.div>
  );
};

export default MapsPage;