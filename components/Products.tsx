
import React, { useState } from 'react';
import type { Product } from '../types';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/Card';
import { Button } from './ui/Button';
import { PlusCircle, Edit, Trash2, Package, Upload, Download } from 'lucide-react';
import { usePermissions } from '../contexts/PermissionContext';
import { useToasts } from '../contexts/ToastContext';
import { databaseService } from '../services/databaseService';

const formatCurrency = (value: number) => {
    if (isNaN(value)) return '$0.00';
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
    }).format(value);
};

const AddProductModal: React.FC<{
    product: Partial<Product> | null;
    onSave: (product: Partial<Product>) => void;
    onClose: () => void;
}> = ({ product, onSave, onClose }) => {
    const [formData, setFormData] = useState({
        name: product?.name || '',
        tier: product?.tier || '',
        description: Array.isArray(product?.description) ? product.description.join(', ') : '',
        billingType: product?.billingType || 'Monthly',
        basePrice: product?.basePrice || 0,
        commissionRate: product?.commissionRate ? product.commissionRate * 100 : 0,
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        const numValue = (name === 'basePrice' || name === 'commissionRate') ? parseFloat(value) || 0 : value;
        setFormData(prev => ({ ...prev, [name]: numValue }));
    };
    
    const handleSave = () => {
        const productToSave: Partial<Product> = {
            ...product,
            ...formData,
            description: formData.description.split(',').map(s => s.trim()).filter(Boolean),
            commissionRate: formData.commissionRate / 100, // Store as decimal
        };
        onSave(productToSave);
    };

    return (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
            <Card className="w-full max-w-lg">
                <CardHeader>
                    <CardTitle>{product?.id ? 'Edit Product' : 'Add New Product'}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div><label>Product Name</label><input name="name" value={formData.name} onChange={handleChange} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                        <div><label>Tier / Subtitle</label><input name="tier" value={formData.tier} onChange={handleChange} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    </div>
                    <div><label>Features (comma-separated)</label><textarea name="description" value={formData.description} onChange={handleChange} rows={3} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    <div className="grid grid-cols-3 gap-4">
                        <div><label>Billing Type</label><select name="billingType" value={formData.billingType} onChange={handleChange} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"><option>Monthly</option><option value="One-time">One-time</option></select></div>
                        <div><label>Base Price ($)</label><input name="basePrice" type="number" value={formData.basePrice} onChange={handleChange} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                        <div><label>Base Commission (%)</label><input name="commissionRate" type="number" value={formData.commissionRate} onChange={handleChange} className="w-full p-2 mt-1 border rounded bg-white dark:bg-slate-800"/></div>
                    </div>
                </CardContent>
                <CardFooter className="flex justify-end gap-2">
                    <Button variant="secondary" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Save Product</Button>
                </CardFooter>
            </Card>
        </div>
    );
};

const ProductsView: React.FC<{
    products: Product[];
    setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
}> = ({ products, setProducts }) => {
    const { create: canCreate, edit: canEdit, delete: canDelete } = usePermissions('Products');
    const { addToast } = useToasts();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);

    const handleProductChange = (productId: string, field: keyof Product, value: number) => {
        setProducts(currentProducts => 
            currentProducts.map(p => 
                p.id === productId ? { ...p, [field]: value } : p
            )
        );
        // Optimistically update UI, then save (debounce recommended for production)
        const product = products.find(p => p.id === productId);
        if (product) {
             databaseService.saveProduct({ ...product, [field]: value });
        }
    };

    const handleOpenModal = (product: Partial<Product> | null = null) => {
        setEditingProduct(product);
        setIsModalOpen(true);
    };

    const handleSaveProduct = (productData: Partial<Product>) => {
        let productToSave: Product;
        if (productData.id) { // Editing existing product
            productToSave = { ...productData } as Product;
            setProducts(prev => prev.map(p => p.id === productData.id ? productToSave : p));
            addToast('Product updated!', 'success');
        } else { // Adding new product
            productToSave = {
                id: `prod_${Date.now()}`,
                negotiatedCommissionRate: productData.commissionRate || 0,
                discountRate: 0,
                ...productData
            } as Product;
            setProducts(prev => [productToSave, ...prev]);
            addToast('Product added!', 'success');
        }
        databaseService.saveProduct(productToSave);
        setIsModalOpen(false);
        setEditingProduct(null);
    };
    
    const handleDeleteProduct = (productId: string) => {
        if (window.confirm('Are you sure you want to delete this product?')) {
            setProducts(prev => prev.filter(p => p.id !== productId));
            databaseService.deleteProduct(productId);
            addToast('Product deleted!', 'success');
        }
    };

    return (
        <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {isModalOpen && <AddProductModal product={editingProduct} onSave={handleSaveProduct} onClose={() => setIsModalOpen(false)} />}
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-slate-100">Deal Negotiator & Calculator</h1>
                    <p className="mt-1 text-gray-600 dark:text-slate-400">Add, edit, and remove products, then calculate deal profitability in real-time.</p>
                </div>
                <div className="flex items-center gap-2">
                     <Button variant="secondary"><Upload className="h-4 w-4 mr-2"/>Import</Button>
                     <Button variant="secondary"><Download className="h-4 w-4 mr-2"/>Export</Button>
                     {canCreate && <Button onClick={() => handleOpenModal()}><PlusCircle className="h-5 w-5 mr-2" />Add Product</Button>}
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Package className="h-6 w-6 text-slate-500" /> Product Catalog & Deal Calculator</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                    <div className="overflow-x-auto">
                        <table className="min-w-full text-sm">
                            <thead className="bg-slate-50 dark:bg-slate-800/50">
                                <tr>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Product / Service</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Base Price</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Commission Rate (%)</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Total Price</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Discount Rate (%)</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Discounted Price</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Agent Commission</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Sys. Rate</th>
                                    <th className="py-3 px-4 text-left font-semibold text-slate-600 dark:text-slate-300">Customer Savings</th>
                                    <th className="py-3 px-4"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {products.map(p => {
                                    const negotiatedCommissionRate = p.negotiatedCommissionRate || p.commissionRate;
                                    const discountRate = p.discountRate || 0;
                                    
                                    const totalPrice = p.basePrice * (1 + negotiatedCommissionRate);
                                    const discountedPrice = totalPrice * (1 - (discountRate / 100));
                                    const agentCommission = discountedPrice - p.basePrice;
                                    const sysRate = p.basePrice > 0 ? (agentCommission / p.basePrice) * 100 : 0;
                                    const customerSavings = totalPrice - discountedPrice;
                                    
                                    return (
                                        <tr key={p.id} className="border-t dark:border-slate-700">
                                            <td className="py-3 px-4">
                                                <p className="font-bold">{p.name}</p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">{p.tier}</p>
                                            </td>
                                            <td className="py-3 px-4">{formatCurrency(p.basePrice)}</td>
                                            <td className="py-3 px-4 w-48">
                                                <div className="flex items-center gap-2">
                                                    <input 
                                                        type="number" 
                                                        value={Math.round(negotiatedCommissionRate * 100)} 
                                                        onChange={e => handleProductChange(p.id, 'negotiatedCommissionRate', parseFloat(e.target.value) / 100)}
                                                        className="w-20 p-1 border rounded bg-white dark:bg-slate-700 text-center"
                                                        disabled={!canEdit}
                                                    /> %
                                                </div>
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Base: {p.commissionRate * 100}%</p>
                                            </td>
                                            <td className="py-3 px-4 font-semibold">{formatCurrency(totalPrice)}</td>
                                             <td className="py-3 px-4 w-48">
                                                <div className="flex items-center gap-2">
                                                    <input 
                                                        type="number"
                                                        value={discountRate}
                                                        onChange={e => handleProductChange(p.id, 'discountRate', parseFloat(e.target.value) || 0)}
                                                        className="w-20 p-1 border rounded bg-white dark:bg-slate-700 text-center"
                                                        disabled={!canEdit}
                                                    /> %
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 font-bold text-green-600 dark:text-green-400">{formatCurrency(discountedPrice)}</td>
                                            <td className={`py-3 px-4 font-bold ${agentCommission < 0 ? 'text-red-600' : ''}`}>{formatCurrency(agentCommission)}</td>
                                            <td className="py-3 px-4">{sysRate.toFixed(2)}%</td>
                                            <td className={`py-3 px-4 font-bold ${customerSavings > 0 ? 'text-green-600 dark:text-green-400' : ''}`}>
                                                {p.billingType === 'Monthly' ? (
                                                    <div>
                                                        <p>{formatCurrency(customerSavings)}/mo</p>
                                                        <p className="text-xs font-normal text-slate-500">{formatCurrency(customerSavings * 12)}/yr</p>
                                                    </div>
                                                ) : formatCurrency(customerSavings)}
                                            </td>
                                             <td className="py-3 px-4 text-right">
                                                <div className="flex items-center">
                                                    {canEdit && <Button variant="ghost" size="icon" onClick={() => handleOpenModal(p)}><Edit className="h-4 w-4"/></Button>}
                                                    {canDelete && <Button variant="ghost" size="icon" className="text-red-500" onClick={() => handleDeleteProduct(p.id)}><Trash2 className="h-4 w-4"/></Button>}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
};

export default ProductsView;
