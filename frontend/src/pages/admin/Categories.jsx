import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ArrowPathIcon,
  PencilSquareIcon,
  PlusIcon,
  Squares2X2Icon,
} from '@heroicons/react/24/outline';
import { adminAPI } from '../../services/api';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Input,
  Skeleton,
  Textarea,
} from '../../components/ui';
import { getErrorMessage, getFieldErrors } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  description: '',
  image: '',
  displayOrder: '0',
  active: true,
};

function fromCategory(category) {
  return {
    name: category.name || '',
    description: category.description || '',
    image: category.image || '',
    displayOrder: String(category.displayOrder ?? 0),
    active: category.active !== false,
  };
}

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [productCounts, setProductCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null); // category being edited, or null for new
  const editorRef = useRef(null);
  const editorReturnFocusRef = useRef(null);
  const savingRef = useRef(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  savingRef.current = saving;

  const [confirmArchive, setConfirmArchive] = useState(null);
  const [archiving, setArchiving] = useState(false);
  const [actionError, setActionError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [categoriesResponse, productsResponse] = await Promise.all([
        adminAPI.getCategories(),
        adminAPI.getProducts({ page: 0, size: 100 }),
      ]);
      setCategories(categoriesResponse.data?.data || []);
      const counts = {};
      (productsResponse.data?.data?.content || []).forEach((product) => {
        const key = product.categoryId || 'none';
        counts[key] = (counts[key] || 0) + 1;
      });
      setProductCounts(counts);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load categories.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY_FORM, displayOrder: String(categories.length) });
    setErrors({});
    setFormError('');
    setEditorOpen(true);
  };

  const openEdit = (category) => {
    setEditing(category);
    setForm(fromCategory(category));
    setErrors({});
    setFormError('');
    setEditorOpen(true);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditorOpen(false);
  };

  // Trap focus in the category editor, close it on Escape, lock background
  // scrolling and restore focus to the trigger when it closes.
  useEffect(() => {
    if (!editorOpen) return undefined;
    editorReturnFocusRef.current = document.activeElement;
    const panel = editorRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusable = () =>
      panel
        ? Array.from(
            panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
          ).filter((element) => !element.disabled && element.offsetParent !== null)
        : [];
    const initial = panel?.querySelector('input, textarea, select');
    (initial || panel)?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!savingRef.current) setEditorOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) {
        event.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      const previous = editorReturnFocusRef.current;
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus();
      }
    };
  }, [editorOpen]);

  const handleChange = (field) => (event) => {
    const { type, checked, value } = event.target;
    setForm((current) => ({ ...current, [field]: type === 'checkbox' ? checked : value }));
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Category name is required';
    else if (form.name.trim().length > 120) next.name = 'Keep the name under 120 characters';
    if (form.description.length > 1000) next.description = 'Keep the description under 1000 characters';
    if (form.displayOrder === '' || Number.isNaN(Number(form.displayOrder))) {
      next.displayOrder = 'Enter a display order number';
    } else if (!Number.isInteger(Number(form.displayOrder)) || Number(form.displayOrder) < 0) {
      next.displayOrder = 'Display order must be a whole number, zero or more';
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    const validation = validate();
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      setFormError('Please fix the highlighted fields.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      image: form.image.trim(),
      displayOrder: Number(form.displayOrder),
      active: form.active,
    };

    setSaving(true);
    try {
      if (editing) {
        await adminAPI.updateCategory(editing.id, payload);
        toast.success('Category updated');
      } else {
        await adminAPI.createCategory(payload);
        toast.success('Category created');
      }
      setEditorOpen(false);
      await load();
    } catch (err) {
      const serverFields = getFieldErrors(err);
      const mapped = {};
      Object.entries(serverFields).forEach(([key, message]) => {
        if (key in EMPTY_FORM) mapped[key] = message;
      });
      if (Object.keys(mapped).length > 0) setErrors((current) => ({ ...current, ...mapped }));
      setFormError(getErrorMessage(err, 'Could not save the category. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const runArchive = async () => {
    if (!confirmArchive) return;
    setArchiving(true);
    setActionError('');
    try {
      await adminAPI.deleteCategory(confirmArchive.id);
      toast.success(`${confirmArchive.name} archived`);
      setConfirmArchive(null);
      await load();
    } catch (err) {
      const message = getErrorMessage(err, 'Could not archive this category.');
      setActionError(message);
      toast.error(message);
      setConfirmArchive(null);
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Catalog</p>
          <h1 className="mt-2 font-display text-3xl text-ink sm:text-4xl">Categories</h1>
          <p className="mt-2 text-sm text-ink/55">
            Group the collection into rooms and rituals. Categories with products can’t be archived.
          </p>
        </div>
        <Button className="self-start sm:self-auto" onClick={openCreate}>
          <PlusIcon className="h-4 w-4" /> New category
        </Button>
      </div>

      {actionError && (
        <Alert tone="error" title="Action failed" className="mt-6">
          {actionError}
        </Alert>
      )}

      {error && (
        <Alert tone="error" title="Could not load categories" className="mt-6">
          <p>{error}</p>
          <button type="button" onClick={load} className="link mt-2 inline-flex items-center gap-1.5 text-sm">
            <ArrowPathIcon className="h-3.5 w-3.5" /> Try again
          </button>
        </Alert>
      )}

      {loading && !error && (
        <div className="mt-7 space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {!loading && !error && categories.length === 0 && (
        <div className="mt-7">
          <EmptyState
            icon={Squares2X2Icon}
            title="No categories yet"
            description="Create your first category so products can be organised in the storefront."
            action={
              <Button onClick={openCreate}>
                <PlusIcon className="h-4 w-4" /> New category
              </Button>
            }
          />
        </div>
      )}

      {!loading && !error && categories.length > 0 && (
        <div className="mt-7 overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="overflow-x-auto">
            <table className="admin-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Order</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((category) => {
                  const count = productCounts[category.id] || 0;
                  return (
                    <tr key={category.id} className="hover:bg-paper/50">
                      <td>
                        <div className="flex items-center gap-3">
                          {category.image ? (
                            <img
                              src={category.image}
                              alt=""
                              width="800"
                              height="800"
                              className="h-12 w-12 shrink-0 rounded-lg border border-line bg-paper object-cover"
                            />
                          ) : (
                            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-paper text-ink/30">
                              <Squares2X2Icon className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-ink">{category.name}</p>
                            <p className="truncate text-xs text-ink/50">
                              {category.description || 'No description'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap text-ink/60">{category.displayOrder}</td>
                      <td className="whitespace-nowrap">
                        <Badge tone={count > 0 ? 'neutral' : 'warning'}>
                          {count} {count === 1 ? 'product' : 'products'}
                        </Badge>
                      </td>
                      <td>
                        <Badge tone={category.active ? 'success' : 'neutral'}>
                          {category.active ? 'Active' : 'Archived'}
                        </Badge>
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="light" size="sm" onClick={() => openEdit(category)}>
                            <PencilSquareIcon className="h-4 w-4" /> Edit
                          </Button>
                          {category.active && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmArchive(category)}
                            >
                              Archive
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Editor slide-over */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close category editor"
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            onClick={closeEditor}
          />
          <div
            ref={editorRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-editor-title"
            tabIndex={-1}
            className="relative flex h-full w-full max-w-md flex-col overflow-y-auto border-l border-line bg-surface shadow-lift"
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="category-editor-title" className="font-display text-2xl text-ink">
                {editing ? 'Edit category' : 'New category'}
              </h2>
              <button
                type="button"
                onClick={closeEditor}
                className="rounded-full px-3 py-1.5 text-sm text-ink/55 hover:bg-paper hover:text-ink"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-1 flex-col gap-5 p-5">
              {formError && <Alert tone="error">{formError}</Alert>}

              <Input
                name="name"
                label="Category name"
                required
                value={form.name}
                onChange={handleChange('name')}
                error={errors.name}
                placeholder="e.g. Lighting"
              />
              <Textarea
                name="description"
                label="Description"
                rows={4}
                maxLength={1000}
                value={form.description}
                onChange={handleChange('description')}
                error={errors.description}
                hint="Shown at the top of the category page."
                placeholder="A sentence or two about this group of objects."
              />
              <Input
                name="image"
                label="Image URL or path"
                value={form.image}
                onChange={handleChange('image')}
                placeholder="/images/categories/lighting.svg"
              />
              {form.image.trim() && (
                <div className="overflow-hidden rounded-xl border border-line bg-paper-deep/50">
                  <img
                    src={form.image.trim()}
                    alt="Category image preview"
                    width="800"
                    height="800"
                    className="aspect-[3/2] w-full object-cover"
                  />
                </div>
              )}
              <Input
                name="displayOrder"
                type="number"
                min="0"
                step="1"
                label="Display order"
                value={form.displayOrder}
                onChange={handleChange('displayOrder')}
                error={errors.displayOrder}
                hint="Lower numbers appear first in navigation."
              />
              <Checkbox
                id="category-active"
                name="active"
                label="Show in the storefront"
                checked={form.active}
                onChange={handleChange('active')}
              />

              <div className="mt-auto flex flex-col gap-2 pt-4">
                <Button type="submit" size="lg" loading={saving}>
                  {editing ? 'Save changes' : 'Create category'}
                </Button>
                <Button variant="light" onClick={closeEditor} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmArchive)}
        onClose={() => setConfirmArchive(null)}
        onConfirm={runArchive}
        loading={archiving}
        title="Archive this category?"
        description={
          confirmArchive
            ? `${confirmArchive.name} will disappear from storefront navigation and filters. Categories that still contain products cannot be archived.`
            : ''
        }
        confirmLabel="Archive category"
        cancelLabel="Keep active"
      />
    </div>
  );
}
