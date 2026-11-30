import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';
import { useMemo, useState } from 'react';

import { CatalogCard } from '@/components/catalog-card';
import { CatalogFilters } from '@/components/catalog-filters';
import { StateBadge } from '@/components/state-badge';
import { appsQuery } from '@/lib/queries';

export const Route = createFileRoute('/applications')({
  head: () => ({
    meta: [
      { title: 'Applications du lab — catalogue Docker' },
      {
        name: 'description',
        content: 'Catalogue des applications conteneurisées du home lab : rôle, catégorie, état, ports et accès.',
      },
      { property: 'og:title', content: 'Applications du lab — catalogue Docker' },
      {
        property: 'og:description',
        content: 'Toutes les applications Docker du lab et leur état en temps réel.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(appsQuery),
  component: Applications,
});

function Applications() {
  const { data } = useSuspenseQuery(appsQuery);
  const [query, setQuery] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<Set<string>>(new Set());
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());

  const categories = useMemo(() => [...new Set(data.apps.map((a) => a.category).filter(Boolean))].sort(), [data.apps]);
  const tags = useMemo(() => [...new Set(data.apps.flatMap((app) => app.tags).filter(Boolean))].sort(), [data.apps]);

  const filtered = data.apps.filter((app) => {
    const matchesCategory = selectedCategories.size === 0 || selectedCategories.has(app.category);
    const matchesTags = selectedTags.size === 0 || app.tags.some((tag) => selectedTags.has(tag));
    const haystack = `${app.name} ${app.description} ${app.tags.join(' ')}`.toLowerCase();
    return matchesCategory && matchesTags && haystack.includes(query.toLowerCase());
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl">Applications</h1>
      <p className="mt-2 text-muted-foreground">{data.apps.length} application(s) visibles avec vos droits actuels.</p>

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
        {filtered.map((app) => (
          <CatalogCard
            key={app.id}
            name={app.name}
            href={app.url}
            description={app.description}
            category={app.category}
            tags={app.tags}
            imageUrl={app.image_url}
            rightSlot={<StateBadge state={app.state} />}
          />
        ))}
      </div>

      {filtered.length === 0 ? <p className="mt-10 text-sm text-muted-foreground">Aucune application ne correspond à ce filtre.</p> : null}
    </div>
  );
}
