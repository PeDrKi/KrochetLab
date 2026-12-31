import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, Navigate } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './index.css'
import { ChartEditor } from './pages/ChartEditor'
import { ForgotPassword } from './pages/ForgotPassword'
import { MyCharts } from './pages/MyCharts'
import { ResetPassword } from './pages/ResetPassword'
import { SignIn } from './pages/SignIn'
import { SignUp } from './pages/SignUp'

const router = createBrowserRouter([
  { path: '/', element: <MyCharts /> },
  { path: '/chart/:id', element: <ChartEditor /> },
  { path: '/dang-ky', element: <SignUp /> },
  { path: '/dang-nhap', element: <SignIn /> },
  { path: '/quen-mat-khau', element: <ForgotPassword /> },
  { path: '/dat-lai-mat-khau', element: <ResetPassword /> },
  { path: '*', element: <Navigate to="/" replace /> },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
