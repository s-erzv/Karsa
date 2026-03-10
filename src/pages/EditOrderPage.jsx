import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { toast } from 'react-hot-toast';
import { Loader2, Plus, X, ArrowLeft, Pencil, Check, ChevronsUpDown } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

const EditOrderPage = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { session, companyId, userId } = useAuth();
  
  const [order, setOrder] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [couriers, setCouriers] = useState([]);
  
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [editForm, setEditForm] = useState({ 
    customer_id: '', 
    planned_date: '', 
    notes: '', 
    courier_ids: [],
    transport_cost: 0, 
  });
  
  const [editItems, setEditItems] = useState([]);
  const [newEditItem, setNewEditItem] = useState({ 
    product_id: '', 
    qty: 0, 
    price: 0 
  });

  const [editingIndex, setEditingIndex] = useState(-1);
  const [tempItem, setTempItem] = useState({});
  const [openProductPopover, setOpenProductPopover] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    if (!orderId || !companyId) {
      toast.error('ID pesanan tidak valid.');
      navigate('/orders');
      return;
    }

    try {
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .select(`
          *,
          customers (id, name, customer_status, phone, address),
          order_couriers (courier:profiles!order_couriers_courier_id_fkey(id, full_name)),
          order_items (*, products(id, name, is_returnable))
        `)
        .eq('id', orderId)
        .single();
      
      if (orderError || !orderData) throw new Error('Order tidak ditemukan.');

      
      const { data: customersData } = await supabase.from('customers').select('id, name, customer_status').eq('company_id', companyId);
      
      
      const { data: couriersData } = await supabase.from('profiles').select('id, full_name').eq('role', 'user').eq('company_id', companyId);
      
      
      const { data: productsData } = await supabase
        .from('products')
        .select('id, name, purchase_price, company_id, sort_order')
        .eq('company_id', companyId)
        .order('sort_order', { ascending: true })
        .order('name', { ascending: true });

      setOrder(orderData);
      setCustomers(customersData || []);
      setCouriers(couriersData || []);
      setProducts(productsData || []);

      setEditForm({
        customer_id: orderData.customer_id,
        planned_date: orderData.planned_date,
        notes: orderData.notes || '',
        courier_ids: orderData.order_couriers?.map(c => c.courier?.id).filter(Boolean) || [],
        transport_cost: parseFloat(orderData.transport_cost) || 0,
      });

      setEditItems(orderData.order_items?.map(item => ({
        product_id: item.product_id,
        product_name: item.products?.name || 'Produk Tidak Dikenal',
        qty: item.qty,
        price: item.price,
        item_type: item.item_type,
      })) || []);

    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed memuat data pesanan: ' + error.message);
      navigate('/orders');
    } finally {
      setLoading(false);
    }
  }, [orderId, companyId, navigate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleEditFormChange = (e) => {
    const { name, value } = e.target;
    setEditForm({ ...editForm, [name]: value });
  };
  
  const handleEditCourierCheckboxChange = (courierId, checked) => {
    setEditForm(prevForm => {
      const newCourierIds = checked
        ? [...prevForm.courier_ids, courierId]
        : prevForm.courier_ids.filter(id => id !== courierId);
      return { ...prevForm, courier_ids: newCourierIds };
    });
  };

  const handleNewEditItemChange = (e) => {
    const { name, value } = e.target;
    setNewEditItem({ ...newEditItem, [name]: parseFloat(value) || 0 });
  };
  
  const handleProductSelectChange = async (val) => {
    setOpenProductPopover(false);
    const selectedProduct = products.find((p) => p.id === val);
    const selectedCustomer = customers.find((c) => c.id === editForm.customer_id);

    if (!selectedCustomer) {
      toast.error('Data pelanggan tidak ditemukan.');
      return;
    }

    const { data: priceData, error } = await supabase
      .from('product_prices')
      .select('price')
      .match({
          product_id: selectedProduct.id,
          customer_status: selectedCustomer.customer_status,
          company_id: companyId,
      })
      .single();

    if (error && error.code !== 'PGRST116') {
      console.error('Error fetching price:', error);
    }

    setNewEditItem({
      ...newEditItem,
      product_id: val,
      price: priceData?.price || 0,
      qty: '', 
    });
  };

  const handleEditItemAdd = () => {
    const qtyVal = parseFloat(newEditItem.qty);
    if (!newEditItem.product_id || qtyVal <= 0) {
      toast.error('Pilih produk dan masukkan jumlah yang valid.');
      return;
    }
    
    if (editingIndex !== -1) {
        toast.error('Save perubahan item terlebih dahulu.');
        return;
    }

    const selectedProduct = products.find((p) => p.id === newEditItem.product_id);
    const itemToAdd = {
      product_id: selectedProduct.id,
      product_name: selectedProduct.name,
      qty: qtyVal,
      price: newEditItem.price,
      item_type: 'beli',
      order_id: orderId,
    };

    setEditItems([...editItems, itemToAdd]);
    setNewEditItem({ product_id: '', qty: 0, price: 0 });
  };

  const handleEditItemRemove = (index) => {
    const newItems = editItems.filter((_, i) => i !== index);
    setEditItems(newItems);
  };
  
  const handleEditClick = (index) => {
    if (editingIndex !== -1) {
        toast.error('Selesaikan edit item sebelumnya.');
        return;
    }
    setEditingIndex(index);
    setTempItem(editItems[index]); 
  };

  const handleCancelEdit = () => {
    setEditingIndex(-1);
    setTempItem({});
  };

  const handleInlineUpdate = (field, value) => {
    setTempItem(prev => ({ ...prev, [field]: value }));
  };

  const handleSaveEdit = (index) => {
      const finalQty = parseFloat(tempItem.qty);
      const finalPrice = parseFloat(tempItem.price); 

      if (finalQty <= 0) {
          toast.error('Jumlah harus lebih dari nol.');
          return;
      }

      setEditItems(prev => prev.map((item, i) => 
          i === index 
              ? { ...tempItem, qty: finalQty, price: finalPrice } 
              : item
      ));
      setEditingIndex(-1);
      setTempItem({});
      toast.success('Item diperbarui.');
  };

  const handleEditFormSubmit = async (e) => {
    e.preventDefault();

    
    
    if (!userId) {
      toast.error("Sesi login tidak ditemukan. Silakan login ulang.");
      return;
    }

    setIsSubmitting(true);

    if (editItems.length === 0) {
      toast.error('Order minimal harus ada satu item.');
      setIsSubmitting(false);
      return;
    }
    
    if (editingIndex !== -1) {
        toast.error('Save perubahan item terlebih dahulu.');
        setIsSubmitting(false);
        return;
    }
    
    try {
      const payload = {
        orderId,
        userId: userId,
        orderDetailss: { 
            ...editForm, 
            company_id: companyId,
            transport_cost: parseFloat(editForm.transport_cost) || 0 
        },
        orderItems: editItems.map(item => ({
          product_id: item.product_id,
          qty: item.qty,
          price: item.price,
          item_type: item.item_type,
        })),
      };

      const response = await fetch('https://wzmgcainyratlwxttdau.supabase.co/functions/v1/edit-order', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Failed memperbarui pesanan.');
      }
    
      toast.success('Order berhasil diperbarui!');
      navigate('/orders');
    } catch (error) {
      console.error('Error updating order:', error.message);
      toast.error('Failed update: ' + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(amount || 0);
  };
  
  const calculateTotal = () => {
    const itemsTotal = editItems.reduce((total, item) => total + (item.qty * item.price), 0);
    const transportTotal = parseFloat(editForm.transport_cost) || 0;
    return itemsTotal + transportTotal;
  };

  if (loading) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen bg-white">
        <Loader2 className="h-10 w-10 animate-spin text-[#f97316]" />
        <p className="mt-4 text-muted-foreground">Memuat data...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col justify-center items-center min-h-screen bg-white">
        <p className="mt-4 text-red-500">Order tidak ditemukan.</p>
        <Button onClick={() => navigate('/orders')} className="mt-4">Back</Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="hover:bg-gray-100">
          <ArrowLeft className="h-5 w-5 text-gray-700" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold text-[#f97316]">Edit Order #{order.invoice_number || order.id.slice(0,8)}</h1>
          <p className="text-xs text-muted-foreground">Perbarui detail pesanan pelanggan.</p>
        </div>
      </div>
      
      <Card className="border-0 shadow-md bg-white rounded-xl overflow-hidden">
        <CardHeader className="bg-gray-50 border-b pb-4">
          <CardTitle className="text-base text-[#f97316]">Formulir Perubahan</CardTitle>
        </CardHeader>
        <CardContent className="p-6 space-y-6">
          <form onSubmit={handleEditFormSubmit} className="space-y-6">
            
            <div className="grid gap-4 sm:grid-cols-1 sm:grid-cols-2">
                <div className="space-y-2">
                    <Label htmlFor="customer_id" className="text-xs  font-semibold text-gray-500">Customer</Label>
                    <Select value={editForm.customer_id} onValueChange={(val) => setEditForm({ ...editForm, customer_id: val })} disabled={true}>
                        <SelectTrigger className="bg-gray-100 border-gray-200 text-gray-600">
                            <SelectValue placeholder="Pilih Customer" />
                        </SelectTrigger>
                        <SelectContent>
                            {customers.map((c) => (
                                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                    <Label htmlFor="planned_date" className="text-xs  font-semibold text-gray-500">Tanggal Pemesanan</Label>
                    <Input
                        type="date"
                        name="planned_date"
                        value={editForm.planned_date}
                        onChange={handleEditFormChange}
                        className="border-gray-200"
                        required
                    />
                </div>
            </div>

            <div className="space-y-2">
                <Label htmlFor="transport_cost" className="text-xs  font-semibold text-gray-500">Biaya Transportasi</Label>
                <div className="relative">
                    <span className="absolute left-3 top-1/2 -trangray-y-1/2 text-gray-400 text-sm">Rp</span>
                    <Input
                        id="transport_cost"
                        type="number"
                        name="transport_cost"
                        value={editForm.transport_cost}
                        onChange={handleEditFormChange}
                        className="pl-9 border-gray-200 focus:border-[#f97316]"
                        placeholder="0"
                    />
                </div>
                <p className="text-[10px] text-muted-foreground">Biaya ini akan ditambahkan ke total pesanan.</p>
            </div>

            <div className="space-y-2">
              <Label className="text-xs  font-semibold text-gray-500">Petugas / Kurir</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-3 rounded-lg border border-gray-100">
                {couriers.map((courier) => (
                  <div key={courier.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`edit-courier-${courier.id}`}
                      checked={editForm.courier_ids?.includes(courier.id)}
                      onCheckedChange={(checked) => handleEditCourierCheckboxChange(courier.id, checked)}
                      className="border-gray-300 data-[state=checked]:bg-[#f97316]"
                    />
                    <Label htmlFor={`edit-courier-${courier.id}`} className="text-sm font-medium cursor-pointer text-gray-700">
                      {courier.full_name}
                    </Label>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-xs  font-semibold text-gray-500">Catatan</Label>
              <Input
                name="notes"
                placeholder="Opsional..."
                value={editForm.notes}
                onChange={handleEditFormChange}
                className="border-gray-200"
              />
            </div>
            
            <Separator className="bg-gray-200" />

            <div className="space-y-4">
              <Label className="text-base font-semibold text-[#f97316]">Item Produk</Label>
              
              <div className="flex gap-2 items-start">
                <Popover open={openProductPopover} onOpenChange={setOpenProductPopover}>
                    <PopoverTrigger asChild>
                        <Button variant="outline" role="combobox" aria-expanded={openProductPopover} className="flex-1 justify-between text-left font-normal border-gray-200 text-gray-600" disabled={editingIndex !== -1}>
                            {products.find((p) => p.id === newEditItem.product_id)?.name || "Pilih Produk..."}
                            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-full md:w-[300px] p-0" align="start">
                        <Command>
                            <CommandInput placeholder="Cari produk..." />
                            <CommandList>
                                <CommandEmpty>Tidak ditemukan.</CommandEmpty>
                                <CommandGroup>
                                    {products.map((product) => (
                                        <CommandItem key={product.id} value={product.name} onSelect={() => handleProductSelectChange(product.id)}>
                                            <Check className={`mr-2 h-4 w-4 ${newEditItem.product_id === product.id ? "opacity-100" : "opacity-0"}`} />
                                            {product.name}
                                        </CommandItem>
                                    ))}
                                </CommandGroup>
                            </CommandList>
                        </Command>
                    </PopoverContent>
                </Popover>

                <Input
                  type="number"
                  placeholder="Qty"
                  name="qty"
                  value={newEditItem.qty}
                  onChange={handleNewEditItemChange}
                  disabled={!newEditItem.product_id || editingIndex !== -1}
                  className="w-20 border-gray-200"
                />
                <Button type="button" onClick={handleEditItemAdd} disabled={!newEditItem.product_id || newEditItem.qty <= 0 || editingIndex !== -1} className="bg-[#f97316] hover:bg-[#20283b] w-10 px-0">
                  <Plus className="h-5 w-5" />
                </Button>
              </div>

              <div className="space-y-3">
                  {editItems.map((item, index) => {
                      const itemTotal = item.qty * item.price;
                      const isEditing = index === editingIndex;

                      return (
                          <div key={index} className={`flex flex-col sm:flex-row justify-between items-center p-3 rounded-lg border transition-all ${isEditing ? 'bg-orange-50 border-orange-400 ring-1 ring-orange-400' : 'bg-white border-gray-100 hover:border-gray-300'}`}>
                              {isEditing ? (
                                  <div className="flex items-center gap-2 w-full">
                                      <div className="flex-1">
                                          <p className="text-xs text-gray-500 mb-1">Edit Qty</p>
                                          <Input
                                              type="number"
                                              value={tempItem.qty}
                                              onChange={(e) => handleInlineUpdate('qty', e.target.value)}
                                              className="h-9 bg-white"
                                          />
                                      </div>
                                      <div className="flex-1">
                                          <p className="text-xs text-gray-500 mb-1">Harga Satuan</p>
                                          <Input
                                              type="number"
                                              value={tempItem.price}
                                              disabled
                                              className="h-9 bg-gray-100 text-gray-500 cursor-not-allowed"
                                          />
                                      </div>
                                      <div className="flex gap-1 mt-auto h-9">
                                          <Button type="button" size="icon" onClick={() => handleSaveEdit(index)} className="bg-green-600 hover:bg-green-700 h-9 w-9"><Check className="h-4 w-4" /></Button>
                                          <Button type="button" size="icon" variant="outline" onClick={handleCancelEdit} className="h-9 w-9 border-gray-300"><X className="h-4 w-4" /></Button>
                                      </div>
                                  </div>
                              ) : (
                                  <>
                                      <div className="flex-1 min-w-0">
                                          <p className="font-medium text-sm text-[#f97316] truncate">{item.product_name}</p>
                                          <p className="text-xs text-gray-500">{item.qty} x {formatCurrency(item.price)}</p>
                                      </div>
                                      <div className="flex items-center gap-4">
                                          <span className="font-semibold text-sm text-gray-700">{formatCurrency(itemTotal)}</span>
                                          <div className="flex gap-1">
                                              <Button type="button" variant="ghost" size="icon" onClick={() => handleEditClick(index)} disabled={isSubmitting} className="h-8 w-8 hover:bg-orange-50 text-primary"><Pencil className="h-3.5 w-3.5" /></Button>
                                              <Button type="button" variant="ghost" size="icon" onClick={() => handleEditItemRemove(index)} disabled={isSubmitting} className="h-8 w-8 hover:bg-red-50 text-red-600"><X className="h-4 w-4" /></Button>
                                          </div>
                                      </div>
                                  </>
                              )}
                          </div>
                      );
                  })}
                  {editItems.length === 0 && (
                      <div className="text-center py-8 text-gray-400 border-2 border-dashed border-gray-100 rounded-xl text-sm">
                          Belum ada item ditambahkan.
                      </div>
                  )}
              </div>
            </div>
            
            <Separator className="bg-gray-200" />

            <div className="flex flex-col gap-2 bg-gray-50 p-4 rounded-xl border border-gray-100">
                <div className="flex justify-between text-xs text-gray-500">
                    <span>Subtotal Item</span>
                    <span>{formatCurrency(editItems.reduce((acc, curr) => acc + (curr.qty * curr.price), 0))}</span>
                </div>
                <div className="flex justify-between text-xs text-gray-500">
                    <span>Transportasi</span>
                    <span>{formatCurrency(parseFloat(editForm.transport_cost) || 0)}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-gray-200 mt-2">
                    <span className="text-sm font-semibold text-[#f97316]">TOTAL ESTIMASI</span>
                    <span className="text-xl font-semibold text-green-600">
                        {formatCurrency(calculateTotal())}
                    </span>
                </div>
            </div>

            <Button type="submit" className="w-full bg-[#f97316] text-white hover:bg-[#20283b] h-12 text-base font-semibold shadow-lg shadow-gray-200" disabled={isSubmitting || editItems.length === 0 || editingIndex !== -1}>
              {isSubmitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Check className="h-5 w-5 mr-2" />}
              Save Perubahan
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

export default EditOrderPage;