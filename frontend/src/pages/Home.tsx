import React, { useEffect, useState } from 'react'
import { getFeed } from '../api'
import PostCard from '../components/PostCard'
import Composer from '../components/Composer'

export default function Home(){
  const [posts, setPosts] = useState<any[]>([])
  const [cursor, setCursor] = useState<string|undefined>(undefined)
  const [loading, setLoading] = useState(false)

  async function loadInitial(){
    setLoading(true)
    const data = await getFeed(undefined, 10)
    setPosts(data.posts || [])
    setCursor(data.next_cursor)
    setLoading(false)
  }

  useEffect(()=>{ loadInitial() }, [])

  function onCreated(p:any){
    setPosts(s => [p, ...s])
  }

  async function loadMore(){
    if (!cursor) return
    const data = await getFeed(cursor, 10)
    setPosts(s => [...s, ...(data.posts||[])])
    setCursor(data.next_cursor)
  }

  return (
    <div className="main-content">
      <div className="page-box">
        <h2>Global Feed</h2>
        <Composer onCreated={onCreated} />
        {loading && <div className="notice">Loading feed…</div>}
        {posts.map(p=> <PostCard key={p.id} post={p} />)}
        {cursor ? <button onClick={loadMore}>Load more</button> : <div className="notice">No more posts</div>}
      </div>
    </div>
  )
}
