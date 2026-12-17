import React, { useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function App() {
  const [lang, setLang] = useState('en');
  const [user, setUser] = useState(null);
  const [message, setMessage] = useState('');
  const copy = lang === 'en'
    ? { tagline:'Your Voice, Your Identity!', home:'Home', shorts:'Shorts', following:'Following', upload:'Upload', profile:'Profile', welcome:'Welcome to Power of Audience', intro:'A new home for creators and viewers.', login:'Continue with Google', note:'Login will work after Supabase settings are added.' }
    : { tagline:'आपकी आवाज़, आपकी पहचान!', home:'होम', shorts:'शॉर्ट्स', following:'फॉलोइंग', upload:'अपलोड', profile:'प्रोफाइल', welcome:'Power of Audience में आपका स्वागत है', intro:'क्रिएटर्स और दर्शकों के लिए नया प्लेटफॉर्म।', login:'Google से जारी रखें', note:'Supabase सेटिंग जोड़ने के बाद लॉगिन काम करेगा।' };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setUser(data.session?.user ?? null));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => listener.subscription.unsubscribe();
  }, []);

  async function signIn() {
    if (!supabase) { setMessage('Add Supabase URL and publishable key in your deployment environment first.'); return; }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) setMessage(error.message);
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut();
  }

  return <div className="app">
    <header><div className="brand"><span className="mark">▶</span><span>POWER <b>OF</b> AUDIENCE</span></div><button className="lang" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{lang === 'en' ? 'हिंदी' : 'English'}</button></header>
    <main>
      <div className="hero">
        <div className="eyebrow">VIDEO • COMMUNITY • CREATORS</div>
        <h1>{copy.welcome}</h1><p>{copy.intro}</p>
        <h2>{copy.tagline}</h2>
        {user ? <div className="account"><p>Signed in as {user.email}</p><button onClick={signOut}>Sign out</button></div> : <button className="primary" onClick={signIn}>{copy.login}</button>}
        {message && <p className="message">{message}</p>}
      </div>
      <section className="tiles"><article><strong>▶</strong><h3>{copy.shorts}</h3><p>Short-form videos</p></article><article><strong>▣</strong><h3>{copy.home}</h3><p>Discover videos</p></article><article><strong>＋</strong><h3>{copy.upload}</h3><p>Share your creativity</p></article></section>
    </main>
    <nav>{[copy.home,copy.shorts,copy.following,copy.upload,copy.profile].map(x=><span key={x}>{x}</span>)}</nav>
    <footer>© 2026 Power of Audience</footer>
  </div>;
}
