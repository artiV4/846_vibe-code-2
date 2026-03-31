import React, { useState } from 'react'
import { createPost, getPost } from '../api'

export default function Composer({onCreated}:{onCreated:(p:any)=>void}){
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  async function submit(e:any){
    e.preventDefault()
    try{
      const r = await createPost(text)
      setText('')
      // createPost returns { id }, fetch the full post
      if (r && r.id) {
        const full = await getPost(r.id)
        onCreated(full.post)
      } else {
        onCreated(r)
      }
    }catch(e:any){ setErr(e.response?.data?.error || 'failed') }
  }
  return (
    <form onSubmit={submit} className="composer">
      <textarea value={text} onChange={e=>setText(e.target.value)} placeholder="What's happening? (256 chars)" />
      <div><button type="submit">Post</button></div>
      <div style={{color:'red'}}>{err}</div>
    </form>
  )
}
