import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { toast } from 'react-hot-toast';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Loader2, ArrowLeft, Pencil, ImageIcon, Hash, Package, DollarSign, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';

const ProductDetailsPage = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { companyId } = useAuth();
    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchProductDetails = async () => {
            if (!companyId || !id) {
                setLoading(false);
                return;
            }

            const { data, error } = await supabase
                .from('products')
                .select(`
                    *,
                    category:category_id(name),
                    subcategory:subcategory_id(name),
                    supplier:supplier_id(name),
                    product_prices(*)
                `)
                .eq('id', id)
                .eq('company_id', companyId)
                .single();

            if (error) {
                console.error("Error fetching product detail:", error);
                toast.error("Failed memuat detail produk.");
                setProduct(null);
            } else {
                setProduct(data);
            }
            setLoading(false);
        };

        fetchProductDetails();
    }, [id, companyId]);

    if (loading) {
        return (
            <div className="flex flex-col justify-center items-center h-60 gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-[#f97316]" />
                <p className="text-sm text-gray-500 italic">Memuat informasi produk...</p>
            </div>
        );
    }

    if (!product) {
        return (
            <div className="text-center py-20">
                <p className="text-red-500 font-semibold">Details produk tidak ditemukan.</p>
                <Button variant="link" onClick={() => navigate('/settings')}>Back</Button>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto p-4 space-y-6">
            <Button variant="ghost" onClick={() => navigate('/settings')} className="mb-2">
                <ArrowLeft className="h-4 w-4 mr-2" /> Back ke Settings
            </Button>

            <Card className="shadow-xl border-none overflow-hidden bg-white">
                
                <div className="flex flex-col md:flex-row bg-[#f97316] text-white p-6 md:p-8 gap-6 md:gap-8 items-center md:items-start">
                    
                    <div className="relative w-40 h-40 md:w-48 md:h-48 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 overflow-hidden flex items-center justify-center shrink-0 shadow-2xl">
                        {product.image_url ? (
                            <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                        ) : (
                            <ImageIcon className="h-16 w-16 text-white/20" />
                        )}
                    </div>

                    <div className="flex-1 text-center md:text-left space-y-3">
                        <div className="flex flex-wrap justify-center md:justify-start gap-2">
                            <Badge variant="secondary" className="bg-primary/20 text-orange-300 border-none">
                                {product.category?.name || 'Umum'}
                            </Badge>
                            <Badge className={product.is_active ? "bg-green-500/20 text-green-400" : "bg-red-500/20 text-red-400"}>
                                {product.is_active ? 'Aktif' : 'Non-aktif'}
                            </Badge>
                        </div>
                        <h1 className="text-3xl font-semibold ">{product.name}</h1>
                        <div className="flex items-center justify-center md:justify-start gap-2 text-gray-300 font-mono text-sm">
                            <Hash className="h-4 w-4" />
                            <span>SKU: {product.sku || 'Belum diatur'}</span>
                        </div>
                    </div>

                    <Button
                        className="bg-white text-[#f97316] hover:bg-gray-100 font-semibold"
                        onClick={() => navigate(`/products/edit/${product.id}`)}
                    >
                        <Pencil className="h-4 w-4 mr-2" /> Edit
                    </Button>
                </div>

                <CardContent className="p-6 md:p-8 space-y-8">
                    
                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-[#f97316]">
                            <Info className="h-5 w-5" />
                            <h2 className="text-lg font-semibold  tracking-wider">Spesifikasi Produk</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-12 bg-gray-50 p-4 rounded-xl border border-gray-100">
                            <div className="flex justify-between border-b border-gray-200 pb-2">
                                <span className="text-gray-500 text-sm">Subkategori</span>
                                <span className="font-semibold">{product.subcategory?.name || '-'}</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-200 pb-2">
                                <span className="text-gray-500 text-sm">Supplier</span>
                                <span className="font-semibold">{product.supplier?.name || '-'}</span>
                            </div>
                            <div className="flex justify-between border-b border-gray-200 pb-2">
                                <span className="text-gray-500 text-sm">Kemasan Returnable</span>
                                <span className="font-semibold">{product.is_returnable ? 'Ya (Wajib Balik)' : 'Tidak'}</span>
                            </div>
                        </div>
                    </section>

                    
                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-[#f97316]">
                            <Package className="h-5 w-5" />
                            <h2 className="text-lg font-semibold  tracking-wider">Stock & Inventori</h2>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="p-4 rounded-xl border bg-white shadow-sm space-y-1">
                                <p className="text-xs text-gray-500  font-semibold">Stock Isi</p>
                                <p className="text-2xl font-semibold text-[#f97316]">{product.stock} <span className="text-sm font-normal text-gray-400">Units</span></p>
                            </div>
                            <div className="p-4 rounded-xl border bg-white shadow-sm space-y-1">
                                <p className="text-xs text-gray-500  font-semibold">Stock Kosongan</p>
                                <p className="text-2xl font-semibold text-primary">{product.empty_bottle_stock} <span className="text-sm font-normal text-gray-400">Pcs</span></p>
                            </div>
                            <div className="p-4 rounded-xl border bg-orange-50/50 border-orange-100 space-y-1">
                                <p className="text-xs text-primary  font-semibold">Harga Beli Pusat</p>
                                <p className="text-xl font-semibold text-orange-700">Rp{product.purchase_price ? parseFloat(product.purchase_price).toLocaleString('id-ID') : '-'}</p>
                            </div>
                        </div>
                    </section>

                    
                    <section className="space-y-4">
                        <div className="flex items-center gap-2 text-[#f97316]">
                            <DollarSign className="h-5 w-5" />
                            <h2 className="text-lg font-semibold  tracking-wider">Skema Harga Jual</h2>
                        </div>
                        <div className="overflow-hidden rounded-xl border shadow-sm">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-gray-50 text-gray-500  text-[10px] font-semibold">
                                    <tr>
                                        <th className="px-4 py-3">Status Customer</th>
                                        <th className="px-4 py-3 text-right">Harga Jual</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {product.product_prices && product.product_prices.length > 0 ? (
                                        product.product_prices.map(price => (
                                            <tr key={price.id} className="hover:bg-gray-50/80 transition-colors">
                                                <td className="px-4 py-3 font-medium text-gray-700">{price.customer_status}</td>
                                                <td className="px-4 py-3 text-right font-semibold text-green-600">
                                                    Rp{price.price ? parseFloat(price.price).toLocaleString('id-ID') : '0'}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan="2" className="px-4 py-8 text-center text-gray-400 italic">Belum ada skema harga yang diatur.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </CardContent>
            </Card>
        </div>
    );
};

export default ProductDetailsPage;