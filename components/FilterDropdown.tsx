import React from 'react';
import { AnimatePresence, motion as m } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';

const motion = m as any;

export interface FilterOption {
  id: string;
  name: string;
  logo?: string | null;
}

interface FilterDropdownProps {
  label: string;
  options: FilterOption[];
  value: string;
  onChange: (id: string) => void;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  width?: string;
  scrollable?: boolean;
  leading?: React.ReactNode;
}

const FilterDropdown: React.FC<FilterDropdownProps> = ({
  label,
  options,
  value,
  onChange,
  open,
  onToggle,
  onClose,
  width = 'w-52',
  scrollable = false,
  leading,
}) => {
  const selected = options.find(option => option.id === value);

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className={`filter-trigger ${open ? 'is-open' : ''}`}
      >
        {selected?.logo ? (
          <img src={selected.logo} alt="" className="h-4 w-4 rounded object-contain" />
        ) : (
          leading
        )}
        <span className="truncate">{selected?.name || label}</span>
        <ChevronDown size={14} className={`filter-chevron ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className={`filter-panel ${width} ${scrollable ? 'filter-panel-scroll' : ''}`}
          >
            <p className="filter-panel-label">{label}</p>
            <div className={scrollable ? 'custom-scrollbar scroll-indicator-y max-h-[280px] overflow-y-auto' : ''}>
              {options.map(option => {
                const active = option.id === value;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      onChange(option.id);
                      onClose();
                    }}
                    className={`filter-option ${active ? 'is-active' : ''}`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {option.logo && (
                        <img src={option.logo} alt="" className="h-6 w-6 rounded-lg object-contain" />
                      )}
                      <span className="truncate">{option.name}</span>
                    </span>
                    {active && <Check size={14} className="shrink-0" />}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default React.memo(FilterDropdown);
