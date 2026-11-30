import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { CatalogCard } from '@/components/catalog-card';
import { sharedLinksQuery } from '@/lib/queries';

export const Route = createFileRoute('/shared-links')({
  head: () => ({
    meta: [
      { title: 'Shared links — home lab' },
      { name: 'description', content: 'Liens et articles partagés par email.' },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(sharedLinksQuery),
  component: SharedLinksPage,
});

function SharedLinksPage() {
  const { links } = useSuspenseQuery(sharedLinksQuery).data;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl">Shared links</h1>
      <p className="mt-2 text-muted-foreground">Les articles et liens partagés</p>
      {links.length ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {links.map((link) => (
            <div key={link.id}>
              <CatalogCard name={link.label} href={link.href} description={link.description} category={link.category} tags={link.tags} imageUrl={link.image_url} />
              {link.shared_at ? <p className="mt-2 text-xs text-muted-foreground">Partagé le {new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(link.shared_at))}</p> : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-6 rounded-lg border border-border p-6 text-sm text-muted-foreground">Aucun lien partagé pour le moment.</p>
      )}
    </div>
  );
}
