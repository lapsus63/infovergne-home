import type { ReactNode } from 'react';

import { DEFAULT_APP_IMAGE, FALLBACK_DEFAULT_IMAGE_DATA_URL } from '@/lib/default-app-image';

interface CatalogCardProps {
  name: string;
  href?: string | undefined;
  description: string;
  category: string;
  tags: string[];
  imageUrl?: string | undefined;
  rightSlot?: ReactNode;
}

/** Tuile de catalogue partagée entre les pages Applications et Favoris. */
export function CatalogCard({ name, href, description, category, tags, imageUrl, rightSlot }: CatalogCardProps) {
  const isExternal = !!href && /^https?:\/\//i.test(href);
  return (
    <a
      href={href || undefined}
      target={isExternal ? '_blank' : undefined}
      rel={isExternal ? 'noopener noreferrer' : undefined}
      className="surface group flex flex-col overflow-hidden transition-colors hover:border-primary"
    >
      <div className="relative aspect-video w-full overflow-hidden border-b border-border/60 bg-muted/20">
        <img
          src={imageUrl || DEFAULT_APP_IMAGE}
          alt={`Aperçu de ${name}`}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== FALLBACK_DEFAULT_IMAGE_DATA_URL) {
              target.src = FALLBACK_DEFAULT_IMAGE_DATA_URL;
            }
          }}
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-mono text-base">{name}</h2>
          {rightSlot}
        </div>
        <p className="mt-2 flex-1 text-sm text-muted-foreground">{description}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {category ? <span className="rounded border border-border px-2 py-0.5 text-xs text-muted-foreground">{category}</span> : null}
          {tags.slice(0, 3).map((tag) => (
            <span key={tag} className="rounded bg-secondary px-2 py-0.5 text-xs">
              {tag}
            </span>
          ))}
        </div>
      </div>
    </a>
  );
}
