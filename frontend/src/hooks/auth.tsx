import React, { createContext, useContext, useEffect, useState } from 'react'
import { me, login as apiLogin, logout as apiLogout } from '../api'

const AuthContext = createContext<any>(null)

export function AuthProvider({ children }:{children:any}){
  const [user, setUser] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(()=>{
    async function load(){
      try {
        const data = await me()
        setUser(data)
      } catch (err) {
        setUser(null)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const login = async (username:string, password:string) => {
    const res = await apiLogin(username, password)
    const meData = await me()
    setUser(meData)
    return res
  }

  const logout = async ()=>{
    await apiLogout()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(){
  const ctx:any = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be inside AuthProvider')
  return ctx
}
