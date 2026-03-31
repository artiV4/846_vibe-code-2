import React, { useState } from 'react'
import { toggleLike } from '../api'

export default function PostCard({post}:{post:any}){
  const [liked, setLiked] = useState<boolean>(!!post.liked)
  const [count, setCount] = useState<number>(post.likeCount || 0)
  const [busy, setBusy] = useState(false)

  async function onToggle(){
    if (busy) return
    setBusy(true)
    // optimistic
    const prevLiked = liked
    const prevCount = count
    setLiked(!liked)
    setCount(liked ? Math.max(0, count-1) : count+1)
    try{
      const r = await toggleLike(post.id)
      setLiked(!!r.liked)
      setCount(r.count)
    }catch(e){
      // rollback
      setLiked(prevLiked)
      setCount(prevCount)
    } finally { setBusy(false) }
  }

  return (
    <article className="post" data-post-url={`/posts/${post.id}`}>
      <div className="meta">
        <strong><a href={`/users/${post.authorUsername}`}>{post.authorUsername || 'anon'}</a></strong> · {new Date(post.createdAt*1000).toLocaleString()}
      </div>
      <div className="content">{post.content}</div>
      <div className="post-actions">
        <button onClick={onToggle} disabled={busy}>{liked ? 'Unlike' : 'Like'}</button>
        <span>{count} likes</span>
        <a href={`/posts/${post.id}`} style={{ marginLeft: 'auto', color: '#0ea5e9' }}>View</a>
      </div>
    </article>
  )
}
