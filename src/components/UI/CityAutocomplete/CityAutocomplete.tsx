'use client';

import {
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import IconMapPin from '@/components/Icons/IconMapPin';
import type { ServerResponse } from '@/types/index.interface';
import type { TCityData, TCitySuggestion } from '@/types/city';
import styles from './CityAutocomplete.module.css';

const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 350;
const DROPDOWN_MAX_HEIGHT = 280;
const VIEWPORT_PADDING = 8;

type Props = {
  id: string;
  label: string;
  value: string;
  cityData: TCityData | null;
  onChange: (value: string, cityData: TCityData | null) => void;
  onBlur?: () => void;
  onMapClick?: () => void;
  mapButtonLabel?: string;
  placeholder?: string;
  loading?: boolean;
  validationText?: string;
};

function getDropdownStyle(rect: DOMRect): CSSProperties {
  const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_PADDING;
  const spaceAbove = rect.top - VIEWPORT_PADDING;
  const openAbove = spaceBelow < 160 && spaceAbove > spaceBelow;
  const availableSpace = openAbove ? spaceAbove : spaceBelow;
  const maxHeight = Math.max(80, Math.min(DROPDOWN_MAX_HEIGHT, availableSpace));

  return {
    position: 'fixed',
    left: rect.left,
    width: rect.width,
    maxHeight,
    ...(openAbove
      ? { bottom: window.innerHeight - rect.top + 4 }
      : { top: rect.bottom + 4 }),
  };
}

/**
 * Поле поиска и выбора населённого пункта через серверный Yandex API.
 */
export default function CityAutocomplete({
  id,
  label,
  value,
  cityData,
  onChange,
  onBlur,
  onMapClick,
  mapButtonLabel = 'Выбрать место на карте',
  placeholder = 'Например, Нальчик',
  loading = false,
  validationText = '',
}: Props) {
  const [results, setResults] = useState<TCitySuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [hasUserInput, setHasUserInput] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchError, setSearchError] = useState('');
  const [dropdownStyle, setDropdownStyle] = useState<CSSProperties>({});
  const rootRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resolveAbortRef = useRef<AbortController | null>(null);

  const listboxId = `${id}-listbox`;
  const query = value;
  const hasMatchingSelection =
    Boolean(cityData?.locality) &&
    query.trim().toLocaleLowerCase('ru-RU') ===
      cityData?.locality.trim().toLocaleLowerCase('ru-RU');

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      const isInside =
        rootRef.current?.contains(target) || dropdownRef.current?.contains(target);

      if (!isInside) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const updateDropdownPosition = () => {
      const rect = inputRef.current?.getBoundingClientRect();
      if (rect) {
        setDropdownStyle(getDropdownStyle(rect));
      }
    };

    window.addEventListener('resize', updateDropdownPosition);
    window.addEventListener('scroll', updateDropdownPosition, true);

    return () => {
      window.removeEventListener('resize', updateDropdownPosition);
      window.removeEventListener('scroll', updateDropdownPosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => resolveAbortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (
      !hasUserInput ||
      hasMatchingSelection ||
      query.trim().length < MIN_QUERY_LENGTH
    ) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError('');
      const rect = inputRef.current?.getBoundingClientRect();
      if (rect) {
        setDropdownStyle(getDropdownStyle(rect));
      }
      setIsOpen(true);

      try {
        const response = await fetch(
          `/api/geo/cities?query=${encodeURIComponent(query.trim())}`,
          { signal: controller.signal }
        );
        const payload = (await response.json()) as ServerResponse<TCitySuggestion[]>;

        if (controller.signal.aborted) {
          return;
        }

        if (!response.ok || !payload.ok) {
          throw new Error(payload.message || 'Не удалось загрузить города');
        }

        setResults(payload.data ?? []);
        setActiveIndex(-1);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setResults([]);
        setSearchError(
          error instanceof Error ? error.message : 'Не удалось загрузить города'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, DEBOUNCE_MS);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, hasMatchingSelection, hasUserInput]);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextValue = event.target.value;

    setHasUserInput(true);
    setResults([]);
    setActiveIndex(-1);
    setSearchError('');
    setIsSearching(false);
    setIsResolving(false);
    setIsOpen(false);
    resolveAbortRef.current?.abort();
    onChange(nextValue, null);
  };

  const handleSelect = async (suggestion: TCitySuggestion) => {
    setIsOpen(false);
    setActiveIndex(-1);
    setIsSearching(false);
    setIsResolving(true);
    setSearchError('');

    resolveAbortRef.current?.abort();
    const controller = new AbortController();
    resolveAbortRef.current = controller;

    try {
      const response = await fetch(
        `/api/geo/cities?uri=${encodeURIComponent(suggestion.uri)}`,
        { signal: controller.signal }
      );
      const payload = (await response.json()) as ServerResponse<TCityData>;

      if (!response.ok || !payload.ok || !payload.data) {
        throw new Error(payload.message || 'Не удалось получить данные города');
      }

      setResults([]);
      setHasUserInput(false);
      onChange(payload.data.locality, payload.data);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }

      setSearchError(
        error instanceof Error
          ? error.message
          : 'Не удалось получить координаты города'
      );
      const rect = inputRef.current?.getBoundingClientRect();
      if (rect) {
        setDropdownStyle(getDropdownStyle(rect));
      }
      setIsOpen(true);
    } finally {
      if (!controller.signal.aborted) {
        setIsResolving(false);
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        const rect = inputRef.current?.getBoundingClientRect();
        if (rect) {
          setDropdownStyle(getDropdownStyle(rect));
        }
        setIsOpen(true);
      }
      setActiveIndex((currentIndex) =>
        results.length > 0 ? Math.min(currentIndex + 1, results.length - 1) : -1
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        const rect = inputRef.current?.getBoundingClientRect();
        if (rect) {
          setDropdownStyle(getDropdownStyle(rect));
        }
        setIsOpen(true);
      }
      setActiveIndex((currentIndex) =>
        results.length > 0 ? Math.max(currentIndex - 1, 0) : -1
      );
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      if (isOpen && activeIndex >= 0 && results[activeIndex]) {
        void handleSelect(results[activeIndex]);
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleBlur = () => {
    onBlur?.();
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleOpenMap = () => {
    resolveAbortRef.current?.abort();
    setIsResolving(false);
    setIsSearching(false);
    setResults([]);
    setIsOpen(false);
    setActiveIndex(-1);
    setSearchError('');
    setHasUserInput(false);
    onMapClick?.();
  };

  const handleOptionMouseDown = (
    event: MouseEvent<HTMLLIElement>,
    suggestion: TCitySuggestion
  ) => {
    event.preventDefault();
    void handleSelect(suggestion);
  };

  const isBusy = isSearching || isResolving;
  const showEmptyResult =
    hasUserInput &&
    query.trim().length >= MIN_QUERY_LENGTH &&
    !isSearching &&
    !searchError &&
    results.length === 0;

  return (
    <div className={styles.wrapper} ref={rootRef}>
      <label className={styles.label} htmlFor={id}>
        <span>{label}</span>
      </label>

      <div className={styles.relative}>
        <input
          ref={inputRef}
          id={id}
          name={id}
          type="text"
          value={query}
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            isOpen && activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined
          }
          aria-busy={isBusy}
          aria-invalid={Boolean(validationText)}
          disabled={loading}
          placeholder={placeholder}
          className={`${styles.input} ${validationText ? styles.hasError : ''} ${
            onMapClick ? styles.hasMapButton : ''
          }`}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          onFocus={() => {
            if (results.length > 0) {
              const rect = inputRef.current?.getBoundingClientRect();
              if (rect) {
                setDropdownStyle(getDropdownStyle(rect));
              }
              setIsOpen(true);
            }
          }}
        />

        {onMapClick && (
          <button
            type="button"
            className={styles.mapButton}
            onClick={handleOpenMap}
            disabled={loading}
            aria-label={mapButtonLabel}
            title={mapButtonLabel}
          >
            <IconMapPin squareSize={20} />
          </button>
        )}

        {isOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={dropdownRef}
              className={styles.dropdown}
              style={dropdownStyle}
            >
              {searchError && (
                <div className={`${styles.status} ${styles.error}`} role="alert">
                  {searchError}
                </div>
              )}
              {isSearching ? (
                <div className={styles.status} role="status">
                  Поиск городов…
                </div>
              ) : results.length > 0 ? (
                <ul className={styles.list} id={listboxId} role="listbox">
                  {results.map((suggestion, index) => (
                    <li
                      key={suggestion.uri}
                      id={`${id}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      className={`${styles.option} ${
                        index === activeIndex ? styles.optionActive : ''
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onMouseDown={(event) => handleOptionMouseDown(event, suggestion)}
                    >
                      <span className={styles.optionTitle}>{suggestion.locality}</span>
                      <span className={styles.optionSubtitle}>
                        {[suggestion.region, suggestion.country]
                          .filter(Boolean)
                          .join(', ') || suggestion.displayName}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : showEmptyResult ? (
                <div className={styles.status} role="status">
                  Город не найден
                </div>
              ) : null}
            </div>,
            document.body
        )}
      </div>

      {validationText && <span className={styles.validate}>{validationText}</span>}

      {isResolving ? (
        <span className={styles.selected} role="status">
          Получаем координаты города…
        </span>
      ) : null}
      {!isResolving && cityData && !hasMatchingSelection ? (
        <span className={styles.selected}>
          {cityData.locality}, {cityData.region}, {cityData.country}
        </span>
      ) : null}
    </div>
  );
}
