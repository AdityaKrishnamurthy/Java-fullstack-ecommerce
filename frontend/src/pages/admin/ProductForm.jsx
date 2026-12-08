import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeftIcon, CheckIcon, PhotoIcon } from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui';
import { formatPrice, getErrorMessage, getFieldErrors } from '../../utils/format';
import { PRODUCT_ARTWORK, effectivePrice, productToRequest } from '../../utils/product';

const EMPTY_FORM = {
  name: '',
  brand: '',
  categoryId: '',
  description: '',
  price: '',
  discountPrice: '',
  stockQuantity: '',
  featured: false,
  active: true,
  image: '',
  tags: '',
  material: '',
  dimensions: '',
  weight: '',
  color: '',
  warranty: '',
};

function fromProduct(product) {
  return {
    name: product.name || '',
    brand: product.brand || '',
    categoryId: product.categoryId || '',
    description: product.description || '',
    price: product.price != null ? String(product.price) : '',
    discountPrice: product.discountPrice != null ? String(product.discountPrice) : '',
    stockQuantity: product.stockQuantity != null ? String(product.stockQuantity) : '0',
    featured: Boolean(product.featured),
    active: product.active !== false,
    image: product.images?.[0] || '',
    tags: (product.tags || []).join(', '),
    material: product.specs?.material || '',
    dimensions: product.specs?.dimensions || '',
    weight: product.specs?.weight || '',
    color: product.specs?.color || '',
    warranty: product.specs?.warranty || '',
  };
}

export default function AdminProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [notFound, setNotFound] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [original, setOriginal] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    setNotFound(false);
    try {
      const [categoriesResponse, productResponse] = await Promise.all([
        adminAPI.getCategories(),
        isEdit ? adminAPI.getProduct(id) : Promise.resolve(null),
      ]);
      setCategories(categoriesResponse.data?.data || []);
      if (productResponse) {
        const product = productResponse.data?.data;
        setOriginal(product);
        setForm(fromProduct(product));
      } else {
        setOriginal(null);
        const activeCategories = (categoriesResponse.data?.data || []).filter((item) => item.active);
        setForm({
          ...EMPTY_FORM,
          categoryId: activeCategories[0]?.id || '',
          image: PRODUCT_ARTWORK[0].src,
        });
      }
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true);
      else setLoadError(getErrorMessage(err, 'Could not load the product editor.'));
    } finally {
      setLoading(false);
    }
  }, [id, isEdit]);

  useEffect(() => {
    load();
  }, [load]);

  const handleChange = (field) => (event) => {
    const { type, checked, value } = event.target;
    setForm((current) => ({ ...current, [field]: type === 'checkbox' ? checked : value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Product name is required';
    else if (form.name.trim().length > 160) next.name = 'Keep the name under 160 characters';
    if (!form.categoryId) next.categoryId = 'Choose a category';

    const price = Number(form.price);
    if (form.price === '' || Number.isNaN(price)) next.price = 'Enter a price';
    else if (price <= 0) next.price = 'Price must be greater than zero';

    if (form.discountPrice !== '') {
      const sale = Number(form.discountPrice);
      if (Number.isNaN(sale)) next.discountPrice = 'Enter a valid sale price';
      else if (sale < 0) next.discountPrice = 'Sale price cannot be negative';
      else if (!Number.isNaN(price) && sale >= price) next.discountPrice = 'Sale price must be lower than the regular price';
    }

    if (form.stockQuantity === '' || Number.isNaN(Number(form.stockQuantity))) {
      next.stockQuantity = 'Enter stock quantity';
    } else if (!Number.isInteger(Number(form.stockQuantity)) || Number(form.stockQuantity) < 0) {
      next.stockQuantity = 'Stock must be a whole number, zero or more';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setFormError('');
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    const base = original ? productToRequest(original) : {};
    const payload = {
      ...base,
      name: form.name.trim(),
      brand: form.brand.trim(),
      categoryId: form.categoryId,
      description: form.description.trim(),
      price: Number(form.price),
      discountPrice: form.discountPrice === '' ? null : Number(form.discountPrice),
      stockQuantity: Number(form.stockQuantity),
      featured: form.featured,
      active: form.active,
      images: [form.image.trim() || PRODUCT_ARTWORK[0].src],
      tags: form.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      weight: form.weight.trim(),
      dimensions: form.dimensions.trim(),
      color: form.color.trim(),
      material: form.material.trim(),
      warranty: form.warranty.trim(),
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await adminAPI.updateProduct(id, payload);
        toast.success('Product updated');
      } else {
        await adminAPI.createProduct(payload);
        toast.success('Product added to the catalog');
      }
      navigate('/admin/products');
    } catch (err) {
      const serverFields = getFieldErrors(err);
      const mapped = {};
      Object.entries(serverFields).forEach(([key, message]) => {
        if (key in EMPTY_FORM) mapped[key] = message;
      });
      if (Object.keys(mapped).length > 0) setErrors((current) => ({ ...current, ...mapped }));
      setFormError(getErrorMessage(err, 'Could not save the product. Please try again.'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-4 h-10 w-72" />
        <div className="mt-8 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[560px] w-full rounded-2xl" />
          <Skeleton className="h-[420px] w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <EmptyState
        title="Product not found"
        description="This product may have been removed from the catalog records."
        action={
          <Link to="/admin/products" className="btn-primary">
            Back to products
          </Link>
        }
      />
    );
  }

  if (loadError) {
    return (
      <Alert tone="error" title="Could not open the editor">
        <p>{loadError}</p>
        <button type="button" onClick={load} className="link mt-2 text-sm">
          Try again
        </button>
      </Alert>
    );
  }

  const previewPrice = effectivePrice({
    price: Number(form.price) || 0,
    discountPrice: form.discountPrice === '' ? null : Number(form.discountPrice),
  });
  const showSalePreview = form.discountPrice !== '' && previewPrice < Number(form.price || 0);

  return (
    <div>
      <Link
        to="/admin/products"
        className="inline-flex items-center gap-2 text-sm text-ink/55 transition-colors hover:text-forest-800"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to products
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{isEdit ? 'Edit product' : 'New product'}</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">
            {isEdit ? original?.name || 'Edit product' : 'Add a product'}
          </h1>
        </div>
        {isEdit && original?.active && (
          <Link to={`/products/${original.id}`} className="btn-light btn-sm self-start sm:self-auto">
            View in storefront
          </Link>
        )}
      </div>

      {formError && (
        <Alert tone="error" title="Could not save the product" className="mt-6">
          {formError}
        </Alert>
      )}

      {isEdit && original && !form.active && (
        <Alert tone="warning" title="This product is retired" className="mt-6">
          It is hidden from the storefront. Tick “Visible on the storefront” to put it back on sale.
        </Alert>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-7 grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Basics</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Input
                name="name"
                label="Product name"
                required
                value={form.name}
                onChange={handleChange('name')}
                error={errors.name}
                className="sm:col-span-2"
                placeholder="e.g. Cedar Bookend Pair"
              />
              <Input
                name="brand"
                label="Brand or maker"
                value={form.brand}
                onChange={handleChange('brand')}
                error={errors.brand}
                placeholder="e.g. Grain & Brass"
              />
              <Select
                name="categoryId"
                label="Category"
                required
                value={form.categoryId}
                onChange={handleChange('categoryId')}
                error={errors.categoryId}
              >
                <option value="">Choose a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id} disabled={!category.active}>
                    {category.name}
                    {!category.active ? ' (archived)' : ''}
                  </option>
                ))}
              </Select>
              <Textarea
                name="description"
                label="Description"
                rows={5}
                maxLength={5000}
                value={form.description}
                onChange={handleChange('description')}
                error={errors.description}
                className="sm:col-span-2"
                placeholder="What is it, how is it made, why does it belong on a desk or table?"
              />
              <Input
                name="tags"
                label="Tags"
                value={form.tags}
                onChange={handleChange('tags')}
                hint="Comma separated, used for search and chips."
                placeholder="lamp, lighting, bedside"
                className="sm:col-span-2"
              />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Pricing &amp; inventory</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              <Input
                name="price"
                type="number"
                min="0"
                step="0.01"
                label="Regular price (₹)"
                required
                value={form.price}
                onChange={handleChange('price')}
                error={errors.price}
              />
              <Input
                name="discountPrice"
                type="number"
                min="0"
                step="0.01"
                label="Sale price (₹)"
                value={form.discountPrice}
                onChange={handleChange('discountPrice')}
                error={errors.discountPrice}
                hint="Leave blank when not on sale."
              />
              <Input
                name="stockQuantity"
                type="number"
                min="0"
                step="1"
                label="Stock quantity"
                required
                value={form.stockQuantity}
                onChange={handleChange('stockQuantity')}
                error={errors.stockQuantity}
              />
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:gap-8">
              <Checkbox
                id="product-featured"
                name="featured"
                label="Feature as a studio pick"
                checked={form.featured}
                onChange={handleChange('featured')}
              />
              <Checkbox
                id="product-active"
                name="active"
                label="Visible on the storefront"
                checked={form.active}
                onChange={handleChange('active')}
              />
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Details &amp; specifications</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <Input name="material" label="Material" value={form.material} onChange={handleChange('material')} placeholder="e.g. Solid walnut" />
              <Input name="dimensions" label="Dimensions" value={form.dimensions} onChange={handleChange('dimensions')} placeholder="e.g. 30 × 18 × 2.5 cm" />
              <Input name="weight" label="Weight" value={form.weight} onChange={handleChange('weight')} placeholder="e.g. 720 g" />
              <Input name="color" label="Colour / finish" value={form.color} onChange={handleChange('color')} placeholder="e.g. Warm walnut" />
              <Input
                name="warranty"
                label="Warranty"
                value={form.warranty}
                onChange={handleChange('warranty')}
                placeholder="e.g. 2-year limited warranty"
                className="sm:col-span-2"
              />
            </div>
          </section>
        </div>

        <div className="space-y-6 xl:sticky xl:top-6">
          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Product image</h2>
            <p className="mt-1 text-sm text-ink/55">
              Pick one of the studio illustrations or paste a path such as <code>/images/products/my-piece.svg</code>.
            </p>

            <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-paper-deep/50">
              {form.image ? (
                <img
                  src={form.image}
                  alt="Product image preview"
                  width="800"
                  height="800"
                  className="aspect-square w-full object-cover"
                />
              ) : (
                <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 text-ink/35">
                  <PhotoIcon className="h-10 w-10" />
                  <span className="text-xs">No image selected</span>
                </div>
              )}
            </div>

            <Input
              name="image"
              label="Image URL or path"
              value={form.image}
              onChange={handleChange('image')}
              placeholder="/images/products/cove-table-lamp.svg"
              className="mt-4"
            />

            <div className="mt-4">
              <p className="label">Studio illustrations</p>
              <div className="grid grid-cols-4 gap-2">
                {PRODUCT_ARTWORK.map((art) => {
                  const selected = form.image === art.src;
                  return (
                    <button
                      key={art.src}
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, image: art.src }))}
                      aria-label={`Use ${art.label} artwork`}
                      aria-pressed={selected}
                      title={art.label}
                      className={`relative overflow-hidden rounded-lg border-2 bg-paper transition-colors ${
                        selected ? 'border-forest-700' : 'border-transparent hover:border-line'
                      }`}
                    >
                      <img
                        src={art.src}
                        alt=""
                        width="800"
                        height="800"
                        loading="lazy"
                        className="aspect-square w-full object-cover"
                      />
                      {selected && (
                        <span className="absolute right-1 top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-forest-700 text-cream">
                          <CheckIcon className="h-3 w-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <h2 className="font-display text-xl text-ink">Storefront preview</h2>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-display text-2xl text-ink">
                {form.price === '' ? '—' : formatPrice(previewPrice)}
              </span>
              {showSalePreview && (
                <span className="text-sm text-ink/40 line-through">{formatPrice(Number(form.price))}</span>
              )}
            </div>
            <p className="mt-1 text-sm text-ink/60">{form.name.trim() || 'Untitled product'}</p>
            <p className="mt-3 text-xs leading-relaxed text-ink/45">
              Tax (18%) and shipping (₹50 under ₹500) are calculated by the server at checkout.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button type="submit" size="lg" loading={submitting}>
                {isEdit ? 'Save changes' : 'Create product'}
              </Button>
              <Link to="/admin/products" className="btn-light">
                Cancel
              </Link>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}
