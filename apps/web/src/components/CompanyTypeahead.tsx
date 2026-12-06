import { Input } from './ui/input';
import { Button } from './ui/button';
import { EmptyState } from './ui/empty-state';
import { Skeleton } from './ui/skeleton';
import { useToast } from './ui/use-toast';
import { useState, useEffect, useRef, useCallback } from 'react';
import { companiesApi } from '../api';
import type { CompanyListItem } from '../api';

interface CompanyTypeaheadProps {
  id?: string;
  value: string; // companyId
  onChange: (companyId: string) => void;
  /** Pre-set the display text (for when navigating from a company page) */
  initialCompanyName?: string;
}

export function CompanyTypeahead({ id, value, onChange, initialCompanyName }: CompanyTypeaheadProps) {
  const toast = useToast();
  const revision = useRef(0);
  const [query, setQuery] = useState(initialCompanyName ?? '');
  const [results, setResults] = useState<CompanyListItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedName, setSelectedName] = useState(initialCompanyName ?? '');
  const [loading, setLoading] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // If value is set but we don't have a name yet, fetch it
  useEffect(() => {
    let active = true;
    if (value && !selectedName) {
      companiesApi.get(value).then((c) => {
        if (!active) return;
        setSelectedName(c.name);
        setQuery(c.name);
      }).catch(() => { if (active) toast('Could not load company', 'destructive'); });
    }
    return () => { active = false; };
  }, [value, selectedName, toast]);

  const searchCompanies = useCallback(async (searchQuery: string) => {
    const request = ++revision.current;
    if (!searchQuery.trim()) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await companiesApi.list({ search: searchQuery, limit: 15 });
      if (request !== revision.current) return;
      setResults(res.items);
      
      // Auto-select if there's an exact match (case-insensitive)
      const exactMatch = res.items.find(
        (c) => c.name.toLowerCase() === searchQuery.trim().toLowerCase()
      );
      if (exactMatch) {
        setSelectedName(exactMatch.name);
        onChange(exactMatch.id);
      }
    } catch {
      if (request !== revision.current) return;
      toast('Could not search companies', 'destructive');
      setResults([]);
    } finally {
      if (request === revision.current) setLoading(false);
    }
  }, [onChange, toast]);

  const handleInputChange = (text: string) => {
    ++revision.current;
    setLoading(Boolean(text.trim()));
    setQuery(text);
    // Clear selection if user edits the text
    if (selectedName && text !== selectedName) {
      setSelectedName('');
      onChange('');
    }
    setIsOpen(true);

    // Debounce API calls
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      searchCompanies(text);
    }, 250);
  };

  const handleSelect = (company: CompanyListItem) => {
    ++revision.current;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setLoading(false);
    setQuery(company.name);
    setSelectedName(company.name);
    onChange(company.id);
    setIsOpen(false);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      revision.current = -1;
    };
  }, []);

  const isValid = !!value && !!selectedName;

  return (
    <div ref={wrapperRef} className="relative">
      <div className="relative">
        <Input
          id={id}
          aria-label={id ? undefined : "Company"}
          onKeyDown={event => { if (event.key === 'Escape') setIsOpen(false); }}
          type="text"
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          onFocus={() => {
            if (query.trim() && !isValid) {
              setIsOpen(true);
              searchCompanies(query);
            }
          }}
          placeholder="Type to search companies..."
          className={`min-h-10 pr-9 ${
            isValid
              ? 'border-success'
              : query.trim() && !isValid
                ? 'border-warning'
                : 'border-border'
          }`}
        />
        {/* Status indicator */}
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm pointer-events-none">
          {loading ? (
            <Skeleton className="block size-4" />
          ) : isValid ? (
            <span className="text-success">✓</span>
          ) : query.trim() ? (
            <span className="text-warning">?</span>
          ) : null}
        </span>
      </div>

      {/* Dropdown results */}
      {isOpen && query.trim() && (
        <div className="absolute z-50 mt-1 w-full bg-popover border border-border rounded-md shadow-lg max-h-60 overflow-auto">
          {!loading && results.length > 0 ? (
            results.map((c) => (
              <Button variant="ghost"
                key={c.id}
                type="button"
                onClick={() => handleSelect(c)}
                className={`min-h-10 h-auto w-full justify-start whitespace-normal break-words text-left px-3 py-2 ${
                  c.id === value ? 'bg-accent text-success' : 'text-foreground'
                }`}
              >
                <span className="font-medium">{c.name}</span>
                {c.applicationCount > 0 && (
                  <span className="ml-2 text-muted-foreground text-xs">
                    ({c.applicationCount} app{c.applicationCount !== 1 ? 's' : ''})
                  </span>
                )}
                {c.star && <span className="ml-1 text-warning">★</span>}
              </Button>
            ))
          ) : !loading ? (
            <EmptyState className="border-0 p-3" title={'No matching companies'} description={query} />
          ) : null}
        </div>
      )}
    </div>
  );
}
