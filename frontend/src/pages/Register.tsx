import React, { useState } from 'react'
import { register } from '../api'

export default function Register(){
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [msg, setMsg] = useState('')

  async function doRegister(e:any){
    e.preventDefault()
    try{
      await register(username, password, displayName)
      setMsg('Registered successfully, please login.')
      setUsername(''); setPassword(''); setDisplayName('');
    } catch (err:any){
      setMsg(err.response?.data?.error || 'Failed to register')
    }
  }

  return (
    <div className="register">
      <h2>Register</h2>
      <form onSubmit={doRegister}>
        <input value={username} onChange={e=>setUsername(e.target.value)} placeholder="username" />
        <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="password" />
        <input value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="display name" />
        <button type="submit">Register</button>
      </form>
      <div>{msg}</div>
    </div>
  )
}
