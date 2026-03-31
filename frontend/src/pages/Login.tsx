import React, { useState } from 'react'
import { login } from '../api'

export default function Login(){
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')

  async function doLogin(e:any){
    e.preventDefault()
    try{
      await login(user, pass)
      setMsg('login ok')
      window.location.href = '/'
    }catch(err:any){
      setMsg(err.response?.data?.error || 'login failed')
    }
  }

  return (
    <div className="login">
      <h2>Login</h2>
      <form onSubmit={doLogin}>
        <input value={user} onChange={e=>setUser(e.target.value)} placeholder="username" />
        <input value={pass} onChange={e=>setPass(e.target.value)} placeholder="password" type="password" />
        <button type="submit">Login</button>
      </form>
      <div>{msg}</div>
    </div>
  )
}
