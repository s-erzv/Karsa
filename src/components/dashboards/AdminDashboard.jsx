import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  BarChart, ListOrdered, DollarSign, FileDown, 
  ShoppingCart, TrendingDown, Calculator, Percent 
} from 'lucide-react'; 
import {
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Bar, 
} from "recharts";
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { motion } from 'framer-motion';

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.1 }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
};

const AdminDashboard = ({ profile, data, startDate, setStartDate, endDate, setEndDate }) => {
  const { companyId } = useAuth();
  const [isMobile, setIsMobile] = useState(false);
  
  const { totalSale, totalCogs, totalGrossProfit, totalOrders } = data.monthlySummary; 

  const avgSalesPerOrder = totalOrders > 0 ? totalSale / totalOrders : 0;
  const avgProfitPerOrder = totalOrders > 0 ? totalGrossProfit / totalOrders : 0;

  const formatDisplayDate = (dateString) => {
    try {
        if (!dateString) return 'N/A';
        return format(new Date(dateString), 'd MMM yyyy');
    } catch (e) {
        return 'Invalid Date';
    }
  };

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    handleResize(); 
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleExportProfit = () => {
    if (!data.dailyProfitData || data.dailyProfitData.length === 0) {
        toast.error(`No profit data available for export.`);
        return;
    }

    const exportData = data.dailyProfitData.map(d => ({
        Date: d.date,
        'Revenue (Sale)': d.Revenue,
        'COGS (Cost)': d.COGS,
        'Net Profit': d.Profit,
    }));
    
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daily Profit Report");
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([wbout], { type: 'application/octet-stream' }), `Profit_Report_${startDate}_to_${endDate}.xlsx`);
    toast.success("Profit report exported!");
  };
  
  const formatRupiah = (tick) => {
    if (tick >= 1000000) return `${(tick / 1000000).toFixed(1)} JT`;
    if (tick >= 1000) return `${(tick / 1000).toFixed(0)} K`;
    return tick;
  };
  
  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
        const formatter = new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        });

        return (
            <div className="bg-white p-3 border shadow-lg text-sm rounded-md space-y-1">
                <p className="font-semibold text-[#f97316]">{format(new Date(label), 'd MMM yyyy')}</p>
                {payload.sort((a, b) => b.value - a.value).map((p, index) => (
                    <p key={index} style={{ color: p.color }}>
                        {p.name}: <strong>{formatter.format(p.value)}</strong>
                    </p>
                ))}
            </div>
        );
    }
    return null;
  };

  return (
    <div className="space-y-10 container mx-auto md:p-8 max-w-7xl font-sans"> 
      {/* Header */}
      <motion.div 
        initial="hidden" 
        animate="show" 
        variants={itemVariants}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6"
      >
        <div className="space-y-2">
          <h2 className="text-4xl font-bold text-slate-900 tracking-tight">
            Hello, {profile.full_name?.split(' ')[0]}! 
          </h2>
          <p className="text-slate-500 font-medium text-lg leading-relaxed">
            Welcome back. Here is your organization's performance overview.
          </p>
        </div>
      </motion.div>
      
      <motion.div variants={containerVariants} initial="hidden" animate="show" className="space-y-10">
          {/* Performance Analysis Filter */}
          <motion.div variants={itemVariants}>
            <Card className="p-8 border-white/50 shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/70 backdrop-blur-xl rounded-[2.5rem]">
                <div className="flex items-center gap-4 mb-8">
                    <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                      <BarChart className="h-6 w-6" />
                    </div>
                    <h3 className="text-xl font-bold text-slate-900">Performance Analysis</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                    <div className="space-y-3">
                        <Label className="text-xs font-bold text-slate-400 tracking-widest uppercase">Start Date</Label>
                        <Input 
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="h-12 bg-white border-slate-100 rounded-2xl focus:ring-primary/20 focus:border-primary/30 transition-all shadow-sm px-4"
                        />
                    </div>
                    <div className="space-y-3">
                        <Label className="text-xs font-bold text-slate-400 tracking-widest uppercase">End Date</Label>
                        <Input 
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="h-12 bg-white border-slate-100 rounded-2xl focus:ring-primary/20 focus:border-primary/30 transition-all shadow-sm px-4"
                        />
                    </div>
                </div>
                <p className="mt-8 text-xs text-slate-400 font-medium tracking-wide">
                    Showing data from <span className="text-slate-900 font-bold">{formatDisplayDate(startDate)}</span> to <span className="text-slate-900 font-bold">{formatDisplayDate(endDate)}</span>
                </p>
            </Card>
          </motion.div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {/* Sales Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-0 shadow-2xl shadow-orange-100 bg-primary text-white rounded-[2.5rem] overflow-hidden relative group transition-all hover:scale-[1.02]">
                <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20 transition-transform group-hover:scale-110"></div>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10 relative z-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-orange-100/80">Total Sales</CardTitle>
                  <div className="p-3 bg-white/10 rounded-2xl">
                    <ShoppingCart className="h-5 w-5 text-white" />
                  </div>
                </CardHeader>
                <CardContent className="px-10 pb-10 relative z-10">
                  <div className="text-5xl font-bold tracking-tight">{formatRupiah(totalSale)}</div>
                  <p className="text-sm text-orange-100/70 mt-4 font-medium leading-relaxed">Gross revenue from completed sales.</p>
                </CardContent>
              </Card>
            </motion.div>
            
            {/* COGS Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-0 shadow-2xl shadow-slate-200 bg-slate-900 text-white rounded-[2.5rem] overflow-hidden relative group transition-all hover:scale-[1.02]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-500">Total Cost</CardTitle>
                  <div className="p-3 bg-white/5 rounded-2xl">
                    <TrendingDown className="h-5 w-5 text-slate-400" />
                  </div>
                </CardHeader>
                <CardContent className="px-10 pb-10">
                  <div className="text-5xl font-bold tracking-tight">{formatRupiah(totalCogs)}</div>
                  <p className="text-sm text-slate-500 mt-4 font-medium leading-relaxed">Cost of goods sold and direct expenses.</p>
                </CardContent>
              </Card>
            </motion.div>

            {/* Profit Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-white shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-xl border-slate-100 rounded-[2.5rem] overflow-hidden group transition-all hover:scale-[1.02]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-400">Gross Profit</CardTitle>
                  <div className="p-2 bg-green-50 rounded-2xl text-green-500">
                      <DollarSign className="h-5 w-5" />
                  </div>
                </CardHeader>
                <CardContent className="px-10 pb-10">
                  <div className="text-5xl font-bold tracking-tight text-green-600">{formatRupiah(totalGrossProfit)}</div>
                  <p className="text-sm text-slate-400 mt-4 font-medium leading-relaxed">Net earnings before operating expenses.</p>
                </CardContent>
              </Card>
            </motion.div>

            {/* Orders Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-white shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-xl rounded-[2.5rem]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-400">Completed Orders</CardTitle>
                  <ListOrdered className="h-5 w-5 text-slate-300" />
                </CardHeader>
                <CardContent className="px-10 pb-10">
                  <div className="text-5xl font-bold tracking-tight text-slate-900">{totalOrders}</div>
                  <p className="text-sm text-slate-400 mt-4 font-medium">Successful deliveries processed.</p>
                </CardContent>
              </Card>
            </motion.div>

            {/* Avg Sales Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-white shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-xl rounded-[2.5rem]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-400">Average Ticket</CardTitle>
                  <Calculator className="h-5 w-5 text-slate-300" />
                </CardHeader>
                <CardContent className="px-10 pb-10">
                  <div className="text-5xl font-bold tracking-tight text-slate-900">{formatRupiah(avgSalesPerOrder)}</div>
                  <p className="text-sm text-slate-400 mt-4 font-medium">Average sales revenue per order.</p>
                </CardContent>
              </Card>
            </motion.div>

            {/* Unit Margin Card */}
            <motion.div variants={itemVariants}>
              <Card className="border-white shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-xl rounded-[2.5rem]">
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2 p-10">
                  <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-400">Unit Margin</CardTitle>
                  <Percent className="h-5 w-5 text-primary" />
                </CardHeader>
                <CardContent className="px-10 pb-10">
                  <div className="text-5xl font-bold tracking-tight text-primary">{formatRupiah(avgProfitPerOrder)}</div>
                  <p className="text-sm text-slate-400 mt-4 font-medium">Average profit per transaction.</p>
                </CardContent>
              </Card>
            </motion.div>
            
            {/* Chart Analysis */}
            {!isMobile && (
              <motion.div variants={itemVariants} className="col-span-full">
                <Card className="border-white shadow-[0_20px_50px_rgba(0,0,0,0.04)] bg-white/80 backdrop-blur-xl rounded-[3rem] overflow-hidden">
                  <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-10 border-b border-slate-50/50">
                      <div className="space-y-2">
                          <CardTitle className="text-2xl font-bold tracking-tight flex items-center gap-4">
                              <div className="p-2 bg-primary rounded-xl text-white">
                                <BarChart className="h-6 w-6" />
                              </div>
                              Revenue Stream Insights
                          </CardTitle>
                          <p className="text-base text-slate-400 font-medium">Financial performance trends and profit margins.</p>
                      </div>
                      <Button 
                          onClick={handleExportProfit} 
                          className="mt-6 sm:mt-0 bg-slate-900 text-white hover:bg-slate-800 font-bold rounded-2xl px-8 h-14 transition-all shadow-xl shadow-slate-200"
                          disabled={!data.dailyProfitData || data.dailyProfitData.length === 0}
                      >
                          <FileDown className="h-5 w-5 mr-3" /> Export Analytics
                      </Button>
                  </CardHeader>
                  <CardContent className="h-[450px] p-10">
                      {data.dailyProfitData && data.dailyProfitData.length > 0 ? (
                          <ResponsiveContainer width="100%" height="100%">
                              <ComposedChart
                                  data={data.dailyProfitData}
                                  margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                              >
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                  <XAxis 
                                      dataKey="date" 
                                      tickFormatter={(dateStr) => format(new Date(dateStr), 'MMM d')} 
                                      stroke="#cbd5e1"
                                      fontSize={12}
                                      fontWeight={600}
                                      tickLine={false}
                                      axisLine={false}
                                  /> 
                                  <YAxis 
                                      yAxisId="left"
                                      stroke="#f97316"
                                      tickFormatter={formatRupiah} 
                                      fontSize={12}
                                      fontWeight={600}
                                      tickLine={false}
                                      axisLine={false}
                                      width={60}
                                  /> 
                                  <YAxis 
                                      yAxisId="right"
                                      orientation="right" 
                                      stroke="#22c55e"
                                      tickFormatter={formatRupiah} 
                                      fontSize={12}
                                      fontWeight={600}
                                      tickLine={false}
                                      axisLine={false}
                                      width={60}
                                  />
                                  <Tooltip content={<CustomTooltip />} />
                                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '30px', fontSize: '13px', fontWeight: 600 }} />
                                  
                                  <Bar yAxisId="left" dataKey="Revenue" name="Net Sales" fill="#f97316" radius={[6, 6, 0, 0]} barSize={16} />
                                  <Bar yAxisId="left" dataKey="COGS" name="Cost of Sales" fill="#e2e8f0" radius={[6, 6, 0, 0]} barSize={16} />
                                  <Line 
                                      yAxisId="right" 
                                      type="monotone" 
                                      dataKey="Profit" 
                                      name="Gross Profit" 
                                      stroke="#22c55e" 
                                      strokeWidth={4} 
                                      dot={{ r: 5, fill: '#22c55e', strokeWidth: 2, stroke: '#fff' }}
                                      activeDot={{ r: 8, strokeWidth: 0 }}
                                  />
                              </ComposedChart>
                          </ResponsiveContainer>
                      ) : (
                          <div className="flex flex-col items-center justify-center h-full text-gray-300 gap-4">
                              <BarChart className="h-16 w-16 opacity-20" />
                              <p className="font-semibold text-gray-400 text-lg text-center">No Data for this Period</p>
                          </div>
                      )}
                  </CardContent>
                </Card>
              </motion.div>
            )} 
          </div> 
      </motion.div>
    </div>
  );
};

export default AdminDashboard;