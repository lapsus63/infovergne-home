import { useSuspenseQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Boxes, FileText, Layers } from 'lucide-react';

import { CatalogCard } from '@/components/catalog-card';
import { StateBadge } from '@/components/state-badge';
import { homeQuery } from '@/lib/queries';

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Home Lab — applications, wiki et journal auto-hébergés' },
      {
        name: 'description',
        content: 'Catalogue des applications Docker du lab, espaces wiki et blog, favoris et état des conteneurs, en accès public ou réservé.',
      },
      { property: 'og:title', content: 'Home Lab — applications, wiki et journal auto-hébergés' },
      {
        property: 'og:description',
        content: 'Catalogue des applications Docker, espaces wiki et blog, favoris personnalisés.',
      },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [{ rel: 'alternate', type: 'application/rss+xml', href: '/rss.xml', title: 'Home Lab' }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(homeQuery),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(homeQuery);
  const stats = [
    {
      label: `Applications en fonctionnement sur ${data.stats.apps}`,
      value: data.stats.running,
      icon: Boxes,
      to: '/applications' as const,
    },
    { label: 'Espaces', value: data.stats.spaces, icon: Layers, to: '/espaces' as const },
    { label: 'Contenus publiés', value: data.stats.docs, icon: FileText },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <section className="surface p-6 sm:p-10">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">{data.settings.site_title}</p>
        <h1 className="mt-3 text-3xl leading-tight sm:text-4xl">{data.settings.site_tagline}</h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Toutes les petites applications du lab, leur état, et la documentation qui va avec. Connectez-vous pour retrouver vos favoris et les espaces qui vous sont réservés.
        </p>
      </section>

      <section className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stats.map((stat) => {
          const content = (
            <>
              <stat.icon className="size-4 text-primary" aria-hidden />
              <p className="mt-2 font-mono text-2xl">{stat.value}</p>
              <p className="text-xs text-muted-foreground">{stat.label}</p>
            </>
          );

          return stat.to ? (
            <Link key={stat.label} to={stat.to} className="surface block p-4 transition-colors hover:border-primary">
              {content}
            </Link>
          ) : (
            <div key={stat.label} className="surface p-4">
              {content}
            </div>
          );
        })}
      </section>

      {data.pinnedApps.length > 0 ? (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">Applications épinglées</h2>
            <Link to="/applications" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.pinnedApps.map((app) => (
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
        </section>
      ) : null}

      {data.pinnedFavorites.length > 0 ? (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <h2 className="text-xl">Favoris épinglés</h2>
            <Link to="/favoris" className="text-sm text-primary hover:underline">
              Tout voir
            </Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.pinnedFavorites.map((fav) => (
              <CatalogCard key={fav.id} name={fav.label} href={fav.href} description={fav.description} category={fav.category} tags={fav.tags} imageUrl={fav.image_url} />
            ))}
          </div>
        </section>
      ) : null}

      {data.sharedLinks.length > 0 ? (
        <section className="mt-10">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl">Articles partagés récemment (30j)</h2>
            </div>
            <Link to="/shared-links" className="text-sm text-primary hover:underline">Tous les liens</Link>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.sharedLinks.map((link) => (
              <CatalogCard key={link.id} name={link.label} href={link.href} description={link.description} category={link.category} tags={link.tags} imageUrl={link.image_url} />
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-10">
        <h2 className="text-xl">Derniers contenus</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.latest.map((doc) => (
            <Link
              key={doc.id}
              to={doc.space_type === 'blog' ? '/blog/$space/$slug' : '/wiki/$space/$slug'}
              params={{ space: doc.space_slug, slug: doc.slug }}
              className="surface block p-4 transition-colors hover:border-primary"
            >
              <p className="font-mono text-xs text-primary">{doc.space_name}</p>
              <p className="mt-1 font-medium">{doc.title}</p>
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{doc.excerpt}</p>
            </Link>
          ))}
          {data.latest.length === 0 ? <p className="text-sm text-muted-foreground">Aucun contenu publié pour le moment.</p> : null}
        </div>
      </section>
    </div>
  );
}
