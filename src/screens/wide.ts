import { useEffect, useState } from 'preact/hooks'

const laptop = matchMedia('(min-width: 900px)')

/** Whether the window has room for Compare's two columns. The same width as in styles.css. */
export function useWide() {
  const [wide, setWide] = useState(laptop.matches)
  useEffect(() => {
    const follow = () => setWide(laptop.matches)
    laptop.addEventListener('change', follow)
    return () => laptop.removeEventListener('change', follow)
  }, [])
  return wide
}
