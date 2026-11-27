import { useEffect, useState } from 'react'

/** O valor só muda depois de `delay` ms sem novas mudanças (busca/inspeção enquanto digita). */
export function useDebouncedValue<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}
