
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import { ShoppingCart, Plus, Trash2, Settings, ShieldCheck, Gamepad2, Smartphone, Send, LogOut, Loader2, CheckCircle, Search, X, DownloadCloud, Printer, LayoutGrid, List, Flame, Star, Trophy, AlertTriangle, RefreshCw, ChevronLeft, Package, Home, Wifi, WifiOff } from 'lucide-react';
import { Pool } from '@neondatabase/serverless';

// --- Types ---
interface Game {
  id: string;
  name: string;
  image: string;
  sizeGB: number;
  fileInfo: string; 
  category: string;
}

interface Order {
  id: string;
  customer_phone: string;
  items: string;
  total_price: number;
  status: 'pending' | 'ready' | 'completed';
  created_at: string;
}

interface AppSettings {
  pricePerGame: number;
  adminPhone: string;
}

interface Category {
  id: number;
  name: string;
}

// --- Constants & Config ---
// Priority: Environment Variables (Vercel) -> Hardcoded Fallback
// @ts-ignore
const CONNECTION_STRING = import.meta.env?.VITE_DATABASE_URL || 'postgresql://neondb_owner:npg_Jbt0DO5BSNma@ep-cold-resonance-adqqpqra-pooler.c-2.us-east-1.aws.neon.tech/neondb?sslmode=require';
// @ts-ignore
const ULTRAMSG_INSTANCE = import.meta.env?.VITE_ULTRAMSG_INSTANCE || "instance155034";
// @ts-ignore
const ULTRAMSG_TOKEN = import.meta.env?.VITE_ULTRAMSG_TOKEN || "5no0z68o8ey3smdh";

const LOGO_URL = "https://g.top4top.io/p_36302vlm50.jpg"; 

const pool = new Pool({ connectionString: CONNECTION_STRING });

// --- Helpers ---
const generateId = () => {
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

const sendWhatsAppMessage = async (to: string, body: string) => {
  const myHeaders = new Headers();
  myHeaders.append("Content-Type", "application/json");

  const raw = JSON.stringify({
    "token": ULTRAMSG_TOKEN,
    "to": to,
    "body": body
  });

  const requestOptions = {
    method: 'POST',
    headers: myHeaders,
    body: raw,
    redirect: 'follow' as RequestRedirect
  };

  try {
    const response = await fetch(`https://api.ultramsg.com/${ULTRAMSG_INSTANCE}/messages/chat`, requestOptions);
    const result = await response.text();
    console.log("WhatsApp Result:", result);
    return true;
  } catch (error) {
    console.error('WhatsApp Error:', error);
    return false;
  }
};

const initDb = async () => {
  try {
    // Create Games Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS games (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        image TEXT,
        size_gb NUMERIC,
        file_info TEXT,
        category TEXT
      );
    `);
    
    // Create Settings Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        price_per_game NUMERIC DEFAULT 5,
        admin_phone TEXT DEFAULT '0928102731'
      );
    `);

    // Create Orders Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS orders (
        id BIGINT PRIMARY KEY,
        customer_phone TEXT NOT NULL,
        items TEXT NOT NULL,
        total_price NUMERIC NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Create Categories Table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        name TEXT UNIQUE NOT NULL
      );
    `);

    // Migrations
    const migrations = [
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS items TEXT`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_price NUMERIC`,
      `ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending'`,
      `ALTER TABLE games ADD COLUMN IF NOT EXISTS category TEXT`,
      `ALTER TABLE games ADD COLUMN IF NOT EXISTS size_gb NUMERIC`,
      `ALTER TABLE games ADD COLUMN IF NOT EXISTS file_info TEXT`
    ];

    for (const query of migrations) {
      try {
        await pool.query(query);
      } catch (e) {
        // Ignore errors if columns exist
      }
    }
    
    // Initialize default settings
    const settingsCheck = await pool.query('SELECT * FROM settings WHERE id = 1');
    if (settingsCheck.rows.length === 0) {
      await pool.query("INSERT INTO settings (id, price_per_game, admin_phone) VALUES (1, 5, '0928102731')");
    }

    console.log("Database initialized successfully");
    return true;
  } catch (err) {
    console.error("Database initialization error:", err);
    return false;
  }
};

// --- Components ---

const PrintCatalog = ({ games, onClose }: { games: Game[], onClose: () => void }) => {
  const chunks = [];
  for (let i = 0; i < games.length; i += 4) {
    chunks.push(games.slice(i, i + 4));
  }

  useEffect(() => {
    setTimeout(() => {
      window.print();
    }, 500);
  }, []);

  const content = (
    <div className="w-full h-full bg-white text-black">
      {chunks.map((chunk, pageIndex) => (
        <div key={pageIndex} className="print-page">
          {chunk.map(game => (
            <div key={game.id} className="print-card">
              <div className="print-card-image-container">
                 <img src={game.image} alt={game.name} />
              </div>
              <div className="print-card-content">
                <h3 className="print-title">{game.name}</h3>
                <span className="print-category">{game.category}</span>
              </div>
            </div>
          ))}
        </div>
      ))}
      <div className="fixed top-4 right-4 print:hidden">
          <button onClick={onClose} className="bg-red-600 text-white px-6 py-3 rounded-full shadow-xl font-bold hover:bg-red-700 transition">
              إغلاق الطباعة
          </button>
      </div>
    </div>
  );

  const printRoot = document.getElementById('print-root');
  if (!printRoot) return null;
  return createPortal(content, printRoot);
};

const CartView = ({ cart, removeFromCart, settings, calculateTotalTime, setCart, setView }: any) => {
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const totalPrice = cart.length * settings.pricePerGame;
  const totalTime = calculateTotalTime(cart);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return alert("الرجاء إدخال رقم الهاتف");
    if (cart.length === 0) return alert("السلة فارغة");

    setIsSubmitting(true);

    try {
      const gameNames = cart.map((g: Game) => `- ${g.name} (${g.category})`).join('\n');
      
      const orderId = Date.now().toString();
      const itemsJson = JSON.stringify(cart.map((g: Game) => g.name));

      await pool.query(
        `INSERT INTO orders (id, customer_phone, items, total_price, status) VALUES ($1, $2, $3, $4, 'pending')`,
        [orderId, phone, itemsJson, totalPrice]
      );

      // Customer Message
      const customerMsg = `أهلاً بك في المصداقية للإلكترونيات 🎮\n\nتم استلام طلبك بنجاح!\n\nالألعاب المختارة:\n${gameNames}\n\nالإجمالي: ${totalPrice} د.ل\nالوقت المقدر: ${totalTime}\n\nيرجى تسليم الجهاز للمحل للبدء في التحميل.\nسنسعد بخدمتك!`;
      await sendWhatsAppMessage(phone, customerMsg);

      // Admin Message with Quick Action Link
      const quickLink = `${window.location.origin}/?action=ready&oid=${orderId}`;
      const adminMsg = `🔔 طلب جديد!\n\nرقم الزبون: ${phone}\n\nالألعاب المطلوبة:\n${gameNames}\n\nالإجمالي: ${totalPrice} د.ل\n\nلتمييز الطلب كجاهز وإرسال إشعار للعميل، اضغط هنا:\n${quickLink}`;
      await sendWhatsAppMessage(settings.adminPhone, adminMsg);

      alert("تم إرسال الطلب بنجاح! يرجى مراجعة الواتساب.");
      setCart([]);
      setView('catalog');

    } catch (error) {
      console.error("Order error", error);
      alert("حدث خطأ أثناء إرسال الطلب. حاول مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cart.length === 0) {
    return (
      <div className="text-center py-20 animate-in fade-in duration-500">
        <div className="bg-slate-800/50 p-8 rounded-full w-40 h-40 mx-auto mb-6 flex items-center justify-center border border-white/10 shadow-2xl">
           <ShoppingCart className="w-16 h-16 text-slate-500" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">سلتك فارغة</h2>
        <p className="text-slate-400 mb-8">لم تقم بإضافة أي ألعاب بعد</p>
        <button 
            onClick={() => setView('catalog')} 
            className="bg-yellow-500 hover:bg-yellow-400 text-slate-900 font-bold py-3 px-8 rounded-full transition shadow-lg shadow-yellow-500/20 active:scale-95"
        >
            تصفح الألعاب
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto animate-in slide-in-from-bottom-5 duration-500">
      <div className="flex items-center gap-3 mb-8">
        <button onClick={() => setView('catalog')} className="p-2 hover:bg-white/10 rounded-full transition">
            <ChevronLeft className="w-6 h-6 text-white" />
        </button>
        <h2 className="text-3xl font-bold text-white">إتمام الطلب</h2>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-4">
            {cart.map((game: Game) => (
            <div key={game.id} className="flex items-center gap-4 p-3 bg-slate-800/60 backdrop-blur-md rounded-xl border border-white/10 hover:bg-slate-800 transition group">
                <img src={game.image} alt={game.name} className="w-16 h-16 object-cover rounded-lg shadow-md" />
                <div className="flex-1 min-w-0">
                <h3 className="font-bold text-white truncate">{game.name}</h3>
                <div className="flex gap-2 text-xs mt-1">
                    <span className="bg-slate-700/80 text-slate-300 px-2 py-0.5 rounded">{game.sizeGB} GB</span>
                    <span className="bg-blue-900/40 text-blue-300 px-2 py-0.5 rounded">{game.category}</span>
                </div>
                </div>
                <button onClick={() => removeFromCart(game.id)} className="text-slate-500 hover:text-red-500 p-2 rounded-full hover:bg-red-500/10 transition opacity-0 group-hover:opacity-100 focus:opacity-100">
                   <Trash2 className="w-5 h-5" />
                </button>
            </div>
            ))}
          </div>

          <div className="space-y-6">
              <div className="bg-slate-800/80 backdrop-blur-md rounded-2xl p-6 border border-white/10 shadow-xl">
                <h3 className="text-lg font-bold text-white mb-4 border-b border-white/10 pb-4">ملخص الطلب</h3>
                <div className="space-y-3 mb-6">
                    <div className="flex justify-between text-slate-300">
                        <span>عدد الألعاب</span>
                        <span className="font-bold text-white">{cart.length}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                        <span>الوقت المقدر</span>
                        <span className="font-bold text-blue-400 font-mono" dir="ltr">{totalTime}</span>
                    </div>
                    <div className="flex justify-between items-center text-xl font-bold text-white pt-4 border-t border-white/10 mt-2">
                        <span>الإجمالي</span>
                        <span className="text-yellow-400">{totalPrice} د.ل</span>
                    </div>
                </div>

                <form onSubmit={handleCheckout}>
                    <label className="block text-sm text-slate-400 mb-2">رقم واتساب للاستلام</label>
                    <div className="relative mb-6">
                        <Smartphone className="absolute left-3 top-3.5 text-slate-500 w-5 h-5" />
                        <input 
                            type="tel" 
                            required
                            className="w-full bg-slate-900/50 border border-slate-600 rounded-xl py-3 pl-10 pr-4 text-white focus:outline-none focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 text-left placeholder-slate-500 transition"
                            placeholder="09XXXXXXXX"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            dir="ltr"
                        />
                    </div>
                    <button 
                        type="submit" 
                        disabled={isSubmitting}
                        className="w-full bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-slate-900 font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-yellow-500/20 active:scale-[0.98]"
                    >
                        {isSubmitting ? <Loader2 className="animate-spin" /> : <Send className="w-5 h-5" />}
                        إرسال الطلب الآن
                    </button>
                </form>
              </div>
          </div>
      </div>
    </div>
  );
};

const OrdersTab = ({ settings, autoActionOrder }: any) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (autoActionOrder && orders.length > 0) {
      const order = orders.find(o => o.id === autoActionOrder);
      if (order && order.status !== 'ready') {
        handleDeviceReady(order);
      }
    }
  }, [autoActionOrder, orders]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await pool.query('SELECT * FROM orders ORDER BY created_at DESC');
      const mappedOrders = res.rows.map((r: any) => ({
        ...r,
        total_price: parseFloat(r.total_price)
      }));
      setOrders(mappedOrders as Order[]);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDeviceReady = async (order: Order) => {
    if (!autoActionOrder && !confirm(`هل أنت متأكد من إرسال رسالة "الجهاز جاهز" للرقم ${order.customer_phone}؟`)) return;
    
    setProcessingId(order.id);
    try {
      await pool.query("UPDATE orders SET status = 'ready' WHERE id = $1", [order.id]);
      
      const msg = `مرحباً بك في المصداقية للإلكترونيات 🎮\n\nجهازك جاهز للاستلام! ✅\nيرجى الحضور للمحل لاستلام جهازك.\n\nشكراً لتعاملك معنا.`;
      const sent = await sendWhatsAppMessage(order.customer_phone, msg);
      
      if(sent) {
        if (!autoActionOrder) alert('تم تحديث الحالة وإرسال الرسالة بنجاح');
      } else {
        alert('تم تحديث الحالة ولكن فشل إرسال الرسالة');
      }
      
      await fetchOrders();
    } catch (e) {
      alert('حدث خطأ غير متوقع');
      console.error(e);
    } finally {
        setProcessingId(null);
    }
  };

  const deleteOrder = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا الطلب نهائياً؟')) return;
    
    setProcessingId(id);
    try {
      await pool.query('DELETE FROM orders WHERE id = $1', [id]);
      await fetchOrders();
    } catch (e) {
      console.error(e);
      alert('فشل الحذف');
    } finally {
        setProcessingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center bg-slate-800/80 backdrop-blur p-4 rounded-xl border border-white/10 shadow-lg">
        <h3 className="text-xl font-bold flex items-center gap-2 text-white"><List className="w-6 h-6 text-yellow-500" /> إدارة الطلبات</h3>
        <button onClick={fetchOrders} className="text-sm bg-blue-600 hover:bg-blue-500 text-white font-bold px-4 py-2 rounded-lg transition flex items-center gap-2 shadow-lg shadow-blue-900/20 active:scale-95">
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            تحديث
        </button>
      </div>

      {loading && orders.length === 0 ? <Loader2 className="animate-spin mx-auto w-10 h-10 text-yellow-500 mt-10" /> : (
        <div className="grid gap-4">
          {orders.map(order => {
             let itemsParsed: string[] = [];
             try { 
               const parsed = JSON.parse(order.items || '[]');
               if (Array.isArray(parsed)) {
                 itemsParsed = parsed;
               }
             } catch(e) {
               console.warn("Failed to parse items for order", order.id);
             }
             
             const isProcessing = processingId === order.id;

             return (
              <div key={order.id} className="bg-slate-800/60 backdrop-blur rounded-xl border border-white/10 shadow-md hover:border-blue-500/30 transition p-5 group">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${order.status === 'ready' ? 'bg-green-500/10 text-green-400 border-green-500/30' : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30'}`}>
                        {order.status === 'ready' ? <CheckCircle className="w-3 h-3" /> : <Loader2 className="w-3 h-3" />}
                        {order.status === 'ready' ? 'جاهز للاستلام' : 'قيد الانتظار'}
                        </span>
                        <span className="text-xs text-slate-500">{new Date(order.created_at).toLocaleString('ar-LY')}</span>
                    </div>
                    <div className="flex items-center gap-2">
                         <Smartphone className="w-5 h-5 text-slate-400" />
                         <p className="font-bold text-xl text-white font-mono tracking-wide" dir="ltr">{order.customer_phone}</p>
                    </div>
                  </div>
                  <div className="text-left bg-slate-950/50 px-5 py-3 rounded-lg border border-white/5">
                    <p className="text-xs text-slate-400">الإجمالي</p>
                    <p className="font-bold text-blue-400 text-xl">{order.total_price} د.ل</p>
                  </div>
                </div>
                
                <div className="bg-slate-900/40 p-4 rounded-lg mb-4 text-sm text-slate-300 border border-white/5 leading-relaxed">
                  <div className="flex items-start gap-2">
                     <Package className="w-4 h-4 mt-1 text-slate-500" />
                     <p>{itemsParsed.length > 0 ? itemsParsed.join('، ') : 'لا توجد عناصر'}</p>
                  </div>
                </div>

                <div className="flex gap-3 justify-end border-t border-white/5 pt-4">
                   <button 
                    onClick={() => deleteOrder(order.id)}
                    disabled={isProcessing}
                    className="px-4 py-2 text-red-400 hover:text-white hover:bg-red-500/20 rounded-lg transition disabled:opacity-50 flex items-center gap-2"
                   >
                     {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                     حذف
                   </button>
                   
                   {order.status !== 'ready' && (
                     <button 
                      onClick={() => handleDeviceReady(order)}
                      disabled={isProcessing}
                      className="flex items-center gap-2 bg-green-600 hover:bg-green-500 text-white px-6 py-2 rounded-lg font-bold shadow-lg shadow-green-900/20 transition disabled:opacity-50 active:scale-95"
                     >
                       {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                       إشعار الجهاز جاهز
                     </button>
                   )}
                </div>
              </div>
             );
          })}
          {orders.length === 0 && (
              <div className="text-center py-16 text-slate-500 bg-slate-800/30 rounded-xl border border-slate-700/50 border-dashed">
                  <List className="w-16 h-16 mx-auto mb-4 opacity-20" />
                  <p className="text-lg">لا توجد طلبات حالياً</p>
              </div>
          )}
        </div>
      )}
    </div>
  );
};

const GamesTab = ({ games, refreshData, categories }: any) => {
  const [newGame, setNewGame] = useState<any>({ name: '', image: '', sizeGB: '', fileInfo: '', category: '' });
  const [urlInput, setUrlInput] = useState('');
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [addingGame, setAddingGame] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const handleFetchFromUrl = async () => {
    if (!urlInput) return;
    setLoadingUrl(true);
    try {
      const proxyUrl = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(urlInput)}`;
      const response = await fetch(proxyUrl);
      
      if (!response.ok) throw new Error("Proxy fetch failed");

      const htmlText = await response.text();
      const parser = new DOMParser();
      const doc = parser.parseFromString(htmlText, 'text/html');

      const title = doc.querySelector('.post-title, h1')?.textContent?.trim() || "";
      const image = doc.querySelector('.post-thumbnail img')?.getAttribute('src') || 
                  doc.querySelector('meta[property="og:image"]')?.getAttribute('content') || "";
      
      const bodyText = doc.body.textContent || "";
      const sizeMatch = bodyText.match(/Size\s*:\s*([\d.]+)\s*GB/i);
      const sizeGB = sizeMatch ? sizeMatch[1] : "";

      const idMatch = bodyText.match(/CUSA\d{5}/i);
      const fileInfo = idMatch ? idMatch[0] : "PKG";

      let category = "";
      const cats = doc.querySelectorAll('a[rel="category tag"]');
      if (cats.length > 0) {
          category = cats[0].textContent?.trim() || "";
      }
      
      // Auto-match category
      let matchedCategory = "";
      if (category) {
          const found = categories.find((c: any) => c.name.toLowerCase().includes(category.toLowerCase()));
          if (found) matchedCategory = found.name;
      }

      setNewGame({
        ...newGame,
        name: title,
        image: image,
        sizeGB: sizeGB,
        fileInfo: fileInfo,
        category: matchedCategory
      });
      
    } catch (error) {
      console.error(error);
      alert("فشل جلب البيانات. تأكد من الرابط.");
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleAddGame = async () => {
    if (!newGame.name || !newGame.category) return alert("الاسم والفئة مطلوبان");
    
    // Check duplicates
    const exists = games.some((g: Game) => g.name.toLowerCase() === newGame.name.toLowerCase());
    if (exists) return alert("هذه اللعبة موجودة بالفعل!");

    setAddingGame(true);
    try {
      await pool.query(
        "INSERT INTO games (id, name, image, size_gb, file_info, category) VALUES ($1, $2, $3, $4, $5, $6)",
        [generateId(), newGame.name, newGame.image, parseFloat(newGame.sizeGB) || 0, newGame.fileInfo, newGame.category]
      );
      setNewGame({ name: '', image: '', sizeGB: '', fileInfo: '', category: '' });
      setUrlInput('');
      await refreshData();
      alert("تمت الإضافة بنجاح");
    } catch (e) {
      console.error(e);
      alert("خطأ في قاعدة البيانات");
    } finally {
      setAddingGame(false);
    }
  };

  const deleteGame = async (id: string) => {
    if (!confirm("حذف اللعبة؟")) return;
    setProcessingId(id);
    try {
      await pool.query("DELETE FROM games WHERE id = $1", [id]);
      await refreshData();
    } catch (e) {
      alert("فشل الحذف");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-slate-800/80 backdrop-blur p-6 rounded-xl border border-white/10 shadow-lg">
        <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-white"><Plus className="w-6 h-6 text-green-500" /> إضافة لعبة جديدة</h3>
        
        <div className="flex gap-2 mb-6">
          <div className="relative flex-1">
             <Search className="absolute left-3 top-3.5 text-slate-500 w-4 h-4" />
             <input 
              className="w-full bg-slate-900/80 border border-slate-600 rounded-lg py-3 pl-10 pr-4 text-sm text-white focus:border-blue-500 transition" 
              placeholder="ضع رابط DLPSGame هنا للملء التلقائي..."
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              dir="ltr"
             />
          </div>
          <button 
            onClick={handleFetchFromUrl} 
            disabled={loadingUrl}
            className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-lg text-sm font-bold flex items-center gap-2 disabled:opacity-50 transition active:scale-95"
          >
            {loadingUrl ? <Loader2 className="w-4 h-4 animate-spin" /> : <DownloadCloud className="w-4 h-4" />}
            جلب
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <input className="input-field-modern" placeholder="اسم اللعبة" value={newGame.name} onChange={e => setNewGame({...newGame, name: e.target.value})} />
          <input className="input-field-modern" placeholder="رابط الصورة" value={newGame.image} onChange={e => setNewGame({...newGame, image: e.target.value})} dir="ltr" />
          <div className="flex gap-4">
             <input className="input-field-modern" type="number" placeholder="الحجم (GB)" value={newGame.sizeGB} onChange={e => setNewGame({...newGame, sizeGB: e.target.value})} />
             <input className="input-field-modern" placeholder="ID / ملفات" value={newGame.fileInfo} onChange={e => setNewGame({...newGame, fileInfo: e.target.value})} />
          </div>
          <select 
             className="input-field-modern bg-slate-900"
             value={newGame.category}
             onChange={e => setNewGame({...newGame, category: e.target.value})}
          >
            <option value="">اختر الفئة...</option>
            {categories.map((c: any) => (
                <option key={c.id} value={c.name}>{c.name}</option>
            ))}
          </select>
        </div>
        <button 
          onClick={handleAddGame} 
          disabled={addingGame}
          className="w-full bg-green-600 hover:bg-green-500 text-white py-4 rounded-xl font-bold flex justify-center items-center gap-2 disabled:opacity-50 transition shadow-lg shadow-green-900/20 active:scale-[0.99]"
        >
          {addingGame ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
          إضافة للمكتبة
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {games.map((game: Game) => (
          <div key={game.id} className="bg-slate-800/60 backdrop-blur p-4 rounded-xl border border-white/5 flex gap-4 group hover:bg-slate-800 transition">
            <img src={game.image} className="w-24 h-24 object-cover rounded-lg bg-slate-900 shadow-md" />
            <div className="flex-1 overflow-hidden flex flex-col justify-center">
              <h4 className="font-bold truncate text-white mb-1 text-lg">{game.name}</h4>
              <span className="text-xs bg-slate-700/50 px-2 py-1 rounded text-slate-300 w-fit">{game.category}</span>
              <div className="flex items-center gap-2 mt-3 text-xs text-slate-400 font-mono">
                <span>{game.sizeGB} GB</span>
                <span>•</span>
                <span>{game.fileInfo}</span>
              </div>
            </div>
            <button 
              onClick={() => deleteGame(game.id)} 
              disabled={processingId === game.id}
              className="self-center text-slate-500 hover:text-red-400 p-2 opacity-0 group-hover:opacity-100 transition"
            >
              {processingId === game.id ? <Loader2 className="w-5 h-5 animate-spin" /> : <Trash2 className="w-5 h-5" />}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

const SettingsTab = ({ settings, refreshSettings, categories, refreshCategories }: any) => {
    const [price, setPrice] = useState(settings.pricePerGame);
    const [saving, setSaving] = useState(false);
    const [newCat, setNewCat] = useState('');
    const [addingCat, setAddingCat] = useState(false);
    const [deletingCatId, setDeletingCatId] = useState<number | null>(null);
    const [resetting, setResetting] = useState(false);

    const saveSettings = async () => {
        setSaving(true);
        try {
            await pool.query("UPDATE settings SET price_per_game = $1 WHERE id = 1", [price]);
            await refreshSettings();
            alert("تم حفظ الإعدادات");
        } catch(e) {
            console.error(e);
            alert("فشل الحفظ");
        } finally {
            setSaving(false);
        }
    };

    const addCategory = async () => {
        if (!newCat) return;
        setAddingCat(true);
        try {
            await pool.query("INSERT INTO categories (name) VALUES ($1)", [newCat]);
            setNewCat('');
            await refreshCategories();
        } catch(e) {
            alert("خطأ، ربما الفئة موجودة مسبقاً");
        } finally {
            setAddingCat(false);
        }
    };

    const deleteCategory = async (id: number) => {
        if (!confirm("حذف هذه الفئة؟")) return;
        setDeletingCatId(id);
        try {
            await pool.query("DELETE FROM categories WHERE id = $1", [id]);
            await refreshCategories();
        } catch(e) {
            alert("لا يمكن حذف فئة مستخدمة");
        } finally {
            setDeletingCatId(null);
        }
    };

    const resetDatabase = async () => {
      if(!confirm("تحذير هام جدًا!! ⚠️\n\nسيتم حذف جميع البيانات (الألعاب، الطلبات، الإعدادات، الفئات) نهائياً.\n\nهل أنت متأكد؟")) return;
      if(!confirm("تأكيد أخير: هل تريد حقاً فرمتة الموقع بالكامل؟ هذه العملية لا يمكن التراجع عنها.")) return;

      setResetting(true);
      try {
        await pool.query('DROP TABLE IF EXISTS orders, games, settings, categories CASCADE');
        await initDb();
        alert("تمت إعادة ضبط المصنع بنجاح. سيتم تحديث الصفحة.");
        window.location.reload();
      } catch(e) {
        console.error(e);
        alert("حدث خطأ أثناء إعادة الضبط");
        setResetting(false);
      }
    };

    return (
        <div className="space-y-8 animate-in fade-in">
            <div className="bg-slate-800/80 backdrop-blur p-6 rounded-xl border border-white/10">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-white"><Settings className="w-5 h-5 text-blue-400" /> إعدادات عامة</h3>
                <div className="max-w-md">
                    <label className="block text-sm text-slate-400 mb-2">سعر اللعبة (د.ل)</label>
                    <div className="flex gap-2">
                        <input 
                            type="number" 
                            className="input-field-modern flex-1" 
                            value={price} 
                            onChange={(e) => setPrice(Number(e.target.value))} 
                        />
                        <button 
                            onClick={saveSettings} 
                            disabled={saving}
                            className="bg-blue-600 hover:bg-blue-500 text-white px-6 rounded-lg font-bold disabled:opacity-50 transition active:scale-95"
                        >
                            {saving ? <Loader2 className="animate-spin" /> : "حفظ"}
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-slate-800/80 backdrop-blur p-6 rounded-xl border border-white/10">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2 text-white"><LayoutGrid className="w-5 h-5 text-purple-400" /> إدارة الفئات</h3>
                
                <div className="flex gap-2 mb-6 max-w-md">
                    <input 
                        className="input-field-modern flex-1" 
                        placeholder="اسم الفئة الجديدة..." 
                        value={newCat}
                        onChange={e => setNewCat(e.target.value)}
                    />
                    <button 
                        onClick={addCategory} 
                        disabled={addingCat}
                        className="bg-green-600 hover:bg-green-500 text-white px-4 rounded-lg flex items-center gap-2 disabled:opacity-50 transition active:scale-95"
                    >
                        {addingCat ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {categories.map((c: any) => (
                        <div key={c.id} className="flex justify-between items-center bg-slate-900/50 p-3 rounded-lg border border-white/5">
                            <span className="font-bold text-slate-300">{c.name}</span>
                            <button 
                                onClick={() => deleteCategory(c.id)}
                                disabled={deletingCatId === c.id}
                                className="text-slate-500 hover:text-red-400 transition"
                            >
                                {deletingCatId === c.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                            </button>
                        </div>
                    ))}
                    {categories.length === 0 && <p className="text-slate-500 text-sm">لا توجد فئات حالياً</p>}
                </div>
            </div>

            <div className="bg-red-900/10 p-6 rounded-xl border border-red-500/20 backdrop-blur-sm">
               <h3 className="text-xl font-bold mb-4 flex items-center gap-2 text-red-500"><AlertTriangle className="w-5 h-5" /> منطقة الخطر</h3>
               <p className="text-slate-400 text-sm mb-6">هذا الزر سيقوم بحذف قاعدة البيانات بالكامل وإعادتها لحالة المصنع. جميع الألعاب والطلبات ستحذف.</p>
               <button 
                 onClick={resetDatabase}
                 disabled={resetting}
                 className="bg-red-600 hover:bg-red-700 text-white px-8 py-3 rounded-lg font-bold flex items-center gap-2 disabled:opacity-50 w-full md:w-auto justify-center transition active:scale-95 shadow-lg shadow-red-900/20"
               >
                 {resetting ? <Loader2 className="animate-spin" /> : <RefreshCw className="w-5 h-5" />}
                 إعادة ضبط المصنع (Format)
               </button>
            </div>
        </div>
    );
};

const AdminPanel = ({ games, settings, refreshData, categories, refreshCategories, autoActionOrder, dbStatus }: any) => {
  const [activeTab, setActiveTab] = useState('orders');

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <div className="flex flex-col md:flex-row justify-between items-center mb-8 gap-6">
        <div className="flex items-center gap-4">
           <div className="bg-white/10 p-2 rounded-lg backdrop-blur">
               <img src={LOGO_URL} alt="Logo" className="h-10 w-auto object-contain" />
           </div>
           <div>
               <span className="text-2xl font-bold text-white hidden md:block">لوحة التحكم</span>
               <div className="flex items-center gap-2 mt-1">
                 {dbStatus ? 
                   <span className="flex items-center text-[10px] text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full"><Wifi className="w-3 h-3 mr-1" /> متصل بالقاعدة</span> :
                   <span className="flex items-center text-[10px] text-red-400 bg-red-500/10 px-2 py-0.5 rounded-full"><WifiOff className="w-3 h-3 mr-1" /> غير متصل</span>
                 }
               </div>
           </div>
        </div>
        <div className="flex gap-2 bg-slate-800/80 p-1.5 rounded-xl backdrop-blur border border-white/5">
            {['orders', 'games', 'settings'].map((tab) => (
                <button 
                    key={tab}
                    onClick={() => setActiveTab(tab)} 
                    className={`px-6 py-2 rounded-lg font-bold text-sm transition-all duration-200 ${activeTab === tab ? 'bg-yellow-500 text-slate-900 shadow-lg' : 'text-slate-400 hover:text-white hover:bg-white/5'}`}
                >
                    {tab === 'orders' ? 'الطلبات' : tab === 'games' ? 'الألعاب' : 'الإعدادات'}
                </button>
            ))}
        </div>
      </div>
      
      <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
        {activeTab === 'orders' && <OrdersTab settings={settings} autoActionOrder={autoActionOrder} />}
        {activeTab === 'games' && <GamesTab games={games} refreshData={refreshData} categories={categories} />}
        {activeTab === 'settings' && <SettingsTab settings={settings} refreshSettings={refreshData} categories={categories} refreshCategories={refreshCategories} />}
      </div>
    </div>
  );
};

const App = () => {
  const [view, setView] = useState('catalog');
  const [cart, setCart] = useState<Game[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ pricePerGame: 5, adminPhone: '0928102731' });
  const [isAdmin, setIsAdmin] = useState(false);
  const [password, setPassword] = useState('');
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isPrinting, setIsPrinting] = useState(false);
  const [mostPopular, setMostPopular] = useState<{name: string, count: number, image: string}[]>([]);
  const [autoActionOrder, setAutoActionOrder] = useState<string | null>(null);
  const [dbStatus, setDbStatus] = useState(false);

  useEffect(() => {
    const init = async () => {
        const success = await initDb();
        setDbStatus(success);
        if (success) {
            await fetchData();
            await fetchCategories();
            await fetchPopularGames();
        }
    };
    init();
    
    // Check URL for admin actions
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const oid = params.get('oid');
    
    if (action === 'ready' && oid) {
         setAutoActionOrder(oid);
         setView('admin');
    }

  }, []);

  const fetchData = async () => {
    try {
        const gRes = await pool.query('SELECT * FROM games');
        const mappedGames = gRes.rows.map((row: any) => ({
            id: row.id,
            name: row.name,
            image: row.image,
            sizeGB: Number(row.size_gb) || 0,
            fileInfo: row.file_info || '',
            category: row.category || ''
        }));
        setGames(mappedGames);
        const sRes = await pool.query('SELECT * FROM settings WHERE id = 1');
        if (sRes.rows.length) {
            setSettings({
                pricePerGame: Number(sRes.rows[0].price_per_game),
                adminPhone: sRes.rows[0].admin_phone
            });
        }
        setDbStatus(true);
    } catch(e) {
        console.error("Fetch data error", e);
        setDbStatus(false);
    }
  };
  
  const fetchPopularGames = async () => {
      try {
          const res = await pool.query('SELECT items FROM orders');
          const counts: {[key: string]: number} = {};
          
          res.rows.forEach((row: any) => {
              try {
                  const items = JSON.parse(row.items);
                  if (Array.isArray(items)) {
                      items.forEach((item: string) => {
                          counts[item] = (counts[item] || 0) + 1;
                      });
                  }
              } catch(e) {}
          });

          const sortedNames = Object.entries(counts)
                                   .sort(([,a], [,b]) => b - a)
                                   .slice(0, 8) 
                                   .map(([name]) => name);
          
          const gRes = await pool.query('SELECT * FROM games');
          const allGames = gRes.rows;
          
          const popular = sortedNames.map(name => {
              const game = allGames.find((g: any) => g.name === name);
              return game ? { name: game.name, image: game.image, count: counts[name] } : null;
          }).filter(Boolean) as any[];
          
          setMostPopular(popular);

      } catch(e) {
          console.error("Failed to fetch popular games", e);
      }
  };

  const fetchCategories = async () => {
      try {
        const res = await pool.query('SELECT * FROM categories ORDER BY id ASC');
        setCategories(res.rows as Category[]);
      } catch(e) { console.error(e); }
  };

  const addToCart = (game: Game) => {
    if (!cart.find(g => g.id === game.id)) {
      setCart([...cart, game]);
    }
  };

  const removeFromCart = (id: string) => {
    setCart(cart.filter(g => g.id !== id));
  };

  const calculateTotalTime = (items: Game[]) => {
    const totalGB = items.reduce((sum, g) => sum + (g.sizeGB || 0), 0);
    const minutes = Math.ceil(totalGB / 2.4);
    if (minutes < 60) return `${minutes} دقيقة`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours} ساعة و ${mins} دقيقة`;
  };

  const handleAdminLogin = () => {
    if (password === 'admin') {
      setIsAdmin(true);
    } else {
      alert('كلمة المرور غير صحيحة');
    }
  };

  const filteredGames = games.filter(g => {
      const matchesSearch = g.name.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || g.category === selectedCategory;
      return matchesSearch && matchesCategory;
  });

  return (
    <div className="min-h-screen pb-20 bg-slate-950 font-cairo">
      {/* Styles Injection for specific Tailwind overrides */}
      <style>{`
          .input-field-modern {
              width: 100%;
              background-color: rgba(15, 23, 42, 0.6);
              border: 1px solid rgba(255, 255, 255, 0.1);
              border-radius: 0.5rem;
              padding: 0.75rem 1rem;
              color: white;
              transition: all 0.2s;
          }
          .input-field-modern:focus {
              outline: none;
              border-color: #eab308;
              box-shadow: 0 0 0 2px rgba(234, 179, 8, 0.2);
          }
          .hide-scrollbar::-webkit-scrollbar {
            display: none;
          }
          .hide-scrollbar {
            -ms-overflow-style: none;
            scrollbar-width: none;
          }
      `}</style>

      {/* Header */}
      <header className="bg-gradient-to-r from-blue-900 to-slate-900 border-b border-blue-800/50 sticky top-0 z-50 shadow-2xl backdrop-blur-sm bg-opacity-90">
        <div className="container mx-auto px-4 h-20 flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setView('catalog')}>
             <div className="relative">
                 <div className="absolute inset-0 bg-yellow-500 blur-lg opacity-20 group-hover:opacity-40 transition rounded-full"></div>
                 <img src={LOGO_URL} alt="المصداقية" className="h-12 w-auto object-contain relative z-10 rounded-lg" />
             </div>
             <div className="hidden md:block">
                 <h1 className="text-xl font-bold text-white leading-tight">المصداقية للإلكترونيات</h1>
                 <p className="text-xs text-blue-300">أفضل الألعاب بأفضل الأسعار</p>
             </div>
          </div>
          
          <div className="flex items-center gap-3">
            {view === 'catalog' && (
              <button onClick={() => setView('cart')} className="relative p-3 rounded-full hover:bg-white/10 transition group">
                <ShoppingCart className="w-6 h-6 text-blue-100 group-hover:text-yellow-400 transition" />
                {cart.length > 0 && (
                  <span className="absolute top-1 right-1 bg-yellow-500 text-slate-900 text-[10px] font-bold w-5 h-5 flex items-center justify-center rounded-full animate-bounce shadow-sm ring-2 ring-blue-900">
                    {cart.length}
                  </span>
                )}
              </button>
            )}
            <button 
                onClick={() => setView(view === 'admin' ? 'catalog' : 'admin')} 
                className={`p-3 rounded-full transition ${view === 'admin' ? 'bg-yellow-500 text-slate-900 hover:bg-yellow-400' : 'hover:bg-white/10 text-blue-100'}`}
            >
              {view === 'admin' ? <LogOut className="w-6 h-6" /> : <Settings className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {view === 'admin' ? (
          !isAdmin ? (
            <div className="max-w-md mx-auto mt-20 bg-slate-800/80 backdrop-blur p-8 rounded-2xl border border-white/10 shadow-2xl animate-in zoom-in-95 duration-300">
              <div className="text-center mb-8">
                  <div className="w-20 h-20 bg-blue-900/50 rounded-full flex items-center justify-center mx-auto mb-4 ring-4 ring-blue-900/30">
                     <ShieldCheck className="w-10 h-10 text-yellow-500" />
                  </div>
                  <h2 className="text-2xl font-bold text-white">الدخول للإدارة</h2>
                  <p className="text-slate-400 text-sm mt-2">يرجى إدخال كلمة المرور للمتابعة</p>
                  {autoActionOrder && <p className="text-yellow-400 text-xs mt-2 font-bold bg-yellow-500/10 py-1 rounded">جاري تنفيذ إجراء سريع...</p>}
              </div>
              <input 
                type="password" 
                className="w-full bg-slate-900 border border-slate-600 rounded-xl py-4 px-6 mb-6 text-white focus:outline-none focus:border-yellow-500 text-center text-lg tracking-widest placeholder-slate-600 transition"
                placeholder="••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button onClick={handleAdminLogin} className="w-full bg-yellow-500 hover:bg-yellow-400 text-slate-900 font-bold py-4 rounded-xl transition shadow-lg shadow-yellow-500/20 active:scale-95 text-lg">
                دخول
              </button>
            </div>
          ) : (
            <>
                 <div className="flex justify-end mb-6 animate-in fade-in">
                     <button onClick={() => setIsPrinting(true)} className="bg-slate-800 hover:bg-slate-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 border border-white/5 shadow-lg transition">
                         <Printer className="w-4 h-4 text-blue-400" /> طباعة الكتالوج
                     </button>
                 </div>
                 <AdminPanel 
                    games={games} 
                    settings={settings} 
                    refreshData={fetchData} 
                    categories={categories} 
                    refreshCategories={fetchCategories}
                    autoActionOrder={autoActionOrder}
                    dbStatus={dbStatus}
                 />
            </>
          )
        ) : view === 'cart' ? (
          <CartView 
            cart={cart} 
            removeFromCart={removeFromCart} 
            settings={settings} 
            calculateTotalTime={calculateTotalTime} 
            setCart={setCart}
            setView={setView}
          />
        ) : (
          <div className="animate-in fade-in duration-500">
            {/* Most Popular Section */}
            {mostPopular.length > 0 && (
                <div className="mb-12">
                    <h2 className="text-2xl font-bold text-white mb-6 flex items-center gap-2">
                        <span className="bg-yellow-500 p-1.5 rounded-lg text-slate-900"><Flame className="w-5 h-5" /></span>
                        الأكثر طلباً
                    </h2>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
                        {mostPopular.map((game, idx) => (
                            <div key={idx} className="relative group overflow-hidden rounded-2xl border-2 border-yellow-500/20 bg-slate-800 shadow-xl shadow-yellow-500/5 hover:shadow-yellow-500/20 transition-all hover:-translate-y-1 duration-300">
                                <div className="absolute top-3 right-3 z-10 bg-yellow-500 text-slate-900 text-xs font-bold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-md">
                                    <Trophy className="w-3 h-3 fill-slate-900" /> #{idx + 1}
                                </div>
                                <div className="aspect-[3/4] overflow-hidden">
                                    <img src={game.image} className="w-full h-full object-cover group-hover:scale-110 transition duration-700" />
                                </div>
                                <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-slate-950 via-slate-900/90 to-transparent p-4 pt-10">
                                    <p className="text-white font-bold truncate text-lg">{game.name}</p>
                                    <p className="text-yellow-400 text-xs font-bold mt-1 flex items-center gap-1">
                                        <Star className="w-3 h-3 fill-yellow-400" /> {game.count} طلبات
                                    </p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="sticky top-20 z-40 bg-slate-950/80 backdrop-blur-md py-4 mb-8 border-b border-white/5 -mx-4 px-4 md:rounded-2xl md:mx-0 md:top-4 md:border shadow-2xl">
               <div className="flex flex-col md:flex-row gap-4">
                   <div className="relative flex-1">
                       <Search className="absolute right-4 top-3.5 text-slate-500 w-5 h-5" />
                       <input 
                        className="w-full bg-slate-900 border border-slate-700 rounded-xl py-3 pr-12 pl-4 text-white focus:outline-none focus:border-yellow-500 transition placeholder-slate-600 shadow-inner"
                        placeholder="ابحث عن لعبة..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                       />
                   </div>
                   <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
                       <button 
                        onClick={() => setSelectedCategory('all')}
                        className={`px-6 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === 'all' ? 'bg-yellow-500 text-slate-900 shadow-lg shadow-yellow-500/20 scale-105' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
                       >
                           <LayoutGrid className="w-4 h-4 inline-block ml-2" />
                           الكل
                       </button>
                       {categories.map(cat => (
                           <button 
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.name)}
                            className={`px-6 py-3 rounded-xl text-sm font-bold whitespace-nowrap transition-all ${selectedCategory === cat.name ? 'bg-yellow-500 text-slate-900 shadow-lg shadow-yellow-500/20 scale-105' : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'}`}
                           >
                               {cat.name}
                           </button>
                       ))}
                   </div>
               </div>
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
              {filteredGames.map((game) => {
                const inCart = cart.find(g => g.id === game.id);
                return (
                  <div key={game.id} className="group bg-slate-800 rounded-2xl overflow-hidden border border-white/5 shadow-lg hover:shadow-2xl hover:shadow-blue-900/20 hover:border-blue-500/30 transition-all duration-300 hover:-translate-y-1 flex flex-col h-full relative">
                    <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-900 opacity-0 group-hover:opacity-40 transition pointer-events-none z-0"></div>
                    <div className="relative aspect-[3/4] overflow-hidden bg-slate-900">
                      <img src={game.image} alt={game.name} className="w-full h-full object-cover group-hover:scale-110 transition duration-700 ease-in-out" loading="lazy" />
                      
                      <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded border border-white/10 shadow-sm">
                        {game.sizeGB} GB
                      </div>
                      
                      {game.category && (
                          <div className="absolute top-2 right-2 bg-blue-600/90 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm border border-blue-400/30">
                              {game.category}
                          </div>
                      )}
                    </div>
                    
                    <div className="p-4 flex flex-col flex-1 relative z-10">
                      <h3 className="font-bold text-white mb-1 line-clamp-1 text-lg group-hover:text-blue-400 transition" title={game.name}>{game.name}</h3>
                      <p className="text-xs text-slate-500 mb-4 font-mono">{game.fileInfo}</p>
                      
                      <div className="mt-auto">
                          <button 
                            onClick={() => inCart ? removeFromCart(game.id) : addToCart(game)}
                            className={`w-full py-3 rounded-xl font-bold text-sm flex justify-center items-center gap-2 transition-all active:scale-95 ${inCart ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/20' : 'bg-gradient-to-r from-yellow-500 to-yellow-600 hover:from-yellow-400 hover:to-yellow-500 text-slate-900 shadow-lg shadow-yellow-900/20'}`}
                          >
                            {inCart ? (
                                <>
                                    <Trash2 className="w-4 h-4" /> إزالة
                                </>
                            ) : (
                                <>
                                    <Plus className="w-4 h-4" /> إضافة للسلة
                                </>
                            )}
                          </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {filteredGames.length === 0 && (
                 <div className="text-center py-20 text-slate-500">
                     <Gamepad2 className="w-16 h-16 mx-auto mb-4 opacity-20" />
                     <p className="text-xl">لم يتم العثور على ألعاب</p>
                     <button onClick={() => {setSearch(''); setSelectedCategory('all');}} className="mt-4 text-blue-400 hover:underline">عرض الكل</button>
                 </div>
            )}
          </div>
        )}
      </main>

      {/* Print Overlay */}
      {isPrinting && <PrintCatalog games={games} onClose={() => setIsPrinting(false)} />}
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
    const root = createRoot(container);
    root.render(<App />);
}
