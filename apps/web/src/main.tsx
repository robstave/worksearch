import { Provider as TooltipProvider } from '@radix-ui/react-tooltip'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ToastProvider } from './components/ui/toast'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <TooltipProvider delayDuration={250}>
        <App />
      </TooltipProvider>
    </ToastProvider>
  </StrictMode>,
)
