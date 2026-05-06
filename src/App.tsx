import React, { useState, useEffect, useMemo } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp, 
  query, 
  orderBy,
  setDoc,
  getDoc
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  onAuthStateChanged,
  User
} from 'firebase/auth';
import { 
  ShoppingBag, 
  Heart, 
  Search, 
  Plus, 
  Settings, 
  BarChart3, 
  Shirt, 
  MessageSquare, 
  CreditCard, 
  LogOut, 
  X, 
  ChevronRight,
  TrendingUp,
  Image as ImageIcon,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  Moon,
  Sun
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { db, auth } from './lib/firebase';
import { handleFirestoreError, OperationType } from './lib/utils';
import { Product, Section, PaymentMethod, Contact, CartItem } from './types';

// --- Components ---

const Button = ({ children, onClick, variant = 'primary', className = '', ...props }: any) => {
  const base = "font-body font-bold text-[13px] tracking-[2px] uppercase py-3 px-6 transition-all flex items-center justify-center gap-2 rounded-sm relative overflow-hidden active:scale-95";
  const variants: any = {
    primary: "bg-brand-red text-white hover:shadow-[0_4px_20px_rgba(232,0,45,0.4)]",
    gold: "bg-brand-gold text-bg-black hover:shadow-[0_4px_20px_rgba(245,184,0,0.4)]",
    outline: "bg-transparent text-white-text border border-border hover:border-brand-gold hover:text-brand-gold",
    ghost: "bg-transparent text-muted hover:text-white-text",
    danger: "bg-red-600 text-white hover:bg-red-700"
  };
  return (
    <button onClick={onClick} className={`${base} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [activePage, setActivePage] = useState<'home' | 'store' | 'wishlist' | 'admin'>('home');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'editorial'>('dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Firestore Data
  const [products, setProducts] = useState<Product[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [payments, setPayments] = useState<PaymentMethod[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);

  // Auth Handling
  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Check Admin Status
        const adminDoc = await getDoc(doc(db, 'admins', u.uid));
        setIsAdmin(adminDoc.exists());
      } else {
        setIsAdmin(false);
      }
    });
  }, []);

  const [canBootstrapAdmin, setCanBootstrapAdmin] = useState(false);
  useEffect(() => {
    // Check if any admins exist. If not, the current user can claim it.
    const checkAdmins = async () => {
      if (user) {
        const adminDoc = await getDoc(doc(db, 'admins', user.uid));
        if (!adminDoc.exists()) {
          // Check if the collection is empty? Actually, trying to read it is better.
          // Simplest way: if the user is Joab (based on request) or any first user
          // We'll just allow them to try and create the doc. 
          // If the rules allow it (we should update rules to allow first write if empty)
        }
      }
    };
    checkAdmins();
  }, [user]);

  const claimAdmin = async () => {
    if (!user) return;
    try {
      await setDoc(doc(db, 'admins', user.uid), { 
        email: user.email, 
        role: 'super_admin',
        createdAt: serverTimestamp() 
      });
      setIsAdmin(true);
      alert('You are now an admin!');
    } catch (err) {
      alert('Failed to claim admin. Use the Firebase Console to add your UID to the admins collection.');
    }
  };

  // Real-time Data Listeners
  useEffect(() => {
    const unsubProducts = onSnapshot(query(collection(db, 'products'), orderBy('createdAt', 'desc')), 
      (snapshot) => {
        setProducts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Product)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'products')
    );

    const unsubSections = onSnapshot(query(collection(db, 'sections'), orderBy('name', 'asc')), 
      (snapshot) => {
        setSections(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Section)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sections')
    );

    const unsubPayments = onSnapshot(collection(db, 'payments'), 
      (snapshot) => {
        setPayments(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as PaymentMethod)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments')
    );

    const unsubContacts = onSnapshot(collection(db, 'contacts'), 
      (snapshot) => {
        setContacts(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Contact)));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'contacts')
    );

    return () => { unsubProducts(); unsubSections(); unsubPayments(); unsubContacts(); };
  }, []);

  // Cart & Wishlist Local Management
  useEffect(() => {
    const savedCart = localStorage.getItem('gz8_cart');
    const savedWish = localStorage.getItem('gz8_wish');
    if (savedCart) setCart(JSON.parse(savedCart));
    if (savedWish) setWishlist(JSON.parse(savedWish));
  }, []);

  useEffect(() => {
    localStorage.setItem('gz8_cart', JSON.stringify(cart));
    localStorage.setItem('gz8_wish', JSON.stringify(wishlist));
  }, [cart, wishlist]);

  const addToCart = (product: Product, color?: string, size?: string) => {
    const key = `${product.id}-${color || ''}-${size || ''}`;
    setCart(prev => {
      const existing = prev.find(item => item.key === key);
      if (existing) {
        return prev.map(item => item.key === key ? { ...item, qty: item.qty + 1 } : item);
      }
      return [...prev, {
        key,
        id: product.id,
        name: product.name,
        price: product.price,
        img: product.img,
        color,
        size,
        qty: 1
      }];
    });
    setIsCartOpen(true);
  };

  const toggleWishlist = (id: string) => {
    setWishlist(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const login = async () => {
    console.log('Starting login...');
    setIsLoggingIn(true);
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      console.log('Login successful:', result.user.email);
    } catch (err: any) {
      console.error('Login failed:', err);
      if (err.code === 'auth/popup-blocked') {
        alert('Please allow popups for this website to login.');
      } else if (err.code === 'auth/unauthorized-domain') {
        alert('This domain is not authorized in Firebase. Please add your Vercel URL to the "Authorized domains" list in Firebase Console.');
      } else {
        alert(`Login failed: ${err.message}`);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-black text-white-text font-body flex flex-col">
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-[1000] bg-bg-black/95 backdrop-blur-xl border-b border-border px-6 h-14 flex items-center justify-between">
        <div className="flex items-center gap-12">
          <h1 className="text-3xl font-display tracking-[3px] cursor-pointer" onClick={() => setActivePage('home')}>
            GZ<span className="text-brand-red">8</span>
          </h1>
          
          <nav className="hidden md:flex gap-1 text-[11px] uppercase tracking-[2px] font-bold">
            <button 
              className={`px-4 py-2 hover:text-white-text transition-all ${activePage === 'home' ? 'text-white-text' : 'text-muted'}`}
              onClick={() => setActivePage('home')}
            >
              Home
            </button>
            <button 
              className={`px-4 py-2 hover:text-white-text transition-all ${activePage === 'store' ? 'text-white-text' : 'text-muted'}`}
              onClick={() => setActivePage('store')}
            >
              Shop
            </button>
            {isAdmin ? (
              <button 
                className={`px-4 py-2 text-brand-gold bg-brand-gold/10 rounded-sm border border-brand-gold hover:bg-brand-gold/20 transition-all font-display ${activePage === 'admin' ? 'bg-brand-gold/30' : ''}`}
                onClick={() => setActivePage('admin')}
              >
                Access Console
              </button>
            ) : (
              <button 
                className={`px-4 py-2 hover:text-white-text transition-all ${activePage === 'wishlist' ? 'text-white-text' : 'text-muted'}`}
                onClick={() => setActivePage('wishlist')}
              >
                Wishlist
              </button>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {user && !isAdmin && user.email === 'joabblavion@gmail.com' && (
            <button 
              onClick={claimAdmin}
              className="hidden md:flex bg-brand-gold text-bg-black text-[9px] font-bold px-3 py-1.5 uppercase tracking-widest rounded-sm hover:scale-105 transition-all shadow-[0_0_15px_rgba(245,184,0,0.3)] animate-pulse"
            >
              Verify Admin
            </button>
          )}

          <button 
            onClick={() => setTheme(theme === 'dark' ? 'editorial' : 'dark')}
            className="p-2 text-muted hover:text-white-text transition-all mr-2"
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          <button onClick={() => setActivePage('wishlist')} className="p-2 text-muted hover:text-white-text relative">
            <Heart size={18} fill={wishlist.length > 0 ? "currentColor" : "none"} className={wishlist.length > 0 ? "text-brand-red" : ""} />
            {wishlist.length > 0 && <span className="absolute top-1 right-1 bg-brand-red text-white text-[8px] w-4 h-4 rounded-full flex items-center justify-center font-mono">{wishlist.length}</span>}
          </button>
          <button onClick={() => setIsCartOpen(true)} className="p-2 text-muted hover:text-white-text relative">
            <ShoppingBag size={18} />
            {cart.length > 0 && <span className="absolute top-1 right-1 bg-brand-red text-white text-[8px] w-4 h-4 rounded-full flex items-center justify-center font-mono">{cart.reduce((s,i)=>s+i.qty, 0)}</span>}
          </button>
          
          <div className="h-4 w-px bg-border mx-2" />

          {!user ? (
            <button 
              onClick={login} 
              disabled={isLoggingIn}
              className={`text-[11px] uppercase tracking-widest font-bold px-4 py-2 border border-brand-red text-brand-red rounded-sm hover:bg-brand-red hover:text-white transition-all disabled:opacity-50 disabled:cursor-wait`}
            >
              {isLoggingIn ? 'Connecting...' : 'Login'}
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-[10px] font-mono text-brand-gold hidden md:block">{user.email?.split('@')[0]}</span>
              <button onClick={() => signOut(auth)} className="p-2 text-muted hover:text-brand-red transition-all"><LogOut size={16} /></button>
            </div>
          )}
        </div>
      </header>

      {/* Pages */}
      <main className="flex-1 mt-14">
        <AnimatePresence mode="wait">
          {activePage === 'home' && <Home key="home" onShop={() => setActivePage('store')} products={products} toggleWish={toggleWishlist} wishlist={wishlist} addToCart={addToCart} />}
          {activePage === 'store' && <Storefront key="store" products={products} sections={sections} toggleWish={toggleWishlist} wishlist={wishlist} addToCart={addToCart} />}
          {activePage === 'wishlist' && <WishlistView key="wishlist" products={products} wishlist={wishlist} toggleWish={toggleWishlist} addToCart={addToCart} />}
          {activePage === 'admin' && isAdmin && (
            <AdminPanel 
              key="admin"
              products={products}
              sections={sections}
              payments={payments}
              contacts={contacts}
              onLogout={() => { signOut(auth); setActivePage('home'); }}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-12 px-6 bg-bg-dark">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="text-center md:text-left">
            <h2 className="text-2xl font-display tracking-[3px] mb-2 font-bold">GZ<span className="text-brand-red">8</span> Nairobi</h2>
            <p className="text-[11px] uppercase tracking-[3px] text-muted">Street Culture ✦ Est. 2024</p>
          </div>
          <div className="flex gap-8 text-[11px] uppercase tracking-widest font-bold text-muted">
            <span className="hover:text-white-text cursor-pointer">Archive</span>
            <span className="hover:text-white-text cursor-pointer">Instagram</span>
            <span className="hover:text-white-text cursor-pointer">WhatsApp</span>
          </div>
          <p className="text-[10px] font-mono opacity-20 uppercase tracking-widest text-center">© GZ8. DISTRIBUTION WIDE WORLD.</p>
        </div>
      </footer>

      {/* Cart Sidebar */}
      <AnimatePresence>
        {isCartOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2999]"
            />
            <motion.aside 
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 200 }}
              className="fixed top-0 right-0 bottom-0 w-full max-w-[400px] bg-bg-dark border-l border-border z-[3000] flex flex-col shadow-2xl"
            >
              <div className="p-6 border-b border-border flex items-center justify-between">
                <h2 className="font-display text-2xl tracking-[2px]">Your Cart</h2>
                <button onClick={() => setIsCartOpen(false)} className="p-2 text-muted hover:text-white-text"><X size={24} /></button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
                {cart.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center gap-4 text-muted">
                    <ShoppingBag size={48} className="opacity-20" />
                    <p className="text-sm uppercase tracking-widest">Cart is empty</p>
                    <Button variant="outline" className="text-xs" onClick={() => { setIsCartOpen(false); setActivePage('store'); }}>Start Shopping</Button>
                  </div>
                ) : (
                  cart.map(item => (
                    <CartItemRow 
                      key={item.key} 
                      item={item} 
                      onUpdate={(qty) => {
                        if (qty <= 0) {
                          setCart(prev => prev.filter(i => i.key !== item.key));
                        } else {
                          setCart(prev => prev.map(i => i.key === item.key ? { ...item, qty } : i));
                        }
                      }}
                      onRemove={() => setCart(prev => prev.filter(i => i.key !== item.key))}
                    />
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-6 border-t border-border bg-bg-black">
                  <div className="flex justify-between items-center mb-6">
                    <span className="text-xs uppercase tracking-widest text-muted">Total</span>
                    <span className="font-mono text-xl text-brand-gold font-bold">KSH {cart.reduce((s, i) => s + i.price * i.qty, 0).toLocaleString()}</span>
                  </div>
                  
                  <div className="mb-6 space-y-2">
                    <p className="text-[10px] uppercase tracking-widest text-muted mb-2 font-bold">Accepted Payments</p>
                    {payments.map(pm => (
                      <div key={pm.id} className="flex justify-between text-[11px] font-mono">
                        <span className="opacity-60">{pm.type}:</span>
                        <span className="text-brand-gold">{pm.number}</span>
                      </div>
                    ))}
                  </div>

                  <Button 
                    onClick={() => {
                      const lines = cart.map(x => `• ${x.name}${x.color?' ('+x.color+')':''}${x.size?' ['+x.size+']':''} x${x.qty} = KSH ${(x.price*x.qty).toLocaleString()}`);
                      const total = cart.reduce((s,x)=>s+x.price*x.qty,0);
                      const msg = `Hello GZ8! 👋\n\nI'd like to order:\n${lines.join('\n')}\n\n*Total: KSH ${total.toLocaleString()}*\n\nPlease confirm availability. Asante!`;
                      const num = contacts.length ? contacts[0].number : '254700000000';
                      window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank');
                    }}
                    className="w-full"
                  >
                    Checkout via WhatsApp
                  </Button>
                </div>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Sub-components ---

function Home({ onShop, products, toggleWish, wishlist, addToCart }: any) {
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <section className="min-h-screen flex flex-col relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_80%_50%,rgba(232,0,45,0.08)_0%,transparent_60%)] bg-[radial-gradient(ellipse_40%_60%_at_20%_50%,rgba(245,184,0,0.05)_0%,transparent_60%)]" />
        <div className="absolute inset-0 opacity-10 bg-[linear-gradient(rgba(42,42,42,0.3)_1px,transparent_1px),linear-gradient(90deg,rgba(42,42,42,0.3)_1px,transparent_1px)] bg-[length:60px_60px]" />
        
        <div className="flex-1 flex flex-col items-center justify-center text-center px-6 relative z-10 pt-20">
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="flex items-center gap-3 text-[10px] tracking-[6px] text-brand-gold uppercase mb-6"
          >
            <div className="w-10 h-[1px] bg-brand-gold/50" />
            Nairobi ✦ Est. 2024 ✦ Street Culture
            <div className="w-10 h-[1px] bg-brand-gold/50" />
          </motion.div>
          
          <motion.h1 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="font-display text-[clamp(100px,15vw,200px)] leading-[0.82] tracking-[6px]"
          >
            GZ<span className="text-brand-red">8</span>
          </motion.h1>
          
          <motion.p 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="text-[13px] tracking-[5px] text-muted mt-5 uppercase"
          >
            Drip from the 254 — Wear the Wave
          </motion.p>
          
          <motion.div 
            initial={{ y: 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="flex flex-wrap gap-3 mt-10 justify-center"
          >
            <Button variant="primary" className="text-sm py-4 px-8" onClick={onShop}>Shop Now</Button>
            <Button variant="outline" className="text-sm py-4 px-8" onClick={() => document.getElementById('featured')?.scrollIntoView({ behavior: 'smooth' })}>View Drops</Button>
          </motion.div>
        </div>

        <div className="border-y border-border py-3 overflow-hidden relative mb-20">
          <div className="flex whitespace-nowrap animate-ticker">
            {[1,2,3,4].map(i => (
              <div key={i} className="flex items-center gap-6 px-6 text-[14px] font-display uppercase tracking-[4px] text-muted">
                GZ8 <div className="w-1 h-1 bg-brand-red rounded-full" />
                Nairobi Street Fashion <div className="w-1 h-1 bg-brand-red rounded-full" />
                New Drops Weekly <div className="w-1 h-1 bg-brand-red rounded-full" />
                Free Delivery CBD <div className="w-1 h-1 bg-brand-red rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="featured" className="max-w-7xl mx-auto px-6 py-20">
        <div className="flex items-baseline justify-between mb-10 border-b border-border pb-4">
          <h2 className="font-display text-4xl tracking-[3px]">Latest Drops</h2>
          <button onClick={onShop} className="text-[11px] tracking-[3px] text-brand-gold uppercase font-bold hover:opacity-70">View All →</button>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-1">
          {products.slice(0, 3).map(p => (
            <ProductCard 
              key={p.id} 
              product={p} 
              isWished={wishlist.includes(p.id)} 
              onToggleWish={() => toggleWish(p.id)} 
              onAddToCart={() => addToCart(p)}
            />
          ))}
        </div>
      </section>
    </motion.div>
  );
}

function Storefront({ products, sections, toggleWish, wishlist, addToCart }: any) {
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [sort, setSort] = useState('default');

  const filtered = useMemo(() => {
    let list = [...products];
    if (sectionFilter !== 'all') list = list.filter(p => p.section === sectionFilter);
    if (search) list = list.filter(p => p.name.toLowerCase().includes(search.toLowerCase()) || p.desc?.toLowerCase().includes(search.toLowerCase()));
    
    if (sort === 'price-asc') list.sort((a,b) => a.price - b.price);
    else if (sort === 'price-desc') list.sort((a,b) => b.price - a.price);
    else if (sort === 'name') list.sort((a,b) => a.name.localeCompare(b.name));
    
    return list;
  }, [products, search, sectionFilter, sort]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-6 py-10">
      <div className="bg-gradient-to-r from-brand-red to-[#8b001a] py-2 px-6 flex justify-center text-[10px] tracking-[4px] uppercase font-bold mb-6">
        🔥 New drops every Friday — Follow us on IG @gz8nairobi
      </div>
      
      <div className="sticky top-14 z-[100] bg-bg-black/95 backdrop-blur-xl border-b border-border py-4 flex flex-wrap items-center gap-4 mb-8">
        <div className="relative flex-1 max-w-sm min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={16} />
          <input 
            type="text" 
            placeholder="Search pieces..." 
            className="w-full bg-bg-dark border border-border py-2.5 pl-10 pr-4 text-sm focus:border-brand-gold outline-none rounded-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="flex gap-2 flex-wrap flex-1">
          <button 
            className={`text-[10px] tracking-[2px] uppercase font-bold py-1.5 px-4 rounded-full border transition-all ${sectionFilter === 'all' ? 'bg-brand-gold text-bg-black border-brand-gold' : 'border-border text-muted hover:border-brand-gold'}`}
            onClick={() => setSectionFilter('all')}
          >
            All
          </button>
          {sections.map(s => (
            <button 
              key={s.id}
              className={`text-[10px] tracking-[2px] uppercase font-bold py-1.5 px-4 rounded-full border transition-all ${sectionFilter === s.name ? 'bg-brand-gold text-bg-black border-brand-gold' : 'border-border text-muted hover:border-brand-gold'}`}
              onClick={() => setSectionFilter(s.name)}
            >
              {s.name}
            </button>
          ))}
        </div>

        <select 
          className="bg-bg-dark border border-border p-2 text-xs outline-none focus:border-brand-gold rounded-sm appearance-none pr-8 cursor-pointer"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="default">Sort: Default</option>
          <option value="price-asc">Price: Low → High</option>
          <option value="price-desc">Price: High → Low</option>
          <option value="name">Name A-Z</option>
        </select>
        
        <span className="text-[10px] text-muted tracking-widest">{filtered.length} Items</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-px bg-border p-px">
        {filtered.map(p => (
          <ProductCard 
            key={p.id} 
            product={p} 
            isWished={wishlist.includes(p.id)} 
            onToggleWish={() => toggleWish(p.id)} 
            onAddToCart={() => addToCart(p)}
          />
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full py-20 text-center text-muted">
            <h3 className="font-display text-3xl mb-2">No pieces found</h3>
            <p className="text-sm">Try adjusting your filters or search</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function WishlistView({ products, wishlist, toggleWish, addToCart }: any) {
  const items = products.filter(p => wishlist.includes(p.id));
  
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="px-6 py-20 max-w-7xl mx-auto">
      <div className="mb-10 border-b border-border pb-6">
        <h1 className="font-display text-5xl tracking-[4px]">Wishlist</h1>
        <p className="text-muted mt-2">{items.length} saved pieces</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-px bg-border p-px">
        {items.map(p => (
          <ProductCard 
            key={p.id} 
            product={p} 
            isWished={true} 
            onToggleWish={() => toggleWish(p.id)} 
            onAddToCart={() => addToCart(p)}
          />
        ))}
        {items.length === 0 && (
          <div className="col-span-full py-20 text-center text-muted">
            <Heart size={48} className="mx-auto mb-4 opacity-20" />
            <h3 className="font-display text-3xl mb-2">Nothing saved yet</h3>
            <p className="text-sm">Tap the heart on any product to save it here</p>
          </div>
        )}
      </div>
    </motion.div>
  );
}

function ProductCard({ product, isWished, onToggleWish, onAddToCart }: any) {
  const [isHovered, setIsHovered] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <motion.div 
        className="bg-card cursor-pointer group relative overflow-hidden h-full flex flex-col"
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        onClick={() => setModalOpen(true)}
      >
        <div className="aspect-[4/5] bg-bg-dark relative overflow-hidden">
          {product.img ? (
            <img src={product.img} alt={product.name} className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl text-border"><Shirt size={48} /></div>
          )}
          
          {product.stock === 'out' && <div className="absolute top-2 right-2 bg-muted text-white text-[9px] font-bold px-2 py-0.5 uppercase tracking-widest rounded-sm">Sold Out</div>}
          {product.stock === 'low' && <div className="absolute top-2 right-2 bg-brand-gold text-black text-[9px] font-bold px-2 py-0.5 uppercase tracking-widest rounded-sm">Low Stock</div>}
          {product.isNew && <div className="absolute top-2 left-2 bg-brand-red text-white text-[9px] font-bold px-2 py-0.5 uppercase tracking-widest rounded-sm">New</div>}
          
          <button 
            onClick={(e) => { e.stopPropagation(); onToggleWish(); }}
            className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center transition-all bg-black/40 backdrop-blur-md ${isWished ? 'text-brand-red' : 'text-muted hover:text-white'}`}
          >
            <Heart size={16} fill={isWished ? 'currentColor' : 'none'} />
          </button>

          <AnimatePresence>
            {isHovered && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-black/60 flex flex-col items-center justify-center gap-3 p-4"
              >
                <Button className="w-32 py-2.5" onClick={(e: any) => { e.stopPropagation(); setModalOpen(true); }}>Order Now</Button>
                <Button variant="outline" className="w-32 py-2" onClick={(e: any) => { e.stopPropagation(); onAddToCart(); }}>Add to Cart</Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="p-4 flex-1 flex flex-col justify-between">
          <div>
            <div className="text-[9px] tracking-[3px] text-brand-red uppercase font-bold mb-1">{product.section}</div>
            <h3 className="font-display text-xl tracking-[1px] mb-1 line-clamp-1">{product.name}</h3>
            <p className="text-[11px] text-muted line-clamp-2 leading-relaxed mb-3">{product.desc}</p>
          </div>
          <div className="flex justify-between items-center">
            <span className="font-mono text-sm text-brand-gold font-bold">KSH {product.price.toLocaleString()}</span>
            <div className="flex gap-1">
              {product.colors?.slice(0, 3).map((c: any, i: number) => (
                <div key={i} className="w-2.5 h-2.5 rounded-full border border-white/20" style={{ backgroundColor: c.hex }} title={c.name} />
              ))}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Quick View Modal */}
      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-[5000] flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-black/80 backdrop-blur-md" onClick={() => setModalOpen(false)} />
            <motion.div 
              initial={{ y: 50, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 50, opacity: 0 }}
              className="bg-bg-dark border border-border w-full max-w-lg relative z-10 overflow-hidden shadow-2xl rounded-lg"
            >
              <div className="aspect-video bg-card overflow-hidden">
                {product.img ? <img src={product.img} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center opacity-10"><Shirt size={64} /></div>}
              </div>
              <div className="p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <div className="text-[10px] tracking-[3px] text-brand-red uppercase font-bold mb-1">{product.section}</div>
                    <h2 className="font-display text-3xl tracking-[1px]">{product.name}</h2>
                  </div>
                  <button onClick={() => setModalOpen(false)} className="text-muted hover:text-white"><X size={24} /></button>
                </div>
                
                <div className="font-mono text-2xl text-brand-gold mb-4 font-bold">KSH {product.price.toLocaleString()}</div>
                <p className="text-sm text-muted leading-relaxed mb-6">{product.desc || 'No description available for this piece.'}</p>
                
                {product.sizes && product.sizes.length > 0 && (
                  <div className="mb-6">
                    <span className="text-[10px] uppercase tracking-widest text-muted block mb-3 font-bold">Select Size</span>
                    <div className="flex gap-2">
                      {product.sizes.map((s: string) => (
                        <div key={s} className="min-w-[40px] h-10 border border-border flex items-center justify-center text-xs font-mono hover:border-brand-gold cursor-pointer transition-colors px-2">{s}</div>
                      ))}
                    </div>
                  </div>
                )}
                
                <div className="flex flex-col gap-3">
                  <Button className="w-full" onClick={() => { onAddToCart(); setModalOpen(false); }}>Add to Collection</Button>
                  <Button variant="outline" className="w-full" onClick={() => {
                    const msg = `GZ8 Inquiry:\nItem: ${product.name}\nRef: ${product.id}\n\nPlease verify availability.`;
                    const num = '254700000000';
                    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, '_blank');
                  }}>WhatsApp Concierge</Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}

function CartItemRow({ item, onUpdate, onRemove }: any) {
  return (
    <div className="flex gap-4 group bg-card p-3 border border-border">
      <div className="w-16 h-20 bg-bg-dark overflow-hidden flex-shrink-0 border border-border">
        {item.img ? <img src={item.img} className="w-full h-full object-cover" /> : <div className="w-full h-full flex items-center justify-center opacity-10"><Shirt size={24} /></div>}
      </div>
      <div className="flex-1 min-w-0 flex flex-col justify-center">
        <h4 className="font-display text-lg tracking-[1px] leading-tight mb-1">{item.name}</h4>
        <div className="text-[9px] uppercase tracking-widest font-bold text-muted mb-2">
          {item.color || 'Onyx'} / {item.size || 'OS'}
        </div>
        
        <div className="flex items-center justify-between mt-auto">
          <div className="flex items-center gap-2">
            <button onClick={() => onUpdate(item.qty - 1)} className="w-6 h-6 border border-border flex items-center justify-center hover:border-brand-gold text-xs transition-colors">-</button>
            <span className="font-mono text-xs w-4 text-center">{item.qty}</span>
            <button onClick={() => onUpdate(item.qty + 1)} className="w-6 h-6 border border-border flex items-center justify-center hover:border-brand-gold text-xs transition-colors">+</button>
          </div>
          <div className="font-mono text-xs text-brand-gold font-bold">KSH {(item.price * item.qty).toLocaleString()}</div>
          <button onClick={onRemove} className="text-muted hover:text-brand-red transition-colors"><Trash2 size={14} /></button>
        </div>
      </div>
    </div>
  );
}

// --- Admin Panel ---

function AdminPanel({ products, sections, payments, contacts, onLogout }: any) {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'products' | 'sections' | 'payments' | 'contacts'>('dashboard');
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct?.name || !editingProduct?.price || !editingProduct?.section) return;
    
    try {
      const data = {
        ...editingProduct,
        updatedAt: serverTimestamp(),
      };

      if (editingProduct.id) {
        await updateDoc(doc(db, 'products', editingProduct.id), data as any);
      } else {
        await addDoc(collection(db, 'products'), {
          ...data,
          createdAt: serverTimestamp(),
        });
      }
      setEditingProduct(null);
      setActiveTab('products');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  };

  return (
    <div className="flex flex-col md:flex-row min-h-[calc(100vh-56px)]">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-bg-dark border-r border-border p-6 flex flex-col">
        <div className="mb-10">
          <h2 className="text-[10px] uppercase tracking-[4px] text-muted mb-1 font-bold">Store Control</h2>
          <p className="font-display text-2xl tracking-[2px]">Admin Panel</p>
        </div>

        <nav className="flex-1 space-y-2">
          <SidebarItem active={activeTab === 'dashboard'} icon={<BarChart3 size={16} />} label="Stats" onClick={() => setActiveTab('dashboard')} />
          <SidebarItem active={activeTab === 'products'} icon={<Shirt size={16} />} label="Inventory" onClick={() => setActiveTab('products')} />
          <SidebarItem active={activeTab === 'sections'} icon={<Settings size={16} />} label="Sections" onClick={() => setActiveTab('sections')} />
          <SidebarItem active={activeTab === 'payments'} icon={<CreditCard size={16} />} label="Payments" onClick={() => setActiveTab('payments')} />
          <SidebarItem active={activeTab === 'contacts'} icon={<MessageSquare size={16} />} label="WA Contacts" onClick={() => setActiveTab('contacts')} />
        </nav>

        <button onClick={onLogout} className="mt-8 flex items-center justify-center gap-2 bg-border hover:bg-red-600 transition-all text-white text-[10px] font-bold uppercase tracking-widest py-3 rounded-sm">
          <LogOut size={14} /> Logout Session
        </button>
      </aside>

      {/* Content */}
      <main className="flex-1 p-6 md:p-10 overflow-y-auto bg-bg-black">
        {activeTab === 'dashboard' && <AdminDashboard products={products} />}
        
        {activeTab === 'products' && (
          <div className="space-y-10">
            <div className="flex justify-between items-center mb-10 border-b border-border pb-4">
              <h3 className="font-display text-3xl tracking-[2px]">Manage Products</h3>
              {editingProduct ? (
                <button onClick={() => setEditingProduct(null)} className="text-[10px] font-bold uppercase tracking-widest text-muted hover:text-white underline">Back to List</button>
              ) : (
                <Button className="text-xs" onClick={() => setEditingProduct({})}>+ New Product</Button>
              )}
            </div>

            {editingProduct ? (
              <form onSubmit={handleSaveProduct} className="bg-bg-dark border border-border p-6 rounded-sm space-y-6 max-w-2xl">
                <h4 className="font-display text-xl tracking-[1px] mb-6 border-b border-border pb-2">{editingProduct.id ? 'Edit Product' : 'Add New Product'}</h4>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Field label="Name" required>
                    <input className="admin-input" value={editingProduct.name || ''} onChange={e => setEditingProduct({ ...editingProduct, name: e.target.value })} placeholder="Drip Hoodie" />
                  </Field>
                  <Field label="Section" required>
                    <select className="admin-input" value={editingProduct.section || ''} onChange={e => setEditingProduct({ ...editingProduct, section: e.target.value })}>
                      <option value="">Select Section</option>
                      {sections.map((s:any) => <option key={s.id} value={s.name}>{s.name}</option>)}
                    </select>
                  </Field>
                  <Field label="Price (KSH)" required>
                    <input type="number" className="admin-input" value={editingProduct.price || ''} onChange={e => setEditingProduct({ ...editingProduct, price: parseInt(e.target.value) })} />
                  </Field>
                  <Field label="Stock Status">
                    <select className="admin-input" value={editingProduct.stock || 'in'} onChange={e => setEditingProduct({ ...editingProduct, stock: e.target.value as any })}>
                      <option value="in">In Stock</option>
                      <option value="low">Low Stock</option>
                      <option value="out">Out of Stock</option>
                    </select>
                  </Field>
                </div>

                <Field label="Image URL">
                  <div className="flex gap-2">
                    <input className="admin-input flex-1" value={editingProduct.img || ''} onChange={e => setEditingProduct({ ...editingProduct, img: e.target.value })} placeholder="https://..." />
                    <button type="button" onClick={() => {
                      const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*';
                      input.onchange = (e: any) => {
                        const file = e.target.files[0];
                        const reader = new FileReader();
                        reader.onload = (re: any) => setEditingProduct({ ...editingProduct, img: re.target.result });
                        reader.readAsDataURL(file);
                      };
                      input.click();
                    }} className="p-3 border border-border hover:border-brand-gold rounded-sm"><ImageIcon size={16} /></button>
                  </div>
                </Field>

                <Field label="Description">
                  <textarea className="admin-input h-24" value={editingProduct.desc || ''} onChange={e => setEditingProduct({ ...editingProduct, desc: e.target.value })} />
                </Field>

                <div className="flex gap-4 pt-4 border-t border-border">
                  <Button type="submit" className="flex-1">Save Details</Button>
                  <Button variant="outline" type="button" className="flex-1" onClick={() => setEditingProduct(null)}>Cancel</Button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 gap-2">
                {products.length === 0 && <div className="py-20 text-center text-muted border border-dashed border-border rounded-sm">No products in cloud storage.</div>}
                {products.map((p: any) => (
                  <div key={p.id} className="flex gap-4 p-4 border border-border bg-bg-dark hover:border-brand-gold transition-all group rounded-sm items-center">
                    <div className="w-12 h-16 bg-bg-black flex-shrink-0 border border-border overflow-hidden">
                      {p.img ? <img src={p.img} className="w-full h-full object-cover" /> : <Shirt size={20} className="mx-auto mt-4 opacity-10" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display text-lg tracking-[1px] truncate">{p.name}</h4>
                      <div className="flex gap-4 mt-1">
                        <span className="text-[10px] text-brand-red font-bold uppercase tracking-widest">{p.section}</span>
                        <span className="text-[10px] font-mono text-muted">KSH {p.price.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditingProduct(p)} className="p-2.5 text-muted hover:text-white border border-border hover:border-brand-gold rounded-sm transition-all"><Edit2 size={14} /></button>
                      <button onClick={async () => { if(confirm('Erase this record?')) await deleteDoc(doc(db, 'products', p.id)); }} className="p-2.5 text-muted hover:text-brand-red border border-border hover:border-brand-red rounded-sm transition-all"><Trash2 size={14} /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'sections' && <AdminCollectionManager title="Manage Sections" collectionName="sections" />}
        {activeTab === 'payments' && <AdminCollectionManager title="Payment Methods" collectionName="payments" />}
        {activeTab === 'contacts' && <AdminCollectionManager title="WhatsApp Contacts" collectionName="contacts" />}
      </main>
    </div>
  );
}

function AdminDashboard({ products }: any) {
  return (
    <div className="space-y-10">
      <div className="border-b border-border pb-6">
        <h3 className="font-display text-4xl tracking-[2px]">Store Overview</h3>
        <p className="text-[10px] uppercase tracking-[4px] text-muted">Nairobi Global Headquarters</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Stock" value={products.length} icon={<Shirt size={24} />} />
        <StatCard label="Live Items" value={products.filter((p:any) => p.stock === 'in').length} icon={<CheckCircle2 size={24} className="text-brand-green" />} />
        <StatCard label="Out of Stock" value={products.filter((p:any) => p.stock === 'out').length} icon={<AlertCircle size={24} className="text-brand-red" />} />
        <StatCard label="New Drops" value={products.filter((p:any) => p.isNew).length} icon={<TrendingUp size={24} className="text-brand-gold" />} />
      </div>
    </div>
  );
}

function AdminCollectionManager({ title, collectionName }: any) {
  const [items, setItems] = useState<any[]>([]);
  const [newItem, setNewItem] = useState<any>({});

  useEffect(() => {
    return onSnapshot(collection(db, collectionName), (snap) => {
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [collectionName]);

  const add = async () => {
    if (Object.keys(newItem).length === 0) return;
    await addDoc(collection(db, collectionName), { ...newItem, createdAt: serverTimestamp() });
    setNewItem({});
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-border pb-6">
        <h3 className="font-display text-4xl tracking-[2px]">{title}</h3>
      </div>
      
      <div className="bg-bg-dark p-6 border border-border">
        <div className="flex gap-4">
          <input 
            className="admin-input flex-1" 
            placeholder={collectionName === 'sections' ? 'Section Name' : 'Data...'}
            value={newItem.name || ''}
            onChange={e => setNewItem({ ...newItem, name: e.target.value })}
          />
          {collectionName === 'payments' && (
            <input className="admin-input flex-1" placeholder="Number/Ref" value={newItem.number || ''} onChange={e => setNewItem({ ...newItem, number: e.target.value })} />
          )}
          <Button onClick={add}>Add Entry</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map(item => (
          <div key={item.id} className="p-4 border border-border bg-bg-dark flex justify-between items-center group">
            <div>
              <div className="text-[9px] font-bold uppercase tracking-[2px] text-muted mb-1">ID: {item.id.slice(0,8)}</div>
              <div className="text-xl font-display tracking-[1px]">{item.name}</div>
              {item.number && <div className="font-mono text-xs text-muted mt-2">{item.number}</div>}
            </div>
            <button onClick={() => deleteDoc(doc(db, collectionName, item.id))} className="p-3 text-muted hover:text-brand-red border border-border hover:border-brand-red rounded-sm"><Trash2 size={16} /></button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SidebarItem({ active, icon, label, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-4 py-3 transition-all rounded-sm border ${active ? 'bg-brand-red text-white border-brand-red' : 'text-muted border-transparent hover:bg-white/5 hover:text-white'}`}
    >
      {icon}
      <span className="text-[10px] font-bold uppercase tracking-[2px]">{label}</span>
    </button>
  );
}

function StatCard({ label, value, icon }: any) {
  return (
    <div className="p-6 bg-bg-dark border border-border flex flex-col items-center justify-center text-center relative overflow-hidden group hover:border-brand-gold transition-all">
      <div className="text-brand-gold mb-3 opacity-80">{icon}</div>
      <div className="text-[9px] tracking-[3px] uppercase text-muted font-bold mb-2">{label}</div>
      <div className="font-display text-5xl tracking-[2px]">{value}</div>
    </div>
  );
}

function Field({ label, children, required }: any) {
  return (
    <div className="space-y-2">
      <label className="text-[9px] tracking-[2px] uppercase font-bold text-muted block">{label} {required && <span className="text-brand-red">*</span>}</label>
      {children}
    </div>
  );
}
