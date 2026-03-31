import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { getPost, toggleLike, createPost } from '../api'

export default function PostDetail(){
  const { id } = useParams()
  const [post, setPost] = useState<any>(null)
  const [replies, setReplies] = useState<any[]>([])
  const [replyText, setReplyText] = useState('')
  const [liked, setLiked] = useState<boolean>(false)

  useEffect(()=>{ if (id) load() }, [id])
  async function load(){
    const d = await getPost(Number(id))
    setPost(d.post)
    setLiked(!!d.post?.liked)
    setReplies(d.replies||[])
  }

  async function doLike(){ if (!post) return; const r = await toggleLike(post.id); setLiked(!!r.liked); setPost({...post, likeCount: r.count}); }
  async function submitReply(e:any){
    e.preventDefault()
    if (!replyText) return
    try {
      const created = await createPost(replyText, post.id)
      if (created?.id) {
        const refreshed = await getPost(post.id)
        setPost(refreshed.post)
        setReplies(refreshed.replies || [])
      }
      setReplyText('')
    } catch (err:any) {
      console.error('reply failed', err)
    }
  }

  if (!post) return <div className="main-content page-box">Loading...</div>
  return (
    <div className="main-content">
      <div className="page-box post-detail">
        <h2>Post</h2>
        <div className="meta"><strong>{post.authorUsername}</strong></div>
        <div className="content">{post.content}</div>
        <div className="post-actions">
          <button onClick={doLike}>{liked ? 'Unlike' : 'Like'}</button>
          <span>{post.likeCount || 0} likes</span>
        </div>

        <h3>Replies</h3>
        <form onSubmit={submitReply}>
          <textarea value={replyText} onChange={e=>setReplyText(e.target.value)} />
          <button type="submit">Reply</button>
        </form>
        {replies.map(r=> <div key={r.id} className="reply-item">{r.content}</div>)}
      </div>
    </div>
  )
}
