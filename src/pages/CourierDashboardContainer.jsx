import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Truck, UserCircle2, Loader2, ListOrdered } from 'lucide-react'; 
import UserDashboard from '@/components/dashboards/UserDashboard';
import { toast } from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

const LAST_SELECTED_COURIER = 'lastSelectedCourierId';
const ALL_ORDERS_ID = 'all';

const CourierDashboardContainer = () => {
    const { companyId } = useAuth();
    const [couriers, setCouriers] = useState([]);
    const [selectedUserId, setSelectedUserId] = useState(() => {
        const savedId = localStorage.getItem(LAST_SELECTED_COURIER);
        return savedId === ALL_ORDERS_ID ? ALL_ORDERS_ID : savedId;
    });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchCouriers = async () => {
            if (!companyId) return;
            setLoading(true);
            const { data, error } = await supabase
                .from('profiles')
                .select('id, full_name, role')
                .eq('company_id', companyId)
                .eq('role', 'user'); 
            
            if (error) {
                console.error("Error fetching couriers:", error);
                toast.error("Failed to load staff list.");
            } else {
                const fetchedCouriers = data || [];
                const allOptions = [
                    { id: ALL_ORDERS_ID, full_name: 'All Orders' },
                    ...fetchedCouriers
                ];
                setCouriers(allOptions);

                const savedIdIsValid = allOptions.some(c => c.id === selectedUserId);
                if (!selectedUserId || !savedIdIsValid) {
                     const defaultId = ALL_ORDERS_ID;
                     setSelectedUserId(defaultId);
                     localStorage.setItem(LAST_SELECTED_COURIER, defaultId);
                }
            }
            setLoading(false);
        };
        fetchCouriers();
    }, [companyId]);

    const handleUserChange = (newId) => {
        setSelectedUserId(newId);
        localStorage.setItem(LAST_SELECTED_COURIER, newId);
    };

    if (loading) {
        return (
            <div className="flex flex-col justify-center items-center py-20 gap-4">
                <Loader2 className="h-10 w-10 animate-spin text-primary" />
                <p className="text-slate-400 font-medium">Loading staff dashboard...</p>
            </div>
        );
    }

    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-10 container mx-auto md:p-8 max-w-7xl font-sans"
        >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                <div className="space-y-1">
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight flex items-center gap-3">
                        <UserCircle2 className="h-8 w-8 text-primary" />
                        Staff Performance
                    </h1>
                    <p className="text-sm text-slate-400 font-medium">Monitor delivery status and staff task assignments.</p>
                </div>

                <Card className="p-2 border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white/70 backdrop-blur-xl rounded-2xl flex items-center gap-4 px-4 h-14">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-widest whitespace-nowrap">View for:</span>
                    <Select onValueChange={handleUserChange} value={selectedUserId || ''}>
                        <SelectTrigger className="w-full md:w-[200px] border-0 bg-transparent shadow-none font-bold text-slate-900 focus:ring-0">
                            <SelectValue placeholder="Select Staff" />
                        </SelectTrigger>
                        <SelectContent className="rounded-2xl border-slate-100 shadow-2xl p-2">
                            {couriers.map(courier => (
                                <SelectItem key={courier.id} value={courier.id} className="rounded-xl px-3 py-2.5 text-sm font-medium">
                                    {courier.full_name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Card>
            </div>
            
            <AnimatePresence mode="wait">
                <motion.div
                    key={selectedUserId}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.4 }}
                >
                    {selectedUserId ? ( 
                        <UserDashboard 
                            userId={selectedUserId} 
                            isAllOrdersMode={selectedUserId === ALL_ORDERS_ID} 
                        />
                    ) : (
                        <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2.5rem] p-20 flex flex-col items-center justify-center gap-4 text-center">
                            <div className="p-6 bg-slate-50 rounded-full">
                                <Truck className="h-12 w-12 text-slate-200" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="text-lg font-bold text-slate-400">Selection Required</h3>
                                <p className="text-sm text-slate-300 font-medium max-w-xs">
                                    Please select a staff member or 'All Orders' to view the relevant assignment data.
                                </p>
                            </div>
                        </Card>
                    )}
                </motion.div>
            </AnimatePresence>
        </motion.div>
    );
};

export default CourierDashboardContainer;