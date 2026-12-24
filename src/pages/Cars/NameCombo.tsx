import Autocomplete, { createFilterOptions } from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import { Plus } from "lucide-react";

export type NameOption = { id: number; label: string; isNew?: boolean };

const filter = createFilterOptions<NameOption>();

/** Pick an existing make/model, or type a new name ("إضافة «…»"). */
export default function NameCombo({
  label,
  options,
  value,
  onChange,
  loading,
  disabled,
  placeholder,
  error,
  id,
}: {
  label: string;
  options: { id: number; name: string }[];
  value: NameOption | null;
  onChange: (value: NameOption | null) => void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
  error?: string;
  id: string;
}) {
  const list: NameOption[] = options.map((o) => ({ id: o.id, label: o.name }));
  return (
    <Autocomplete
      id={id}
      value={value}
      options={list}
      loading={loading}
      disabled={disabled}
      size="small"
      loadingText="جارٍ التحميل…"
      noOptionsText="اكتب الاسم لإضافته"
      isOptionEqualToValue={(o, v) => o.id === v.id && o.label === v.label}
      getOptionLabel={(o) => o.label}
      filterOptions={(opts, state) => {
        const found = filter(opts, state);
        const text = state.inputValue.trim().replace(/\s+/g, " ");
        if (text && !opts.some((o) => o.label.toLowerCase() === text.toLowerCase()))
          found.push({ id: -1, label: text, isNew: true });
        return found;
      }}
      onChange={(_, v) => onChange(v)}
      renderOption={(props, o) => {
        const { key, ...rest } = props as typeof props & { key: string };
        return (
          <li key={`${key}-${o.id}`} {...rest}>
            {o.isNew ? (
              <span className="flex items-center gap-1.5 text-emerald-700">
                <Plus size={14} />
                إضافة «{o.label}»
              </span>
            ) : (
              o.label
            )}
          </li>
        );
      }}
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          placeholder={placeholder}
          error={!!error}
          helperText={error ?? (value?.isNew ? "اسم جديد، سيُضاف للقائمة" : undefined)}
        />
      )}
    />
  );
}
