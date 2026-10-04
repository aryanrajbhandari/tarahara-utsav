'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { adminApi } from '@/lib/api';
import EmptyState from '@/components/shared/EmptyState';
import ConfirmDialog from '@/components/shared/ConfirmDialog';

interface Product {
  id?: string;
  _id?: string;
  name: string;
  slug?: string;
  description: string;
  category: string;
  images: string[];
  price: number;
  compare_price?: number;
  sku?: string;
  stock: number;
  weight?: number;
  tags: string[];
  is_active: boolean;
  is_featured: boolean;
  avg_rating?: number;
  review_count?: number;
}

const PRODUCT_CATEGORIES = ['Handicrafts', 'Clothing', 'Local Tea & Coffee', 'Spices', 'Organic Honey', 'Souvenirs', 'Art', 'Wellness Products'];

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Modals state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form Fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Handicrafts');
  const [price, setPrice] = useState<number>(0);
  const [comparePrice, setComparePrice] = useState<number | ''>('');
  const [stock, setStock] = useState<number>(0);
  const [sku, setSku] = useState('');
  const [weight, setWeight] = useState<number | ''>('');
  const [tagsInput, setTagsInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [productToDeactivate, setProductToDeactivate] = useState<Product | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);

  const generateSKU = () => {
    if (!name.trim()) {
      return toast.error('Please enter a product name first to generate an SKU.');
    }

    // 1. Category Abbreviation
    let catCode = 'PR';
    const cleanCat = category.toUpperCase();
    if (cleanCat.includes('HANDICRAFT')) catCode = 'HC';
    else if (cleanCat.includes('CLOTHING')) catCode = 'CL';
    else if (cleanCat.includes('TEA') || cleanCat.includes('COFFEE')) catCode = 'TC';
    else if (cleanCat.includes('SPICE')) catCode = 'SP';
    else if (cleanCat.includes('HONEY')) catCode = 'OH';
    else if (cleanCat.includes('SOUVENIR')) catCode = 'SV';
    else if (cleanCat.includes('ART')) catCode = 'AR';
    else if (cleanCat.includes('WELLNESS')) catCode = 'WP';
    else {
      catCode = cleanCat.replace(/[^A-Z]/g, '').slice(0, 3) || 'PR';
    }

    // 2. Name Abbreviation (Initials or consonants)
    const words = name.trim().toUpperCase().split(/\s+/).filter(w => w.length > 0);
    let nameCode = '';
    if (words.length >= 2) {
      nameCode = words.map(w => w[0]).join('').slice(0, 4);
    } else if (words.length === 1) {
      const word = words[0];
      const consonants = word.replace(/[AEIOU]/g, '');
      nameCode = consonants.length >= 3 ? consonants.slice(0, 4) : word.slice(0, 4);
    }
    nameCode = nameCode.replace(/[^A-Z0-9]/g, '');
    if (!nameCode) nameCode = 'PROD';

    // 3. Random numeric suffix
    const randomDigits = Math.floor(1000 + Math.random() * 9000);

    const generated = `${catCode}-${nameCode}-${randomDigits}`;
    setSku(generated);
    toast.success(`SKU generated: ${generated}`);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listProducts({ limit: 100 });
      setProducts(res.data.data ?? []);
    } catch (err: any) {
      toast.error('Failed to load products list.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setCategory('Handicrafts');
    setPrice(0);
    setComparePrice('');
    setStock(10);
    setSku('');
    setWeight('');
    setTagsInput('');
    setImages([]);
    setImageUrl('');
    setCoverImage('');
    setIsFeatured(false);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setName(product.name);
    setDescription(product.description);
    setCategory(product.category);
    setPrice(product.price);
    setComparePrice(product.compare_price ?? '');
    setStock(product.stock);
    setSku(product.sku ?? '');
    setWeight(product.weight ?? '');
    setTagsInput((product.tags ?? []).join(', '));
    setImages(product.images ?? []);
    setImageUrl('');
    
    // Set cover image to first image or dedicated cover if there was one
    setCoverImage(product.images?.[0] ?? '');
    
    setIsFeatured(product.is_featured);
    setIsActive(product.is_active);
    setModalOpen(true);
  };

  const addImage = () => {
    if (!imageUrl.trim()) return;
    setImages(prev => [...prev, imageUrl.trim()]);
    setImageUrl('');
  };

  const removeImage = (idx: number) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, target: 'cover' | 'gallery') => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const file = files[0];
      const res = await adminApi.uploadImage(file, 'product');
      if (res.data && res.data.url) {
        if (target === 'cover') {
          setCoverImage(res.data.url);
          // Also append to images array if not present
          setImages(prev => prev.includes(res.data.url) ? prev : [res.data.url, ...prev]);
        } else {
          setImages(prev => [...prev, res.data.url]);
        }
        toast.success('Image uploaded successfully!');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Image upload failed. Cloudinary integration error.');
      console.error(err);
    } finally {
      setUploading(false);
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    const productId = product.id ?? product._id;
    if (!productId) return;
    
    // Optimistic UI update
    const nextStock = Math.max(0, product.stock + delta);
    setProducts(prev => prev.map(p => ((p.id === productId || p._id === productId) ? { ...p, stock: nextStock } : p)));

    try {
      await adminApi.adjustStock(productId, delta);
      toast.success(`Stock level adjusted for ${product.name}`);
    } catch (err: any) {
      toast.error('Failed to sync stock level with server.');
      // Revert on error
      setProducts(prev => prev.map(p => ((p.id === productId || p._id === productId) ? { ...p, stock: product.stock } : p)));
    }
  };

  const handleToggleFeatured = async (product: Product) => {
    const productId = product.id ?? product._id;
    if (!productId) return;
    setActionLoading(productId);
    try {
      // Toggle featured via CMS API
      const res = await adminApi.toggleFeatured({
        target_id: productId,
        target_type: 'product',
        is_featured: !product.is_featured
      });
      setProducts(prev => prev.map(p => ((p.id === productId || p._id === productId) ? { ...p, is_featured: !p.is_featured } : p)));
      toast.success(`Product ${!product.is_featured ? 'featured' : 'unfeatured'} successfully!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to toggle featured status.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeleteProduct = (product: Product) => {
    setProductToDeactivate(product);
    setConfirmOpen(true);
  };

  const confirmDeleteProduct = async () => {
    if (!productToDeactivate) return;
    const productId = productToDeactivate.id ?? productToDeactivate._id;
    if (!productId) return;
    setActionLoading(productId);
    try {
      await adminApi.deleteProduct(productId);
      setProducts(prev => prev.map(p => ((p.id === productId || p._id === productId) ? { ...p, is_active: false } : p)));
      toast.success('Product deactivated successfully.');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to deactivate product.');
    } finally {
      setActionLoading(null);
      setProductToDeactivate(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !description.trim() || !category || price <= 0) {
      return toast.error('Please fill in all required fields (Name, Description, Category, and Price).');
    }

    setSubmitting(true);
    
    // Parse tags
    const tags = tagsInput.split(',').map(t => t.trim()).filter(t => t !== '');
    
    // Ensure cover image is in the images array
    let finalImages = [...images];
    if (coverImage && !finalImages.includes(coverImage)) {
      finalImages = [coverImage, ...finalImages];
    }

    const payload = {
      name,
      description,
      category,
      price,
      compare_price: comparePrice === '' ? undefined : Number(comparePrice),
      stock,
      sku: sku.trim() || undefined,
      weight: weight === '' ? undefined : Number(weight),
      tags,
      images: finalImages,
      is_featured: isFeatured,
      is_active: isActive
    };

    try {
      const productId = editingProduct?.id ?? editingProduct?._id;
      if (editingProduct && productId) {
        const res = await adminApi.updateProduct(productId, payload);
        const updated = res.data;
        setProducts(prev => prev.map(p => ((p.id === productId || p._id === productId) ? updated : p)));
        toast.success('Product catalog updated successfully!');
      } else {
        const res = await adminApi.createProduct(payload);
        const created = res.data;
        setProducts(prev => [created, ...prev]);
        toast.success('Product added to catalog!');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Failed to save product details.');
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-7">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-serif text-3xl font-light">Product Catalog</h1>
          <p className="text-stone-400 text-xs mt-1">Manage local handicrafts, garments, souvenirs and merchandise</p>
        </div>

        <button
          onClick={openCreateModal}
          className="bg-stone-900 text-amber-400 font-semibold py-2.5 px-5 rounded-xl border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all text-xs"
        >
          + Add Product
        </button>
      </div>

      {/* Table / Grid */}
      {loading ? (
        <div className="animate-pulse bg-white rounded-3xl h-64 border border-stone-200" />
      ) : products.length === 0 ? (
        <EmptyState
          icon="📦"
          title="No products cataloged"
          description="There are currently no products in the ecommerce store inventory. Create high-quality products to list them in the marketplace."
          actionLabel="Add Product"
          onAction={openCreateModal}
          accentColor="amber"
        />
      ) : (
        <div className="bg-white border border-stone-200 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm admin-table border-collapse">
              <thead>
                <tr className="bg-stone-50/75 border-b border-stone-100 text-stone-500 text-left">
                  <th className="p-4 pl-6 font-medium text-xs uppercase tracking-wide">Product</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Category & SKU</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Price</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Stock Level</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Status</th>
                  <th className="p-4 font-medium text-xs uppercase tracking-wide">Featured</th>
                  <th className="p-4 pr-6 font-medium text-xs uppercase tracking-wide text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {products.map((product) => {
                  const productId = product.id ?? product._id ?? '';
                  const lowStock = product.stock <= 5;
                  return (
                    <tr key={productId} className="hover:bg-stone-50/30 transition-colors">
                      <td className="p-4 pl-6">
                        <div className="flex items-center gap-3">
                          {product.images?.[0] ? (
                            <img src={product.images[0]} alt="" className="w-10 h-10 rounded-lg object-cover border border-stone-100" />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-stone-100 flex items-center justify-center text-xs">📦</div>
                          )}
                          <div>
                            <p className="font-semibold text-stone-900">{product.name}</p>
                            {product.weight && <p className="text-[10px] text-stone-400">{product.weight} kg</p>}
                          </div>
                        </div>
                      </td>
                      <td className="p-4">
                        <span className="text-[10px] bg-stone-100 text-stone-500 font-semibold px-2 py-0.5 rounded-full capitalize block w-fit mb-1">{product.category}</span>
                        <span className="text-[10px] font-mono text-stone-400 uppercase">{product.sku || 'No SKU'}</span>
                      </td>
                      <td className="p-4 font-medium text-stone-900">
                        <div className="flex flex-col">
                          <span className="font-bold">रू {product.price.toLocaleString('ne-NP')}</span>
                          {product.compare_price && (
                            <span className="text-[10px] text-stone-400 line-through">रू {product.compare_price.toLocaleString('ne-NP')}</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleAdjustStock(product, -1)}
                            className="w-6 h-6 rounded-full border border-stone-200 flex items-center justify-center text-stone-500 hover:bg-stone-100 active:scale-95 transition-all font-bold text-xs"
                          >
                            −
                          </button>
                          
                          <span className={`text-xs font-bold w-8 text-center ${
                            lowStock ? 'text-red-600 font-extrabold bg-red-50 border border-red-100 px-1 py-0.5 rounded' : 'text-stone-800'
                          }`}>
                            {product.stock}
                          </span>
                          
                          <button
                            onClick={() => handleAdjustStock(product, 1)}
                            className="w-6 h-6 rounded-full border border-stone-200 flex items-center justify-center text-stone-500 hover:bg-stone-100 active:scale-95 transition-all font-bold text-xs"
                          >
                            +
                          </button>
                          {lowStock && (
                            <span className="text-[9px] text-red-500 font-bold animate-pulse hidden md:inline">Low Stock!</span>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          product.is_active ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-600 border border-red-200'
                        }`}>
                          {product.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="p-4">
                        <button
                          disabled={actionLoading === productId}
                          onClick={() => handleToggleFeatured(product)}
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border transition-all ${
                            product.is_featured
                              ? 'bg-amber-400 border-amber-400 text-stone-950 font-semibold'
                              : 'bg-white border-stone-200 text-stone-400 hover:border-stone-300'
                          }`}
                        >
                          {actionLoading === productId ? '...' : product.is_featured ? 'Featured' : 'Toggle'}
                        </button>
                      </td>
                      <td className="p-4 pr-6 text-right space-x-3">
                        <button onClick={() => openEditModal(product)} className="text-amber-600 hover:text-amber-800 text-xs font-medium">Edit</button>
                        {product.is_active && (
                          <button onClick={() => handleDeleteProduct(product)} className="text-red-500 hover:text-red-700 text-xs font-medium">Deactivate</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Form Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)} className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm" />

            <motion.div
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-stone-200 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl relative z-10 max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="px-6 py-5 border-b border-stone-100 flex justify-between items-center bg-stone-50/50">
                <div>
                  <h3 className="font-serif text-xl font-light">{editingProduct ? 'Edit Catalog Product' : 'Catalog New Product'}</h3>
                  <p className="text-stone-400 text-[10px] mt-0.5">Configure SKU identifiers, compare pricing, stock capacities and photo galleries</p>
                </div>
                <button onClick={() => setModalOpen(false)} className="w-8 h-8 rounded-full bg-stone-100 flex items-center justify-center text-stone-500 hover:bg-stone-200 transition-colors text-xs">✕</button>
              </div>

              {/* Form Content */}
              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                
                {/* General Info */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Product Details</h4>
                  <div className="grid grid-cols-3 gap-4">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Product Name *</label>
                      <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Handwoven Himalayan Wool Scarf"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Category *</label>
                      <select value={category} onChange={(e) => setCategory(e.target.value)}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm bg-white outline-none focus:border-amber-400 transition">
                        {PRODUCT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Description *</label>
                    <textarea required value={description} onChange={(e) => setDescription(e.target.value)} rows={3} placeholder="Provide details on materials, crafting process, size dimensions..."
                      className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                  </div>

                  <div className="grid grid-cols-4 gap-4">
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Price (Rs.) *</label>
                      <input type="number" step="any" required min={0.01} value={price} onChange={(e) => setPrice(Number(e.target.value))}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Strike Price (Rs.)</label>
                      <input type="number" step="any" min={0.01} value={comparePrice} onChange={(e) => setComparePrice(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g. Original MSRP"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Stock Qty *</label>
                      <input type="number" required min={0} value={stock} onChange={(e) => setStock(Number(e.target.value))}
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Weight (kg)</label>
                      <input type="number" step="any" min={0.01} value={weight} onChange={(e) => setWeight(e.target.value === '' ? '' : Number(e.target.value))} placeholder="e.g. 0.5"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block">SKU Code</label>
                        <button
                          type="button"
                          onClick={generateSKU}
                          className="text-[10px] text-amber-600 hover:text-amber-700 font-bold uppercase tracking-wider transition focus:outline-none"
                        >
                          Auto-Generate
                        </button>
                      </div>
                      <input type="text" value={sku} onChange={(e) => setSku(e.target.value)} placeholder="e.g. HC-HHWS-4921"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Tags (comma separated)</label>
                      <input type="text" value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="e.g. winter, handmade, wool, scarf"
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                    </div>
                  </div>
                </div>

                {/* Media */}
                <div className="space-y-4">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-amber-600 border-b border-stone-100 pb-1">Product Images</h4>
                  <div className="grid grid-cols-3 gap-4 items-center">
                    <div className="col-span-2">
                      <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Main Image URL</label>
                      <input type="url" value={coverImage} onChange={(e) => setCoverImage(e.target.value)} placeholder="Paste main image URL..."
                        className="w-full border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition mb-2" />
                      
                      <div className="flex items-center gap-2">
                        <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                          📁 Choose Product File
                          <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'cover')} className="hidden" />
                        </label>
                        {uploading && <span className="text-stone-400 text-xs animate-pulse">Uploading to Cloudinary...</span>}
                      </div>
                    </div>

                    <div className="w-full aspect-[1/1] rounded-2xl border border-stone-200 bg-stone-50 flex items-center justify-center overflow-hidden">
                      {coverImage ? (
                        <img src={coverImage} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-stone-300 text-[10px]">No Image Selected</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-semibold uppercase tracking-wide text-stone-400 block mb-1">Additional Gallery URLs</label>
                    <div className="flex gap-2 mb-2">
                      <input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Paste additional image URL..."
                        className="flex-1 border border-stone-200 rounded-xl px-4 py-2 text-sm outline-none focus:border-amber-400 transition" />
                      <button type="button" onClick={addImage}
                        className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs px-4 rounded-xl">Add</button>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <label className="cursor-pointer border border-stone-200 text-xs font-semibold py-2 px-4 rounded-xl hover:bg-stone-50 transition block text-stone-600 bg-white">
                        📷 Upload Gallery File
                        <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'gallery')} className="hidden" />
                      </label>
                    </div>

                    {images.length > 0 && (
                      <div className="flex gap-2 flex-wrap">
                        {images.map((img, i) => (
                          <div key={i} className="w-16 h-16 rounded-xl border border-stone-200 overflow-hidden relative group">
                            <img src={img} alt="" className="w-full h-full object-cover" />
                            <button type="button" onClick={() => removeImage(i)}
                              className="absolute inset-0 bg-red-600/70 text-white flex items-center justify-center font-bold text-xs opacity-0 group-hover:opacity-100 transition-opacity">✕</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Flags */}
                <div className="flex gap-6 border-t border-stone-100 pt-5">
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Feature product on shop front page
                  </label>
                  <label className="flex items-center gap-2 text-sm text-stone-700 cursor-pointer">
                    <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded text-amber-500 focus:ring-amber-400 w-4 h-4 border-stone-300" />
                    Is Active (listed publicly)
                  </label>
                </div>

                {/* Footer buttons */}
                <div className="pt-4 border-t border-stone-100 flex justify-end gap-3 bg-white">
                  <button type="button" onClick={() => setModalOpen(false)}
                    className="border border-stone-200 text-stone-600 text-xs font-medium py-2.5 px-5 rounded-xl hover:bg-stone-50 transition-all">Cancel</button>
                  <button type="submit" disabled={submitting || uploading}
                    className="bg-stone-900 text-amber-400 border border-amber-400/20 hover:bg-amber-400 hover:text-stone-900 transition-all font-semibold text-xs py-2.5 px-6 rounded-xl disabled:opacity-40">
                    {submitting ? 'Cataloging…' : 'Save Product Details'}
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          setConfirmOpen(false);
          setProductToDeactivate(null);
        }}
        onConfirm={confirmDeleteProduct}
        title="Deactivate Product"
        message={`Are you sure you want to deactivate "${productToDeactivate?.name}"? It will no longer be listed on the public catalog.`}
        confirmText="Deactivate"
        cancelText="Cancel"
        isDestructive={true}
      />
    </div>
  );
}
