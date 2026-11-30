import { useState } from 'react'
import { Routes, Route, useNavigate } from 'react-router-dom'
import Navbar from './component/Navbar'
import Footer from './component/Footer'
import Home from './pages/Home'
import Accounts from './pages/Accounts'
import History from './pages/History'
import Login from './pages/Login'
import Signup from './pages/Signup'

export default function App() {
  const navigate = useNavigate()

  // FRONTEND DEMO ONLY: Manages simulation of logged-in vs logged-out state
  const [isDemoLoggedIn, setIsDemoLoggedIn] = useState(true)

  // Demo user profile data
  const demoUser = {
    name: 'Amit Rao',
    initials: 'AR',
  }

  // Demo handler: Simulates logging in
  const handleDemoLogin = () => {
    setIsDemoLoggedIn(true)
    navigate('/')
  }

  // Demo handler: Simulates terminating local session
  const handleDemoLogout = () => {
    setIsDemoLoggedIn(false)
    navigate('/Login')
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-white">
      <Navbar
        isLoggedIn={isDemoLoggedIn}
        user={demoUser}
        onLogout={handleDemoLogout}
      />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/accounts" element={<Accounts />} />
        <Route path="/History" element={<History />} />
        <Route
          path="/Login"
          element={
            <Login
              isLoggedIn={isDemoLoggedIn}
              onDemoLogin={handleDemoLogin}
            />
          }
        />
        <Route path="/Signup" element={<Signup />} />
      </Routes>

      <Footer />
    </div>
  )
}