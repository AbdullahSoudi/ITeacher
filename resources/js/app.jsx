import AppErrorBoundary from './components/ui/AppErrorBoundary.jsx';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import AppRoutes from './router/routes';

createRoot(document.getElementById('root')).render(
    <AppErrorBoundary>
    <AuthProvider>
        <BrowserRouter>
            <AppRoutes />
        </BrowserRouter>
    </AuthProvider>
    </AppErrorBoundary>
);
