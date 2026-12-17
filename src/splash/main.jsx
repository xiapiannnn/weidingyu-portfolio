import { createRoot } from 'react-dom/client'
import '../index.css'
import './splash.css'
import SplashPreview from './SplashPreview.jsx'

createRoot(document.getElementById('splash-root')).render(<SplashPreview />)
