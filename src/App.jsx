import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase';
import './style.css';

const fmt = (n) => new Intl.NumberFormat('en', { notation: n > 999 ? 'compact' : 'standard' }).format(n || 0);
const isAdmin = (user) => user?.app_metadata?.role === 'admin';
async function signedVideo(path) {
  const { data, error } = await supabase.storage.from('videos').createSignedUrl(path, 3600);
  return error ? '' : data.signedUrl;
}

function Logo(){return <div className="brand"><span className="mark">▶</span><span>POWER <b>OF</b> AUDIENCE</span></div>}

function AuthPanel({ recovery = false, onPasswordUpdated }) {
  const [mode,setMode]=useState(recovery?'update-password':'login');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  useEffect(()=>{if(recovery){setMode('update-password');setNotice('Choose a new password for your account.')}},[recovery]);
  const resetPassword=async()=>{
    if(!email.trim())return setNotice('Enter your email address first.');
    setBusy(true);setNotice('');
    try{
      const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:window.location.origin});
      setNotice(error?error.message:'If this email is registered, a password reset link has been sent.');
    }catch(error){setNotice(error.message||'Could not send the reset email.')}
    finally{setBusy(false)}
  };
  const submit=async(e)=>{
    e.preventDefault();setBusy(true);setNotice('');
    try{
      if(mode==='update-password'){
        const {error}=await supabase.auth.updateUser({password});
        if(error){setNotice(error.message);return}
        setPassword('');setNotice('Your password has been updated successfully.');
        setMode('login');onPasswordUpdated?.();return;
      }
      const result=mode==='signup'
        ?await supabase.auth.signUp({email:email.trim(),password})
        :await supabase.auth.signInWithPassword({email:email.trim(),password});
      if(result.error){setNotice(result.error.message);return}
      if(mode==='signup')setNotice(result.data.session?'Account created successfully.':'Account created. Check your email to confirm your account.');
    }catch(error){setNotice(error.message||'Authentication failed. Please try again.')}
    finally{setBusy(false)}
  };
  const google=async()=>{
    setBusy(true);setNotice('');
    try{
      const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin}});
      if(error){setNotice(error.message);setBusy(false)}
    }catch(error){setNotice(error.message||'Google sign-in could not start.');setBusy(false)}
  };
  return <section className="auth-card">
    <div className="eyebrow">YOUR VOICE • YOUR IDENTITY</div>
    <h1>{mode==='login'?'Welcome back':mode==='signup'?'Join the community':'Set a new password'}</h1>
    <p>{mode==='update-password'?'Choose a strong password to secure your account.':'Watch creators, share videos and connect with your audience.'}</p>
    {mode!=='update-password'&&<><button className="google-btn" type="button" onClick={google} disabled={busy}>Continue with Google</button><div className="or"><span>or use email</span></div></>}
    <form onSubmit={submit}>
      {mode!=='update-password'&&<label>Email<input type="email" autoComplete="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      <label>{mode==='update-password'?'New password':'Password'}<input type="password" minLength="8" autoComplete={mode==='login'?'current-password':'new-password'} required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="primary full" disabled={busy}>{busy?'Please wait…':mode==='login'?'Log in':mode==='signup'?'Create account':'Update password'}</button>
    </form>
    {mode==='login'&&<button type="button" className="text-btn forgot-btn" onClick={resetPassword} disabled={busy}>Forgot password?</button>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    {mode!=='update-password'&&<p className="switch-auth">{mode==='login'?'New here?':'Already have an account?'} <button className="text-btn" type="button" onClick={()=>{setMode(mode==='login'?'signup':'login');setNotice('')}}>{mode==='login'?'Create an account':'Log in'}</button></p>}
    {mode==='update-password'&&<p className="switch-auth"><button className="text-btn" type="button" onClick={()=>{setMode('login');onPasswordUpdated?.()}}>Back to login</button></p>}
  </section>;
}

function VideoCard({video,user,onNotice}) {
  const [liked,setLiked]=useState(false),[likes,setLikes]=useState(video.likes?.[0]?.count||0),[comments,setComments]=useState([]),[commentText,setCommentText]=useState(''),[showComments,setShowComments]=useState(false),[following,setFollowing]=useState(false),[views,setViews]=useState(video.views_count||0),[showReport,setShowReport]=useState(false),[reportReason,setReportReason]=useState('');
  const owner=video.profiles||{};
  useEffect(()=>{let active=true;if(!user)return;Promise.all([supabase.from('likes').select('video_id').eq('video_id',video.id).eq('user_id',user.id).maybeSingle(),supabase.from('follows').select('following_id').eq('follower_id',user.id).eq('following_id',video.user_id).maybeSingle()]).then(([l,f])=>{if(active){setLiked(!!l.data);setFollowing(!!f.data)}});return()=>{active=false}},[user,video.id,video.user_id]);
  const recordView=async()=>{if(!user)return;const {data,error}=await supabase.rpc('record_video_view',{p_video_id:video.id});if(!error&&typeof data==='number')setViews(data)};
  const submitReport=async(e)=>{e.preventDefault();if(!user)return onNotice('Log in to report a video.');if(reportReason.trim().length<3)return onNotice('Please describe the issue.');const {error}=await supabase.from('reports').insert({video_id:video.id,reporter_id:user.id,reason:reportReason.trim()});if(error)onNotice(error.message);else{setReportReason('');setShowReport(false);onNotice('Report submitted for review.')}};
  const loadComments=async()=>{const {data,error}=await supabase.from('comments').select('id,body,created_at,profiles(display_name,username)').eq('video_id',video.id).order('created_at',{ascending:false}).limit(50);if(error)onNotice(error.message);else setComments(data||[])};
  const toggleLike=async()=>{if(!user)return onNotice('Log in to like videos.');const next=!liked;setLiked(next);setLikes(v=>Math.max(0,v+(next?1:-1)));const r=next?await supabase.from('likes').insert({video_id:video.id,user_id:user.id}):await supabase.from('likes').delete().eq('video_id',video.id).eq('user_id',user.id);if(r.error){setLiked(!next);setLikes(v=>Math.max(0,v+(next?-1:1)));onNotice(r.error.message)}};
  const addComment=async(e)=>{e.preventDefault();if(!commentText.trim())return;const {error}=await supabase.from('comments').insert({video_id:video.id,user_id:user.id,body:commentText.trim()});if(error)onNotice(error.message);else{setCommentText('');loadComments()}};
  const toggleFollow=async()=>{if(!user)return onNotice('Log in to follow creators.');const next=!following;setFollowing(next);const r=next?await supabase.from('follows').insert({follower_id:user.id,following_id:video.user_id}):await supabase.from('follows').delete().eq('follower_id',user.id).eq('following_id',video.user_id);if(r.error){setFollowing(!next);onNotice(r.error.message)}};
  return <article className="video-card"><div className="video-frame"><video src={video.signed_url} controls playsInline preload="metadata" onPlay={recordView}/></div><div className="video-info"><div className="creator-row"><div className="avatar">{(owner.display_name||owner.username||'C').slice(0,1).toUpperCase()}</div><div className="creator-name"><b>{owner.display_name||owner.username||'Creator'}</b><small>@{owner.username||'creator'}</small></div>{user&&user.id!==video.user_id&&<button className={following?'small-btn following':'small-btn'} onClick={toggleFollow}>{following?'Following':'Follow'}</button>}</div><h3>{video.title}</h3>{video.description&&<p className="video-description">{video.description}</p>}<div className="video-actions"><button className={liked?'action active':'action'} onClick={toggleLike}>♥ {fmt(likes)}</button><button className="action" onClick={()=>{setShowComments(!showComments);if(!showComments)loadComments()}}>▤ Comments</button><button className="action" onClick={()=>navigator.clipboard?.writeText(window.location.origin+'/?video='+video.id).then(()=>onNotice('Video link copied.')).catch(()=>onNotice('Could not copy link.'))}>↗ Share</button><span className="views">◉ {fmt(views)} views</span><button className="action" onClick={()=>setShowReport(!showReport)}>⚑ Report</button></div>{showReport&&<form className="comment-form" onSubmit={submitReport}><input value={reportReason} onChange={e=>setReportReason(e.target.value)} placeholder="Reason for report…" maxLength="500"/><button className="small-btn">Send</button></form>}{showComments&&<div className="comments">{user?<form className="comment-form" onSubmit={addComment}><input value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="Write a comment…" maxLength="1000"/><button className="small-btn">Post</button></form>:<p>Log in to comment.</p>}{comments.map(c=><div className="comment" key={c.id}><b>{c.profiles?.display_name||c.profiles?.username||'User'}</b><span>{c.body}</span></div>)}</div>}</div></article>;
}

function AdminQueue({onApprove,onReject,onNotice}) {
  const [items,setItems]=useState([]),[busy,setBusy]=useState(true);
  useEffect(()=>{let live=true;(async()=>{const {data,error}=await supabase.from('videos').select('id,title,description,storage_path,created_at,profiles(display_name,username)').eq('status','pending').order('created_at',{ascending:true});if(error)onNotice(error.message);const rows=await Promise.all((data||[]).map(async v=>({...v,signed_url:await signedVideo(v.storage_path)})));if(live){setItems(rows);setBusy(false)}})();return()=>{live=false}},[onNotice]);
  if(busy)return <p>Loading review queue…</p>;
  if(!items.length)return <div className="empty"><h2>All caught up</h2><p>No videos waiting for review.</p></div>;
  return <div className="review-list">{items.map(v=><article className="review-card" key={v.id}><video src={v.signed_url} controls playsInline/><div><h3>{v.title}</h3><p>{v.description}</p><small>By {v.profiles?.display_name||v.profiles?.username||'Creator'}</small><div className="review-actions"><button className="primary" onClick={()=>onApprove(v.id)}>Approve</button><button className="danger-btn" onClick={()=>onReject(v.id)}>Reject</button></div></div></article>)}</div>;
}


function AdminReports({onNotice}) {
  const [items,setItems]=useState([]),[busy,setBusy]=useState(true);
  const refresh=useCallback(async()=>{setBusy(true);const {data,error}=await supabase.from('reports').select('id,reason,status,created_at,videos(title),profiles(display_name,username)').eq('status','open').order('created_at',{ascending:true});if(error)onNotice(error.message);setItems(data||[]);setBusy(false)},[onNotice]);
  useEffect(()=>{refresh()},[refresh]);
  const close=async(id,status)=>{const {error}=await supabase.from('reports').update({status}).eq('id',id);if(error)onNotice(error.message);else{onNotice('Report updated.');refresh()}};
  if(busy)return <p>Loading reports…</p>;
  if(!items.length)return <div className="empty"><h2>No open reports</h2><p>There are no reports waiting for review.</p></div>;
  return <div className="review-list">{items.map(item=><article className="review-card report-card" key={item.id}><div><div className="eyebrow">OPEN REPORT</div><h3>{item.videos?.title||'Video'}</h3><p>{item.reason}</p><small>Reported by {item.profiles?.display_name||item.profiles?.username||'User'}</small><div className="review-actions"><button className="primary" onClick={()=>close(item.id,'reviewed')}>Mark reviewed</button><button className="danger-btn" onClick={()=>close(item.id,'dismissed')}>Dismiss</button></div></div></article>)}</div>;
}

export default function App() {
  const [user,setUser]=useState(null),[profile,setProfile]=useState(null),[videos,setVideos]=useState([]),[tab,setTab]=useState('home'),[search,setSearch]=useState(''),[notice,setNotice]=useState(''),[loading,setLoading]=useState(true),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[file,setFile]=useState(null),[uploading,setUploading]=useState(false),[recoveryMode,setRecoveryMode]=useState(false);
  const admin=isAdmin(user);
  const notify=useCallback(message=>{setNotice(message);window.setTimeout(()=>setNotice(''),4500)},[]);
  const loadProfile=useCallback(async(current)=>{if(!current){setProfile(null);return}const {data}=await supabase.from('profiles').select('*').eq('id',current.id).maybeSingle();setProfile(data)},[]);
  const loadVideos=useCallback(async()=>{setLoading(true);let q=supabase.from('videos').select('id,user_id,title,description,storage_path,views_count,created_at,profiles(display_name,username,avatar_url),likes(count)').eq('status','published').order('created_at',{ascending:false}).limit(60);if(search.trim())q=q.ilike('title','%'+search.trim()+'%');const {data,error}=await q;if(error)notify(error.message);const rows=await Promise.all((data||[]).map(async v=>({...v,signed_url:await signedVideo(v.storage_path)})));setVideos(rows.filter(v=>v.signed_url));setLoading(false)},[search,notify,user]);
  useEffect(()=>{if(!supabase)return;supabase.auth.getSession().then(({data})=>{const current=data.session?.user??null;setUser(current);loadProfile(current)});const {data:listener}=supabase.auth.onAuthStateChange((event,session)=>{const current=session?.user??null;setUser(current);if(event==='PASSWORD_RECOVERY'){setRecoveryMode(true);setTab('login')}window.setTimeout(()=>loadProfile(current),0)});return()=>listener.subscription.unsubscribe()},[loadProfile]);
  useEffect(()=>{if(supabase)loadVideos()},[loadVideos]);
  useEffect(()=>{if(user&&tab==='login')setTab('home')},[user,tab]);
  const myVideos=useMemo(()=>videos.filter(v=>v.user_id===user?.id),[videos,user]);
  const uploadVideo=async(e)=>{e.preventDefault();if(!user)return notify('Please log in first.');if(!file)return notify('Choose a video file.');if(!file.type.startsWith('video/'))return notify('Please select a video file.');if(file.size>200*1024*1024)return notify('Maximum upload size is 200 MB for this starter.');setUploading(true);const ext=file.name.split('.').pop()?.toLowerCase()||'mp4';const path=user.id+'/'+crypto.randomUUID()+'.'+ext;const {error:storageError}=await supabase.storage.from('videos').upload(path,file,{upsert:false,contentType:file.type});if(storageError){setUploading(false);return notify(storageError.message)}const {error}=await supabase.from('videos').insert({user_id:user.id,title:title.trim(),description:description.trim(),storage_path:path,status:'pending'});setUploading(false);if(error){await supabase.storage.from('videos').remove([path]);return notify(error.message)}setTitle('');setDescription('');setFile(null);notify('Upload received. It will appear publicly after review.');setTab('profile');};
  const saveProfile=async(e)=>{e.preventDefault();const form=new FormData(e.currentTarget);const username=String(form.get('username')||'').trim().toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,24);const display_name=String(form.get('display_name')||'').trim().slice(0,60);const {error}=await supabase.from('profiles').upsert({id:user.id,username,display_name},{onConflict:'id'});if(error)notify(error.message);else{notify('Profile updated.');loadProfile(user)}};
  const moderate=async(id,status)=>{const {error}=await supabase.from('videos').update({status}).eq('id',id);if(error)notify(error.message);else{notify(status==='published'?'Video approved.':'Video rejected.');loadVideos()}};
  if(!supabase)return <div className="setup-screen"><Logo/><h1>Connect your Supabase project</h1><p>Add the two Vite environment variables to your hosting provider before signing in.</p><pre>VITE_SUPABASE_URL=…{'\n'}VITE_SUPABASE_PUBLISHABLE_KEY=…</pre><p>Never add a service-role or secret key to frontend variables.</p></div>;
  return <div className="app-shell"><header className="topbar"><Logo/><div className="searchbox"><span>⌕</span><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search videos by title…"/></div><div className="top-user">{user?<><span>{profile?.display_name||user.email?.split('@')[0]}</span><button className="outline-btn" onClick={()=>supabase.auth.signOut()}>Log out</button></>:<button className="outline-btn" onClick={()=>setTab('login')}>Log in</button>}</div></header><div className="layout"><aside className="sidebar"><button className={tab==='home'?'nav-item selected':'nav-item'} onClick={()=>setTab('home')}>⌂ <span>Home</span></button><button className={tab==='trending'?'nav-item selected':'nav-item'} onClick={()=>setTab('trending')}>↗ <span>Trending</span></button><button className={tab==='upload'?'nav-item selected':'nav-item'} onClick={()=>setTab('upload')}>＋ <span>Upload video</span></button><button className={tab==='profile'?'nav-item selected':'nav-item'} onClick={()=>setTab('profile')}>◉ <span>Your channel</span></button>{!user&&<button className={tab==='login'?'nav-item selected':'nav-item'} onClick={()=>setTab('login')}>↪ <span>Log in</span></button>}{admin&&<><button className={tab==='admin'?'nav-item selected':'nav-item'} onClick={()=>setTab('admin')}>⚑ <span>Review queue</span></button><button className={tab==='reports'?'nav-item selected':'nav-item'} onClick={()=>setTab('reports')}>! <span>Reports</span></button></>}<div className="sidebar-note"><b>Power of Audience</b><p>Discover. Create. Belong.</p></div></aside><main className="main-content">{notice&&<div className="toast">{notice}</div>}
  {(tab==='home'||tab==='trending')&&<><div className="page-heading"><div><div className="eyebrow">VIDEO COMMUNITY</div><h1>{tab==='trending'?'Trending videos':'Discover videos'}</h1><p>Fresh stories and creativity from the community.</p></div><button className="primary" onClick={()=>setTab('upload')}>＋ Upload</button></div>{loading?<div className="empty">Loading videos…</div>:videos.length===0?<div className="empty"><div className="empty-icon">▶</div><h2>No videos yet</h2><p>Be the first creator to share a video.</p><button className="primary" onClick={()=>setTab('upload')}>Upload your first video</button></div>:<div className="video-grid">{(tab==='trending'?[...videos].sort((a,b)=>(b.likes?.[0]?.count||0)-(a.likes?.[0]?.count||0)):videos).map(v=><VideoCard key={v.id} video={v} user={user} onNotice={notify}/>)}</div>}</>}
  {tab==='login'&&!user&&<AuthPanel recovery={recoveryMode} onPasswordUpdated={()=>setRecoveryMode(false)}/>}{tab==='upload'&&!user&&<section className="form-panel"><h1>Sign in to upload</h1><p>Create an account or log in to share your videos.</p><AuthPanel recovery={recoveryMode} onPasswordUpdated={()=>setRecoveryMode(false)}/></section>}{tab==='upload'&&user&&<section className="form-panel"><div className="eyebrow">CREATOR STUDIO</div><h1>Upload a video</h1><p>Your video will be checked before it becomes public.</p><form onSubmit={uploadVideo}><label>Video title<input required maxLength="100" value={title} onChange={e=>setTitle(e.target.value)} placeholder="Give your video a title"/></label><label>Description<textarea maxLength="2000" rows="4" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Tell viewers about your video"/></label><label className="file-drop">Choose video file<input type="file" accept="video/*" required onChange={e=>setFile(e.target.files?.[0]||null)}/><small>{file?file.name+' • '+(file.size/1024/1024).toFixed(1)+' MB':'MP4, WebM or browser-supported video • max 200 MB'}</small></label><button className="primary" disabled={uploading}>{uploading?'Uploading…':'Submit for review'}</button></form></section>}
  {tab==='profile'&&!user&&<section className="form-panel"><h1>Log in to manage your channel</h1><AuthPanel recovery={recoveryMode} onPasswordUpdated={()=>setRecoveryMode(false)}/></section>}{tab==='profile'&&user&&<section className="form-panel"><div className="eyebrow">YOUR CREATOR SPACE</div><h1>Your channel</h1><p>Manage your public creator details and check your published uploads.</p><form onSubmit={saveProfile}><label>Display name<input name="display_name" maxLength="60" defaultValue={profile?.display_name||''} placeholder="Your name"/></label><label>Username<input name="username" maxLength="24" defaultValue={profile?.username||''} placeholder="your_handle"/></label><button className="primary">Save profile</button></form><h2 className="section-title">Your published videos</h2><div className="video-grid">{myVideos.length?myVideos.map(v=><VideoCard key={v.id} video={v} user={user} onNotice={notify}/>):<p>Your approved uploads will appear here.</p>}</div></section>}
  {tab==='reports'&&admin&&<section className="form-panel"><div className="eyebrow">SAFETY CENTER</div><h1>Video reports</h1><p>Review community reports and record a moderation decision.</p><AdminReports onNotice={notify}/></section>}{tab==='admin'&&admin&&<section className="form-panel"><div className="eyebrow">MODERATION</div><h1>Review queue</h1><p>Only accounts with the admin role in Supabase app metadata can access this page.</p><AdminQueue onApprove={id=>moderate(id,'published')} onReject={id=>moderate(id,'rejected')} onNotice={notify}/></section>}
  </main></div><footer className="site-footer">© {new Date().getFullYear()} Power of Audience <span>Be respectful. Share responsibly.</span></footer></div>;
}
