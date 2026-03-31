import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getUser } from '../api'

export default function Profile(){
  const { username } = useParams()
  const [user, setUser] = useState<any>(null)
  const [posts, setPosts] = useState<any[]>([])
  const [cursor, setCursor] = useState<string|undefined>(undefined)

  useEffect(()=>{ if (username) load() }, [username])
  async function load(){
    const d = await getUser(username!, undefined, 10)
    setUser(d.user)
    setPosts(d.posts||[])
    setCursor(d.next_cursor)
  }

  async function loadMore(){ if (!cursor) return; const d = await getUser(username!, cursor, 10); setPosts(s=>[...s, ...(d.posts||[])]); setCursor(d.next_cursor) }

  if (!user) return <div className="main-content page-box">Loading...</div>
  return (
    <div className="main-content">
      <div className="page-box profile">
        <h2>{user.username}</h2>
        <div className="meta">{user.displayName}</div>
        <div>
          {posts.map(p=> <div key={p.id} className="post" >{p.content}</div>)}
        </div>
        {cursor ? <button onClick={loadMore}>Load more</button> : <div className="notice">No more posts</div>}
      </div>
    </div>
  )
}
