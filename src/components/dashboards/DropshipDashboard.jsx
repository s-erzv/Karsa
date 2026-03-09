import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Bar, Line, Legend } from "recharts";
import { ListOrdered, DollarSign, Loader2, Calculator, ShoppingCart, ArrowRight, BarChart, Wallet, ArrowUpCircle, Clock, CheckCircle, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';

const DropshipDashboard = () => {
  const { userId: currentUserId, userProfile, companyId, userRole } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  
  const impersonatedId = searchParams.get('as');
  const isAdminSession = userRole === 'admin' || userRole === 'super_admin';
  const targetUserId = (isAdminSession && impersonatedId) ? impersonatedId : currentUserId;
  const isImpersonating = isAdminSession && !!impersonatedId;

  const [startDate, setStartDate] = useState(new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  
  const [loading, setLoading] = useState(true);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [isSubmittingWithdraw, setIsSubmittingWithdraw] = useState(false);

  const [dashboardData, setDashboardData] = useState({
    summary: { totalSales: 0, totalCommission: 0, totalOrders: 0, avgCommPerOrder: 0 },
    balances: { pending: 0, available: 0, targetName: '' }, 
    dailyStats: [],
    recentOrders: []
  });

  const formatRupiah = (val) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);

  const fetchDashboardData = useCallback(async () => {
    if (!targetUserId) return;
    setLoading(true);
    try {
      
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('balance_pending, balance_available, full_name')
        .eq('id', targetUserId)
        .single();

      if (profileError) throw profileError;

      
      const { data: orders, error } = await supabase
        .from('orders')
        .select(`
          id, grand_total, dropshipper_commission, status, created_at, invoice_number,
          customers (name)
        `)
        .eq('dropshipper_id', targetUserId)
        .gte('created_at', `${startDate}T00:00:00`)
        .lte('created_at', `${endDate}T23:59:59`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      let totalSales = 0;
      let totalCommissionInPeriod = 0;
      const dailyMap = {};

      orders.forEach(order => {
        const comm = parseFloat(order.dropshipper_commission) || 0;
        const sale = parseFloat(order.grand_total) || 0;
        
        totalSales += sale;
        totalCommissionInPeriod += comm;

        const dateKey = format(new Date(order.created_at), 'yyyy-MM-dd');
        if (!dailyMap[dateKey]) dailyMap[dateKey] = { date: dateKey, Revenue: 0, Commission: 0 };
        dailyMap[dateKey].Revenue += sale;
        dailyMap[dateKey].Commission += comm;
      });

      setDashboardData({
        summary: { 
            totalSales, 
            totalCommission: totalCommissionInPeriod, 
            totalOrders: orders.length,
            avgCommPerOrder: orders.length > 0 ? totalCommissionInPeriod / orders.length : 0
        },
        balances: {
            pending: parseFloat(profile.balance_pending || 0),
            available: parseFloat(profile.balance_available || 0),
            targetName: profile.full_name
        },
        dailyStats: Object.values(dailyMap).sort((a, b) => new Date(a.date) - new Date(b.date)),
        recentOrders: orders.slice(0, 5)
      });
    } catch (err) {
      toast.error("Failed memuat data dashboard");
    } finally {
      setLoading(false);
    }
  }, [targetUserId, startDate, endDate]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  const handleWithdrawRequest = async () => {
    if (isImpersonating) return toast.error("Admin tidak dapat melakukan penarikan dana.");
    
    const amount = parseFloat(withdrawAmount);
    if (!amount || amount <= 0) return toast.error("Nominal tidak valid");
    
    if (amount > dashboardData.balances.pending) {
      return toast.error("Nominal melebihi Dana Tertunda Anda");
    }

    setIsSubmittingWithdraw(true);
    try {
      
      const { error: requestError } = await supabase
        .from('payout_requests')
        .insert({
          dropshipper_id: targetUserId,
          company_id: companyId,
          amount: amount,
          status: 'pending',
          bank_account_info: { name: userProfile?.full_name }
        });

      if (requestError) throw requestError;

      
      const { data: admins } = await supabase
        .from('profiles')
        .select('id')
        .eq('company_id', companyId)
        .in('role', ['admin', 'super_admin']);

      if (admins && admins.length > 0) {
        await supabase.functions.invoke('send-onesignal-push', {
          body: {
            user_ids: admins.map(a => a.id),
            title: "💰 Pengajuan Cair Dana!",
            message: `${userProfile?.full_name} meminta pencairan ${formatRupiah(amount)}`,
            data: { route: '/financials', type: 'payout_request' }
          }
        });
      }

      toast.success("Pengajuan dikirim! Admin telah dinotifikasi.");
      setIsWithdrawModalOpen(false);
      setWithdrawAmount('');
      fetchDashboardData(); 
    } catch (err) {
      toast.error("Failed mengirim pengajuan");
    } finally {
      setIsSubmittingWithdraw(false);
    }
  };

  if (loading && dashboardData.recentOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[60vh] gap-4">
        <Loader2 className="h-8 w-8 animate-spin text-[#f97316]" />
        <p className="text-muted-foreground text-sm italic">Memuat data dompet...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 container mx-auto md:p-8 max-w-7xl"> 
      
      
      {isImpersonating && (
        <div className="bg-orange-600 text-white px-5 py-3 rounded-2xl flex justify-between items-center shadow-lg border border-orange-400">
          <div className="flex items-center gap-3">
            <ShieldAlert className="h-5 w-5 animate-pulse" />
            <p className="text-sm font-semibold">Mode Pantau: Melihat Dashboard {dashboardData.balances.targetName}</p>
          </div>
          <Button size="sm" variant="secondary" className="h-8 text-[11px] font-semibold" onClick={() => navigate('/settings')}>Back ke Settings</Button>
        </div>
      )}

      
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div className="space-y-1">
          <h2 className="text-3xl font-semibold  text-gray-900">
            Halo, {isImpersonating ? dashboardData.balances.targetName?.split(' ')[0] : userProfile?.full_name?.split(' ')[0]}!
          </h2>
          <p className="text-muted-foreground text-sm font-medium">Kelola komisi dan pantau performa jualan Anda.</p>
        </div>
        
        
        {!isImpersonating && (
          <Button onClick={() => setIsWithdrawModalOpen(true)} className="bg-gray-900 hover:bg-gray-800 text-white shadow-lg px-6 rounded-xl">
              <ArrowUpCircle className="mr-2 h-4 w-4" /> Ajukan Pencairan
          </Button>
        )}
      </div>

      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="relative overflow-hidden border-0 shadow-md bg-white ring-1 ring-gray-200 py-4 rounded-2xl">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-emerald-500" />
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardDescription className="text-xs font-semibold  tracking-wider text-gray-500">Dana Tertunda</CardDescription>
              <Clock className="h-4 w-4 text-emerald-500 opacity-60" />
            </div>
            <CardTitle className="text-2xl font-semibold text-emerald-600">{formatRupiah(dashboardData.balances.pending)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[10px] pl-6 text-muted-foreground italic font-medium">Komisi dalam antrean / sedang diajukan.</p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 shadow-md bg-white ring-1 ring-gray-200 py-4 rounded-2xl">
          <div className="absolute top-0 left-0 w-1.5 h-full bg-amber-500" />
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardDescription className="text-xs font-semibold  tracking-wider text-gray-500">Dana Cair</CardDescription>
              <CheckCircle className="h-4 w-4 text-amber-500 opacity-60" />
            </div>
            <CardTitle className="text-2xl font-semibold text-amber-600">{formatRupiah(dashboardData.balances.available)}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[10px] pl-6 text-muted-foreground italic font-medium">Komisi yang sudah dikirim admin ke rekening Anda.</p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-0 shadow-md bg-gray-900 text-white py-4 rounded-2xl">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-start">
              <CardDescription className="text-xs font-semibold  tracking-wider text-gray-300">Total Komisi</CardDescription>
              <Wallet className="h-4 w-4 text-white opacity-40" />
            </div>
            <CardTitle className="text-2xl font-semibold">
                {formatRupiah(dashboardData.balances.pending + dashboardData.balances.available)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[10px] pl-6 text-gray-400 italic font-medium">Akumulasi seluruh pendapatan Anda.</p>
          </CardContent>
        </Card>
      </div>

      
      <Card className="p-5 border-0 shadow-sm bg-gray-50/50 ring-1 ring-gray-200 rounded-2xl">
          <CardTitle className="text-sm font-semibold mb-4 flex items-center gap-2 text-gray-700  ">
              <BarChart className="h-4 w-4" /> Filter Analisis Periode
          </CardTitle>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label className="text-[10px] font-semibold text-gray-500 ">Mulai</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="h-10 text-sm bg-white border-gray-200 rounded-xl" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[10px] font-semibold text-gray-500 ">Sampai</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="h-10 text-sm bg-white border-gray-200 rounded-xl" />
            </div>
          </div>
      </Card>

      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="Sales Periode" value={formatRupiah(dashboardData.summary.totalSales)} icon={<ShoppingCart className="h-4 w-4" />} />
        <StatCard title="Komisi Periode" value={formatRupiah(dashboardData.summary.totalCommission)} icon={<DollarSign className="h-4 w-4" />} />
        <StatCard title="Total Order" value={dashboardData.summary.totalOrders} icon={<ListOrdered className="h-4 w-4" />} />
        <StatCard title="Avg. Komisi" value={formatRupiah(dashboardData.summary.avgCommPerOrder)} icon={<Calculator className="h-4 w-4" />} />
      </div>

      
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <Card className="xl:col-span-2 border shadow-sm ring-1 ring-gray-200 rounded-2xl overflow-hidden">
          <CardHeader className="p-5 border-b bg-gray-50/30">
            <CardTitle className="text-base font-semibold text-gray-800">Grafik Performa Komisi</CardTitle>
          </CardHeader>
          <CardContent className="h-[350px] p-4">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={dashboardData.dailyStats}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="date" tickFormatter={(d) => format(new Date(d), 'dd/MM')} style={{fontSize: '10px', fontWeight: 'bold'}} />
                <YAxis tickFormatter={(v) => v >= 1000 ? `${v/1000}k` : v} style={{fontSize: '10px', fontWeight: 'bold'}} />
                <Tooltip 
                  formatter={(v) => formatRupiah(v)}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                />
                <Legend iconType="circle" />
                <Bar dataKey="Revenue" name="Omzet" fill="#1e293b" radius={[4, 4, 0, 0]} barSize={20} />
                <Line type="monotone" dataKey="Commission" name="Komisi" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
              </ComposedChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border shadow-sm ring-1 ring-gray-200 rounded-2xl overflow-hidden">
          <CardHeader className="p-5 border-b bg-gray-50/30">
            <CardTitle className="text-base font-semibold text-gray-800">Order Terakhir</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pt-3">
            <div className="space-y-1">
              {dashboardData.recentOrders.map((order) => (
                <div key={order.id} onClick={() => navigate(`/orders/${order.id}`)} className="flex items-center justify-between p-3 rounded-xl hover:bg-gray-50 cursor-pointer transition-all group">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-gray-100 rounded-lg group-hover:bg-gray-900 group-hover:text-white transition-colors">
                      <ShoppingCart className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-800 leading-none">{order.customers?.name || 'Customer'}</p>
                      <p className="text-[10px] text-gray-400 mt-1.5 font-semibold">#{order.invoice_number || 'DRAFT'}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-semibold text-emerald-600">+{formatRupiah(order.dropshipper_commission)}</p>
                    <Badge variant="secondary" className="text-[9px] h-4 font-semibold bg-gray-100 text-gray-600 border-0 ">{order.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      
      <Dialog open={isWithdrawModalOpen} onOpenChange={setIsWithdrawModalOpen}>
        <DialogContent className="sm:max-w-[400px] rounded-3xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Ajukan Pencairan</DialogTitle>
            <DialogDescription className="text-sm">
              Saldo tertunda yang bisa diajukan: <span className="font-semibold text-gray-900">{formatRupiah(dashboardData.balances.pending)}</span>
            </DialogDescription>
          </DialogHeader>
          <div className="py-6">
            <div className="space-y-2">
              <Label htmlFor="amount" className="text-xs font-semibold  text-gray-500">Nominal yang ingin dicairkan</Label>
              <div className="relative">
                <div className="absolute left-4 top-1/2 -trangray-y-1/2 text-sm font-semibold text-gray-400">Rp</div>
                <Input
                  id="amount"
                  type="number"
                  placeholder="Enterkan jumlah"
                  className="pl-11 h-12 text-lg font-semibold rounded-2xl border-gray-200"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                />
              </div>
              <p className="text-[10px] text-gray-400 font-medium">*Dana akan diverifikasi admin sebelum masuk ke saldo 'Cair'.</p>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setIsWithdrawModalOpen(false)} className="rounded-xl font-semibold">Cancel</Button>
            <Button onClick={handleWithdrawRequest} disabled={isSubmittingWithdraw} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold h-11 flex-1 sm:flex-none px-8">
              {isSubmittingWithdraw ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : "Kirim Pengajuan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const StatCard = ({ title, value, icon }) => (
  <Card className="border-0 shadow-none ring-1 ring-gray-200 rounded-2xl bg-white/60">
    <CardContent className="p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between">
            <p className="text-[9px] font-semibold  text-gray-400 tracking-wider">{title}</p>
            <div className="text-gray-300">{icon}</div>
        </div>
        <p className="text-base font-semibold text-gray-900">{value}</p>
    </CardContent>
  </Card>
);

export default DropshipDashboard;