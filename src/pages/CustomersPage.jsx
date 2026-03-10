import { useEffect, useState, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter, 
  DialogDescription
} from '@/components/ui/dialog';
import { toast } from 'react-hot-toast';
import { Loader2, Plus, Users, MessageSquareText, Pencil, Trash2, Settings, Truck, History, CalendarClock, DollarSign, MapPin, Search, Download, ChevronsUpDown, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge'; 
import { Textarea } from '@/components/ui/textarea'; 
import AddDropshipperModal from '@/components/AddDropshipperModal';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';



import WhatsappTemplateSettingsModal from '@/components/WhatsappTemplateSettingsModal';


import { GoogleMap, useJsApiLoader, Marker, Autocomplete } from '@react-google-maps/api';
import CryptoJS from 'crypto-js'; 
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { motion } from 'framer-motion';

const ENCRYPTION_KEY = import.meta.env.VITE_ENCRYPTION_KEY || 'fallback-key-proyek-rahasia';


const LIBRARIES = ['places']; 
const DEFAULT_CENTER = { lat: -6.200000, lng: 106.816666 }; 


const formatCurrency = (amount) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount ?? 0);
const formatDays = (days) => (!days || days === 0) ? '-' : `${Math.round(days)} Hari Sekali`;

const formatDate = (dateString, avgInterval) => {
    if (!dateString) return <span className="text-gray-400 italic text-[10px]">Never ordered</span>;
    const lastOrder = new Date(dateString);
    const today = new Date();
    const diffTime = Math.abs(today - lastOrder);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isOverdue = avgInterval > 0 && diffDays > avgInterval;

    return (
        <span className={isOverdue ? "text-primary font-semibold" : "text-gray-600"}>
            {new Date(dateString).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
        </span>
    );
};


const LocationPicker = ({ onLocationSelect, initialLocation }) => {
    const [map, setMap] = useState(null);
    const [markerPos, setMarkerPos] = useState(initialLocation || DEFAULT_CENTER);
    const autocompleteRef = useRef(null);
    
    

    const handlePlaceChanged = () => {
        const place = autocompleteRef.current.getPlace();
        if (place.geometry && place.geometry.location) {
            const lat = place.geometry.location.lat();
            const lng = place.geometry.location.lng();
            const address = place.formatted_address;
            const newPos = { lat, lng };
            setMarkerPos(newPos);
            map.panTo(newPos);
            map.setZoom(17);
            onLocationSelect({ address: address, latitude: lat, longitude: lng });
        } else {
            toast.error("Pilih alamat yang valid dari daftar dropdown.");
        }
    };

    const handleMapClick = (e) => {
        const lat = e.latLng.lat();
        const lng = e.latLng.lng();
        setMarkerPos({ lat, lng });
        onLocationSelect({ latitude: lat, longitude: lng });
    };

    return (
        <div className="space-y-2">
            <div className="relative">
                <Autocomplete onLoad={ref => autocompleteRef.current = ref} onPlaceChanged={handlePlaceChanged}>
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
                        <Input placeholder="Ketik nama jalan / gedung..." className="pl-9 border-orange-200 focus:border-orange-500" />
                    </div>
                </Autocomplete>
            </div>
            <div className="h-[200px] md:h-[250px] w-full rounded-md overflow-hidden border">
                <GoogleMap mapContainerStyle={{ width: '100%', height: '100%' }} center={markerPos} zoom={13} onLoad={setMap} onClick={handleMapClick} options={{ streetViewControl: false, mapTypeControl: false, fullscreenControl: false }}>
                    <Marker position={markerPos} draggable={true} onDrDropshipperd={handleMapClick} />
                </GoogleMap>
            </div>
            <p className="text-[10px] text-gray-500 text-right">*Geser pin atau klik peta untuk sesuaikan titik.</p>
        </div>
    );
};


const PriceSettingsModal = ({ isOpen, onClose, companyId, statuses, initialStatus }) => {
    const [selectedStatus, setSelectedStatus] = useState(initialStatus || '');
    const [products, setProducts] = useState([]);
    const [prices, setPrices] = useState({});
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen && initialStatus) setSelectedStatus(initialStatus);
        else if (isOpen && !initialStatus && !selectedStatus && statuses.length > 0) setSelectedStatus(statuses[0]);
    }, [isOpen, initialStatus, statuses]);

    useEffect(() => {
        if(isOpen && companyId) {
            const fetchProducts = async () => {
                const { data } = await supabase.from('products').select('id, name').eq('company_id', companyId).eq('is_active', true);
                setProducts(data || []);
            };
            fetchProducts();
        }
    }, [isOpen, companyId]);

    useEffect(() => {
        if (selectedStatus && companyId) {
            const fetchPrices = async () => {
                setLoading(true);
                const { data } = await supabase.from('product_prices').select('product_id, price').eq('company_id', companyId).eq('customer_status', selectedStatus);
                const priceMap = {};
                data?.forEach(p => { priceMap[p.product_id] = p.price; });
                setPrices(priceMap);
                setLoading(false);
            };
            fetchPrices();
        } else setPrices({});
    }, [selectedStatus, companyId]);

    
    const handleSave = async () => {
        setLoading(true);
        try {
            const updates = products.map(prod => ({
                company_id: companyId,
                customer_status: selectedStatus,
                product_id: prod.id,
                price: parseFloat(prices[prod.id]) || 0
            }));

            
            const { error } = await supabase
                .from('product_prices')
                .upsert(updates, { 
                    onConflict: 'company_id, customer_status, product_id' 
                });

            if (error) throw error;
            
            toast.success(`Harga untuk status ${selectedStatus} diperbarui!`);
            onClose();
        } catch (error) { 
            console.error(error);
            toast.error("Failed menyimpan harga: " + error.message); 
        } finally { 
            setLoading(false); 
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-lg w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="p-6 pb-2"><DialogTitle>Atur Harga: {selectedStatus}</DialogTitle></DialogHeader>
                <div className="flex-1 overflow-y-auto p-6 pt-2 space-y-4">
                    <div className="space-y-2">
                        <Label>Pilih Status</Label>
                        <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                            <SelectTrigger><SelectValue placeholder="Pilih Status..." /></SelectTrigger>
                            <SelectContent>{statuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                        </Select>
                    </div>
                    {selectedStatus && (
                        <div className="space-y-3 border rounded-md p-3 bg-gray-50">
                            {products.map(prod => (
                                <div key={prod.id} className="flex items-center justify-between gap-4">
                                    <Label className="text-sm flex-1">{prod.name}</Label>
                                    <Input type="number" className="w-32 h-8 text-right" placeholder="0" value={prices[prod.id] || ''} onChange={e => setPrices(prev => ({ ...prev, [prod.id]: e.target.value }))} />
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <DialogFooter className="p-6 pt-2 border-t bg-gray-50/50">
                    <Button onClick={handleSave} className="w-full sm:w-auto" disabled={loading || !selectedStatus}>
                        {loading ? <Loader2 className="h-4 w-4 animate-spin"/> : 'Save'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

const CustomersPage = () => {
  
  const { companyId, companyName, userRole, userId } = useAuth();
  
  
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY,
    libraries: LIBRARIES 
  });

  
  const [customers, setCustomers] = useState([]);
  const [customerStatuses, setCustomerStatuses] = useState([]);
  const [dropshippers, setDropshippers] = useState([]); 
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentCustomer, setCurrentCustomer] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [processingWA, setProcessingWA] = useState({});
  const [isDsPickerOpen, setIsDsPickerOpen] = useState(false);
  const [isModalDsOpen, setIsModalDsOpen] = useState(false);
    const [validDsStatuses, setValidDsStatuses] = useState([]);
  
  const [formData, setFormData] = useState({ 
      name: '', 
      phone: '', 
      address: '', 
      latitude: null, 
      longitude: null, 
      customer_status: '', 
      default_transport_cost: 0,
      dropshipper_id: userRole === 'dropship' ? userId : '' 
    });
    
    const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
    const [activeTemplates, setActiveTemplates] = useState({});
    const [isPriceModalOpen, setIsPriceModalOpen] = useState(false);
    const [selectedStatusForPrice, setSelectedStatusForPrice] = useState(null);
    
    const fetchActiveTemplates = useCallback(async () => {
        if (!companyId) return;
        const { data } = await supabase
        .from('whatsapp_templates')
        .select('template_name, template_text')
        .eq('company_id', companyId);
        if (data) {
            const map = {};
            data.forEach(t => { map[t.template_name] = t.template_text; });
            setActiveTemplates(map);
        }
    }, [companyId]);

    const fetchValidDsStatuses = useCallback(async () => {
        if (userRole !== 'dropship' || !userId) return;

        try {
            
            const { data, error } = await supabase
                .from('dropshipper_settings')
                .select('customer_status')
                .eq('dropshipper_id', userId)
                .gt('commission_value', 0); 

            if (error) throw error;

            
            
            
            const uniqueStatuses = Array.from(new Set(data.map(item => item.customer_status)));
            
            setValidDsStatuses(uniqueStatuses);
        } catch (err) {
            console.error("Failed sinkronisasi matrix komisi:", err);
        }
    }, [userRole, userId]);
    
    
    useEffect(() => {
        if (companyId) {
            fetchCustomers();
            fetchCustomerStatuses();
            fetchActiveTemplates();
            if (userRole === 'dropship') fetchValidDsStatuses();
            
            if (userRole === 'admin' || userRole === 'super_admin') {
                const fetchDs = async () => {
                    const { data } = await supabase
                    .from('profiles')
                    .select('id, full_name')
                    .eq('company_id', companyId)
                    .eq('role', 'dropship');
                    setDropshippers(data || []);
                };
                fetchDs();
            }
        }
    }, [companyId, userRole, fetchActiveTemplates, fetchValidDsStatuses]);
    
    
    
    
    const resetForm = () => {
        setFormData({ 
            name: '', 
            phone: '', 
            address: '', 
            latitude: null, 
            longitude: null, 
            customer_status: '', 
            default_transport_cost: 0,
            dropshipper_id: userRole === 'dropship' ? userId : null 
        });
        setCurrentCustomer(null);
        setIsModalOpen(false);
    };
    
    const handleEditClick = (customer) => {
        setFormData({ 
            name: customer.name || '', 
            phone: customer.phone || '', 
            address: customer.address || '', 
            latitude: customer.latitude || null, 
            longitude: customer.longitude || null, 
            customer_status: customer.customer_status || '', 
            default_transport_cost: customer.default_transport_cost || 0,
            dropshipper_id: customer.dropshipper_id || null 
        });
        setCurrentCustomer(customer);
        setIsModalOpen(true);
    };
    
    const fetchCustomers = async () => {
        setLoading(true);
        try {
            const { data, error } = await supabase.rpc('get_customer_metrics', { p_company_id: companyId });
            if (error) throw error;
            
            let result = data || [];
            
            
            if (userRole === 'dropship') {
                result = result.filter(c => c.dropshipper_id === userId);
            }
            
            setCustomers(result.sort((a, b) => new Date(b.last_order_date || 0) - new Date(a.last_order_date || 0)));
        } catch (err) { 
            toast.error("Failed memuat data pelanggan"); 
        } finally { 
            setLoading(false); 
        }
    };
    
    const filteredCustomers = customers.filter((customer) => {
        const query = searchQuery.toLowerCase();
        const matchesSearch = customer.name?.toLowerCase().includes(query) || customer.phone?.toLowerCase().includes(query) || customer.address?.toLowerCase().includes(query);
        const matchesStatus = statusFilter === "all" || customer.customer_status === statusFilter;
        return matchesSearch && matchesStatus;
    });
    
    const handleExportToExcel = () => {
        if (filteredCustomers.length === 0) return toast.error("Tidak ada data untuk diexport");
        const headers = ["Nama", "Telepon", "Alamat", "Status", "Biaya Transport", "Total Order", "Interval (Hari)", "Terakhir Order"];
        const csvRows = filteredCustomers.map(c => [`"${c.name}"`, `"${c.phone}"`, `"${c.address?.replace(/"/g, '""') || '-'}"`, `"${c.customer_status || 'Umum'}"`, c.default_transport_cost || 0, c.total_orders || 0, Math.round(c.avg_order_interval) || 0, c.last_order_date ? new Date(c.last_order_date).toLocaleDateString('id-ID') : '-' ].join(','));
        const csvContent = "\ufeff" + [headers.join(','), ...csvRows].join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `Register_Customer_${new Date().toISOString().split('T')[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast.success("Data berhasil diexport!");
    };
    
    const fetchCustomerStatuses = async () => {
        const { data } = await supabase.from('customer_statuses').select('status_name').eq('company_id', companyId);
        if (data) setCustomerStatuses(data.map(item => item.status_name));
    };
    
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData({ ...formData, [name]: value });
    };
    
    const handleLocationSelect = ({ address, latitude, longitude }) => {
        setFormData(prev => ({ ...prev, address: address || prev.address, latitude: latitude, longitude: longitude }));
    };
    
    const handleFormSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        
        
        const dsId = formData.dropshipper_id || null;
        
        const payload = { 
            name: formData.name,
            phone: formData.phone,
            address: formData.address,
            latitude: formData.latitude,
            longitude: formData.longitude,
            customer_status: formData.customer_status,
            default_transport_cost: parseFloat(formData.default_transport_cost) || 0,
            dropshipper_id: dsId 
        };
        
        try {
            if (currentCustomer) { 
                
                const { error } = await supabase
                .from('customers')
                .update(payload)
                .eq('id', currentCustomer.id);
                
                if (error) throw error;
                toast.success('Customer berhasil diperbarui!');
            } else { 
                
                const { error } = await supabase
                .from('customers')
                .insert([{ ...payload, company_id: companyId }]);
                
                if (error) throw error;
                toast.success('Customer baru ditambahkan!');
            }
            
            
            await fetchCustomers(); 
            resetForm();
        } catch (error) { 
            console.error("Submit Error:", error);
            toast.error('Failed menyimpan: ' + error.message); 
        } finally { 
            setLoading(false); 
        }
    };
    
    
        
            
            
            
            
            
            
            
            
            
                
                
                
                
                
                const handleDeleteClick = async (id) => {
                    if (!window.confirm('Delete pelanggan ini?')) return;
                    const { error } = await supabase.from('customers').delete().eq('id', id);
                    if (!error) { setCustomers(customers.filter(c => c.id !== id)); toast.success('Dihapus.'); }
                };
                
                const handlePriceClick = (status) => {
                    if (!status) { toast.error("Customer ini tidak memiliki status."); return; }
                    setSelectedStatusForPrice(status);
                    setIsPriceModalOpen(true);
                };
                
                const sendViaFonnte = async (target, message) => {
                    try {
                        
                        const { data: companyData, error: companyError } = await supabase
                        .from('companies')
                        .select('fonnte_token')
                        .eq('id', companyId)
                        .single();
                        
                        if (companyError || !companyData?.fonnte_token) {
                            console.log("Token tidak ditemukan, dialihkan ke WA Web.");
                            return false; 
                        }
                        
                        
                        let decryptedToken = "";
                        try {
                            const bytes = CryptoJS.AES.decrypt(companyData.fonnte_token, ENCRYPTION_KEY);
                            decryptedToken = bytes.toString(CryptoJS.enc.Utf8);
                            if (!decryptedToken) decryptedToken = companyData.fonnte_token; 
                        } catch (e) {
                            decryptedToken = companyData.fonnte_token;
                        }
                        
                        
                        const response = await fetch('https://api.fonnte.com/send', {
                            method: 'POST',
                            headers: { 'Authorization': decryptedToken },
                            body: new URLSearchParams({
                                target: target,
                                message: message,
                                countryCode: '62', 
                            }),
                        });
                        
                        const result = await response.json();
                        return result.status === true; 
                        
                    } catch (err) {
                        console.error("Fonnte Error:", err);
                        return false; 
                    }
                };
                
                const handleContactCustomer = async (customer) => {
                    const customerId = customer.id;
                    if (processingWA[customerId]) return;
                    
                    setProcessingWA(prev => ({ ...prev, [customerId]: true }));
                    const tid = toast.loading(`Mempersiapkan pesan untuk ${customer.name}...`);
                    
                    try {
                        const phone = (customer.phone || '').replace(/[^\d]/g, '');
                        const template = activeTemplates['reminder_message'] || `Assalamualaikum {{customerName}}, kami dari {{companyName}}...`;
                        
                        const finalMessage = template
                        .replace(/{{companyName}}/g, companyName || 'Toko Kami')
                        .replace(/{{customerName}}/g, customer.name);
                        
                        const isAutoSent = await sendViaFonnte(phone, finalMessage);
                        
                        if (isAutoSent) {
                            toast.success(`Pesan ke ${customer.name} Terkirim!`, { id: tid });
                        } else {
                            toast.dismiss(tid);
                            window.open(`https://api.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(finalMessage)}`, '_blank');
                        }
                    } catch (err) {
                        toast.error('Failed: ' + err.message, { id: tid });
                    } finally {
                        setTimeout(() => {
                            setProcessingWA(prev => ({ ...prev, [customerId]: false }));
                        }, 3000);
                    }
                };
                
                if (!isLoaded || (loading && customers.length === 0)) return <div className="flex justify-center items-center h-screen"><Loader2 className="animate-spin" /></div>;
                
                return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto p-4 md:p-8 max-w-7xl space-y-8 font-sans"
    >
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-4 gap-6">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold text-gray-900  text-primary">
            Customer Directory
          </h1>
          <p className="text-sm text-gray-400 font-medium">
            Manage your customer relationships, locations, and order patterns.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 w-full lg:w-auto">
            <Button onClick={handleExportToExcel} variant="ghost" className="h-11 bg-gray-50 text-gray-600 font-semibold px-5 rounded-xl hover:bg-gray-100 transition-all">
                <Download className="h-4 w-4 mr-2" /> Export Excel
            </Button>

            {userRole !== 'dropship' && (
                <>
                <Button 
                    onClick={() => { setSelectedStatusForPrice(null); setIsPriceModalOpen(true); }} 
                    variant="ghost" 
                    className="h-11 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-5 rounded-xl transition-all"
                    >
                    <DollarSign className="h-4 w-4 mr-2" /> Price per Status
                </Button>
                <Button onClick={() => setIsTemplateModalOpen(true)} variant="ghost" className="h-11 bg-gray-50 text-gray-600 font-semibold px-5 rounded-xl hover:bg-gray-100 transition-all">
                    <Settings className="h-4 w-4 mr-2" /> WhatsApp Templates
                </Button>
                </>
            )}

            <Button onClick={() => { resetForm(); setIsModalOpen(true); }} className="h-11 bg-primary hover:bg-primary/90 text-white font-semibold px-6 rounded-xl shadow-lg shadow-orange-100 transition-all active:scale-95">
                <Plus className="h-4 w-4 mr-2" /> Add Customer
            </Button>
        </div>
      </div>

      <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem] overflow-hidden">
        <CardHeader className="p-8 border-b border-gray-50">
            <div className="flex flex-col md:flex-row gap-6 justify-between items-center">
                <CardTitle className="text-xl font-semibold text-gray-900 ">Active Customers</CardTitle>
                <div className="flex w-full md:w-auto gap-3">
                    <div className="relative flex-1 md:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input placeholder="Search name, phone, address..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 h-11 bg-gray-50/50 border-gray-100 rounded-xl focus:bg-white transition-all" />
                    </div>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-full md:w-[180px] h-11 bg-gray-50/50 border-gray-100 rounded-xl"><SelectValue placeholder="All Status" /></SelectTrigger>
                        <SelectContent className="rounded-xl">
                        <SelectItem value="all">All Status</SelectItem>
                        {customerStatuses.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </div>
            </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="rounded-md overflow-x-auto">
            <Table className="w-full min-w-max">
              <TableHeader className="bg-gray-50/50">
                <TableRow className="border-0 h-14">
                  <TableHead className="pl-8 text-[10px] font-semibold  tracking-widest text-gray-400">Customer</TableHead>
                  <TableHead className="text-[10px] font-semibold  tracking-widest text-gray-400">Dropshipper</TableHead>
                  <TableHead className="text-[10px] font-semibold  tracking-widest text-gray-400">Contact & Address</TableHead>
                  <TableHead className="text-center text-[10px] font-semibold  tracking-widest text-gray-400">Total Orders</TableHead>
                  <TableHead className="text-center text-[10px] font-semibold  tracking-widest text-gray-400">Order Cycle</TableHead>
                  <TableHead className="text-right text-[10px] font-semibold  tracking-widest text-gray-400">Last Order</TableHead>
                  <TableHead className="pr-8 text-center text-[10px] font-semibold  tracking-widest text-gray-400">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                 {filteredCustomers.length === 0 && <TableRow><TableCell colSpan={8} className="text-center py-20 text-gray-400 font-medium italic">No customer records found.</TableCell></TableRow>}
                 {filteredCustomers.map((customer) => (
                     <TableRow key={customer.id} className="group border-b border-gray-50 h-20 hover:bg-gray-50/50 transition-all">
                    <TableCell className="pl-8">
                        <div className="font-semibold text-gray-900 flex items-center gap-2">{customer.name} {customer.latitude && <MapPin className="h-3 w-3 text-primary" />}</div>
                        <Badge variant="secondary" className="mt-1 bg-orange-50 text-primary font-semibold border-0 text-[10px] h-5">{customer.customer_status || 'Regular'}</Badge>
                    </TableCell>
                    <TableCell>
                      {customer.dropshipper_id ? (
                          <div className="flex flex-col">
                              <span className="text-xs font-semibold text-gray-900">
                                  {userRole === 'dropship' && customer.dropshipper_id === userId 
                                    ? "My Customer" 
                                    : (dropshippers.find(d => d.id === customer.dropshipper_id)?.full_name || 'Assigned Partner')}
                              </span>
                              <span className="text-[10px] font-semibold text-gray-400  ">Partner</span>
                          </div>
                      ) : (
                          <span className="text-xs text-gray-300 italic">Direct Account</span>
                        )}
                    </TableCell>
                    <TableCell>
                        <div className="text-sm font-semibold text-gray-700">{customer.phone}</div>
                        <div className="text-xs text-gray-400 font-medium truncate max-w-[200px]" title={customer.address}>{customer.address || 'No address provided'}</div>
                    </TableCell>
                    <TableCell className="text-center font-semibold text-gray-900">{customer.total_orders || 0}</TableCell>
                    <TableCell className="text-center"><Badge variant="outline" className="bg-white text-gray-500 border-gray-100 font-semibold text-[10px]">{formatDays(customer.avg_order_interval)}</Badge></TableCell>
                    <TableCell className="text-right pr-4 font-semibold text-gray-600">{formatDate(customer.last_order_date, customer.avg_order_interval)}</TableCell>
                    <TableCell className="pr-8 text-center">
                    <div className="flex justify-center gap-2">
                        {userRole !== 'dropship' && (
                            <>
                            <Button 
                            variant="ghost" 
                            size="icon" 
                            onClick={() => handlePriceClick(customer.customer_status)} 
                            className="h-9 w-9 rounded-xl text-amber-600 bg-amber-50 hover:bg-amber-100 transition-all"
                            >
                                <DollarSign className="h-4 w-4" />
                            </Button>
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                onClick={() => handleContactCustomer(customer)}
                                disabled={processingWA[customer.id]}
                                className="h-9 w-9 rounded-xl text-emerald-600 bg-emerald-50 hover:bg-emerald-100 transition-all"
                                >
                                {processingWA[customer.id] ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquareText className="h-4 w-4" />}
                            </Button>
                            </>
                        )}

                        <Button variant="ghost" size="icon" onClick={() => handleEditClick(customer)} className="h-9 w-9 rounded-xl bg-gray-50 hover:bg-white hover:shadow-md transition-all"><Pencil className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteClick(customer.id)} className="h-9 w-9 rounded-xl text-rose-500 hover:bg-rose-50 transition-all"><Trash2 className="h-4 w-4" /></Button>
                    </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-xl w-[95vw] max-h-[90vh] flex flex-col p-0 overflow-hidden" onInteractOutside={(e) => { if (e.target.closest('.pac-container')) { e.preventDefault(); } }}>
          <DialogHeader className="p-6 pb-2">
            <DialogTitle>{currentCustomer ? 'Edit Customer' : 'Add Customer'}</DialogTitle>
            <DialogDescription>Isi detail pelanggan dan tentukan titik koordinat.</DialogDescription>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto p-6 pt-2">
            <form id="customer-form" onSubmit={handleFormSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2"><Label>Customer Name</Label><Input name="name" value={formData.name} onChange={handleInputChange} required /></div>
                    <div className="space-y-2"><Label>Phone Number</Label><Input name="phone" value={formData.phone} onChange={handleInputChange} placeholder="08..." /></div>
                </div>
                <div className="space-y-2">
                    <Label>Lokasi & Alamat (Cari di Peta)</Label>
                    <LocationPicker onLocationSelect={handleLocationSelect} initialLocation={formData.latitude && formData.longitude ? { lat: formData.latitude, lng: formData.longitude } : null} />
                </div>
                <div className="space-y-2"><Label>Full Address (Teks)</Label><Textarea name="address" value={formData.address} onChange={handleInputChange} placeholder="Details jalan, nomor rumah, patokan..." className="h-20" /></div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2"><Label>Biaya Transport (Rp)</Label><Input type="number" name="default_transport_cost" value={formData.default_transport_cost} onChange={handleInputChange} /></div>
                   <div className="space-y-2">
                        <Label>Status Customer</Label>
                        <Select 
                            value={formData.customer_status} 
                            onValueChange={(v) => setFormData({...formData, customer_status: v})} 
                            required
                        >
                            <SelectTrigger><SelectValue placeholder="Pilih Status" /></SelectTrigger>
                            <SelectContent>
                                {customerStatuses
                                    .filter(status => {
                                        
                                        
                                        if (userRole === 'dropship') {
                                            return validDsStatuses.includes(status);
                                        }
                                        
                                        return true;
                                    })
                                    .map(status => (
                                        <SelectItem key={status} value={status}>{status}</SelectItem>
                                    ))
                                }
                                
                                {userRole === 'dropship' && validDsStatuses.length === 0 && (
                                    <SelectItem value="none" disabled>Skema komisi belum diset Admin</SelectItem>
                                )}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Dropshipper (Dropshipper)</Label>
                      <Popover open={isDsPickerOpen} onOpenChange={setIsDsPickerOpen}>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            role="combobox"
                            disabled={userRole === 'dropship'}
                            className="w-full justify-between font-normal bg-white"
                            >
                            {formData.dropshipper_id 
                              ? dropshippers.find((d) => d.id === formData.dropshipper_id)?.full_name 
                              : "Tanpa Dropshipper (Umum)"}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-[300px] p-0" align="start" onPointerDownOutside={(e) => e.preventDefault()}>
                          <Command>
                            <CommandInput placeholder="Cari Dropshipper..." />
                            <CommandList>
                              <CommandEmpty>Dropshipper tidak ditemukan.</CommandEmpty>
                              <CommandGroup>
                                <CommandItem
                                  value="tanpa-Dropshipper-umum" 
                                  onSelect={() => {
                                      setFormData({ ...formData, dropshipper_id: null });
                                      setIsDsPickerOpen(false);
                                    }}
                                    >
                                  <CheckCircle2 className={`mr-2 h-4 w-4 ${!formData.dropshipper_id ? "opacity-100" : "opacity-0"}`} />
                                  Tanpa Dropshipper (Umum)
                                </CommandItem>
                                {dropshippers.map((ds) => (
                                    <CommandItem
                                    key={ds.id}
                                    value={ds.full_name || ""} 
                                    onSelect={() => {
                                        setFormData({ ...formData, dropshipper_id: ds.id });
                                        setIsDsPickerOpen(false);
                                    }}
                                    >
                                    <CheckCircle2 className={`mr-2 h-4 w-4 ${formData.dropshipper_id === ds.id ? "opacity-100" : "opacity-0"}`} />
                                    {ds.full_name}
                                  </CommandItem>
                                ))}
                              </CommandGroup>
                            </CommandList>

                            
                            {(userRole === 'admin' || userRole === 'super_admin') && (
                                <div className="p-2 border-t">
                                <Button 
                                  type="button" 
                                  variant="ghost" 
                                  size="sm" 
                                  className="w-full justify-start text-primary font-semibold"
                                  onClick={(e) => {
                                      e.preventDefault();
                                      e.stopPropagation(); 
                                      setIsDsPickerOpen(false);
                                      setIsModalDsOpen(true);
                                    }}
                                    >
                                  <Plus className="mr-2 h-4 w-4" /> Add Dropshipper Baru
                                </Button>
                              </div>
                            )}
                          </Command>
                        </PopoverContent>
                      </Popover>
                    </div>
                </div>
            </form>
          </div>
          <DialogFooter className="p-6 pt-2 border-t bg-gray-50/50">
            <Button type="submit" form="customer-form" className="w-full bg-[#f97316] text-white">{currentCustomer ? 'Perbarui' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      
      <WhatsappTemplateSettingsModal 
        isOpen={isTemplateModalOpen} 
        onOpenChange={(open) => {
            setIsTemplateModalOpen(open);
            if (!open) fetchActiveTemplates(); 
        }} 
        />

      <PriceSettingsModal isOpen={isPriceModalOpen} onClose={() => setIsPriceModalOpen(false)} companyId={companyId} statuses={customerStatuses} initialStatus={selectedStatusForPrice} />
        <AddDropshipperModal 
          isOpen={isModalDsOpen} 
          onOpenChange={setIsModalDsOpen} 
          companyId={companyId}
          onSuccess={() => {
              
              const fetchDs = async () => {
                  const { data } = await supabase.from('profiles').select('id, full_name').eq('company_id', companyId).eq('role', 'dropship');
                  setDropshippers(data || []);
                };
                fetchDs();
            }}
            />
    </motion.div>
    
);
};

export default CustomersPage;
