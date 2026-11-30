import { Check, Copy, Image as ImageIcon, Pin, Save, Trash2, Upload } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { toast } from 'sonner';

import { DEFAULT_APP_IMAGE, FALLBACK_DEFAULT_IMAGE_DATA_URL } from '@/lib/default-app-image';
import type { AppEntry, Category, Favorite, MediaItem, Visibility } from '@/lib/types';

export const entryFieldClass = 'w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';
export const entryLabelClass = 'text-xs uppercase tracking-wide text-muted-foreground';
export const entryPrimaryBtnClass = 'inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground';
export const entryGhostBtnClass = 'inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm';

export interface EntryFormValues {
  id: string;
  name: string;
  category: string;
  url: string;
  container_name: string;
  description: string;
  image_url: string;
  tags: string[];
  visibility: Visibility;
  allowed_roles: string[];
  pinned_to_home: boolean;
}

export interface ImagePickerItem {
  id: string;
  name: string;
  category: string;
  image_url: string;
}

export function appToFormValues(app: AppEntry): EntryFormValues {
  return {
    id: app.id,
    name: app.name,
    category: app.category,
    url: app.url,
    container_name: app.container_name,
    description: app.description,
    image_url: app.image_url ?? '',
    tags: app.tags,
    visibility: app.visibility,
    allowed_roles: app.allowed_roles,
    pinned_to_home: Boolean(app.pinned_to_home),
  };
}

export function formValuesToApp(values: EntryFormValues, base?: Partial<AppEntry>): AppEntry {
  return {
    id: values.id,
    name: values.name,
    category: values.category,
    url: values.url,
    container_name: values.container_name,
    description: values.description,
    image_url: values.image_url,
    tags: values.tags,
    visibility: values.visibility,
    allowed_roles: values.allowed_roles,
    pinned_to_home: values.pinned_to_home,
    state: base?.state ?? 'unknown',
    state_at: base?.state_at ?? new Date().toISOString(),
  };
}

export function favoriteToFormValues(fav: Omit<Favorite, 'user_id'>): EntryFormValues {
  return {
    id: fav.id,
    name: fav.label,
    category: fav.category,
    url: fav.href,
    container_name: '',
    description: fav.description,
    image_url: fav.image_url ?? '',
    tags: fav.tags,
    visibility: fav.visibility,
    allowed_roles: fav.allowed_roles,
    pinned_to_home: Boolean(fav.pinned_to_home),
  };
}

export function formValuesToFavorite(values: EntryFormValues, base?: Partial<Omit<Favorite, 'user_id'>>): Omit<Favorite, 'user_id'> {
  return {
    id: values.id,
    label: values.name,
    href: values.url,
    kind: base?.kind ?? 'link',
    position: base?.position ?? 1,
    category: values.category,
    description: values.description,
    image_url: values.image_url,
    tags: values.tags,
    visibility: values.visibility,
    allowed_roles: values.allowed_roles,
    pinned_to_home: values.pinned_to_home,
  };
}

interface EntryFormProps {
  kind: 'app' | 'favorite';
  title: string;
  values: EntryFormValues;
  categories: Category[];
  otherItemsWithImages?: ImagePickerItem[];
  media?: MediaItem[];
  saving?: boolean;
  isExisting?: boolean;
  renderCategoryInput?: (value: string, onChange: (val: string) => void) => ReactNode;
  onChange: (next: EntryFormValues) => void;
  onSave: () => void;
  onDelete?: () => void;
  onCancel: () => void;
}

/**
 * Formulaire unifié pour la saisie d'une application ou d'un favori.
 * Le champ "Nom du conteneur" n'est affiché que pour les applications.
 */
export function EntryForm({
  kind,
  title,
  values,
  categories,
  otherItemsWithImages = [],
  media = [],
  saving = false,
  isExisting = false,
  renderCategoryInput,
  onChange,
  onSave,
  onDelete,
  onCancel,
}: EntryFormProps) {
  const [showImagePicker, setShowImagePicker] = useState(false);
  const sortedCategories = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

  const defaultCategoryInput = (
    <select className={entryFieldClass} value={values.category} onChange={(e) => onChange({ ...values, category: e.target.value })}>
      <option value="">Sélectionner une catégorie...</option>
      {sortedCategories.map((c) => (
        <option key={c.id} value={c.name}>
          {c.name}
        </option>
      ))}
      {values.category && !categories.some((c) => c.name === values.category) ? <option value={values.category}>{values.category} (non répertoriée)</option> : null}
    </select>
  );

  const entityLabel = kind === 'app' ? "l'application" : 'le favori';
  const pickerSourceLabel = kind === 'app' ? "Images utilisées par d'autres applications accessibles :" : "Images utilisées par d'autres favoris accessibles :";
  const emptyPickerLabel =
    kind === 'app' ? "Aucune autre application accessible n'utilise d'image personnalisée pour le moment." : "Aucun autre favori accessible n'utilise d'image personnalisée pour le moment.";

  return (
    <div className="surface grid gap-3 p-4 sm:grid-cols-2">
      <div className="flex items-center justify-between border-b border-border pb-2 sm:col-span-2">
        <h3 className="font-medium">{title}</h3>
        <button type="button" onClick={onCancel} className="text-xs text-muted-foreground hover:text-foreground">
          Fermer
        </button>
      </div>

      <div>
        <p className={entryLabelClass}>Nom</p>
        <input className={entryFieldClass} value={values.name} onChange={(e) => onChange({ ...values, name: e.target.value })} />
      </div>

      <div>
        <p className={entryLabelClass}>Catégorie</p>
        {renderCategoryInput ? renderCategoryInput(values.category, (cat) => onChange({ ...values, category: cat })) : defaultCategoryInput}
      </div>

      <div className={kind === 'favorite' ? 'sm:col-span-2' : undefined}>
        <p className={entryLabelClass}>Lien d'accès</p>
        <input className={entryFieldClass} value={values.url} placeholder="https://… ou /chemin-interne" onChange={(e) => onChange({ ...values, url: e.target.value })} />
      </div>

      {kind === 'app' ? (
        <div>
          <p className={entryLabelClass}>Nom du conteneur</p>
          <input className={entryFieldClass} value={values.container_name} onChange={(e) => onChange({ ...values, container_name: e.target.value })} />
        </div>
      ) : null}

      <div className="sm:col-span-2">
        <p className={entryLabelClass}>Description</p>
        <input className={entryFieldClass} value={values.description} onChange={(e) => onChange({ ...values, description: e.target.value })} />
      </div>

      {/* Configuration et aperçu de l'image de la tuile */}
      <div className="sm:col-span-2 space-y-3 rounded-md border border-border bg-card/40 p-4">
        <div className="flex flex-col justify-between gap-2 border-b border-border pb-2 sm:flex-row sm:items-center">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <ImageIcon className="size-4 text-primary" />
              Image de la tuile
            </p>
            <p className="text-xs text-muted-foreground">Aperçu affiché sur la tuile dans le catalogue. Par défaut, une image générique est affichée.</p>
          </div>
          {values.image_url ? (
            <button type="button" className="self-start text-xs text-destructive hover:underline sm:self-auto" onClick={() => onChange({ ...values, image_url: '' })}>
              Revenir à l'image par défaut
            </button>
          ) : null}
        </div>

        <div className="flex flex-col items-start gap-4 sm:flex-row">
          <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-md border border-border bg-muted/20 sm:w-48">
            <img
              src={values.image_url || DEFAULT_APP_IMAGE}
              alt="Aperçu de la tuile"
              className="h-full w-full object-cover"
              onError={(e) => {
                const target = e.currentTarget;
                if (target.src !== FALLBACK_DEFAULT_IMAGE_DATA_URL) {
                  target.src = FALLBACK_DEFAULT_IMAGE_DATA_URL;
                }
              }}
            />
            <span className="absolute bottom-1 right-1 rounded bg-background/80 px-1.5 py-0.5 text-[10px] text-muted-foreground backdrop-blur-xs">{values.image_url ? 'Personnalisée' : 'Défaut'}</span>
          </div>

          <div className="w-full flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className={`${entryGhostBtnClass} cursor-pointer`}>
                <Upload className="size-4" />
                <span>Téléverser une image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 800_000) {
                      toast.error('Image trop lourde (800 Ko max). Utilisez une adresse externe si besoin.');
                      return;
                    }
                    const dataUrl = await new Promise<string>((resolve) => {
                      const reader = new FileReader();
                      reader.onload = () => resolve(String(reader.result));
                      reader.readAsDataURL(file);
                    });
                    onChange({ ...values, image_url: dataUrl });
                    toast.success('Image importée');
                  }}
                />
              </label>
              <button type="button" className={entryGhostBtnClass} onClick={() => setShowImagePicker((prev) => !prev)}>
                <ImageIcon className="size-4" />
                {showImagePicker ? 'Masquer la sélection' : 'Choisir une image existante…'}
              </button>
            </div>

            <div>
              <p className={entryLabelClass}>Ou adresse URL directe de l'image</p>
              <input
                className={`${entryFieldClass} font-mono text-xs`}
                value={values.image_url || ''}
                placeholder="https://... ou data:image/..."
                onChange={(e) => onChange({ ...values, image_url: e.target.value })}
              />
            </div>
          </div>
        </div>

        {showImagePicker ? (
          <div className="mt-3 space-y-4 border-t border-border pt-3">
            <div>
              <p className="mb-2 text-xs font-medium text-muted-foreground">{pickerSourceLabel}</p>
              {otherItemsWithImages.length > 0 ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                  {otherItemsWithImages.map((other) => {
                    const isSelected = values.image_url === other.image_url;
                    return (
                      <button
                        key={other.id}
                        type="button"
                        onClick={() => {
                          onChange({ ...values, image_url: other.image_url });
                          toast.success(`Image de « ${other.name} » appliquée`);
                        }}
                        className={`group relative flex flex-col overflow-hidden rounded-md border p-1.5 text-left transition-colors ${
                          isSelected ? 'border-primary bg-primary/5 ring-2 ring-primary/40' : 'border-border bg-card hover:border-primary/60'
                        }`}
                      >
                        <div className="relative aspect-video w-full overflow-hidden rounded bg-muted/20">
                          <img src={other.image_url} alt={other.name} className="h-full w-full object-cover" loading="lazy" />
                          {isSelected ? (
                            <div className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                              <Check className="size-3" />
                            </div>
                          ) : null}
                        </div>
                        <span className="mt-1 truncate font-mono text-xs font-medium">{other.name}</span>
                        <span className="truncate text-[10px] text-muted-foreground">{other.category}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs italic text-muted-foreground">{emptyPickerLabel}</p>
              )}
            </div>

            {media.length > 0 ? (
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground">Images de la médiathèque :</p>
                <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4 md:grid-cols-6">
                  {media.map((item) => {
                    const isSelected = values.image_url === item.url;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onChange({ ...values, image_url: item.url });
                          toast.success(`Image « ${item.name} » appliquée`);
                        }}
                        className={`group relative flex flex-col overflow-hidden rounded-md border p-1 text-left transition-colors ${
                          isSelected ? 'border-primary bg-primary/5 ring-2 ring-primary/40' : 'border-border bg-card hover:border-primary/60'
                        }`}
                      >
                        <div className="relative aspect-video w-full overflow-hidden rounded bg-muted/20">
                          <img src={item.url} alt={item.name} className="h-full w-full object-cover" loading="lazy" />
                          {isSelected ? (
                            <div className="absolute right-1 top-1 rounded-full bg-primary p-0.5 text-primary-foreground">
                              <Check className="size-3" />
                            </div>
                          ) : null}
                        </div>
                        <span className="mt-0.5 truncate text-[10px] text-muted-foreground">{item.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div>
        <p className={entryLabelClass}>Tags</p>
        <input
          className={entryFieldClass}
          value={values.tags.join(', ')}
          onChange={(e) =>
            onChange({
              ...values,
              tags: e.target.value
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
        />
      </div>

      <div>
        <p className={entryLabelClass}>Visibilité</p>
        <select className={entryFieldClass} value={values.visibility} onChange={(e) => onChange({ ...values, visibility: e.target.value as Visibility })}>
          <option value="public">public</option>
          <option value="restricted">réservé</option>
        </select>
      </div>

      <div>
        <p className={entryLabelClass}>Rôles autorisés</p>
        <input
          className={entryFieldClass}
          value={values.allowed_roles.join(', ')}
          onChange={(e) =>
            onChange({
              ...values,
              allowed_roles: e.target.value
                .split(',')
                .map((r) => r.trim().toUpperCase())
                .filter(Boolean),
            })
          }
        />
      </div>

      <div className="sm:col-span-2">
        <label className="inline-flex cursor-pointer select-none items-center gap-2 text-sm">
          <input type="checkbox" checked={values.pinned_to_home} onChange={(e) => onChange({ ...values, pinned_to_home: e.target.checked })} className="size-4 rounded border-border accent-primary" />
          <span>Épingler sur la page d'accueil</span>
        </label>
      </div>

      <div className="flex gap-3 sm:col-span-2">
        <button type="button" className={entryPrimaryBtnClass} onClick={onSave} disabled={saving}>
          <Save className="size-4" /> {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
        {isExisting && onDelete ? (
          <button
            type="button"
            className={entryGhostBtnClass}
            onClick={() => {
              if (window.confirm(`Supprimer ${entityLabel} « ${values.name} » ?`)) {
                onDelete();
              }
            }}
          >
            <Trash2 className="size-4 text-destructive" /> Supprimer
          </button>
        ) : null}
        <button type="button" className={entryGhostBtnClass} onClick={onCancel}>
          Annuler
        </button>
      </div>
    </div>
  );
}

interface EntryAdminCardProps {
  name: string;
  category: string;
  badge?: string | undefined;
  imageUrl?: string | undefined;
  pinnedToHome?: boolean | undefined;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

/** Carte compacte utilisée dans les listes d'administration (applications et favoris). */
export function EntryAdminCard({ name, category, badge, imageUrl, pinnedToHome, onEdit, onDuplicate, onDelete }: EntryAdminCardProps) {
  return (
    <li className="surface flex items-start justify-between gap-3 p-4">
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative size-12 shrink-0 overflow-hidden rounded border border-border bg-muted/20">
          <img
            src={imageUrl || DEFAULT_APP_IMAGE}
            alt={name}
            className="h-full w-full object-cover"
            loading="lazy"
            onError={(e) => {
              const target = e.currentTarget;
              if (target.src !== FALLBACK_DEFAULT_IMAGE_DATA_URL) {
                target.src = FALLBACK_DEFAULT_IMAGE_DATA_URL;
              }
            }}
          />
        </div>
        <div className="min-w-0">
          <p className="truncate font-mono">{name}</p>
          <div className="flex items-center gap-2">
            {category ? <span className="rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary">{category}</span> : null}
            {pinnedToHome ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground" title="Épinglé sur la page d'accueil">
                <Pin className="size-3" /> Accueil
              </span>
            ) : null}
            {badge ? <span className="text-xs text-muted-foreground">{badge}</span> : null}
          </div>
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <button type="button" className={entryGhostBtnClass} onClick={onEdit}>
          Modifier
        </button>
        <button type="button" className={entryGhostBtnClass} onClick={onDuplicate} aria-label={`Dupliquer ${name}`} title="Dupliquer">
          <Copy className="size-4" />
        </button>
        <button type="button" className={entryGhostBtnClass} onClick={onDelete} aria-label="Supprimer">
          <Trash2 className="size-4 text-destructive" />
        </button>
      </div>
    </li>
  );
}
