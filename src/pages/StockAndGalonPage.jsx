import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { cn } from '@/lib/utils';
import { useAuth } from '../contexts/AuthContext';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'react-hot-toast';
import { Loader2, Package, RefreshCw, FileText, Search } from 'lucide-react'; 
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { motion } from 'framer-motion';

const StockAndGalonPage = () => {
  const { companyId, userProfile } = useAuth();
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [debts, setDebts] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState(null);
  const [movements, setMovements] = useState([]);
  const [manualMovements, setManualMovements] = useState([]);
  
  const [currentProductStock, setCurrentProductStock] = useState(0);
  const [currentEmptyBottleStock, setCurrentEmptyBottleStock] = useState(0);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeStockTab, setActiveStockTab] = useState('summary');

  
  const [productSearchQuery, setProductSearchQuery] = useState('');

  
  const [isDebtDetailsModalOpen, setIsDebtDetailsModalOpen] = useState(false);
  const [selectedDebtCustomer, setSelectedDebtCustomer] = useState(null);
  const [debtHistory, setDebtHistory] = useState([]); 
  
  const [newMovementForm, setNewMovementForm] = useState({
    type: 'masuk',
    qty: '',
    notes: '',
    movement_for: 'product_stock',
  });

  const [expandedCustomerId, setExpandedCustomerId] = useState(null);

  useEffect(() => {
    if (companyId) {
      fetchProducts();
    }
    
  }, [companyId]);

  useEffect(() => {
    if (selectedProductId) {
      fetchStockValues(selectedProductId);
      fetchMovements(selectedProductId);
      const selectedProduct = products.find((p) => p.id === selectedProductId);
      if (selectedProduct && selectedProduct.is_returnable) {
        fetchGalonDebts(selectedProductId);
      } else {
        setDebts([]);
      }
    }
    
  }, [selectedProductId, products]);

  const fetchProducts = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('products')
      .select('*, is_returnable, empty_bottle_stock')
      .eq('company_id', companyId)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      console.error('Error fetching products:', error);
      toast.error('Failed memuat daftar produk.');
    } else {
      setProducts(data || []);
      if (data && data.length > 0) {
        setSelectedProductId(data[0].id);
      } else {
        setSelectedProductId(null);
      }
    }
    setLoading(false);
  };
  
  const fetchStockValues = async (productId) => {
    const { data, error } = await supabase
      .from('products')
      .select('stock, empty_bottle_stock')
      .eq('id', productId)
      .single();
    
    if (error) {
        console.error('Error fetching stock values:', error);
        setCurrentProductStock(0);
        setCurrentEmptyBottleStock(0);
    } else {
        setCurrentProductStock(Number(data?.stock || 0));
        setCurrentEmptyBottleStock(Number(data?.empty_bottle_stock || 0));
    }
  };

  const fetchMovements = async (productId) => {
    setLoading(true);
    const { data: movementsData, error } = await supabase
      .from('stock_movements')
      .select(`
        *,
        products (name),
        user:user_id(full_name), 
        orders (id, invoice_number, customers(name, phone))
      `)
      .eq('product_id', productId)
      .order('movement_date', { ascending: false });

    if (error) {
      console.error('Error fetching movements:', error);
      toast.error('Failed memuat data pergerakan stok.');
    } else {
      const list = movementsData || [];
      setMovements(list);
      setManualMovements(list.filter((m) => 
        ['masuk', 'keluar', 'penyesuaian_stok'].includes(m.type)
      ));
    }
    setLoading(false);
  };

  const fetchCustomerDebtHistory = async (customerId, productId) => {
    setLoading(true);
    
    const { data, error } = await supabase
      .from('order_galon_items')
      .select(`
        order:orders(
          id, 
          created_at, 
          delivered_at, 
          invoice_number, 
          customer:customer_id(name)
        ),
        returned_qty,
        borrowed_qty,
        purchased_empty_qty
      `)
      .eq('product_id', productId)
      .eq('order.customer_id', customerId)
      .eq('order.company_id', companyId)
      .or('returned_qty.gt.0,borrowed_qty.gt.0,purchased_empty_qty.gt.0');

    if (error) {
      console.error('Error fetching debt history:', error);
      toast.error('Failed memuat riwayat Hutang.');
      setLoading(false);
      return;
    }
    
    
    const sortedData = (data || []).sort((a, b) => {
        
        const dateA = a.order?.delivered_at || a.order?.created_at || '';
        const dateB = b.order?.delivered_at || b.order?.created_at || '';
        return new Date(dateA).getTime() - new Date(dateB).getTime();
    });

    setDebtHistory(sortedData);
    setLoading(false);
  };
  
  const handleDebtRowClick = (customerData, productData) => {
      setSelectedDebtCustomer({ 
          ...customerData, 
          product_name: productData.product_name,
          product_id: productData.product_id,
          outstanding: productData.outstanding,
          surplus: productData.surplus, 
      });
      fetchCustomerDebtHistory(customerData.id, productData.product_id);
      setIsDebtDetailsModalOpen(true);
  };
  
  const fetchGalonDebts = async (productId) => { 
    if (!productId) {
      setDebts([]);
      setRefreshing(false);
      return;
    }
    setRefreshing(true);

    const { data, error } = await supabase
      .from('order_galon_items')
      .select(`
        order:orders(  
          id,
          created_at,
          delivered_at,
          customer:customer_id(id, name, phone),
          order_items(qty, product_id)
        ),
        product:product_id(id, name),
        returned_qty,
        borrowed_qty,
        purchased_empty_qty 
      `)
      .eq('product_id', productId) 
      .eq('order.company_id', companyId)
      .or('borrowed_qty.gt.0,returned_qty.gt.0,purchased_empty_qty.gt.0');

    if (error) {
      console.error('Error fetching Product Returnable debts:', error);
      toast.error('Failed memuat data Hutang Product Returnable.');
      setDebts([]);
      setRefreshing(false);
      return;
    }

    
    const grouped = (data || []).reduce((acc, row) => {
        
        if (!row.order || !row.order.customer) {
            return acc;
        }

        const customerId = row.order.customer.id;
        const customerName = row.order.customer.name;
        const customerPhone = row.order.customer.phone;
        const prodId = row.product.id;
        const productName = row.product.name;
        
        
        const orderedItem = Array.isArray(row.order.order_items) 
            ? row.order.order_items.find(item => item.product_id === prodId)
            : row.order.order_items; 
        
        const orderedQty = Number(orderedItem?.qty || 0);

        if (!acc[customerId]) {
            acc[customerId] = {
                id: customerId,
                name: customerName,
                phone: customerPhone,
                products_debt: {},
                total_debt: 0,
                total_credit: 0, 
            };
        }
        if (!acc[customerId].products_debt[prodId]) {
            acc[customerId].products_debt[prodId] = {
                product_id: prodId,
                product_name: productName,
                _events: [],
                outstanding: 0,
                surplus: 0, 
            };
        }

        const pd = acc[customerId].products_debt[prodId];
        
        
        const returned = Number(row.returned_qty || 0);
        const purchased = Number(row.purchased_empty_qty || 0);
        const borrowed = Number(row.borrowed_qty || 0); 
        
        
        let netDebtChange = 0;
        
        if (borrowed > 0) {
            
            netDebtChange = borrowed; 
        } else {
            
            const netCustomerSupply = returned + purchased;
            const netChangeCalc = orderedQty - netCustomerSupply; 
            
            
            if (netChangeCalc < 0) {
                netDebtChange = netChangeCalc; 
            }
        }
        
        
        
        if (!acc[customerId].products_debt[prodId]._events_map) {
            acc[customerId].products_debt[prodId]._events_map = new Map();
        }

        acc[customerId].products_debt[prodId]._events_map.set(row.order.id, {
            
            date: row.order?.delivered_at || row.order?.created_at || '', 
            id: row.order.id,
            net_change: netDebtChange,
        });

        return acc;
    }, {});
    
    
    const finalDebts = [];

    Object.values(grouped).forEach((cust) => {
        let cumulativeDebtForCustomer = 0; 
        let cumulativeCreditForCustomer = 0; 
        
        Object.values(cust.products_debt).forEach((pd) => {
            
            
            pd._events = Array.from(pd._events_map.values());
            delete pd._events_map;

            
            pd._events.sort((a, b) => {
                const ta = a.date ? new Date(a.date).getTime() : 0;
                const tb = b.date ? new Date(b.date).getTime() : 0;
                if (ta !== tb) return ta - tb;
                return String(a.id).localeCompare(String(b.id)); 
            });
            
            let balance = 0;
            for (const ev of pd._events) {
                balance += ev.net_change; 
            }
            
            
            pd.outstanding = Math.max(0, balance);
            pd.surplus = Math.max(0, -balance); 
            
            cumulativeDebtForCustomer += pd.outstanding;
            cumulativeCreditForCustomer += pd.surplus; 
            
            delete pd._events;
        });

        cust.total_debt = cumulativeDebtForCustomer;
        cust.total_credit = cumulativeCreditForCustomer; 
        
        
        if (cust.total_debt > 0 || cust.total_credit > 0) {
             finalDebts.push(cust);
        }
    });

    setDebts(finalDebts);
    setRefreshing(false);
  };
  
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setNewMovementForm({ ...newMovementForm, [name]: value });
  };
  
  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const { type, qty, notes, movement_for } = newMovementForm;
    const qtyValue = parseFloat(qty);
    
    if (movement_for === 'product_stock') {
      const { error: rpcError } = await supabase.rpc('update_product_stock', {
        product_id: selectedProductId,
        qty_to_add: type === 'masuk' ? qtyValue : -qtyValue,
      });

      if (rpcError) {
        console.error('Error updating product stock:', rpcError);
        toast.error('Failed memperbarui stok produk.');
        setLoading(false);
        return;
      }
      
    } else { 
      const { error: rpcError } = await supabase.rpc('update_empty_bottle_stock', {
        product_id: selectedProductId,
        qty_to_add: type === 'masuk' ? qtyValue : -qtyValue,
      });
      
      if (rpcError) {
        console.error('Error updating empty bottle stock:', rpcError);
        toast.error('Failed memperbarui stok Kemasan Returnable.');
        setLoading(false);
        return;
      }
    }

    
    const { error: insertError } = await supabase
      .from('stock_movements')
      .insert({
        product_id: selectedProductId,
        qty: qtyValue,
        type: type === 'masuk' ? 'masuk' : 'keluar',
        notes: `Penyesuaian manual: ${notes}`,
        company_id: companyId,
        user_id: userProfile.id, 
      });
    
    if (insertError) {
      console.error('Error adding movement:', insertError);
      toast.error('Failed mencatat pergerakan stok.');
    } else {
      toast.success('Penyesuaian stok berhasil dicatat!');
      setNewMovementForm({ type: 'masuk', qty: '', notes: '', movement_for: 'product_stock' });
      fetchProducts();
    }
    setLoading(false);
  };
  
  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const isReturnable = selectedProduct?.is_returnable;

  const toggleRow = (customerId) => {
    setExpandedCustomerId(expandedCustomerId === customerId ? null : customerId);
  };
  
  const galonMovements = useMemo(() => {
    if (!isReturnable) return {};
    const movementsByType = movements.reduce((acc, m) => {
      const type = m.type;
      if (!acc[type]) {
        acc[type] = 0;
      }
      acc[type] += Number(m.qty || 0);
      return acc;
    }, {});
    
    return {
      returnedFromCustomer: movementsByType['pengembalian'] || 0,
      
      purchasedFromCustomer: (movementsByType['galon_dibeli'] || 0) + (movementsByType['galon_kosong_dibeli'] || 0), 
      
      borrowed: (movementsByType['pinjam_back'] || 0) + (movementsByType['keluar_pinjam_dari_pusat'] || 0),
    };
  }, [movements, isReturnable]);
  
  
  const searchFilteredProducts = useMemo(() => {
    if (!productSearchQuery) {
      return products;
    }
    const query = productSearchQuery.toLowerCase();
    return products.filter(p => 
      p.name.toLowerCase().includes(query)
    );
  }, [products, productSearchQuery]);
  
  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-orange-50">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
      className="container mx-auto p-4 md:p-8 max-w-7xl space-y-8 font-sans"
    >
      <div className="space-y-1 mb-8">
        <h1 className="text-3xl font-semibold text-gray-900 tracking-tight text-primary flex items-center gap-3">
          Inventory Control
        </h1>
        <p className="text-sm text-gray-400 font-medium">Manage your product stock, assets, and historical movements.</p>
      </div>

      <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem] overflow-hidden">
        <CardHeader className="p-8 border-b border-gray-50">
          <CardTitle className="text-xl font-semibold text-gray-900 tracking-tight flex items-center gap-3">
            <Search className="h-5 w-5 text-gray-400" /> Select Product
          </CardTitle>
        </CardHeader>
        <CardContent className="p-8 space-y-4">
          <Input
            type="text"
            placeholder="Search by product name..."
            value={productSearchQuery}
            onChange={(e) => setProductSearchQuery(e.target.value)}
            className="w-full h-11 bg-gray-50/50 border-gray-100 rounded-xl focus:bg-white transition-all text-sm"
          />
          <Select
            id="product-select"
            value={selectedProductId || undefined}
            onValueChange={(val) => {
              setSelectedProductId(val);
              setActiveStockTab('summary');
              
              setProductSearchQuery(''); 
            }}
          >
            <SelectTrigger className="w-full h-11 bg-gray-50/50 border-gray-100 rounded-xl focus:bg-white transition-all text-sm">
              <SelectValue placeholder="Select Product" />
            </SelectTrigger>
            <SelectContent className="rounded-xl">
              {searchFilteredProducts.map((product) => (
                <SelectItem key={product.id} value={product.id}>
                  {product.name}
                </SelectItem>
              ))}
              {searchFilteredProducts.length === 0 && productSearchQuery && (
                <SelectItem value="no-result" disabled>
                  No results for "{productSearchQuery}"
                </SelectItem>
              )}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      
      <Tabs value={activeStockTab} onValueChange={(v) => setActiveStockTab(v)}>
        <TabsList className="w-full grid grid-cols-2 bg-slate-100/50 rounded-2xl h-14 p-1">
          <TabsTrigger value="summary" className="rounded-xl h-full text-xs font-bold  tracking-widest text-slate-500 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">Summary</TabsTrigger>
          <TabsTrigger value="adjustment" className="rounded-xl h-full text-xs font-bold  tracking-widest text-slate-500 data-[state=active]:bg-white data-[state=active]:text-primary data-[state=active]:shadow-sm transition-all">Adjustments</TabsTrigger>
        </TabsList>
        
        <TabsContent value="summary" className="pt-6 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="border-0 shadow-lg shadow-orange-50 bg-white rounded-[2rem] overflow-hidden hover:shadow-xl transition-all duration-300">
              <CardHeader className="p-8 pb-2">
                <CardTitle className="text-sm font-bold  tracking-widest text-slate-400">Available Stock</CardTitle>
              </CardHeader>
              <CardContent className="p-8 pt-4">
                <p className="text-5xl font-bold tracking-tighter text-slate-900">{currentProductStock}</p>
              </CardContent>
            </Card>
            {isReturnable && (
                <Card className="border-0 shadow-lg shadow-slate-100 bg-slate-900 text-white rounded-[2rem] overflow-hidden hover:shadow-xl transition-all duration-300">
                  <CardHeader className="p-8 pb-2">
                    <CardTitle className="text-xs font-bold uppercase tracking-widest text-slate-400">Empty Bottles</CardTitle>
                  </CardHeader>
                  <CardContent className="p-8 pt-4">
                    <p className="text-5xl font-bold tracking-tighter">{currentEmptyBottleStock}</p>
                  </CardContent>
                </Card>
            )}
          </div>

          {isReturnable && (
            <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white/80 backdrop-blur-xl rounded-[2rem] overflow-hidden hover:shadow-xl transition-all duration-300">
              <CardHeader className="p-8 border-b border-gray-50">
                <CardTitle className="text-lg font-bold text-gray-900">Returnable Summary</CardTitle>
              </CardHeader>
              <CardContent className="p-8">
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
                  <div className="p-6 rounded-2xl bg-emerald-50/50 border-0 hover:bg-emerald-50 transition-colors">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 mb-2">Returned</h3>
                    <p className="text-4xl font-bold text-emerald-700 tracking-tighter">
                      {galonMovements.returnedFromCustomer}
                    </p>
                  </div>
                  <div className="p-6 rounded-2xl bg-amber-50/50 border-0 hover:bg-amber-50 transition-colors">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-amber-600 mb-2">Purchased</h3>
                    <p className="text-4xl font-bold text-amber-700 tracking-tighter">
                      {galonMovements.purchasedFromCustomer}
                    </p>
                  </div>
                  <div className="p-6 rounded-2xl bg-rose-50/50 border-0 hover:bg-rose-50 transition-colors">
                    <h3 className="text-[10px] font-bold uppercase tracking-widest text-rose-600 mb-2">Borrowed</h3>
                    <p className="text-4xl font-bold text-rose-700 tracking-tighter">
                      {galonMovements.borrowed}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {isReturnable && (
            <Card className="border-0 shadow-sm bg-white">
              <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-4 md:p-6">
                <CardTitle className="text-base text-[#f97316]">List Hutang Kemasan Customer</CardTitle>
                <Button 
                  onClick={() => fetchGalonDebts(selectedProductId)} 
                  disabled={loading || refreshing} 
                  variant="outline" 
                  className="w-full sm:w-auto text-[#f97316] hover:bg-gray-100 text-sm"
                >
                  {refreshing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
                  Refresh
                </Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="rounded-md border-t overflow-x-auto">
                  <Table className="min-w-max">
                    <TableHeader>
                      <TableRow className="text-xs md:text-sm">
                        <TableHead className="min-w-[120px] text-[#f97316]">Customer</TableHead>
                        <TableHead className="min-w-[100px] text-[#f97316]">Telepon</TableHead>
                        
                        <TableHead className="min-w-[150px] text-[#f97316]">Hutang / Kelebihan</TableHead>
                        <TableHead className="min-w-[80px] text-[#f97316]">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                        {debts.length > 0 ? (
                            debts.map((debt) => {
                                const pd = debt.products_debt[selectedProductId];
                                
                                
                                if (!pd || (pd.outstanding <= 0 && pd.surplus <= 0)) {
                                    return null;
                                }

                                const isSurplus = pd.surplus > 0;
                                const isDebt = pd.outstanding > 0;

                                return (
                                    <TableRow
                                        key={debt.id}
                                        className={'cursor-pointer hover:bg-gray-50 text-xs'}
                                        onClick={() => handleDebtRowClick(debt, pd)}
                                    >
                                        <TableCell className={`font-medium ${isDebt ? 'text-red-600' : isSurplus ? 'text-green-600' : 'text-[#f97316]'}`}>
                                            {debt.name}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">{debt.phone}</TableCell>
                                        
                                        <TableCell>
                                            {isDebt && (
                                                <Badge 
                                                    variant="destructive" 
                                                    className={`text-[10px] font-bold uppercase tracking-widest whitespace-nowrap bg-rose-500 text-white border-0`}
                                                >
                                                    {pd.outstanding} (Debt)
                                                </Badge>
                                            )}
                                            {isSurplus && (
                                                <Badge 
                                                    variant="default" 
                                                    className={`text-[10px] font-bold uppercase tracking-widest whitespace-nowrap bg-emerald-500 text-white border-0 ${isDebt ? 'ml-1' : ''}`}
                                                >
                                                    +{pd.surplus} (Surplus)
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge 
                                                variant={isDebt ? "destructive" : "default"} 
                                                className={`text-[10px] font-bold uppercase tracking-widest whitespace-nowrap border-0 ${isDebt ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}
                                            >
                                                {isDebt ? 'Unsettled' : 'Cleared'}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        ) : (
                            <TableRow>
                                <TableCell colSpan={4} className="text-center text-slate-400 font-medium italic py-12 text-sm">
                                    No outstanding debts or surplus found for this product.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

          <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem] overflow-hidden">
            <CardHeader className="p-8 border-b border-gray-50">
              <CardTitle className="text-xl font-bold tracking-tight text-slate-900">Movement Logs</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-md overflow-x-auto">
                <Table className="w-full min-w-max">
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="border-0 h-14">
                      <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                      <TableHead className="min-w-[120px] text-[#f97316]">Produk</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Type</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Amount</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movements
                      .filter(m => m.notes && m.notes.trim() !== '' && m.notes !== '-') 
                      .map((m) => (
                        <TableRow key={m.id} className="text-sm hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-16">
                          <TableCell className="whitespace-nowrap pl-8">
                            <div className="flex flex-col">
                              <span className="font-bold text-slate-700">{new Date(m.movement_date).toLocaleDateString('en-US')}</span>
                              <span className="text-[10px] font-medium text-slate-400">{new Date(m.movement_date).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-nowrap font-bold text-slate-900">{m.products?.name}</TableCell>
                          <TableCell className="whitespace-nowrap">
                              <Badge variant="outline" className={cn(
                                  "text-[10px] font-bold border-0 px-2 py-0.5",
                                  m.type.includes('masuk') ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
                              )}>
                                  {m.type?.replace(/_/g, ' ')}
                              </Badge>
                          </TableCell>
                          <TableCell className="font-black text-center text-lg">{m.qty}</TableCell>
                          <TableCell>
                              <div className="space-y-1">
                                  <p className="text-xs text-slate-600 font-medium leading-relaxed max-w-sm">{m.notes}</p>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                      
                                      {m.orders && (
                                          <button 
                                              onClick={() => navigate(`/orders/${m.orders.id}`)}
                                              className="text-[10px] flex items-center gap-1 text-primary font-bold hover:underline"
                                          >
                                              <FileText className="h-3 w-3" /> View Order #{m.orders.invoice_number}
                                          </button>
                                      )}
                                      
                                  </div>
                              </div>
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="adjustment" className="pt-6 space-y-6">
          <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem]">
            <CardHeader className="p-8 border-b border-gray-50">
              <CardTitle className="text-xl font-bold tracking-tight text-slate-900">Stock Adjustments</CardTitle>
              <CardDescription className="text-sm font-medium text-slate-400">
                Manually add or remove stock inventory.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-8">
              <form onSubmit={handleFormSubmit} className="space-y-6 max-w-xl">
                <div className="space-y-2">
                  <Label htmlFor="movement-for" className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Inventory Type</Label>
                  <Select
                    value={newMovementForm.movement_for}
                    onValueChange={(val) => setNewMovementForm({ ...newMovementForm, movement_for: val })}
                  >
                    <SelectTrigger className="w-full h-14 bg-slate-50/50 border-slate-100/50 rounded-2xl focus:bg-white text-sm font-medium">
                      <SelectValue placeholder="Select Inventory Type" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="product_stock">Product Stock</SelectItem>
                      {isReturnable && <SelectItem value="empty_bottle_stock">Empty Bottle Stock</SelectItem>}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="movement-type" className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Movement Type</Label>
                  <Select
                    value={newMovementForm.type}
                    onValueChange={(val) => setNewMovementForm({ ...newMovementForm, type: val })}
                  >
                    <SelectTrigger className="w-full h-14 bg-slate-50/50 border-slate-100/50 rounded-2xl focus:bg-white text-sm font-medium">
                      <SelectValue placeholder="Select Movement Type" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl">
                      <SelectItem value="masuk">Stock In (Add)</SelectItem>
                      <SelectItem value="keluar">Stock Out (Deduct)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="movement-qty" className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Quantity</Label>
                  <Input
                    type="number"
                    id="movement-qty"
                    name="qty"
                    placeholder="Enter amount"
                    value={newMovementForm.qty}
                    onChange={handleInputChange}
                    required
                    className="text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="movement-notes" className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Notes</Label>
                  <Input
                    id="movement-notes"
                    name="notes"
                    placeholder="Optional remarks"
                    value={newMovementForm.notes}
                    onChange={handleInputChange}
                    className="h-14 bg-slate-50/50 border-slate-100/50 rounded-2xl focus:bg-white transition-all text-sm px-4 shadow-sm"
                  />
                </div>
                <Button type="submit" className="w-full h-14 bg-slate-900 text-white hover:bg-slate-800 font-bold rounded-2xl shadow-lg shadow-slate-200 transition-all active:scale-[0.98] mt-4" disabled={loading}>
                  {loading ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : 'Record Adjustment'}
                </Button>
              </form>
            </CardContent>
          </Card>
          
          <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem] overflow-hidden mt-8">
            <CardHeader className="p-8 border-b border-gray-50">
              <CardTitle className="text-xl font-bold tracking-tight text-slate-900">Manual Adjustment History</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <div className="rounded-md overflow-x-auto">
                <Table className="w-full min-w-max">
                  <TableHeader className="bg-slate-50/50">
                    <TableRow className="border-0 h-14">
                      <TableHead className="pl-8 text-[10px] font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Product</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Type</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400 text-center">Amount</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {manualMovements.map((m) => (
                      <TableRow key={m.id} className="text-sm hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-16">
                        <TableCell className="whitespace-nowrap pl-8 font-bold text-slate-700">{new Date(m.movement_date).toLocaleDateString('en-US')}</TableCell>
                        <TableCell className="whitespace-nowrap font-medium text-slate-900">{m.products?.name}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant="outline" className={cn(
                              "text-[10px] font-bold border-0 px-2 py-0.5",
                              m.type.includes('masuk') ? "text-emerald-600 bg-emerald-50" : "text-rose-600 bg-rose-50"
                          )}>
                              {m.type?.replace(/_/g, ' ')}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-black text-center text-lg">{m.qty}</TableCell>
                        <TableCell className="max-w-xs truncate text-slate-500 font-medium">{m.notes}</TableCell>
                      </TableRow>
                    ))}
                    {manualMovements.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-slate-400 font-medium italic py-12 text-sm">
                          No manual adjustments found.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

      </Tabs>
      
      
      <Dialog open={isDebtDetailsModalOpen} onOpenChange={setIsDebtDetailsModalOpen}>
          <DialogContent className="sm:max-w-4xl max-h-[95vh] overflow-y-auto rounded-[2.5rem] p-8 border-0 shadow-2xl bg-white/90 backdrop-blur-xl">
              <DialogHeader className="space-y-4">
                  <DialogTitle className="text-2xl font-bold tracking-tight text-gray-900 flex items-center gap-3">
                      <div className="p-3 bg-orange-50 rounded-2xl text-orange-500">
                          <FileText className="h-6 w-6" />
                      </div>
                      Asset History: {selectedDebtCustomer?.name}
                  </DialogTitle>
                  <CardDescription className="text-sm font-medium text-gray-500 bg-gray-50 p-4 rounded-xl border border-gray-100">
                      Product: <span className="font-bold text-gray-900">{selectedDebtCustomer?.product_name}</span> | 
                      Outstanding Debt: <span className="font-bold text-rose-600">{selectedDebtCustomer?.outstanding} pcs</span>
                      {selectedDebtCustomer?.surplus > 0 && ` | Current Surplus: `}
                      {selectedDebtCustomer?.surplus > 0 && <span className="font-bold text-emerald-600">+{selectedDebtCustomer?.surplus} pcs</span>}
                  </CardDescription>
              </DialogHeader>
              <Card className="border-0 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] bg-white rounded-[2rem] overflow-hidden mt-4">
                  <CardHeader className="p-6 border-b border-gray-50">
                      <CardTitle className="text-lg font-bold text-gray-900">Transaction Details</CardTitle>
                  </CardHeader>
                  <CardContent className="p-0">
                      <div className="rounded-md overflow-x-auto">
                          <Table>
                              <TableHeader className="bg-slate-50/50">
                                  <TableRow className="border-0 h-14 text-xs">
                                      <TableHead className="min-w-[120px] pl-6 font-bold uppercase tracking-widest text-slate-400">Date</TableHead>
                                      <TableHead className="min-w-[120px] font-bold uppercase tracking-widest text-slate-400">Invoice</TableHead>
                                      <TableHead className="min-w-[120px] font-bold uppercase tracking-widest text-slate-400">Returned</TableHead>
                                      <TableHead className="min-w-[120px] font-bold uppercase tracking-widest text-slate-400">Purchased</TableHead>
                                      <TableHead className="min-w-[120px] font-bold uppercase tracking-widest text-slate-400">Borrowed</TableHead>
                                  </TableRow>
                              </TableHeader>
                              <TableBody>
                                  {debtHistory.map((item, index) => (
                                      <TableRow key={index} className="text-sm hover:bg-slate-50/50 transition-colors border-b border-slate-50 h-16">
                                          <TableCell className="pl-6 font-medium text-slate-600">{item.order?.delivered_at ? new Date(item.order.delivered_at).toLocaleDateString('en-US') : '-'}</TableCell>
                                          <TableCell className="font-bold text-slate-900">{item.order?.invoice_number || 'Deleted'}</TableCell>
                                          <TableCell className="text-emerald-600 font-bold">{item.returned_qty}</TableCell>
                                          <TableCell className="text-purple-600 font-bold">{item.purchased_empty_qty}</TableCell>
                                          <TableCell className="text-rose-600 font-bold">{item.borrowed_qty}</TableCell>
                                      </TableRow>
                                  ))}
                                  {debtHistory.length === 0 && (
                                      <TableRow>
                                          <TableCell colSpan={5} className="text-center text-slate-400 font-medium italic py-12">
                                              No transactions found affecting current debt.
                                          </TableCell>
                                      </TableRow>
                                  )}
                              </TableBody>
                          </Table>
                      </div>
                  </CardContent>
              </Card>
              <DialogFooter className="mt-6">
                  <Button onClick={() => setIsDebtDetailsModalOpen(false)} variant="outline" className="h-12 px-8 rounded-xl font-bold">Close</Button>
              </DialogFooter>
          </DialogContent>
      </Dialog>
    </motion.div>
  );
};

export default StockAndGalonPage;