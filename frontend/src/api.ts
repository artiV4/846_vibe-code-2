import axios from 'axios'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3000'

export const api = axios.create({ baseURL: API_BASE, withCredentials: true })

export async function me(){
  const r = await api.get('/me')
  return r.data
}

export async function register(username:string, password:string, displayName?:string){
  const r = await api.post('/register', { username, password, displayName })
  return r.data
}

export async function login(username:string, password:string){
  const r = await api.post('/login', { username, password })
  return r.data
}

export async function logout(){
  const r = await api.post('/logout')
  return r.data
}

export async function getFeed(cursor?:string, limit=20){
  const params:any = { limit }
  if (cursor) params.cursor = cursor
  const r = await api.get('/feed', { params })
  return r.data
}

export async function createPost(content:string, parent_post_id?:number){
  const r = await api.post('/posts', { content, parent_post_id })
  return r.data
}

export async function getPost(id:number){
  const r = await api.get(`/posts/${id}`)
  return r.data
}

export async function toggleLike(postId:number){
  const r = await api.post(`/posts/${postId}/like`)
  return r.data
}

export async function getUser(username:string, cursor?:string, limit=20){
  const params:any = { limit }
  if (cursor) params.cursor = cursor
  const r = await api.get(`/users/${encodeURIComponent(username)}`, { params })
  return r.data
}
