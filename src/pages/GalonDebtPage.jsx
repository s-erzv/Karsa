import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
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
import { Loader2, Package, RefreshCw, CheckCircle2, ChevronRight, ChevronDown } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/separator';


const calculateOutstandingDebt = (data) => {
    
     const grouped = (data || []).reduce((acc, row) => {
        const c = row.order.customer;
        const p = row.product;

        if (!acc[c.id]) {
            acc[c.id] = {
                id: c.id,
                name: c.name,
                phone: c.phone,
                products_debt: {},
                total_debt: 0,
            };
        }
        if (!acc[c.id].products_debt[p.id]) {
            acc[c.id].products_debt[p.id] = {
                product_id: p.id,
                product_name: p.name,
                _events: [],
                outstanding: 0,
            };
        }

        const pd = acc[c.id].products_debt[p.id];
        const borrowed = Number(row.borrowed_qty || 0);
        const returned = Number(row.returned_qty || 0);
        const purchased = Number(row.purchased_empty_qty || 0);

        pd._events.push({
            date: row.order.delivered_at || row.order.created_at || '',
            id: row.order.id,
            borrowed,
            returned,
            purchased,
        });

        return acc;
    }, {});

     Object.values(grouped).forEach((cust) => {
        let cumulativeDebtForCustomer = 0; 
        Object.values(cust.products_debt).forEach((pd) => {
            
            pd._events.sort((a, b) => {
                const ta = a.date ? new Date(a.date).getTime() : 0;
                const tb = b.date ? new Date(b.date).getTime() : 0;
                if (ta !== tb) return ta - tb;
                return String(a.id).localeCompare(String(b.id));
            });
            
            let balance = 0;
            for (const ev of pd._events) {
                
                let netDebtChange = 0;
                const borrowed = Number(ev.borrowed || 0);
                const returned = Number(ev.returned || 0);
                const purchased = Number(ev.purchased || 0);
                
                if (borrowed > 0) {
                    
                    netDebtChange = borrowed;
                } else if (returned > 0 || purchased > 0) {
                    
                    
                    
                    
                    
                    
                    
                    
                    
                    
                    
                }
                
                balance += netDebtChange;
            }
            
            
            pd.outstanding = Math.max(0, balance);
            
            cumulativeDebtForCustomer += pd.outstanding;
            
            delete pd._events;
        });

        cust.total_debt = cumulativeDebtForCustomer;
    });

    return Object.values(grouped);
}

const GalonDebtPage = () => {
  const { companyId } = useAuth();
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedCustomerId, setExpandedCustomerId] = useState(null);

  useEffect(() => {
    if (companyId) {
      fetchGalonDebts();
      
      const channel = supabase
        .channel('galon_debt_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'order_galon_items' }, () => {
          fetchGalonDebts();
        })
        .subscribe();
      
      return () => {
        supabase.removeChannel(channel);
        
        
        
      };
    }
  }, [companyId]);

  const fetchGalonDebts = async () => {
    setLoading(true);
    setRefreshing(true);
    
    
    const { data, error } = await supabase
      .from('order_galon_items')
      .select(`
        order:orders( 
          id,
          created_at,
          delivered_at,
          customer:customers(id, name, phone), 
           order_items(qty, product_id)
        ),
        product:products(id, name), 
        returned_qty,
        borrowed_qty,
        purchased_empty_qty 
        
      `)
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
        const customerId = row.order.customer.id;
        const customerName = row.order.customer.name;
        const customerPhone = row.order.customer.phone;
        const productId = row.product.id;
        const productName = row.product.name;
        
        
        const orderedItem = Array.isArray(row.order.order_items) 
            ? row.order.order_items.find(item => item.product_id === productId)
            : row.order.order_items;
        
        const orderedQty = Number(orderedItem?.qty || 0);

        if (!acc[customerId]) {
            acc[customerId] = {
                id: customerId,
                name: customerName,
                phone: customerPhone,
                products_debt: {},
                total_debt: 0,
            };
        }
        if (!acc[customerId].products_debt[productId]) {
            acc[customerId].products_debt[productId] = {
                product_id: productId,
                product_name: productName,
                _events: [],
                outstanding: 0,
            };
        }

        const pd = acc[customerId].products_debt[productId];
        
        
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
        
        
        
        if (!acc[customerId].products_debt[productId]._events_map) {
            acc[customerId].products_debt[productId]._events_map = new Map();
        }

        acc[customerId].products_debt[productId]._events_map.set(row.order.id, {
            date: row.order.delivered_at || row.order.created_at || '',
            id: row.order.id,
            net_change: netDebtChange,
        });

        return acc;
    }, {});
    
    
    const finalDebts = [];

    Object.values(grouped).forEach((cust) => {
        let cumulativeDebtForCustomer = 0; 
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
                
                balance = Math.max(0, balance);
            }
            
            pd.outstanding = balance;
            cumulativeDebtForCustomer += pd.outstanding;
            
            
            delete pd._events;
        });

        cust.total_debt = cumulativeDebtForCustomer;
        
        
        if (cust.total_debt > 0) {
             finalDebts.push(cust);
        }
    });

    setDebts(finalDebts);
    setLoading(false);
    setRefreshing(false);
  };
  
  const handleSettleDebt = async (customerId) => {
    if (!window.confirm('Apakah Anda yakin ingin menandai Hutang Product Returnable ini sebagai lunas? Tindakan ini tidak dapat diurungkan.')) {
      return;
    }
    
    setLoading(true);
    
    
    const { error } = await supabase
      .from('order_galon_items')
      .delete()
      .in('order_id', supabase.from('orders').select('id').eq('customer_id', customerId));
    
    if (error) {
      console.error('Error settling debt:', error);
      toast.error('Failed melunasi Hutang Product Returnable.');
    } else {
      toast.success('Hutang Product Returnable berhasil dilunasi!');
      fetchGalonDebts(); 
    }
    setLoading(false);
  };
  
  const toggleRow = (customerId) => {
    setExpandedCustomerId(expandedCustomerId === customerId ? null : customerId);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-screen bg-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#f97316]" />
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-7xl space-y-8">
      <h1 className="text-3xl font-semibold text-[#f97316] flex items-center gap-3">
        <Package className="h-8 w-8" />
        Manajemen Hutang Product Returnable
      </h1>

      <Card className="border-0 shadow-sm bg-white">
        <CardHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <CardTitle className="text-[#f97316]">List Hutang Product Returnable Customer</CardTitle>
          <Button onClick={fetchGalonDebts} disabled={loading || refreshing} variant="outline" className="text-[#f97316] hover:bg-gray-100">
            {refreshing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <RefreshCw className="h-4 w-4 mr-2" />}
            <span className="ml-2">Refresh Data</span>
          </Button>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border-t overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-[150px] text-[#f97316]">Customer</TableHead>
                  <TableHead className="min-w-[150px] text-[#f97316]">Phone Number</TableHead>
                  <TableHead className="min-w-[150px] text-[#f97316]">Total Hutang Product Returnable</TableHead>
                  <TableHead className="min-w-[120px] text-[#f97316]">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {debts.length > 0 ? (
                  debts.map((debt) => (
                    <>
                      <TableRow key={debt.id} className="cursor-pointer hover:bg-gray-50" onClick={() => toggleRow(debt.id)}>
                        <TableCell className="font-medium text-[#f97316] flex items-center gap-2">
                          {expandedCustomerId === debt.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          {debt.name}
                        </TableCell>
                        <TableCell>{debt.phone}</TableCell>
                        <TableCell>
                           
                           <Badge variant="destructive" className="bg-red-500 text-white font-semibold">
                             {debt.total_debt} Product Returnable
                           </Badge>
                        </TableCell>
                        <TableCell>
                          <Button 
                            size="sm" 
                            onClick={(e) => { e.stopPropagation(); handleSettleDebt(debt.id); }}
                            disabled={loading}
                            className="bg-green-500 text-white hover:bg-green-600"
                          >
                            <CheckCircle2 className="h-4 w-4 mr-2" />
                            Lunas
                          </Button>
                        </TableCell>
                      </TableRow>
                      {expandedCustomerId === debt.id && (
                        <TableRow>
                          <TableCell colSpan={4} className="p-4 bg-gray-100 border-l-2 border-l-[#f97316]">
                            <h4 className="font-semibold text-[#f97316] mb-2">Rincian Hutang</h4>
                            <div className="space-y-1 text-sm">
                              
                              {Object.values(debt.products_debt).filter(pd => pd.outstanding > 0).map(productDebt => (
                                <div key={productDebt.product_id} className="flex justify-between items-center py-1">
                                  <span className="font-medium">{productDebt.product_name}</span>
                                  <Badge className="bg-red-500 text-white">{productDebt.outstanding} Product Returnable</Badge>
                                </div>
                              ))}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      Tidak ada Hutang Product Returnable saat ini.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default GalonDebtPage;