import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Plus, Settings } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { EntryAdminCard, EntryForm, entryGhostBtnClass, entryPrimaryBtnClass, favoriteToFormValues, formValuesToFavorite, type EntryFormValues } from '@/components/app-favorite-form';
import { CatalogCard } from '@/components/catalog-card';
import { CatalogFilters } from '@/components/catalog-filters';
import { saveMyFavorites } from '@/lib/content.functions';
import { favoritesQuery } from '@/lib/queries';
import { canRead, type Favorite } from '@/lib/types';
import { useAuth } from '@/lib/use-auth';

export const Route = createFileRoute('/favoris')({
  head: () => ({
    meta: [
      { title: 'Favoris — home lab' },
      {
        name: 'description',
        content: 'Liste de raccourcis vers les applications, documentations et liens du lab.',
      },
      { property: 'og:title', content: 'Favoris — home lab' },
      {
        property: 'og:description',
        content: 'Raccourcis vers les applications et contenus du lab.',
      },
      { property: 'og:type', content: 'website' },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(favoritesQuery),
  component: FavoritesPage,
});

type Item = Omit<Favorite, 'user_id'>;

function emptyFavoriteDraft(defaultCategory: string): EntryFormValues {
  return {
    id: crypto.randomUUID(),
    name: '',
    category: defaultCategory,
    url: '',
    container_name: '',
    description: '',
    image_url: '',
    tags: [],
    visibility: 'public',
    allowed_roles: [],
    pinned_to_home: false,
  };
}

function FavoritesPage() {
  const { user, signedIn } = useAuth();
  const { data } = useSuspenseQuery(favoritesQuery);
  const queryClient = useQueryClient();

  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<EntryFormValues | null>(null);

  const displayedFavorites = useMemo<Item[]>(() => {
    const byId = new Map<string, Item>();
    for (const f of data.publicList) {
      if (canRead(f, user)) byId.set(f.id, f);
    }
    for (const f of data.personal) {
      if (canRead(f, user)) byId.set(f.id, f);
    }
    return [...byId.values()];
  }, [data.personal, data.publicList, user]);

  const editableFavorites = data.personal;

  const categories = useMemo(() => [...new Set(displayedFavorites.map((f) => f.category).filter(Boolean))].sort(), [displayedFavorites]);
  const tags = useMemo(() => [...new Set(displayedFavorites.flatMap((f) => f.tags).filter(Boolean))].sort(), [displayedFavorites]);

  const filtered = displayedFavorites.filter((fav) => {
    const matchesCategory = selectedCategories.size === 0 || selectedCategories.has(fav.category);
    const matchesTags = selectedTags.size === 0 || fav.tags.some((tag) => selectedTags.has(tag));
    const haystack = `${fav.label} ${fav.description} ${fav.tags.join(' ')}`.toLowerCase();
    return matchesCategory && matchesTags && haystack.includes(query.toLowerCase());
  });

  const mutation = useMutation({
    mutationFn: (favorites: Item[]) => saveMyFavorites({ data: { favorites } }),
    onSuccess: () => {
      toast.success('Favoris enregistrés');
      setDraft(null);
      void queryClient.invalidateQueries({ queryKey: ['favorites'] });
      void queryClient.invalidateQueries({ queryKey: ['home'] });
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : 'Enregistrement impossible'),
  });

  const handleSaveDraft = () => {
    if (!draft) return;
    if (!draft.name.trim() || !draft.url.trim()) {
      toast.error("Le nom et le lien d'accès sont obligatoires");
      return;
    }
    const existing = editableFavorites.find((f) => f.id === draft.id);
    const savedItem = formValuesToFavorite(draft, existing ?? { position: editableFavorites.length + 1, kind: 'link' });
    const nextList = existing ? editableFavorites.map((f) => (f.id === draft.id ? savedItem : f)) : [...editableFavorites, savedItem];
    mutation.mutate(nextList);
  };

  const handleDelete = (id: string) => {
    const nextList = editableFavorites.filter((f) => f.id !== id);
    mutation.mutate(nextList);
  };

  const otherFavoritesWithImages = useMemo(() => {
    if (!draft) return [];
    return displayedFavorites.filter((f) => f.id !== draft.id && !!f.image_url && f.image_url.trim() !== '').map((f) => ({ id: f.id, name: f.label, category: f.category, image_url: f.image_url! }));
  }, [displayedFavorites, draft]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl">Favoris</h1>
          <p className="mt-2 text-muted-foreground">
            {displayedFavorites.length} favori(s) visibles avec vos droits actuels
            {data.personal.length > 0 ? ` (dont ${data.personal.length} personnel(s))` : ''}.
          </p>
        </div>
        {signedIn ? (
          <button
            type="button"
            className={editing ? entryGhostBtnClass : entryPrimaryBtnClass}
            onClick={() => {
              setEditing((v) => !v);
              setDraft(null);
            }}
          >
            <Settings className="size-4" />
            {editing ? 'Retour au catalogue' : 'Gérer mes favoris'}
          </button>
        ) : null}
      </div>

      {editing && signedIn ? (
        <div className="mt-6 space-y-4">
          <button type="button" className={entryPrimaryBtnClass} onClick={() => setDraft(emptyFavoriteDraft(data.categories[0]?.name ?? 'Outils'))}>
            <Plus className="size-4" /> Nouveau favori
          </button>

          {draft ? (
            <EntryForm
              kind="favorite"
              title={editableFavorites.some((f) => f.id === draft.id) ? `Modifier « ${draft.name || 'Favori'} »` : 'Nouveau favori'}
              values={draft}
              categories={data.categories}
              otherItemsWithImages={otherFavoritesWithImages}
              media={data.media}
              saving={mutation.isPending}
              isExisting={editableFavorites.some((f) => f.id === draft.id)}
              onChange={setDraft}
              onSave={handleSaveDraft}
              onDelete={() => handleDelete(draft.id)}
              onCancel={() => setDraft(null)}
            />
          ) : null}

          <ul className="grid gap-3 sm:grid-cols-2">
            {[...editableFavorites]
              .sort((a, b) => a.label.localeCompare(b.label, 'fr', { sensitivity: 'base' }))
              .map((fav) => (
                <EntryAdminCard
                  key={fav.id}
                  name={fav.label}
                  category={fav.category}
                  badge={fav.visibility === 'restricted' ? 'réservé' : 'public'}
                  imageUrl={fav.image_url}
                  pinnedToHome={fav.pinned_to_home}
                  onEdit={() => setDraft(favoriteToFormValues(fav))}
                  onDuplicate={() => setDraft({ ...favoriteToFormValues(fav), id: crypto.randomUUID() })}
                  onDelete={() => handleDelete(fav.id)}
                />
              ))}
          </ul>
        </div>
      ) : (
        <>
          <div className="mt-6 space-y-4">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrer par nom, description, tag…"
              className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <CatalogFilters
              categories={categories}
              tags={tags}
              selectedCategories={selectedCategories}
              selectedTags={selectedTags}
              onCategoryToggle={(category) =>
                setSelectedCategories((current) => {
                  const next = new Set(current);
                  if (next.has(category)) next.delete(category);
                  else next.add(category);
                  return next;
                })
              }
              onTagToggle={(tag) =>
                setSelectedTags((current) => {
                  const next = new Set(current);
                  if (next.has(tag)) next.delete(tag);
                  else next.add(tag);
                  return next;
                })
              }
              onClearCategories={() => setSelectedCategories(new Set())}
              onClearTags={() => setSelectedTags(new Set())}
            />
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((fav) => (
              <CatalogCard key={fav.id} name={fav.label} href={fav.href} description={fav.description} category={fav.category} tags={fav.tags} imageUrl={fav.image_url} />
            ))}
          </div>

          {filtered.length === 0 ? <p className="mt-10 text-sm text-muted-foreground">Aucun favori ne correspond à ce filtre.</p> : null}
        </>
      )}
    </div>
  );
}
