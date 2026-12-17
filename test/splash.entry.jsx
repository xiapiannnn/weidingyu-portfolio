import { createRoot } from 'react-dom/client'
import Splash from '../src/components/Splash.jsx'

export function mountSplash(el) {
  const root = createRoot(el)
  root.render(<Splash />)
  return root
}
