interface CatalogFiltersProps {
  categories: string[];
  tags: string[];
  selectedCategories: Set<string>;
  selectedTags: Set<string>;
  onCategoryToggle: (category: string) => void;
  onTagToggle: (tag: string) => void;
  onClearCategories: () => void;
  onClearTags: () => void;
}

const filterButtonClass = (selected: boolean) =>
  `rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
    selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-accent'
  }`;

export function CatalogFilters({ categories, tags, selectedCategories, selectedTags, onCategoryToggle, onTagToggle, onClearCategories, onClearTags }: CatalogFiltersProps) {
  return (
    <div className="space-y-3">
      <div>
        <p id="catalog-category-filter-label" className="mb-2 text-sm font-medium">
          Catégories
        </p>
        <div role="group" aria-labelledby="catalog-category-filter-label" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={selectedCategories.size === 0} className={filterButtonClass(selectedCategories.size === 0)} onClick={onClearCategories}>
            Toutes
          </button>
          {categories.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={selectedCategories.has(category)}
              className={filterButtonClass(selectedCategories.has(category))}
              onClick={() => onCategoryToggle(category)}
            >
              {category}
            </button>
          ))}
        </div>
      </div>
      <div>
        <p id="catalog-tag-filter-label" className="mb-2 text-sm font-medium">
          Tags
        </p>
        <div role="group" aria-labelledby="catalog-tag-filter-label" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={selectedTags.size === 0} className={filterButtonClass(selectedTags.size === 0)} onClick={onClearTags}>
            Tous
          </button>
          {tags.map((tag) => (
            <button key={tag} type="button" aria-pressed={selectedTags.has(tag)} className={filterButtonClass(selectedTags.has(tag))} onClick={() => onTagToggle(tag)}>
              {tag}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
