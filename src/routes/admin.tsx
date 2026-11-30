import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { Pencil, Plus, Save, Settings, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { appToFormValues, EntryAdminCard, EntryForm, favoriteToFormValues, formValuesToApp, formValuesToFavorite, type EntryFormValues } from '@/components/app-favorite-form';
import { RichContent } from '@/components/rich-content';
import {
  addMedia,
  getSpaceDeletionImpact,
  previewMarkdown,
  removeApp,
  removeCategory,
  removeDoc,
  removeMedia,
  removeSpace,
  saveApp,
  saveCategory,
  saveDoc,
  savePublicFavorites,
  saveSiteSettings,
  saveSpace,
} from '@/lib/admin.functions';
import { adminQuery } from '@/lib/queries';
import { canRead, slugify, spaceRoleNames, type AppEntry, type Category, type Doc, type Favorite, type MediaItem, type SiteSettings, type Space } from '@/lib/types';
import { useAuth } from '@/lib/use-auth';

export const Route = createFileRoute('/admin')({
  head: () => ({
    meta: [
      { title: 'Administration du home lab' },
      {
        name: 'description',
        content: 'Gestion des applications, espaces, contenus, médias et sauvegardes.',
      },
      { name: 'robots', content: 'noindex' },
      { property: 'og:title', content: 'Administration du home lab' },
      { property: 'og:description', content: 'Espace de gestion réservé aux comptes autorisés.' },
    ],
  }),
  component: AdminPage,
});

const TABS = ['Contenus', 'Espaces', 'Applications', 'Médias', 'Favoris', 'Réglages'] as const;
type Tab = (typeof TABS)[number];

const field = 'w-full rounded-md border border-border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring';
const label = 'text-xs uppercase tracking-wide text-muted-foreground';
const primaryBtn = 'inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground';
const ghostBtn = 'inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-2 text-sm';

function AdminPage() {
  const { signedIn } = useAuth();
  const { data, isLoading, error } = useQuery({ ...adminQuery, retry: false, enabled: signedIn });
  const [tab, setTab] = useState<Tab>('Contenus');

  if (!signedIn) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl">Connexion requise</h1>
        <p className="mt-2 text-muted-foreground">Connectez-vous pour accéder à l'espace de gestion.</p>
      </div>
    );
  }
  if (isLoading || !data) {
    return <p className="mx-auto max-w-lg px-4 py-20 text-center text-muted-foreground">Chargement…</p>;
  }
  if (error) {
    return <p className="mx-auto max-w-lg px-4 py-20 text-center text-muted-foreground">Accès refusé.</p>;
  }

  const tabs = data.admin ? TABS : (['Contenus', 'Médias'] as const);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl">{data.admin ? 'Administration' : 'Rédaction'}</h1>
      {data.memoryMode ? (
        <p className="surface mt-4 p-3 text-sm text-muted-foreground">
          Base PostgreSQL non branchée : les modifications sont temporaires et servent de démonstration. Renseignez la chaîne de connexion pour les rendre permanentes.
        </p>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={t === tab ? `${primaryBtn}` : ghostBtn}>
            {t}
          </button>
        ))}
      </div>

      <div className="mt-6">
        {tab === 'Contenus' ? <DocsPanel docs={data.docs} spaces={data.spaces} media={data.media} /> : null}
        {tab === 'Espaces' ? <SpacesPanel spaces={data.spaces} /> : null}
        {tab === 'Applications' ? <AppsPanel apps={data.apps} categories={data.categories ?? []} media={data.media} /> : null}
        {tab === 'Médias' ? <MediaPanel media={data.media} /> : null}
        {tab === 'Favoris' ? <FavoritesPanel favorites={data.favorites} categories={data.categories ?? []} media={data.media} /> : null}
        {tab === 'Réglages' ? <SettingsPanel settings={data.settings} spaces={data.spaces} docs={data.docs} backups={data.backups} /> : null}
      </div>
    </div>
  );
}

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries();
  };
}

/* ------------------------------ contenus ------------------------------ */

function emptyDoc(spaceSlug: string): Doc {
  const iso = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    space_slug: spaceSlug,
    slug: '',
    title: '',
    excerpt: '',
    body: '## Titre\n\nVotre contenu…',
    tags: [],
    status: 'draft',
    visibility: 'public',
    allowed_roles: [],
    author: '',
    published_at: iso,
    updated_at: iso,
  };
}

function DocsPanel({ docs, spaces, media }: { docs: Doc[]; spaces: Space[]; media: MediaItem[] }) {
  const refresh = useRefresh();
  const [current, setCurrent] = useState<Doc | null>(null);
  const [original, setOriginal] = useState<Doc | null>(null);
  const [preview, setPreview] = useState('');

  const save = useMutation({
    mutationFn: (doc: Doc) => saveDoc({ data: { doc } }),
    onSuccess: () => {
      toast.success('Contenu enregistré');
      setOriginal(current);
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => removeDoc({ data: { id } }),
    onSuccess: () => {
      toast.success('Contenu supprimé');
      setCurrent(null);
      setOriginal(null);
      refresh();
    },
  });

  // Détecter si des changements ont été faits
  const hasChanges = current && original && JSON.stringify(current) !== JSON.stringify(original);

  // Fonction pour fermer avec confirmation si nécessaire
  const handleClose = () => {
    if (hasChanges) {
      if (window.confirm('Des modifications non enregistrées seront perdues. Continuer ?')) {
        setCurrent(null);
        setOriginal(null);
      }
    } else {
      setCurrent(null);
      setOriginal(null);
    }
  };

  // Fonction pour sélectionner un document
  const selectDoc = (doc: Doc) => {
    if (hasChanges) {
      if (window.confirm('Des modifications non enregistrées seront perdues. Continuer ?')) {
        setCurrent(doc);
        setOriginal(JSON.parse(JSON.stringify(doc)));
      }
    } else {
      setCurrent(doc);
      setOriginal(JSON.parse(JSON.stringify(doc)));
    }
  };

  // Fonction pour créer un nouveau document
  const createNew = () => {
    if (hasChanges) {
      if (window.confirm('Des modifications non enregistrées seront perdues. Continuer ?')) {
        const newDoc = emptyDoc(spaces[0]!.slug);
        setCurrent(newDoc);
        setOriginal(JSON.parse(JSON.stringify(newDoc)));
      }
    } else {
      const newDoc = emptyDoc(spaces[0]!.slug);
      setCurrent(newDoc);
      setOriginal(JSON.parse(JSON.stringify(newDoc)));
    }
  };

  useEffect(() => {
    if (!current) return;
    const id = window.setTimeout(() => {
      previewMarkdown({ data: { body: current.body } })
        .then((r) => setPreview(r.html))
        .catch(() => setPreview(''));
    }, 400);
    return () => window.clearTimeout(id);
  }, [current?.body, current]);

  // Gestion de la touche Escape
  useEffect(() => {
    if (!current) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (hasChanges) {
          if (window.confirm('Des modifications non enregistrées seront perdues. Continuer ?')) {
            setCurrent(null);
            setOriginal(null);
          }
        } else {
          setCurrent(null);
          setOriginal(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [current, hasChanges]);

  if (!spaces.length) return <p className="text-sm text-muted-foreground">Aucun espace accessible en rédaction.</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
      <div>
        <button className={primaryBtn} onClick={createNew}>
          <Plus className="size-4" /> Nouveau contenu
        </button>
        <ul className="mt-4 space-y-2">
          {docs.map((doc) => (
            <li key={doc.id}>
              <button onClick={() => selectDoc(doc)} className="surface w-full p-3 text-left text-sm hover:border-primary">
                <span className="font-medium">{doc.title || '(sans titre)'}</span>
                <span className="mt-1 block font-mono text-xs text-muted-foreground">
                  {doc.space_slug} · {doc.status}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      {current ? (
        <div className="surface space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className={label}>Titre</p>
              <input
                className={field}
                value={current.title}
                onChange={(e) => {
                  const newTitle = e.target.value;
                  // Ne recalculer le slug automatiquement que si l'utilisateur ne l'a pas modifié manuellement
                  // On détecte cela en vérifiant si le slug actuel correspond au slug du titre actuel
                  const shouldUpdateSlug = !current.title || current.slug === slugify(current.title) || current.slug === '';
                  setCurrent({
                    ...current,
                    title: newTitle,
                    slug: shouldUpdateSlug ? slugify(newTitle) : current.slug,
                  });
                }}
              />
            </div>
            <div>
              <p className={label}>Adresse (slug)</p>
              <input className={field} value={current.slug} onChange={(e) => setCurrent({ ...current, slug: slugify(e.target.value) })} />
            </div>
            <div>
              <p className={label}>Espace</p>
              <select className={field} value={current.space_slug} onChange={(e) => setCurrent({ ...current, space_slug: e.target.value })}>
                {spaces.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name} ({s.type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <p className={label}>État</p>
              <select className={field} value={current.status} onChange={(e) => setCurrent({ ...current, status: e.target.value as Doc['status'] })}>
                <option value="draft">brouillon</option>
                <option value="published">publié</option>
                <option value="archived">archivé</option>
              </select>
            </div>
            <div>
              <p className={label}>Visibilité</p>
              <select className={field} value={current.visibility} onChange={(e) => setCurrent({ ...current, visibility: e.target.value as Doc['visibility'] })}>
                <option value="public">public</option>
                <option value="restricted">réservé</option>
              </select>
            </div>
            <div>
              <p className={label}>Rôles autorisés (séparés par des virgules)</p>
              <input
                className={field}
                value={current.allowed_roles.join(', ')}
                onChange={(e) =>
                  setCurrent({
                    ...current,
                    allowed_roles: e.target.value
                      .split(',')
                      .map((r) => r.trim().toUpperCase())
                      .filter(Boolean),
                  })
                }
              />
            </div>
            <div className="sm:col-span-2">
              <p className={label}>Résumé</p>
              <input className={field} value={current.excerpt} onChange={(e) => setCurrent({ ...current, excerpt: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <p className={label}>Tags</p>
              <input
                className={field}
                value={current.tags.join(', ')}
                onChange={(e) =>
                  setCurrent({
                    ...current,
                    tags: e.target.value
                      .split(',')
                      .map((t) => t.trim())
                      .filter(Boolean),
                  })
                }
              />
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div>
              <p className={label}>Contenu — Markdown, HTML, blocs ```chart, ```mermaid et encadrés :::info</p>
              <textarea className={`${field} min-h-[24rem] font-mono`} value={current.body} onChange={(e) => setCurrent({ ...current, body: e.target.value })} />
              {media.length ? (
                <div className="mt-2 flex flex-wrap gap-2">
                  {media.slice(0, 8).map((item) => (
                    <button
                      key={item.id}
                      className="rounded border border-border px-2 py-1 text-xs"
                      onClick={() =>
                        setCurrent({
                          ...current,
                          body: `${current.body}\n\n![${item.name}](${item.url})\n`,
                        })
                      }
                    >
                      + {item.name}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div>
              <p className={label}>Aperçu</p>
              <div className="mt-1 max-h-[24rem] overflow-auto rounded-md border border-border p-3">
                <RichContent html={preview} />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button className={primaryBtn} onClick={() => save.mutate(current)} disabled={save.isPending}>
              <Save className="size-4" /> Enregistrer
            </button>
            <button className={ghostBtn} onClick={() => del.mutate(current.id)}>
              <Trash2 className="size-4" /> Supprimer
            </button>
            <button className={ghostBtn} onClick={handleClose}>
              Fermer {hasChanges ? '(Esc)' : ''}
            </button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Sélectionnez un contenu ou créez-en un nouveau.</p>
      )}
    </div>
  );
}

/* ------------------------------- espaces ------------------------------- */

function SpacesPanel({ spaces }: { spaces: Space[] }) {
  const refresh = useRefresh();
  const [draft, setDraft] = useState<Space | null>(null);
  const save = useMutation({
    mutationFn: (space: Space) => saveSpace({ data: { space } }),
    onSuccess: () => {
      toast.success('Espace enregistré');
      setDraft(null);
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => removeSpace({ data: { id } }),
    onSuccess: (result) => {
      if (result.deletedDocs > 0) {
        toast.success(`Espace et ${result.deletedDocs} page(s) supprimé(s)`);
      } else {
        toast.success('Espace supprimé');
      }
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  const handleDelete = async (space: Space) => {
    try {
      const impact = await getSpaceDeletionImpact({ data: { id: space.id } });

      let message = `Voulez-vous vraiment supprimer l'espace « ${impact.spaceName} » (${impact.spaceType}) ?`;

      if (impact.docsCount > 0) {
        message += `\n\n⚠️ Cela supprimera également ${impact.docsCount} page(s) associée(s)`;
        if (impact.publishedDocsCount > 0) {
          message += ` dont ${impact.publishedDocsCount} publiée(s).`;
        } else {
          message += '.';
        }
      }

      if (window.confirm(message)) {
        del.mutate(space.id);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Erreur lors de la vérification');
    }
  };

  return (
    <div className="space-y-4">
      <button
        className={primaryBtn}
        onClick={() =>
          setDraft({
            id: crypto.randomUUID(),
            slug: '',
            name: '',
            type: 'wiki',
            description: '',
            accent: '#22D3A6',
            visibility: 'public',
            allowed_roles: [],
            write_roles: [],
            position: spaces.length + 1,
          })
        }
      >
        <Plus className="size-4" /> Nouvel espace
      </button>

      {draft ? (
        <div className="surface grid gap-3 p-4 sm:grid-cols-2">
          <div>
            <p className={label}>Nom</p>
            <input
              className={field}
              value={draft.name}
              onChange={(e) => {
                // Ne recalculer le slug et les rôles que pour les nouveaux espaces
                const isNew = !spaces.find((s) => s.id === draft.id);
                if (isNew && !draft.slug) {
                  const slug = slugify(e.target.value);
                  const roles = spaceRoleNames(slug);
                  setDraft({
                    ...draft,
                    name: e.target.value,
                    slug,
                    allowed_roles: draft.visibility === 'restricted' ? [roles.read] : draft.allowed_roles,
                    write_roles: draft.write_roles.length ? draft.write_roles : [roles.write],
                  });
                } else {
                  setDraft({ ...draft, name: e.target.value });
                }
              }}
            />
          </div>
          <div>
            <p className={label}>Adresse{spaces.find((s) => s.id === draft.id) ? ' (non modifiable)' : ''}</p>
            <input
              className={field}
              value={draft.slug}
              onChange={(e) => setDraft({ ...draft, slug: slugify(e.target.value) })}
              readOnly={!!spaces.find((s) => s.id === draft.id)}
              disabled={!!spaces.find((s) => s.id === draft.id)}
            />
          </div>
          <div>
            <p className={label}>Type</p>
            <select className={field} value={draft.type} onChange={(e) => setDraft({ ...draft, type: e.target.value as Space['type'] })}>
              <option value="wiki">wiki</option>
              <option value="blog">blog</option>
            </select>
          </div>
          <div>
            <p className={label}>Couleur d'accent</p>
            <input className={field} value={draft.accent} onChange={(e) => setDraft({ ...draft, accent: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <p className={label}>Description</p>
            <input className={field} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </div>
          <div>
            <p className={label}>Visibilité</p>
            <select className={field} value={draft.visibility} onChange={(e) => setDraft({ ...draft, visibility: e.target.value as Space['visibility'] })}>
              <option value="public">public</option>
              <option value="restricted">réservé</option>
            </select>
          </div>
          <div>
            <p className={label}>Rôles de lecture</p>
            <input
              className={field}
              value={draft.allowed_roles.join(', ')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  allowed_roles: e.target.value
                    .split(',')
                    .map((r) => r.trim().toUpperCase())
                    .filter(Boolean),
                })
              }
            />
          </div>
          <div>
            <p className={label}>Rôles de rédaction</p>
            <input
              className={field}
              value={draft.write_roles.join(', ')}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  write_roles: e.target.value
                    .split(',')
                    .map((r) => r.trim().toUpperCase())
                    .filter(Boolean),
                })
              }
            />
          </div>
          <div className="flex gap-3 sm:col-span-2">
            <button className={primaryBtn} onClick={() => save.mutate(draft)}>
              <Save className="size-4" /> Enregistrer
            </button>
            <button className={ghostBtn} onClick={() => setDraft(null)}>
              Annuler
            </button>
          </div>
        </div>
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {spaces.map((space) => (
          <li key={space.id} className="surface p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-mono">{space.name}</p>
                <p className="text-xs text-muted-foreground">
                  /espaces/{space.slug} · {space.type} · {space.visibility}
                </p>
              </div>
              <div className="flex gap-2">
                <button className={ghostBtn} onClick={() => setDraft(space)}>
                  Modifier
                </button>
                <button className={ghostBtn} onClick={() => void handleDelete(space)} aria-label="Supprimer">
                  <Trash2 className="size-4 text-destructive" />
                </button>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Rôles : {[...space.allowed_roles, ...space.write_roles].join(', ') || 'aucun'}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ----------------------------- catégories ------------------------------ */

function CategoryManagerModal({ categories, isOpen, onClose, onSelectCategory }: { categories: Category[]; isOpen: boolean; onClose: () => void; onSelectCategory?: (name: string) => void }) {
  const refresh = useRefresh();
  const [newCatName, setNewCatName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const sortedCategories = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

  const saveMut = useMutation({
    mutationFn: (payload: { category: Category; oldName?: string }) => saveCategory({ data: payload }),
    onSuccess: (_, vars) => {
      toast.success('Catégorie enregistrée');
      refresh();
      if (!vars.oldName && onSelectCategory) {
        onSelectCategory(vars.category.name);
      }
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  const removeMut = useMutation({
    mutationFn: (payload: { id: string; name: string }) => removeCategory({ data: payload }),
    onSuccess: () => {
      toast.success('Catégorie supprimée');
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    if (categories.some((c) => c.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Cette catégorie existe déjà');
      return;
    }
    saveMut.mutate({
      category: {
        id: crypto.randomUUID(),
        name: trimmed,
        position: categories.length + 1,
      },
    });
    setNewCatName('');
  };

  const handleSaveEdit = (c: Category) => {
    const trimmed = editName.trim();
    if (!trimmed || trimmed === c.name) {
      setEditingId(null);
      return;
    }
    if (categories.some((item) => item.id !== c.id && item.name.toLowerCase() === trimmed.toLowerCase())) {
      toast.error('Ce nom de catégorie existe déjà');
      return;
    }
    saveMut.mutate({
      category: {
        ...c,
        name: trimmed,
      },
      oldName: c.name,
    });
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
      <div className="surface w-full max-w-lg space-y-4 rounded-lg p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 className="text-lg font-medium">Gestion des catégories</h3>
            <p className="text-xs text-muted-foreground">La suppression est bloquée tant qu'une catégorie est utilisée par au moins une application ou un favori.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-5" />
          </button>
        </div>

        {/* Formulaire d'ajout */}
        <form onSubmit={handleAdd} className="flex gap-2">
          <input className={field} placeholder="Nouvelle catégorie..." value={newCatName} onChange={(e) => setNewCatName(e.target.value)} />
          <button type="submit" className={primaryBtn} disabled={saveMut.isPending || !newCatName.trim()}>
            <Plus className="size-4" /> Créer
          </button>
        </form>

        {/* Liste des catégories existantes */}
        <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
          {sortedCategories.length === 0 ? (
            <p className="py-4 text-center text-sm text-muted-foreground">Aucune catégorie enregistrée.</p>
          ) : (
            sortedCategories.map((c) => {
              const appsCount = c.apps_count ?? 0;
              const favsCount = c.favorites_count ?? 0;
              const isUsed = appsCount > 0 || favsCount > 0;

              return (
                <div key={c.id} className="surface flex items-center justify-between gap-2 p-2.5">
                  {editingId === c.id ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input className={field} value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                      <button type="button" className={primaryBtn} onClick={() => handleSaveEdit(c)} disabled={saveMut.isPending}>
                        <Save className="size-4" />
                      </button>
                      <button type="button" className={ghostBtn} onClick={() => setEditingId(null)}>
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{c.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {appsCount} application{appsCount > 1 ? 's' : ''} · {favsCount} favori{favsCount > 1 ? 's' : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          className={ghostBtn}
                          onClick={() => {
                            setEditingId(c.id);
                            setEditName(c.name);
                          }}
                          title="Modifier"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          className={`${ghostBtn} ${isUsed ? 'cursor-not-allowed opacity-40' : ''}`}
                          disabled={isUsed || removeMut.isPending}
                          onClick={() => {
                            if (isUsed) return;
                            if (window.confirm(`Supprimer la catégorie « ${c.name} » ?`)) {
                              removeMut.mutate({ id: c.id, name: c.name });
                            }
                          }}
                          title={isUsed ? `Suppression impossible : utilisée par ${appsCount} application(s) et ${favsCount} favori(s)` : 'Supprimer'}
                        >
                          <Trash2 className={`size-3.5 ${isUsed ? 'text-muted-foreground' : 'text-destructive'}`} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="flex justify-end border-t border-border pt-3">
          <button type="button" onClick={onClose} className={ghostBtn}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
}

function CategorySelect({ value, onChange, categories }: { value: string; onChange: (val: string) => void; categories: Category[] }) {
  const [modalOpen, setModalOpen] = useState(false);
  const sortedCategories = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }));

  return (
    <div className="flex items-center gap-2">
      <select
        className={`${field} flex-1`}
        value={value}
        onChange={(e) => {
          if (e.target.value === '__manage__') {
            setModalOpen(true);
          } else {
            onChange(e.target.value);
          }
        }}
      >
        <option value="">Sélectionner une catégorie...</option>
        {sortedCategories.map((c) => (
          <option key={c.id} value={c.name}>
            {c.name}
          </option>
        ))}
        {value && !categories.some((c) => c.name === value) ? <option value={value}>{value} (non répertoriée)</option> : null}
        <option value="__manage__">+ Gérer les catégories...</option>
      </select>
      <button type="button" onClick={() => setModalOpen(true)} className={ghostBtn} title="Gérer les catégories">
        <Settings className="size-4" />
      </button>

      <CategoryManagerModal categories={categories} isOpen={modalOpen} onClose={() => setModalOpen(false)} onSelectCategory={(name) => onChange(name)} />
    </div>
  );
}

/* ----------------------------- applications ---------------------------- */

function AppsPanel({ apps, categories, media = [] }: { apps: AppEntry[]; categories: Category[]; media?: MediaItem[] }) {
  const refresh = useRefresh();
  const { user } = useAuth();
  const [draft, setDraft] = useState<EntryFormValues | null>(null);
  const save = useMutation({
    mutationFn: (app: AppEntry) => saveApp({ data: { app } }),
    onSuccess: () => {
      toast.success('Application enregistrée');
      setDraft(null);
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => removeApp({ data: { id } }),
    onSuccess: () => {
      toast.success('Application supprimée');
      setDraft(null);
      refresh();
    },
  });

  // Applications ayant une image et accessibles à l'utilisateur actuel
  const draftId = draft?.id;
  const accessibleAppsWithImages = useMemo(() => {
    if (!draftId) return [];
    return apps
      .filter((a) => a.id !== draftId && !!a.image_url && a.image_url.trim() !== '' && canRead(a, user))
      .map((a) => ({ id: a.id, name: a.name, category: a.category, image_url: a.image_url! }));
  }, [apps, draftId, user]);

  const isExisting = !!draft && apps.some((a) => a.id === draft.id);

  return (
    <div className="space-y-4">
      <button
        className={primaryBtn}
        onClick={() =>
          setDraft({
            id: crypto.randomUUID(),
            name: '',
            category: categories[0]?.name ?? 'Outils',
            url: '',
            container_name: '',
            description: '',
            image_url: '',
            tags: [],
            visibility: 'public',
            allowed_roles: [],
            pinned_to_home: false,
          })
        }
      >
        <Plus className="size-4" /> Nouvelle application
      </button>

      {draft ? (
        <EntryForm
          kind="app"
          title={isExisting ? `Modifier « ${draft.name || 'Application'} »` : 'Nouvelle application'}
          values={draft}
          categories={categories}
          otherItemsWithImages={accessibleAppsWithImages}
          media={media}
          saving={save.isPending}
          isExisting={isExisting}
          renderCategoryInput={(val, onChange) => <CategorySelect value={val} onChange={onChange} categories={categories} />}
          onChange={setDraft}
          onSave={() => {
            const existing = apps.find((a) => a.id === draft.id);
            save.mutate(formValuesToApp(draft, existing));
          }}
          onDelete={() => del.mutate(draft.id)}
          onCancel={() => setDraft(null)}
        />
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {[...apps]
          .sort((a, b) => a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))
          .map((app) => (
            <EntryAdminCard
              key={app.id}
              name={app.name}
              category={app.category}
              badge={app.state}
              imageUrl={app.image_url}
              pinnedToHome={app.pinned_to_home}
              onEdit={() => setDraft(appToFormValues(app))}
              onDuplicate={() => setDraft({ ...appToFormValues(app), id: crypto.randomUUID() })}
              onDelete={() => del.mutate(app.id)}
            />
          ))}
      </ul>
    </div>
  );
}

/* -------------------------------- médias ------------------------------- */

function MediaPanel({ media }: { media: MediaItem[] }) {
  const refresh = useRefresh();
  const add = useMutation({
    mutationFn: (item: MediaItem) => addMedia({ data: { item } }),
    onSuccess: () => {
      toast.success('Image ajoutée');
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });
  const del = useMutation({
    mutationFn: (id: string) => removeMedia({ data: { id } }),
    onSuccess: refresh,
  });

  const onFile = async (file: File) => {
    if (file.size > 400_000) {
      toast.error('Image trop lourde (400 Ko max en stockage intégré). Utilisez une adresse externe.');
      return;
    }
    const dataUrl = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(file);
    });
    add.mutate({
      id: crypto.randomUUID(),
      name: file.name,
      url: dataUrl,
      width: 0,
      height: 0,
      created_at: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-4">
      <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void onFile(file);
          }}
          className="text-sm"
        />
        <button
          className={ghostBtn}
          onClick={() => {
            const url = window.prompt("Adresse de l'image (par exemple sur votre MinIO)");
            if (!url) return;
            add.mutate({
              id: crypto.randomUUID(),
              name: url.split('/').pop() ?? 'image',
              url,
              width: 0,
              height: 0,
              created_at: new Date().toISOString(),
            });
          }}
        >
          Ajouter par adresse
        </button>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {media.map((item) => (
          <li key={item.id} className="surface overflow-hidden">
            <img src={item.url} alt={item.name} className="h-28 w-full object-cover" loading="lazy" />
            <div className="flex items-center justify-between gap-2 p-2">
              <span className="truncate text-xs">{item.name}</span>
              <button onClick={() => del.mutate(item.id)} aria-label="Supprimer">
                <Trash2 className="size-4 text-muted-foreground" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* --------------------------- favoris publics --------------------------- */

type FavItem = Omit<Favorite, 'user_id'>;

function FavoritesPanel({ favorites, categories, media = [] }: { favorites: Favorite[]; categories: Category[]; media?: MediaItem[] }) {
  const refresh = useRefresh();
  const { user } = useAuth();
  const [items, setItems] = useState<FavItem[]>(favorites.map(({ user_id: _u, ...rest }) => rest));
  const [draft, setDraft] = useState<EntryFormValues | null>(null);

  useEffect(() => {
    setItems(favorites.map(({ user_id: _u, ...rest }) => rest));
  }, [favorites]);

  const save = useMutation({
    mutationFn: (nextItems: FavItem[]) => savePublicFavorites({ data: { favorites: nextItems.filter((i) => i.label && i.href) } }),
    onSuccess: (_res, nextItems) => {
      setItems(nextItems);
      toast.success('Favoris enregistrés');
      setDraft(null);
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  const draftId = draft?.id;
  const accessibleFavsWithImages = useMemo(() => {
    if (!draftId) return [];
    return items
      .filter((f) => f.id !== draftId && !!f.image_url && f.image_url.trim() !== '' && canRead(f, user))
      .map((f) => ({ id: f.id, name: f.label, category: f.category, image_url: f.image_url! }));
  }, [items, draftId, user]);

  const isExisting = !!draft && items.some((f) => f.id === draft.id);

  const handleSaveDraft = () => {
    if (!draft) return;
    if (!draft.name.trim() || !draft.url.trim()) {
      toast.error("Le nom et le lien d'accès sont obligatoires");
      return;
    }
    const existing = items.find((f) => f.id === draft.id);
    const savedFav = formValuesToFavorite(draft, existing ?? { position: items.length + 1, kind: 'link' });
    const nextItems = existing ? items.map((f) => (f.id === draft.id ? savedFav : f)) : [...items, savedFav];
    save.mutate(nextItems);
  };

  const handleDelete = (id: string) => {
    save.mutate(items.filter((f) => f.id !== id));
  };

  return (
    <div className="space-y-4">
      <button
        className={primaryBtn}
        onClick={() =>
          setDraft({
            id: crypto.randomUUID(),
            name: '',
            category: categories[0]?.name ?? 'Outils',
            url: '',
            container_name: '',
            description: '',
            image_url: '',
            tags: [],
            visibility: 'public',
            allowed_roles: [],
            pinned_to_home: false,
          })
        }
      >
        <Plus className="size-4" /> Nouveau favori
      </button>

      {draft ? (
        <EntryForm
          kind="favorite"
          title={isExisting ? `Modifier « ${draft.name || 'Favori'} »` : 'Nouveau favori'}
          values={draft}
          categories={categories}
          otherItemsWithImages={accessibleFavsWithImages}
          media={media}
          saving={save.isPending}
          isExisting={isExisting}
          renderCategoryInput={(val, onChange) => <CategorySelect value={val} onChange={onChange} categories={categories} />}
          onChange={setDraft}
          onSave={handleSaveDraft}
          onDelete={() => handleDelete(draft.id)}
          onCancel={() => setDraft(null)}
        />
      ) : null}

      <ul className="grid gap-3 sm:grid-cols-2">
        {[...items]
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
  );
}

/* ------------------------------- réglages ------------------------------ */

function SettingsPanel({
  settings,
  spaces,
  docs,
  backups,
}: {
  settings: SiteSettings;
  spaces: Space[];
  docs: Doc[];
  backups: {
    id: string;
    created_at: string;
    size_bytes: number;
    status: string;
    message: string;
  }[];
}) {
  const refresh = useRefresh();
  const [draft, setDraft] = useState(settings);
  const save = useMutation({
    mutationFn: () => saveSiteSettings({ data: { settings: draft } }),
    onSuccess: () => {
      toast.success('Réglages enregistrés');
      refresh();
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : String(e)),
  });

  // Filtrer les documents publiés et publics uniquement
  const publicDocs = docs.filter((d) => d.status === 'published' && d.visibility === 'public');

  return (
    <div className="space-y-6">
      <div className="surface grid gap-3 p-4 sm:grid-cols-2">
        <div>
          <p className={label}>Titre du site</p>
          <input className={field} value={draft.site_title} onChange={(e) => setDraft({ ...draft, site_title: e.target.value })} />
        </div>
        <div>
          <p className={label}>Accroche</p>
          <input className={field} value={draft.site_tagline} onChange={(e) => setDraft({ ...draft, site_tagline: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <p className={label}>Document affiché sur /memo</p>
          <select className={field} value={draft.memo_doc_id} onChange={(e) => setDraft({ ...draft, memo_doc_id: e.target.value })}>
            <option value="">-- Sélectionner un document publié --</option>
            {publicDocs.map((d) => {
              const space = spaces.find((s) => s.slug === d.space_slug);
              return (
                <option key={d.id} value={d.id}>
                  {d.title} ({space?.name} · {space?.type})
                </option>
              );
            })}
          </select>
          {draft.memo_doc_id && !docs.find((d) => d.id === draft.memo_doc_id) ? (
            <p className="mt-1 text-xs text-destructive">⚠ Le document sélectionné n'existe plus. Veuillez en sélectionner un autre.</p>
          ) : null}
          {publicDocs.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Aucun document publié et public disponible.</p> : null}
        </div>
        <div>
          <p className={label}>Planification des sauvegardes (cron)</p>
          <input className={field} value={draft.backup_cron} onChange={(e) => setDraft({ ...draft, backup_cron: e.target.value })} />
        </div>
        <div>
          <p className={label}>Copies conservées</p>
          <input type="number" className={field} value={draft.backup_keep} onChange={(e) => setDraft({ ...draft, backup_keep: Number(e.target.value) })} />
        </div>
        <div className="flex items-end">
          <button className={primaryBtn} onClick={() => save.mutate()}>
            <Save className="size-4" /> Enregistrer
          </button>
        </div>
      </div>

      <div>
        <h2 className="text-lg">Sauvegardes</h2>
        <p className="mt-1 text-sm text-muted-foreground">Remontées par l'agent installé à côté de votre PostgreSQL.</p>
        <ul className="mt-3 space-y-2">
          {backups.map((backup) => (
            <li key={backup.id} className="surface flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <span className="font-mono">{new Date(backup.created_at).toLocaleString('fr-FR')}</span>
              <span>{(backup.size_bytes / 1_048_576).toFixed(1)} Mo</span>
              <span className={backup.status === 'ok' ? 'text-primary' : 'text-destructive'}>{backup.status}</span>
              <span className="text-muted-foreground">{backup.message}</span>
            </li>
          ))}
          {backups.length === 0 ? <li className="text-sm text-muted-foreground">Aucune sauvegarde remontée.</li> : null}
        </ul>
      </div>
    </div>
  );
}
