import { Routes, Route } from 'react-router-dom'
import Layout from './components/Layout'
import Home from './pages/Home'
import Scan from './pages/Scan'
import Results from './pages/Results'
import History from './pages/History'
import Insights from './pages/Insights'
import About from './pages/About'
import { ToastProvider } from './components/Toast'

export default function App() {
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/scan" element={<Scan />} />
          <Route path="/results" element={<Results />} />
          <Route path="/history" element={<History />} />
          <Route path="/insights" element={<Insights />} />
          <Route path="/about" element={<About />} />
        </Routes>
      </Layout>
    </ToastProvider>
  )
}
