import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import Home from './pages/Home'
import Login from './pages/Login'
import PostDetail from './pages/PostDetail'
import Profile from './pages/Profile'
import Register from './pages/Register'
import { AuthProvider, useAuth } from './hooks/auth'

import './styles.css'

function App(){
  const { user, loading, logout } = useAuth()
  return (
    <BrowserRouter>
      <header className="app-header">
        <Link to="/">Vibe</Link>
        <nav>
          {loading ? 'Loading...' : user ? (
            <>
              <Link to={`/users/${user.username}`}>{user.username}</Link>
              <button onClick={logout}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Register</Link>
            </>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Home/>} />
          <Route path="/login" element={<Login/>} />
          <Route path="/register" element={<Register/>} />
          <Route path="/posts/:id" element={<PostDetail/>} />
          <Route path="/users/:username" element={<Profile/>} />
        </Routes>
      </main>
    </BrowserRouter>
  )
}

createRoot(document.getElementById('root')!).render(
  <AuthProvider>
    <App />
  </AuthProvider>
)
