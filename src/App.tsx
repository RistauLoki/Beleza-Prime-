import React, { useState, useEffect, createContext, useContext, useMemo } from 'react';
import { 
  Calendar, Users, Scissors, DollarSign, Package, Bell, Search, Plus, 
  ChevronLeft, ChevronRight, Clock, Phone, MessageCircle, Star, TrendingUp, 
  X, Check, Home, BarChart3, Menu, Camera, Link2, Send, Award, 
  ArrowUpRight, Download, Edit3, Smartphone, Wifi, Palette, Crown, Gem, Trash2,
  LogIn, LogOut, Settings, Droplet, Heart, Sparkles, Mail
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, 
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import PublicBookingFlow from './PublicBookingFlow';
import { 
  collection, onSnapshot, addDoc, deleteDoc, doc, query, orderBy, 
  getDocFromServer, updateDoc, getDoc, writeBatch, increment, setDoc, where
} from 'firebase/firestore';
import { 
  signInWithPopup, GoogleAuthProvider, onAuthStateChanged, signOut, User
} from 'firebase/auth';
import { db, auth } from './lib/firebase';

// --- Error Handling ---
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

// --- CONFIGURAÇÃO DE TEMAS ---
const themes = {
  prime: {
    name: 'Prime', subtitle: 'Marinho & Dourado', mode: 'light',
    bg: '#FAF7F0', card: '#FFFFFF', ink: '#0F1A2E', sidebar: '#0F1A2E', sidebarText: '#FAF7F0',
    accent: '#C9A55C', accentSoft: '#F0E2C2', powder: '#EDE7DC', sage: '#7B9080', muted: '#6B7280', gold: '#D4AF37',
    pieColors: ['#C9A55C', '#0F1A2E', '#7B9080', '#A8895E'], swatch: ['#FAF7F0', '#C9A55C', '#0F1A2E'],
  },
  noir: {
    name: 'Noir', subtitle: 'Preto & Ouro', mode: 'dark',
    bg: '#0A0908', card: '#161412', ink: '#F5EFE0', sidebar: '#000000', sidebarText: '#F5EFE0',
    accent: '#D4AF37', accentSoft: '#3D2F18', powder: '#1F1C18', sage: '#9CAB8C', muted: '#8A8276', gold: '#E8C580',
    pieColors: ['#D4AF37', '#E8C580', '#9CAB8C', '#A88E50'], swatch: ['#0A0908', '#D4AF37', '#F5EFE0'],
  },
  esmeralda: {
    name: 'Esmeralda', subtitle: 'Verde Joia', mode: 'light',
    bg: '#F4F8F5', card: '#FFFFFF', ink: '#0A2E1F', sidebar: '#0A2E1F', sidebarText: '#F4F8F5',
    accent: '#0F7A4A', accentSoft: '#C5E5D5', powder: '#DFEDE3', sage: '#5C9078', muted: '#5F6B65', gold: '#B8944A',
    pieColors: ['#0F7A4A', '#B8944A', '#5C9078', '#7AAC8A'], swatch: ['#F4F8F5', '#0F7A4A', '#0A2E1F'],
  }
};

// --- LOGO COMPONENT ---
const LogoIcon = ({ size = 40, showText = false, theme }: { size?: number, showText?: boolean, theme: any }) => {
  return (
    <div className="flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 512 512" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="512" height="512" rx="112" fill={theme.sidebar} />
        <rect x="40" y="40" width="432" height="432" rx="84" stroke={theme.accent} strokeWidth="2" opacity="0.4"/>
        <path d="M 220 240 L 256 200 L 292 240" stroke={theme.accent} strokeWidth="12" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="256" cy="180" r="10" fill={theme.accent} />
        <text x="256" y="340" textAnchor="middle" fontFamily="serif" fontSize="160" fontWeight="bold" fill={theme.accent}>BP</text>
      </svg>
      {showText && (
        <div className="flex flex-col">
          <span className="text-xl font-serif tracking-[0.2em] uppercase leading-none" style={{ color: theme.sidebarText }}>Beleza</span>
          <span className="text-[10px] tracking-[0.5em] uppercase opacity-60 leading-none mt-1" style={{ color: theme.accent }}>Prime</span>
        </div>
      )}
    </div>
  );
};

// --- CONTEXTO ---
const AppContext = createContext<any>(null);
const useApp = () => useContext(AppContext);

export default function App() {
  const [themeKey, setThemeKey] = useState<keyof typeof themes>(() => (localStorage.getItem('bp_theme') as any) || 'noir');
  const [currentSalonId, setCurrentSalonId] = useState<string>(() => localStorage.getItem('bp_salonId') || '');
  
  // Public booking flow handler
  const urlParams = new URLSearchParams(window.location.search);
  const publicBookingSalonId = urlParams.get('booking');

  const [view, setView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [modal, setModal] = useState<any>({ open: false, type: null, data: null });
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [showAptSuccess, setShowAptSuccess] = useState<any>(null);
  
  // Data State
  const [clients, setClients] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [salons, setSalons] = useState<any[]>([]);
  const [inventory, setInventory] = useState<any[]>([]);
  const [professionals, setProfessionals] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [combos, setCombos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const theme = themes[themeKey] || themes.prime;

  // Effects
  useEffect(() => {
    localStorage.setItem('bp_theme', themeKey);
    localStorage.setItem('bp_salonId', currentSalonId);
  }, [themeKey, currentSalonId]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (u) {
        // Test connection
        const testConn = async () => {
          try {
            await getDocFromServer(doc(db, 'test', 'connection'));
          } catch (e) {
            console.error("Firebase connection check failed", e);
          }
        };
        testConn();
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !currentSalonId) {
      setClients([]);
      setAppointments([]);
      setInventory([]);
      setProfessionals([]);
      setServices([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    // Fetching data with role-based filtering
    let qClients, qApts, qStock;

    if (userProfile?.role === 'client') {
      qClients = query(collection(db, "clients"), where("email", "==", user?.email)); // Simplified: client sees their own data if their email matches
      qApts = query(collection(db, "appointments"), where("salonId", "==", currentSalonId), where("clientEmail", "==", user?.email), orderBy("time"));
      qStock = query(collection(db, "inventory"), where("salonId", "==", currentSalonId), where("id", "==", "none")); // Clients don't see stock
    } else {
      qClients = query(collection(db, "clients"), where("salonId", "==", currentSalonId), orderBy("name"));
      qApts = query(collection(db, "appointments"), where("salonId", "==", currentSalonId), orderBy("time"));
      qStock = query(collection(db, "inventory"), where("salonId", "==", currentSalonId));
    }

    
    const unsubClients = onSnapshot(qClients, (snap) => {
      setClients(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'clients'));

    const unsubApts = onSnapshot(qApts, (snap) => {
      setAppointments(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'appointments'));

    const unsubStock = onSnapshot(qStock, (snap) => {
      setInventory(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'inventory'));

    const unsubProfessionals = onSnapshot(query(collection(db, "professionals"), where("salonId", "==", currentSalonId)), (snap) => {
      setProfessionals(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubServices = onSnapshot(query(collection(db, "services"), where("salonId", "==", currentSalonId)), (snap) => {
      setServices(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubCombos = onSnapshot(query(collection(db, "combos"), where("salonId", "==", currentSalonId)), (snap) => {
      setCombos(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    });

    const unsubSalons = onSnapshot(collection(db, "salons"), (snap) => {
      setSalons(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubClients();
      unsubApts();
      unsubStock();
      unsubProfessionals();
      unsubServices();
      unsubCombos();
      unsubSalons();
    };
  }, [user, currentSalonId, userProfile?.role]);

  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      return;
    }
    const currentSalon = salons.find((s: any) => s.id === currentSalonId);
    const profile = professionals.find((p: any) => p.email === user.email);
    
    if (salons.length === 0) {
      // Bootstrapping: if no salons exist, let the first logged-in user create one as admin
      setUserProfile({ role: 'admin' });
    } else if (profile) {
      setUserProfile({ id: profile.id, ...profile });
    } else if (currentSalon && currentSalon.ownerEmail === user.email) {
      setUserProfile({ role: 'admin' });
    } else {
      setUserProfile({ role: 'client' });
    }
  }, [user, salons, professionals, currentSalonId]);

  const stats = useMemo(() => {
    const revenue = appointments.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    return { revenue, clients: clients.length, apts: appointments.length };
  }, [appointments, clients]);

  const value = {
    theme, themeKey, setThemeKey, currentSalonId, setCurrentSalonId, view, setView, sidebarOpen, setSidebarOpen,
    themeOpen, setThemeOpen, modal, setModal, clients, appointments, inventory, stats, user, userProfile, professionals, services, combos, loading
  };

  if (publicBookingSalonId) {
    return <PublicBookingFlow salonId={publicBookingSalonId} />;
  }

  return (
    <AppContext.Provider value={value}>
      <div className="flex h-screen w-full overflow-hidden transition-colors duration-500" 
           style={{ backgroundColor: theme.bg, color: theme.ink, fontFamily: "'DM Sans', sans-serif" }}>
        
        {user ? (
          userProfile?.role && userProfile?.role !== 'client' ? (
            <>
              <Sidebar />
              <div className="flex-1 flex flex-col min-w-0 relative h-full overflow-hidden">
                <Topbar />
                <main className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-8 scroll-smooth lg:pb-8 pb-24">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={view}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.3 }}
                      className="max-w-7xl mx-auto h-full"
                    >
                      {view === 'dashboard' && <DashboardView />}
                      {view === 'agenda' && <AgendaView />}
                      {view === 'clientes' && <ClientesView />}
                      {view === 'estoque' && <EstoqueView />}
                      {view === 'financeiro' && <FinanceiroView />}
                      {view === 'profissionais' && <ProfessionalsView />}
                      {view === 'servicos' && <ServicesView />}
                      {view === 'pacotes' && <PacotesView />}
                    </motion.div>
                  </AnimatePresence>
                </main>

                {/* Mobile Quick Action Button */}
                <button 
                  onClick={() => setModal({ open: true, type: 'appointment' as any })}
                  className="lg:hidden fixed bottom-24 right-6 w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-black z-40 hover:scale-105 transition-transform"
                  style={{ background: `linear-gradient(135deg, ${theme.gold} 0%, ${theme.accent} 100%)` }}
                >
                  <Plus size={28} />
                </button>

                {/* Bottom Navigation for Mobile */}
                <div className="lg:hidden fixed bottom-0 left-0 right-0 h-20 bg-black/95 backdrop-blur-xl border-t border-white/5 px-2 pb-safe pt-2 flex justify-around items-center z-50 overflow-x-auto no-scrollbar">
                  {[
                    { id: 'dashboard', icon: Home, label: 'Painel' },
                    { id: 'agenda', icon: Calendar, label: 'Agenda' },
                    { id: 'clientes', icon: Users, label: 'Clientes' },
                    { id: 'servicos', icon: Scissors, label: 'Serviços' },
                    { id: 'estoque', icon: Package, label: 'Estoque' },
                    { id: 'financeiro', icon: DollarSign, label: 'Caixa' },
                    { id: 'profissionais', icon: Award, label: 'Equipe' },
                    { id: 'config', icon: Settings, label: 'Config' }
                  ].map(item => (
                    <button
                      key={item.id}
                      onClick={() => setView(item.id)}
                      className={`flex flex-col items-center justify-center min-w-[60px] p-2 rounded-xl transition-all ${view === item.id ? 'text-[#D4AF37]' : 'text-gray-500 hover:text-gray-300'}`}
                    >
                      <item.icon size={20} className="mb-1" strokeWidth={view === item.id ? 2.5 : 1.5} />
                      <span className="text-[9px] uppercase tracking-wider font-bold">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-6 bg-white w-full h-full"> 
               <ClientPortalView />
            </div>
          )
        ) : (
          <LandingPageView />
        )}

        <ThemePicker />
        <GlobalModal />
      </div>
    </AppContext.Provider>
  );
}

function LandingPageView() {
  const { theme, services } = useApp();
  
  return (
    <div className="relative min-h-screen w-full bg-[#0A0908] text-white font-sans overflow-x-hidden overflow-y-auto no-scrollbar">
      {/* Background with Dark Overlay */}
      <div className="absolute inset-0 pointer-events-none z-0">
        <img 
          src="https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80" 
          alt="Salão Premium" 
          className="w-full h-[60vh] object-cover opacity-20 mix-blend-luminosity" 
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0908]/50 via-[#0A0908]/90 to-[#0A0908]" />
      </div>

      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-[#D4AF37]/10 blur-[120px] rounded-full pointer-events-none z-0" />
      <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-[#D4AF37]/5 blur-[150px] rounded-full pointer-events-none z-0" />

      {/* Header */}
      <header className="relative z-20 px-6 py-6 max-w-7xl mx-auto flex justify-between items-center">
        <div className="flex items-center gap-3">
           <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E8C580] to-[#D4AF37] flex items-center justify-center text-black">
              <Crown size={20} />
           </div>
           <span className="font-serif text-xl tracking-widest text-white">BelezaPrime <span className="text-[#D4AF37] text-xs align-top inline-block mt-1 hidden sm:inline">SaaS</span></span>
        </div>
        <button 
          onClick={() => signInWithPopup(auth, new GoogleAuthProvider())}
          className="px-6 py-2.5 rounded-full text-sm font-bold text-black bg-gradient-to-r from-[#E8C580] to-[#D4AF37] hover:scale-105 transition-transform"
        >
          Entrar no Sistema
        </button>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 pt-20 pb-32 flex flex-col items-center text-center">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#D4AF37] text-xs font-bold uppercase tracking-widest mb-8">
            <Star size={12} fill="currentColor" /> Plataforma Premium
          </div>
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-serif text-white mb-6 leading-[1.1] tracking-tight">
            Gestão inteligente<br /> para o universo <span className="text-[#D4AF37] italic">da beleza.</span>
          </h1>
          <p className="text-lg md:text-xl text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed font-medium">
            Tudo o que você precisa para gerenciar sua agenda, equipe e financeiro em um só lugar. Feito para salões, barbearias e profissionais independentes.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
            <button 
              onClick={() => signInWithPopup(auth, new GoogleAuthProvider())}
              className="w-full sm:w-auto px-10 py-5 rounded-full text-black font-bold tracking-wide transition-all hover:scale-105 flex items-center justify-center gap-3 shadow-[0_0_30px_-5px_rgba(212,175,55,0.4)]"
              style={{ background: 'linear-gradient(135deg, #E8C580 0%, #D4AF37 100%)' }}
            >
              Começar Gratuitamente <ChevronRight size={18} />
            </button>
          </div>
        </motion.div>
      </section>

      {/* Segments (Cards como AgendaBisness) */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-24 border-t border-white/5">
        <div className="text-center mb-16">
          <div className="text-[#D4AF37] text-[10px] font-bold tracking-[0.2em] uppercase mb-4">PARA QUEM É</div>
          <h2 className="text-3xl md:text-5xl font-serif text-gray-200 mb-6 font-medium">Feita para o universo da beleza</h2>
          <p className="text-gray-400 text-sm md:text-base max-w-xl mx-auto">Profissionalize o atendimento em qualquer especialidade do bem-estar.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
           <SegmentCard 
             icon={Scissors} title="Salões de Beleza" 
             desc="Cabelo, coloração, hidratação, escova e penteado."
             imgUrl="https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
           <SegmentCard 
             icon={Crown} title="Barbearias Premium" 
             desc="Cortes, barba, navalha e ritual masculino completo."
             imgUrl="https://images.unsplash.com/photo-1503736334956-4c8f8e92946d?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
           <SegmentCard 
             icon={Palette} title="Nail Design" 
             desc="Manicure, pedicure, alongamento, fibra e gel."
             imgUrl="https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
           <SegmentCard 
             icon={Star} title="Sobrancelhas & Cílios" 
             desc="Design, henna, brow lamination, extensão de cílios."
             imgUrl="https://images.unsplash.com/photo-1512496263539-715783307b22?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
           <SegmentCard 
             icon={Droplet} title="Depilação & Laser" 
             desc="Cera, laser, fotodepilação – agenda por cabine."
             imgUrl="https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
           <SegmentCard 
             icon={Heart} title="Massoterapia & Bem-estar" 
             desc="Massagem, drenagem, SPA, terapias relaxantes."
             imgUrl="https://images.unsplash.com/photo-1544161515-4ab6ce6db874?auto=format&fit=crop&q=80&sat=-100&blend=000000&blend-alpha=40&blend-mode=multiply"
           />
        </div>
      </section>

      {/* Depoimentos */}
      <section className="relative z-10 max-w-7xl mx-auto px-6 py-24 border-t border-white/5">
        <div className="text-center mb-16">
          <div className="text-[#D4AF37] text-[10px] font-bold tracking-[0.2em] uppercase mb-4">DEPOIMENTOS</div>
          <h2 className="text-3xl md:text-4xl font-serif text-gray-200 mb-4">O que dizem os nossos parceiros</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="bg-[#161412] border border-white/5 p-8 rounded-[2rem]">
              <div className="flex gap-1 text-[#D4AF37] mb-6">
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
              </div>
              <p className="text-gray-300 italic mb-8">"O sistema mudou a gestão do meu salão, comissões fecham perfeitamente no fim do dia."</p>
              <div className="flex items-center gap-4">
                 <img src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80" alt="Avatar" className="w-12 h-12 rounded-full object-cover grayscale" />
                 <div>
                    <h4 className="text-white font-bold text-sm">Mariana Silva</h4>
                    <p className="text-gray-500 text-xs text-[#D4AF37]">Studio Hair & Make</p>
                 </div>
              </div>
           </div>

           <div className="bg-[#161412] border border-white/5 p-8 rounded-[2rem]">
              <div className="flex gap-1 text-[#D4AF37] mb-6">
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
              </div>
              <p className="text-gray-300 italic mb-8">"Melhor investimento. Os clientes adoram agendar pelo link, e meu tempo otimizou 100%."</p>
              <div className="flex items-center gap-4">
                 <img src="https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&q=80" alt="Avatar" className="w-12 h-12 rounded-full object-cover grayscale" />
                 <div>
                    <h4 className="text-white font-bold text-sm">Carlos Mendes</h4>
                    <p className="text-gray-500 text-xs text-[#D4AF37]">Barbearia Vintage</p>
                 </div>
              </div>
           </div>

           <div className="bg-[#161412] border border-white/5 p-8 rounded-[2rem]">
              <div className="flex gap-1 text-[#D4AF37] mb-6">
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
                 <Star size={16} fill="currentColor" />
              </div>
              <p className="text-gray-300 italic mb-8">"Meus agendamentos de design de unhas dobraram com os lembretes automáticos por WhatsApp."</p>
              <div className="flex items-center gap-4">
                 <img src="https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80" alt="Avatar" className="w-12 h-12 rounded-full object-cover grayscale" />
                 <div>
                    <h4 className="text-white font-bold text-sm">Juliana Castro</h4>
                    <p className="text-gray-500 text-xs text-[#D4AF37]">Nail Designer Pro</p>
                 </div>
              </div>
           </div>
        </div>
      </section>

      {/* Portais de Acesso */}
      <section className="relative z-10 max-w-5xl mx-auto px-6 pb-24">
        <div className="text-center mb-16">
          <div className="text-[#D4AF37] text-[10px] font-bold tracking-[0.2em] uppercase mb-4">PORTAIS DE ACESSO</div>
          <h2 className="text-3xl md:text-4xl font-serif text-gray-200 mb-4">Como você quer entrar?</h2>
          <p className="text-gray-400 text-sm md:text-base">Cada perfil tem seu próprio portal, com as ferramentas certas para o seu dia a dia.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="bg-[#161412] border border-white/5 rounded-2xl p-6 hover:border-[#D4AF37]/30 transition-all cursor-pointer flex gap-4 items-center group">
              <div className="w-12 h-12 rounded-full border border-white/10 bg-black flex items-center justify-center text-gray-400 group-hover:text-[#D4AF37] group-hover:border-[#D4AF37]/50 transition-colors">
                <BarChart3 size={18} />
              </div>
              <div>
                 <h4 className="text-[10px] tracking-[0.1em] text-[#D4AF37] font-bold uppercase mb-1">PAINEL DO GESTOR</h4>
                 <p className="text-gray-400 text-xs">Acesso administrativo completo.</p>
              </div>
           </div>

           <div className="bg-[#161412] border border-white/5 rounded-2xl p-6 hover:border-[#D4AF37]/30 transition-all cursor-pointer flex gap-4 items-center group">
              <div className="w-12 h-12 rounded-full border border-white/10 bg-black flex items-center justify-center text-gray-400 group-hover:text-[#D4AF37] group-hover:border-[#D4AF37]/50 transition-colors">
                <Crown size={18} />
              </div>
              <div>
                 <h4 className="text-[10px] tracking-[0.1em] text-[#D4AF37] font-bold uppercase mb-1">MINHA AGENDA E CLIENTES</h4>
                 <p className="text-gray-400 text-xs">Para os profissionais do salão.</p>
              </div>
           </div>

           <div className="bg-[#161412] border border-white/5 rounded-2xl p-6 hover:border-[#D4AF37]/30 transition-all cursor-pointer flex gap-4 items-center group">
              <div className="w-12 h-12 rounded-full border border-white/10 bg-black flex items-center justify-center text-gray-400 group-hover:text-[#D4AF37] group-hover:border-[#D4AF37]/50 transition-colors">
                <Check size={18} />
              </div>
              <div>
                 <h4 className="text-[10px] tracking-[0.1em] text-[#D4AF37] font-bold uppercase mb-1">AGENDAMENTO ONLINE</h4>
                 <p className="text-gray-400 text-xs">Visão que seu cliente terá.</p>
              </div>
           </div>
        </div>
      </section>

      {/* CTA Final */}
      <section className="relative z-10 py-24 px-6 border-t border-[#D4AF37]/10 bg-gradient-to-b from-[#0A0908] to-[#161412]">
         <div className="max-w-4xl mx-auto backdrop-blur-md bg-white/5 border border-white/10 rounded-[3rem] p-12 text-center relative overflow-hidden">
             <div className="absolute top-0 right-0 w-64 h-64 bg-[#D4AF37]/20 rounded-full blur-[100px]" />
             
             <h2 className="text-4xl font-serif mb-6 relative z-10">Pronto para transformar seu negócio?</h2>
             <p className="text-gray-300 mb-10 relative z-10">Junte-se aos melhores profissionais da beleza.</p>
             
             <button 
                onClick={() => signInWithPopup(auth, new GoogleAuthProvider())}
                className="px-12 py-5 rounded-full text-white border border-[#D4AF37] hover:bg-[#D4AF37]/10 transition-all font-bold tracking-widest uppercase text-sm relative z-10"
             >
                Criar Conta Agora
             </button>
         </div>
      </section>

      <footer className="py-8 text-center text-gray-600 text-sm border-t border-white/5 relative z-10">
         BelezaPrime SaaS © 2026. Feito para o universo da beleza.
      </footer>
    </div>
  );
}

function SegmentCard({ icon: Icon, title, desc, imgUrl }: any) {
  return (
    <div className="bg-[#161412]/50 border border-white/5 rounded-[1.5rem] p-3 hover:border-[#D4AF37]/30 transition-all group cursor-pointer flex flex-col items-center">
      <div className="relative w-full h-48 rounded-[1rem] overflow-hidden mb-5">
        <img src={imgUrl} alt={title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        <div className="absolute top-3 left-3 w-8 h-8 rounded-lg bg-black/60 backdrop-blur-md flex items-center justify-center border border-white/10">
          <Icon className="text-[#D4AF37]" size={14} />
        </div>
      </div>
      <div className="px-2 pb-4 text-center">
        <h3 className="text-lg font-serif text-gray-200 mb-2 group-hover:text-[#D4AF37] transition-colors">{title}</h3>
        <p className="text-[#888] text-xs leading-relaxed">{desc}</p>
      </div>
    </div>
  );
}

// --- SUBCOMPONENTES ---
function SalonSelector() {
  const { salons, currentSalonId, setCurrentSalonId, setModal, theme } = useApp();
  const currentSalon = salons.find((s: any) => s.id === currentSalonId);

  return (
    <div className="relative group">
      <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/50 hover:bg-white transition-all border border-transparent hover:border-gray-200">
        <span className="font-bold text-sm truncate max-w-[150px]">
          {currentSalon ? currentSalon.name : 'Selecionar Salão'}
        </span>
      </button>
      <div className="absolute top-full left-0 mt-2 w-64 bg-white rounded-2xl shadow-xl p-2 border border-gray-100 opacity-0 group-hover:opacity-100 pointer-events-none group-hover:pointer-events-auto transition-all z-50">
        {salons.map((s: any) => (
          <button 
            key={s.id} 
            onClick={() => setCurrentSalonId(s.id)}
            className={`w-full text-left px-4 py-3 rounded-xl text-sm font-bold transition-colors ${currentSalonId === s.id ? 'bg-accent/10 text-accent' : 'hover:bg-gray-50'}`}
          >
            {s.name}
          </button>
        ))}
        <button 
          onClick={() => setModal({ open: true, type: 'salon' })}
          className="w-full text-left px-4 py-3 rounded-xl text-sm font-bold text-gray-500 hover:bg-gray-50 flex items-center gap-2 mt-2"
        >
          <Plus size={16} /> Novo Salão
        </button>
      </div>
    </div>
  );
}

function Sidebar() {
  const { theme, view, setView, sidebarOpen, setSidebarOpen, userProfile } = useApp();
  const isAdmin = userProfile?.role === 'admin';
  const isProfessional = userProfile?.role === 'professional';
  const isClient = userProfile?.role === 'client';

  const menu = [
    { id: 'dashboard', icon: Home, label: 'Início' },
    { id: 'agenda', icon: Calendar, label: 'Agenda' },
    ...(!isClient ? [{ id: 'clientes', icon: Users, label: 'Clientes' }] : []),
    ...(!isClient ? [{ id: 'financeiro', icon: BarChart3, label: 'Financeiro' }] : []),
    ...(!isClient ? [{ id: 'estoque', icon: Package, label: 'Estoque' }] : []),
    ...(isAdmin ? [
      { id: 'profissionais', icon: Award, label: 'Profissionais' },
      { id: 'servicos', icon: Scissors, label: 'Serviços' },
      { id: 'pacotes', icon: Gem, label: 'Pacotes' }
    ] : [])
  ];

  return (
    <>
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)} 
            className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm" 
          />
        )}
      </AnimatePresence>
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-72 transform transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
             style={{ backgroundColor: theme.sidebar, color: theme.sidebarText }}>
        <div className="p-8 flex flex-col h-full">
          <div className="mb-12">
            <LogoIcon size={48} showText theme={theme} />
          </div>
          
          <nav className="flex-1 space-y-2">
            {menu.map(item => (
              <button key={item.id} 
                      onClick={() => { setView(item.id); setSidebarOpen(false); }}
                      className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl transition-all duration-300 ${view === item.id ? 'bg-white/10 text-white shadow-inner' : 'text-white/40 hover:text-white hover:bg-white/5'}`}>
                <item.icon size={20} style={view === item.id ? { color: theme.accent } : {}} />
                <span className="font-medium tracking-wide">{item.label}</span>
              </button>
            ))}
          </nav>
          
          <button 
            onClick={() => signOut(auth)}
            className="mt-auto flex items-center gap-4 px-4 py-3.5 rounded-2xl text-white/40 hover:text-red-400 transition-colors"
          >
            <LogOut size={20} />
            <span className="font-medium">Sair</span>
          </button>
        </div>
      </aside>
    </>
  );
}

function Topbar() {
  const { theme, setSidebarOpen, setThemeOpen, view, user, userProfile } = useApp();
  return (
    <header className="h-20 border-b flex items-center justify-between px-6 md:px-10 bg-white/50 backdrop-blur-md sticky top-0 z-30" style={{ borderColor: theme.powder }}>
      <div className="flex items-center gap-4">
        <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 hover:bg-gray-100 rounded-full transition-colors"><Menu size={24} /></button>
        <SalonSelector />
        <h1 className="text-2xl font-serif capitalize tracking-tight hidden md:block">{view}</h1>
      </div>
      <div className="flex items-center gap-4 md:gap-6">
        <button 
          onClick={() => setThemeOpen(true)} 
          className="p-3 rounded-full hover:scale-110 transition-transform shadow-lg" 
          style={{ background: theme.accent, color: 'white' }}
        >
          <Palette size={20} />
        </button>
        <div className="flex items-center gap-3">
          <div className="text-right hidden md:block">
            <div className="text-sm font-bold leading-none">{user?.displayName}</div>
            <div className="text-[10px] uppercase tracking-widest opacity-50 mt-1">{userProfile?.role === 'admin' ? 'Administrador' : 'Profissional'}</div>
          </div>
          <div className="w-11 h-11 rounded-full bg-gray-200 overflow-hidden border-2 p-0.5" style={{ borderColor: theme.accent }}>
            <img src={user?.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.uid}`} alt="User" className="rounded-full" />
          </div>
        </div>
      </div>
    </header>
  );
}

function DashboardView() {
  const { theme, stats, appointments } = useApp();
  return (
    <div className="space-y-8">
      {/* Welcome Card */}
      <div className="relative overflow-hidden rounded-[2.5rem] p-8 md:p-12 text-white shadow-2xl" style={{ backgroundColor: theme.sidebar }}>
        <div className="relative z-10">
          <h2 className="text-3xl md:text-5xl font-serif mb-4 leading-tight">
            Olá, <span style={{ color: theme.accent }}>Beleza Prime</span>. <br />
            Seu salão tem <span className="font-sans font-bold">R$ {stats.revenue}</span> previstos.
          </h2>
          <p className="text-white/60 mb-8 max-w-md">Continue cuidando da beleza dos seus clientes com excelência e organização.</p>
          <div className="flex flex-wrap gap-4">
            <button className="px-6 py-3 rounded-full bg-white text-black font-bold flex items-center gap-2 hover:scale-105 transition-transform"><Plus size={18} /> Novo Agendamento</button>
            <a href={`/?booking=${currentSalonId}`} target="_blank" className="px-6 py-3 rounded-full border border-white/20 hover:bg-white/10 transition-colors flex items-center gap-2">Ver Link Público <ArrowUpRight size={16} /></a>
          </div>
        </div>
        <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-l from-white/5 to-transparent pointer-events-none" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Receita Estimada" value={`R$ ${stats.revenue}`} icon={DollarSign} color={theme.accent} theme={theme} />
        <StatCard label="Agendamentos" value={stats.apts} icon={Calendar} color={theme.sage} theme={theme} />
        <StatCard label="Clientes Ativos" value={stats.clients} icon={Users} color={theme.gold} theme={theme} />
      </div>

      <div className="bg-white p-8 rounded-[2.5rem] border shadow-xl" style={{ borderColor: theme.powder }}>
        <h3 className="text-xl font-serif mb-8 border-b pb-4" style={{ borderColor: theme.powder }}>Atendimentos de Hoje</h3>
        <div className="space-y-4">
          {appointments.length > 0 ? (appointments as any[]).map((apt: any) => (
            <div key={apt.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-5 rounded-3xl bg-gray-50/50 hover:bg-gray-100/50 border border-transparent hover:border-[#C9A55C]/30 transition-all gap-4">
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center font-bold text-2xl shadow-sm" style={{ backgroundColor: theme.bg, color: theme.accent }}>{apt.client[0]}</div>
                <div>
                  <div className="font-bold text-lg text-gray-900">{apt.client}</div>
                  <div className="text-sm text-gray-500 font-medium">{apt.service} • {apt.time}</div>
                </div>
              </div>
              <div className="flex justify-between sm:block text-right">
                <div className="text-2xl font-serif font-bold" style={{ color: theme.ink }}>R$ {apt.price}</div>
                <div className="text-[10px] uppercase tracking-widest text-green-600 font-bold">Confirmado</div>
              </div>
            </div>
          )) : (
            <div className="py-20 text-center">
              <Calendar className="mx-auto text-gray-200 mb-4" size={48} />
              <p className="text-gray-400 font-serif italic">Nenhum agendamento registrado hoje.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AgendaView() {
  const { theme, appointments, setModal, professionals, inventory } = useApp();
  const [selectedProfessional, setSelectedProfessional] = useState('all');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const filteredApts = appointments.filter((a: any) => 
    (selectedProfessional === 'all' || a.professionalId === selectedProfessional) &&
    (a.date === selectedDate)
  );

  const handleFinish = async (apt: any) => {
    try {
      const batch = writeBatch(db);
      
      // Update appointment status
      batch.update(doc(db, "appointments", apt.id), { status: 'finished' });

      // Automatic stock reduction
      // If the appointment has products linked or we use the defaults from the service
      if (apt.productsUsed?.length > 0) {
        apt.productsUsed.forEach((p: any) => {
          batch.update(doc(db, "inventory", p.productId), {
            stock: increment(-p.quantity)
          });
        });
      }

      await batch.commit();
    } catch (e) {
      handleFirestoreError(e, OperationType.UPDATE, 'appointments-finish');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-serif">Controle de Agenda</h2>
          <p className="text-gray-500">Visualize e gerencie todos os horários do dia.</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setSelectedDate(d => new Date(new Date(d).getTime() - 86400000).toISOString().split('T')[0])} className="p-2 border rounded-full hover:bg-gray-100"><ChevronLeft size={20}/></button>
          <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="p-2 border rounded-xl" />
          <button onClick={() => setSelectedDate(d => new Date(new Date(d).getTime() + 86400000).toISOString().split('T')[0])} className="p-2 border rounded-full hover:bg-gray-100"><ChevronRight size={20}/></button>
        </div>
        <button 
          onClick={() => setModal({ open: true, type: 'appointment' })}
          className="px-8 py-4 rounded-full text-white font-bold flex items-center gap-3 shadow-xl shadow-accent/20 hover:scale-105 transition-transform" 
          style={{ backgroundColor: theme.accent }}
        >
          <Plus size={20} /> Novo Agendamento
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 p-1 bg-white rounded-2xl border overflow-x-auto no-scrollbar max-w-full">
        <button 
          onClick={() => setSelectedProfessional('all')}
          className={`px-6 py-2.5 rounded-xl transition-all whitespace-nowrap text-sm font-bold ${selectedProfessional === 'all' ? 'bg-accent text-white shadow-lg' : 'text-gray-400 hover:bg-gray-50'}`}
          style={selectedProfessional === 'all' ? { backgroundColor: theme.accent } : {}}
        >
          Todos
        </button>
        {professionals.map((p: any) => (
          <button 
            key={p.id}
            onClick={() => setSelectedProfessional(p.id)}
            className={`px-6 py-2.5 rounded-xl transition-all whitespace-nowrap text-sm font-bold ${selectedProfessional === p.id ? 'bg-accent text-white shadow-lg' : 'text-gray-400 hover:bg-gray-50'}`}
            style={selectedProfessional === p.id ? { backgroundColor: theme.accent } : {}}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div className="grid gap-4">
        {(filteredApts as any[]).map((apt: any) => (
          <motion.div 
            layout
            key={apt.id} 
            className="group bg-white p-6 rounded-[2rem] flex flex-col md:flex-row items-center gap-6 shadow-sm border border-gray-100 hover:shadow-xl transition-all"
          >
            <div className="text-center min-w-[100px] flex md:flex-col items-center justify-center gap-1">
              <span className="text-3xl font-serif leading-none">{apt.time}</span>
              <span className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Horário</span>
            </div>
            <div className="hidden md:block h-12 w-px bg-gray-100" />
            <div className="flex-1 w-full text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start gap-2">
                <h4 className="font-bold text-xl">{apt.client}</h4>
                {apt.status === 'finished' && <span className="bg-green-100 text-green-600 text-[10px] uppercase font-bold px-2 py-0.5 rounded-full">Finalizado</span>}
              </div>
              <p className="text-sm text-gray-500 font-medium flex items-center justify-center md:justify-start gap-2 mt-1">
                <Scissors size={14} style={{ color: theme.accent }} /> 
                {apt.service} <span className="opacity-30">•</span> <span style={{ color: theme.accent }}>{apt.professional || 'Profissional'}</span>
              </p>
              {apt.photoURL && (
                <div className="mt-3 w-16 h-16 rounded-xl overflow-hidden border">
                   <img src={apt.photoURL} alt="Resultado" className="w-full h-full object-cover" />
                </div>
              )}
            </div>
            <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-none pt-4 md:pt-0">
               <div className="text-2xl font-serif font-bold">R$ {apt.price}</div>
               <div className="flex gap-2">
                 {apt.status !== 'finished' && (
                   <button 
                     onClick={() => handleFinish(apt)}
                     className="p-3 bg-green-50 text-green-600 hover:bg-green-600 hover:text-white rounded-full transition-colors"
                     title="Finalizar e baixar estoque"
                   >
                     <Check size={18} />
                   </button>
                 )}
                 <button 
                  onClick={() => setModal({ open: true, type: 'appointment', data: apt })}
                  className="p-3 bg-gray-50 hover:bg-accent hover:text-white rounded-full transition-colors text-gray-400"
                 >
                   <Edit3 size={18} />
                 </button>
                 <button 
                  onClick={async () => {
                    if (confirm("Deseja excluir este agendamento?")) {
                      try { await deleteDoc(doc(db, "appointments", apt.id)); } catch(e) { handleFirestoreError(e, OperationType.DELETE, 'appointments'); }
                    }
                  }}
                  className="p-3 bg-gray-50 hover:bg-red-500 hover:text-white rounded-full transition-colors text-gray-400"
                 >
                   <Trash2 size={18} />
                 </button>
               </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function ProfessionalsView() {
  const { professionals, theme, setModal } = useApp();
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-serif">Time de Profissionais</h2>
          <p className="text-gray-500">Gerencie sua equipe e permissões.</p>
        </div>
        <div className="flex gap-2">
          <button 
            onClick={() => setModal({ open: true, type: 'invite' as any })}
            className="px-6 py-3 rounded-full text-accent font-bold flex items-center gap-2 border border-accent hover:bg-accent/5 transition-all" 
          >
            <Mail size={20} /> Convidar
          </button>
          <button 
            onClick={() => setModal({ open: true, type: 'professional' })}
            className="px-6 py-3 rounded-full text-white font-bold flex items-center gap-2 hover:opacity-90 transition-opacity" 
            style={{ backgroundColor: theme.accent }}
          >
            <Plus size={20} /> Novo Profissional
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {professionals.map((p: any) => (
          <div key={p.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 dark:border-gray-800 hover:shadow-2xl hover:shadow-accent/10 transition-all relative overflow-hidden group">
            <div className="relative">
                <div className="w-24 h-24 rounded-2xl overflow-hidden mb-5 border-4 border-white shadow-lg mx-auto" style={{ borderColor: theme.accent }}>
                    <img src={p.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.name}`} alt={p.name} className="w-full h-full object-cover" />
                </div>
                <div className="text-center">
                    <div className="font-serif text-2xl font-bold">{p.name}</div>
                    <div className="text-sm text-accent font-bold uppercase tracking-widest mt-1" style={{color: theme.accent}}>{p.specialty || 'Especialista'}</div>
                </div>
            </div>
            
            <p className="text-gray-600 text-sm mt-4 text-center line-clamp-2 px-2 italic opacity-80">{p.bio || 'Profissional qualificado.'}</p>

            <div className="mt-6 pt-6 border-t border-gray-100 grid grid-cols-2 gap-4">
                <div className="text-center">
                     <span className="block text-[10px] text-gray-400 uppercase font-bold">Comissão</span>
                     <span className="block text-lg font-bold">{p.commission}%</span>
                </div>
                <div className="text-center">
                     <span className="block text-[10px] text-gray-400 uppercase font-bold">Cargo</span>
                     <span className="block text-xs font-bold mt-1.5 px-3 py-1 rounded-full bg-gray-100 inline-block">{p.role}</span>
                </div>
            </div>

            <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button 
                  onClick={() => setModal({ open: true, type: 'professional', data: p })}
                  className="p-2.5 bg-white/90 backdrop-blur rounded-full text-gray-600 hover:text-accent shadow-lg"
                >
                  <Edit3 size={16} />
                </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ServicesView() {
  const { services, theme, setModal } = useApp();
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-serif">Menu de Serviços</h2>
          <p className="text-gray-500">Defina tratamentos e produtos consumidos.</p>
        </div>
        <button 
          onClick={() => setModal({ open: true, type: 'service' })}
          className="px-6 py-3 rounded-full text-white font-bold flex items-center gap-2 hover:opacity-90 transition-opacity" 
          style={{ backgroundColor: theme.accent }}
        >
          <Plus size={20} /> Novo Serviço
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {services.map((s: any) => (
          <div key={s.id} className="bg-white p-8 rounded-[2rem] border border-gray-100 hover:shadow-xl transition-all group flex flex-col">
            <div className="flex justify-between items-start mb-6">
              <div className="p-4 rounded-full bg-accent/10">
                 <Scissors size={24} style={{ color: theme.accent }} />
              </div>
              <div className="text-right">
                <div className="text-2xl font-serif font-bold" style={{ color: theme.ink }}>R$ {s.price}</div>
                <div className="text-[10px] text-gray-400 uppercase font-bold tracking-widest">{s.duration || 60} min</div>
              </div>
            </div>
            
            <h4 className="font-bold text-lg mb-4 flex-1">{s.name}</h4>
            
            <div className="mt-4 pt-4 border-t border-gray-50 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button 
                onClick={() => setModal({ open: true, type: 'service', data: s })}
                className="flex-1 py-3 rounded-full bg-gray-50 text-gray-400 hover:bg-accent hover:text-white transition-colors text-xs font-bold"
              >
                Editar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PacotesView() {
  const { combos, services, theme, setModal } = useApp();
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-3xl font-serif">Pacotes & Combos</h2>
          <p className="text-gray-500">Agrupe serviços com preços especiais.</p>
        </div>
        <button 
          onClick={() => setModal({ open: true, type: 'combo' })}
          className="px-6 py-3 rounded-full text-white font-bold flex items-center gap-2 hover:opacity-90 transition-opacity whitespace-nowrap" 
          style={{ backgroundColor: theme.accent }}
        >
          <Plus size={20} /> Novo Pacote
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {combos.map((c: any) => {
           // Find related services models
           const cServices = c.serviceIds?.map((id: string) => services.find((s:any) => s.id === id)).filter(Boolean) || [];
           return (
             <div key={c.id} className="bg-white p-8 rounded-[2rem] border border-gray-100 hover:shadow-xl transition-all group flex flex-col relative overflow-hidden">
               <div className="absolute top-0 right-0 w-24 h-24 bg-accent/5 rounded-full blur-2xl pointer-events-none" />
               <div className="flex justify-between items-start mb-4">
                 <div className="px-3 py-1 rounded-full bg-accent/10 text-xs font-bold uppercase tracking-widest" style={{ color: theme.accent }}>
                    COMBO
                 </div>
                 <div className="text-right">
                   <div className="text-2xl font-serif font-bold" style={{ color: theme.ink }}>R$ {c.price}</div>
                 </div>
               </div>
               
               <h4 className="font-bold text-xl mb-2 flex-1">{c.name}</h4>
               
               <div className="mb-6">
                 <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider mb-2">Serviços Inclusos:</p>
                 <div className="flex flex-wrap gap-2">
                    {cServices.map((s:any) => (
                      <span key={s.id} className="text-xs px-2 py-1 bg-gray-100 rounded-md text-gray-600 font-medium">{s.name}</span>
                    ))}
                 </div>
               </div>
               
               <div className="mt-auto pt-4 border-t border-gray-50 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                 <button 
                   onClick={() => setModal({ open: true, type: 'combo', data: c })}
                   className="flex-1 py-3 rounded-full bg-gray-50 text-gray-400 hover:bg-accent hover:text-white transition-colors text-xs font-bold flex items-center justify-center gap-2"
                 >
                   <Edit3 size={14} /> Editar Pacote
                 </button>
               </div>
             </div>
           );
        })}
      </div>
    </div>
  );
}

function ClientPortalView() {
  const { theme, user, professionals, services, setModal, appointments } = useApp();
  const [step, setStep] = useState(1); // 1: Prof, 2: Service, 3: Success? No, success is in Modal for now
  
  const myApts = appointments.filter((a: any) => a.userEmail === user?.email);

  return (
    <div className="flex-1 flex flex-col">
      {/* Header */}
      <header className="p-8 pb-4 flex justify-between items-center bg-white/30 backdrop-blur-md">
        <LogoIcon size={50} showText theme={theme} />
        <button 
          onClick={() => signOut(auth)}
          className="p-3 bg-white/50 rounded-full hover:bg-white transition-colors text-gray-400"
        >
          <LogOut size={20} />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto p-6 md:p-12">
        <div className="max-w-5xl mx-auto">
          <div className="mb-12">
            <h1 className="text-4xl md:text-6xl font-serif mb-4 leading-tight">
              Bem-vinda, <br />
              <span style={{ color: theme.accent }}>{user?.displayName?.split(' ')[0]}</span>.
            </h1>
            <p className="text-gray-500 font-medium text-lg">Sua jornada de beleza começa aqui.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 space-y-12">
              {/* Professionals Section */}
              <section>
                <div className="flex justify-between items-end mb-6">
                  <h3 className="text-2xl font-serif">Nossos Profissionais</h3>
                  <div className="w-12 h-1 bg-accent rounded-full" style={{ backgroundColor: theme.accent }} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {professionals.map((p: any) => (
                    <div key={p.id} className="bg-white p-6 rounded-[2rem] border border-gray-100 flex items-center gap-4 hover:shadow-xl transition-all group">
                       <div className="w-16 h-16 rounded-full overflow-hidden border-2 p-1 shrink-0" style={{ borderColor: theme.accent }}>
                         <img src={p.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${p.name}`} alt={p.name} className="w-full h-full object-cover rounded-full" />
                       </div>
                       <div className="min-w-0">
                         <div className="font-bold text-lg truncate">{p.name}</div>
                         <div className="text-xs text-gray-400 font-medium">{p.specialty}</div>
                       </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Services Section */}
              <section>
                <div className="flex justify-between items-end mb-6">
                  <h3 className="text-2xl font-serif">Serviços Premium</h3>
                  <div className="w-12 h-1 bg-accent rounded-full" style={{ backgroundColor: theme.accent }} />
                </div>
                <div className="bg-white p-6 sm:p-8 rounded-[2rem] border border-gray-100 shadow-sm">
                  {services.map((s: any) => (
                    <button 
                      key={s.id} 
                      onClick={() => setModal({ open: true, type: 'appointment', data: { serviceId: s.id, client: user?.displayName } })}
                      className="w-full flex justify-between items-center py-5 border-b border-gray-100 last:border-0 hover:bg-gray-50 px-2 transition-colors group"
                    >
                      <div className="text-left">
                        <div className="font-bold text-lg text-gray-900 group-hover:text-accent transition-colors">{s.name}</div>
                        <div className="text-xs text-gray-400 font-medium mt-1">{s.duration || 60} min</div>
                      </div>
                      <div className="font-serif text-lg font-bold" style={{ color: theme.accent }}>R$ {s.price}</div>
                    </button>
                  ))}
                </div>
              </section>
            </div>

            {/* Sidebar with My Appointments */}
            <div className="space-y-8">
               <div className="bg-white/50 backdrop-blur-md p-8 rounded-[2.5rem] border border-white shadow-xl">
                 <h3 className="text-xl font-serif mb-6 flex items-center gap-2">
                   <Calendar size={20} style={{ color: theme.accent }} /> Meus Horários
                 </h3>
                 <div className="space-y-4">
                   {myApts.length > 0 ? myApts.map((a: any) => (
                     <div key={a.id} className="p-4 rounded-2xl bg-white border border-gray-50 flex items-center gap-4">
                        <div className="text-center shrink-0">
                          <div className="text-xl font-serif leading-none">{a.time}</div>
                          <div className="text-[8px] uppercase font-bold text-gray-400 mt-1">{a.date.split('-').slice(1).reverse().join('/')}</div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-bold text-sm truncate">{a.service}</div>
                          <div className="text-[10px] text-gray-400">{a.professional}</div>
                        </div>
                        <div className={`w-2 h-2 rounded-full ${a.status === 'confirmed' ? 'bg-green-400' : 'bg-yellow-400'}`} />
                     </div>
                   )) : (
                     <div className="text-center py-8">
                       <p className="text-xs text-gray-400 font-medium italic">Nenhum agendamento pendente.</p>
                     </div>
                   )}
                 </div>
                 
                 <button 
                  onClick={() => setModal({ open: true, type: 'appointment', data: { client: user?.displayName } })}
                  className="w-full mt-8 py-4 rounded-full text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-accent/20"
                  style={{ backgroundColor: theme.accent }}
                 >
                   <Plus size={18} /> Novo Agendamento
                 </button>
               </div>

               <div className="p-8 rounded-[2.5rem] bg-sidebar text-white shadow-2xl relative overflow-hidden" style={{ backgroundColor: theme.sidebar }}>
                  <div className="relative z-10">
                    <Star size={32} className="mb-4" style={{ color: theme.accent }} />
                    <h4 className="text-lg font-serif">Beleza Prime Rewards</h4>
                    <p className="text-xs text-white/50 mt-2">Você tem 450 pontos. Continue pontuando para ganhar serviços exclusivos!</p>
                  </div>
                  <div className="absolute -bottom-4 -right-4 w-24 h-24 bg-white/5 rounded-full" />
               </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function ClientesView() {
  const { clients, theme, setModal } = useApp();
  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-3xl font-serif">Minhas Clientes</h2>
          <p className="text-gray-500">Gestão completa da base de dados e fidelidade.</p>
        </div>
        <button 
          onClick={() => setModal({ open: true, type: 'client' })}
          className="px-8 py-4 rounded-full text-white font-bold flex items-center gap-3 shadow-xl hover:scale-105 transition-transform" 
          style={{ backgroundColor: theme.accent }}
        >
          <Plus size={20} /> Adicionar Cliente
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {(clients as any[]).map((c: any) => (
          <div key={c.id} className="bg-white p-8 rounded-[2.5rem] border border-gray-100 hover:shadow-2xl transition-all group relative overflow-hidden">
            <div className="flex items-center gap-5 mb-8">
              <div className="w-16 h-16 rounded-3xl flex items-center justify-center text-2xl font-bold shadow-inner" style={{ color: theme.accent, backgroundColor: theme.bg }}>{c.name?.[0]}</div>
              <div className="min-w-0">
                <div className="font-serif text-xl font-bold truncate">{c.name}</div>
                <div className="text-xs text-gray-400 font-medium flex items-center gap-1"><Phone size={10}/> {c.phone}</div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-50">
              <div><div className="text-[10px] uppercase font-bold text-gray-300 tracking-widest">Visitas</div><div className="text-xl font-serif">{c.visits || 0}</div></div>
              <div className="text-right"><div className="text-[10px] uppercase font-bold text-gray-300 tracking-widest">Investido</div><div className="text-xl font-serif" style={{ color: theme.accent }}>R$ {c.spent || 0}</div></div>
            </div>

            <div className="mt-8 flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
              <button className="flex-1 py-3 rounded-full bg-gray-50 text-gray-400 hover:bg-accent hover:text-white transition-colors flex items-center justify-center gap-2 text-xs font-bold"><MessageCircle size={14}/> WhatsApp</button>
              <button 
                onClick={async () => {
                  try { await deleteDoc(doc(db, "clients", c.id)); } catch(e) { handleFirestoreError(e, OperationType.DELETE, 'clients'); }
                }}
                className="p-3 bg-gray-50 text-gray-400 hover:bg-red-500 hover:text-white transition-colors rounded-full"
              >
                <Trash2 size={16}/>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function EstoqueView() {
  const { inventory, theme, setModal } = useApp();
  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-serif">Estoque</h2>
        <button onClick={() => setModal({ open: true, type: 'inventory' as any })} className="px-6 py-3 rounded-full text-white font-bold flex items-center gap-2" style={{ background: theme.accent }}>
          <Plus size={20} /> Novo Produto
        </button>
      </div>
      <div className="bg-white rounded-[2.5rem] border border-gray-100 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/50 border-b">
                <th className="px-8 py-5 text-[10px] uppercase font-bold text-gray-400 tracking-widest">Produto</th>
                <th className="px-8 py-5 text-[10px] uppercase font-bold text-gray-400 tracking-widest">Qtd</th>
                <th className="px-8 py-5 text-[10px] uppercase font-bold text-gray-400 tracking-widest">Preço</th>
                <th className="px-8 py-5 text-[10px] uppercase font-bold text-gray-400 tracking-widest">Status</th>
                <th className="px-8 py-5 text-[10px] uppercase font-bold text-gray-400 tracking-widest">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(inventory as any[]).map((item: any) => (
                <tr key={item.id} className="hover:bg-gray-50/50 transition-colors">
                  <td className="px-8 py-5 font-bold">{item.name}</td>
                  <td className="px-8 py-5 font-medium">{item.stock} un.</td>
                  <td className="px-8 py-5 font-serif">R$ {item.price}</td>
                  <td className="px-8 py-5">
                    <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${item.stock <= (item.min || 0) ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-600'}`}>
                      {item.stock <= (item.min || 0) ? 'Baixo' : 'Ok'}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <button 
                      onClick={async () => {
                        try { await deleteDoc(doc(db, "inventory", item.id)); } catch(e) { handleFirestoreError(e, OperationType.DELETE, 'inventory'); }
                      }}
                      className="text-gray-400 hover:text-red-500"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function FinanceiroView() {
  const { stats, theme, setModal } = useApp();
  const data = [
    { name: 'Seg', valor: 400 },
    { name: 'Ter', valor: 700 },
    { name: 'Qua', valor: 1200 },
    { name: 'Qui', valor: 900 },
    { name: 'Sex', valor: 2500 },
    { name: 'Sáb', valor: 3200 },
  ];

  return (
    <div className="space-y-8">
      <h2 className="text-3xl font-serif">Monitor Financeiro & Caixa</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white p-8 rounded-[2.5rem] border shadow-sm">
          <h3 className="text-lg font-serif mb-8 flex justify-between items-center">
            Receita Semanal
            <button onClick={() => setModal({ open: true, type: 'pdv'})} className="px-4 py-2 bg-gray-100 rounded-full text-xs font-bold hover:bg-black hover:text-white transition-colors">
               Novo Lançamento
            </button>
          </h3>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={theme.accent} stopOpacity={0.1}/>
                    <stop offset="95%" stopColor={theme.accent} stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F0F0F0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#A0A0A0' }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#A0A0A0' }} />
                <RechartsTooltip />
                <Area type="monotone" dataKey="valor" stroke={theme.accent} fillOpacity={1} fill="url(#colorVal)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] border shadow-sm flex flex-col justify-center text-center">
            <h3 className="text-lg font-serif mb-2">Meta Mensal</h3>
            <div className="text-5xl font-serif font-bold mb-4" style={{ color: theme.accent }}>R$ {stats.revenue}</div>
            <p className="text-gray-400 text-sm max-w-xs mx-auto">Você atingiu 64% da sua meta atual. Continue com o excelente trabalho!</p>
            <div className="mt-8 h-3 w-full bg-gray-100 rounded-full overflow-hidden">
                <div className="h-full transition-all duration-1000" style={{ width: '64%', backgroundColor: theme.accent }} />
            </div>
        </div>
      </div>
    </div>
  );
}

// --- MODAL GLOBAL ---
function GlobalModal() {
  const { modal, setModal, theme, professionals, services, inventory, user, userProfile, currentSalonId, appointments } = useApp();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<any>({});
  const [success, setSuccess] = useState<any>(null);

  useEffect(() => {
    if (modal.data) setForm(modal.data);
    else setForm({ salonId: currentSalonId }); // Default salonId
    setSuccess(null);
  }, [modal.data, modal.open, modal.type, currentSalonId]);

  if (!modal.open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const colName = 
        modal.type === 'salon' ? 'salons' :
        modal.type === 'client' ? 'clients' : 
        modal.type === 'appointment' ? 'appointments' : 
        modal.type === 'inventory' ? 'inventory' : 
        modal.type === 'professional' ? 'professionals' : 
        modal.type === 'combo' ? 'combos' :
        modal.type === 'invite' ? 'invites' : 'services';

      const payload = { ...form };
      
      if (modal.type === 'combo' && (!payload.serviceIds || payload.serviceIds.length < 2)) {
         alert("Um pacote/combo precisa ter no mínimo 2 serviços inclusos.");
         setLoading(false);
         return;
      }
      
      if (modal.type === 'appointment') {
        const conflict = appointments.find((a: any) => 
          a.date === payload.date && 
          a.time === payload.time && 
          a.professionalId === payload.professionalId && 
          a.id !== modal.data?.id
        );
        if (conflict) {
          alert("Este horário já está ocupado com este profissional. Escolha outro.");
          setLoading(false);
          return;
        }
      }

      // Auto-populate professional label if ID is set
      if (modal.type === 'appointment' && payload.professionalId) {
        const p = professionals.find((x: any) => x.id === payload.professionalId);
        if (p) {
          payload.professional = p.name;
          payload.professionalPhone = p.phone || '';
        }
      }
      // Auto-populate service defaults if not set
      if (modal.type === 'appointment' && payload.serviceId) {
        const s = services.find((x: any) => x.id === payload.serviceId);
        if (s) {
          payload.service = s.name;
          if (!payload.price) payload.price = s.price;
          if (!payload.productsUsed && s.defaultProducts) payload.productsUsed = s.defaultProducts;
        }
      }

      // Track who made the appointment (Optional now)
      if (modal.type === 'appointment') {
        payload.userEmail = user?.email || 'public';
      }
      
      // Enforce current salon
      if (!payload.salonId) {
        payload.salonId = currentSalonId;
      }
      
      // Enforce invite defaults
      if (modal.type === 'invite') {
        payload.status = 'pending';
        payload.createdAt = new Date().toISOString();
      }

      let resId = modal.data?.id;
      if (modal.data?.id) {
        await updateDoc(doc(db, colName, modal.data.id), payload);
      } else {
        const res = await addDoc(collection(db, colName), {
          ...payload,
          createdAt: new Date().toISOString()
        });
        resId = res.id;
      }

      if (modal.type === 'appointment') {
        setSuccess({ id: resId, ...payload });
      } else {
        setModal({ open: false });
        setForm({});
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, modal.type);
    } finally {
      setLoading(false);
    }
  };

  const getWhatsAppLink = (apt: any) => {
    const text = `Olá! Confirmando o agendamento no Beleza Prime:
✨ Serviço: ${apt.service}
👤 Profissional: ${apt.professional}
📅 Data: ${apt.date.split('-').reverse().join('/')}
🕒 Horário: ${apt.time}
💰 Valor: R$ ${apt.price}
Estamos ansiosos para te ver!`;
    const encoded = encodeURIComponent(text);
    // If we have client phone in form or apt
    const phone = apt.phone || '';
    return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encoded}`;
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300" onClick={() => setModal({ open: false })}>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={e => e.stopPropagation()}
        className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl overflow-y-auto max-h-[90vh]"
      >
        {success ? (
          <div className="text-center py-8">
            <div className="w-20 h-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-6">
              <Check size={40} />
            </div>
            <h2 className="text-3xl font-serif mb-2">Agendado com Sucesso!</h2>
            <p className="text-gray-500 mb-8 font-medium">O horário foi reservado. Deseja enviar a confirmação por WhatsApp agora?</p>
            
            <div className="space-y-3">
              <a 
                href={getWhatsAppLink(success)} 
                target="_blank" 
                rel="noreferrer"
                className="w-full py-5 rounded-full text-white font-bold flex items-center justify-center gap-3 shadow-xl transition-all bg-green-500"
              >
                <MessageCircle size={20} /> Enviar via WhatsApp
              </a>
              <button 
                onClick={() => setModal({ open: false })}
                className="w-full py-4 text-gray-400 font-bold hover:text-gray-600 transition-colors"
              >
                Agora não
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-2xl font-serif uppercase tracking-widest">{modal.data?.id ? 'Editar' : 'Novo'} {modal.type}</h2>
              <button onClick={() => setModal({ open: false })} className="p-2 hover:bg-gray-100 rounded-full transition-colors"><X /></button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {modal.type === 'salon' && (
                <>
                  <Input label="Nome do Salão" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <Input label="Endereço" value={form.address || ''} required onChange={(v: any) => setForm({ ...form, address: v })} />
                  <Input label="E-mail do Proprietário" type="email" value={form.ownerEmail || ''} required onChange={(v: any) => setForm({ ...form, ownerEmail: v })} />
                </>
              )}

              {modal.type === 'client' && (
                <>
                  <Input label="Nome Completo" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <Input label="WhatsApp" value={form.phone || ''} placeholder="(11) 99999-9999" required onChange={(v: any) => setForm({ ...form, phone: v })} />
                  <Input label="Email" type="email" value={form.email || ''} onChange={(v: any) => setForm({ ...form, email: v })} />
                  <Select label="Tag" value={form.tag || ''} options={['VIP', 'Frequente', 'Nova']} onChange={(v: any) => setForm({ ...form, tag: v })} />
                </>
              )}

              {modal.type === 'professional' && (
                <>
                  <Input label="Nome" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <Input label="E-mail (Login)" value={form.email || ''} required onChange={(v: any) => setForm({ ...form, email: v })} />
                  <Input label="WhatsApp" value={form.phone || ''} onChange={(v: any) => setForm({ ...form, phone: v })} />
                  <Input label="Especialidade" value={form.specialty || ''} onChange={(v: any) => setForm({ ...form, specialty: v })} />
                  <Select label="Role" value={form.role || 'staff'} options={['admin', 'staff']} onChange={(v: any) => setForm({ ...form, role: v })} />
                  <Input label="Foto Link" value={form.photoURL || ''} onChange={(v: any) => setForm({ ...form, photoURL: v })} />
                </>
              )}

              {modal.type === 'service' && (
                <>
                  <Input label="Nome do Serviço" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <Input label="Preço Sugerido (R$)" type="number" value={form.price || ''} required onChange={(v: any) => setForm({ ...form, price: Number(v) })} />
                  <Input label="Duração (min)" type="number" value={form.duration || ''} onChange={(v: any) => setForm({ ...form, duration: Number(v) })} />
                </>
              )}

              {modal.type === 'combo' && (
                <>
                  <Input label="Nome do Pacote/Combo" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <Input label="Preço Total (R$)" type="number" value={form.price || ''} required onChange={(v: any) => setForm({ ...form, price: Number(v) })} />
                  
                  <div className="space-y-2 mt-4">
                     <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider ml-3">Serviços Inclusos (mínimo 2)</label>
                     <div className="bg-gray-50 border border-gray-100 rounded-2xl p-4 max-h-48 overflow-y-auto">
                       {services.length === 0 ? <p className="text-sm text-gray-500">Nenhum serviço cadastrado.</p> : 
                         services.map((s:any) => (
                           <label key={s.id} className="flex items-center gap-3 py-2 cursor-pointer border-b border-gray-200/50 last:border-0">
                              <input 
                                type="checkbox" 
                                checked={(form.serviceIds || []).includes(s.id)}
                                onChange={(e) => {
                                  const ids = form.serviceIds || [];
                                  if (e.target.checked) setForm({...form, serviceIds: [...ids, s.id]});
                                  else setForm({...form, serviceIds: ids.filter((id: string) => id !== s.id)});
                                }}
                                className="w-4 h-4 text-[#D4AF37] border-gray-300 rounded focus:ring-[#D4AF37]"
                              />
                              <span className="text-sm text-gray-700">{s.name} <span className="text-gray-400">- R$ {s.price}</span></span>
                           </label>
                         ))
                       }
                     </div>
                  </div>
                </>
              )}

              {modal.type === 'invite' && (
                <>
                  <Input label="E-mail do novo profissional" type="email" value={form.email || ''} required onChange={(v: any) => setForm({ ...form, email: v })} />
                  <Select label="Role" value={form.role || 'staff'} options={['admin', 'staff']} onChange={(v: any) => setForm({ ...form, role: v })} />
                </>
              )}

              {modal.type === 'appointment' && (
                <>
                  <Input label="Nome da Cliente" value={form.client || ''} required={!user} onChange={(v: any) => setForm({ ...form, client: v })} />
                  <Input label="WhatsApp da Cliente" value={form.phone || ''} placeholder="Ex: 551199999999" required={!user} onChange={(v: any) => setForm({ ...form, phone: v })} />
                  
                  <Select 
                    label="Serviço" 
                    value={form.serviceId || ''} 
                    required
                    options={services.map((s: any) => ({ label: `${s.name} - R$ ${s.price}`, value: s.id }))} 
                    onChange={(v: any) => setForm({ ...form, serviceId: v })} 
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <Input label="Data" type="date" value={form.date || ''} required onChange={(v: any) => setForm({ ...form, date: v })} />
                    <Input label="Horário" type="time" value={form.time || ''} required onChange={(v: any) => setForm({ ...form, time: v })} />
                  </div>
                  <Select 
                    label="Profissional" 
                    value={form.professionalId || ''} 
                    required
                    options={professionals.map((p: any) => ({ label: p.name, value: p.id }))} 
                    onChange={(v: any) => setForm({ ...form, professionalId: v })} 
                  />
                  {userProfile?.role !== 'client' && (
                    <Input label="Preço Confirmado (R$)" type="number" value={form.price || ''} required onChange={(v: any) => setForm({ ...form, price: Number(v) })} />
                  )}
                  <Input label="Foto de Referência (Link)" value={form.photoURL || ''} onChange={(v: any) => setForm({ ...form, photoURL: v })} />
                </>
              )}

              {modal.type === 'inventory' && (
                <>
                  <Input label="Nome do Produto" value={form.name || ''} required onChange={(v: any) => setForm({ ...form, name: v })} />
                  <div className="grid grid-cols-2 gap-4">
                     <Input label="Estoque Atual" type="number" value={form.stock || ''} required onChange={(v: any) => setForm({ ...form, stock: Number(v) })} />
                     <Input label="Mínimo Alerta" type="number" value={form.min || ''} onChange={(v: any) => setForm({ ...form, min: Number(v) })} />
                  </div>
                  <Input label="Preço" type="number" value={form.price || ''} onChange={(v: any) => setForm({ ...form, price: Number(v) })} />
                </>
              )}

              {modal.type === 'pdv' && (
                <>
                    <p className="text-gray-500 mb-4 text-sm font-medium">Selecione o serviço ou pacote para lançar no caixa.</p>
                    <Select label="Serviço Individual" value={form.serviceId || ''} options={services.map((s: any) => ({ label: `${s.name} - R$ ${s.price}`, value: s.id }))} onChange={(v: any) => setForm({ ...form, serviceId: v, comboId: '' })} />
                    <div className="text-center text-xs text-gray-400 font-bold my-4">OU</div>
                    <Select label="Pacote / Combo" value={form.comboId || ''} options={useApp().combos?.map((c: any) => ({ label: `[Pacote] ${c.name} - R$ ${c.price}`, value: c.id })) || []} onChange={(v: any) => setForm({ ...form, comboId: v, serviceId: '' })} />
                    
                    <div className="mt-6 p-4 rounded-xl bg-gray-50 border border-gray-100">
                      {(form.serviceId || form.comboId) ? (
                        <>
                          <div className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-1">Total a cobrar</div>
                          <div className="text-2xl font-serif text-[#D4AF37] font-bold">
                             R$ {form.comboId ? 
                               (useApp().combos?.find((c:any)=>c.id===form.comboId)?.price || '0.00') : 
                               (services?.find((s:any)=>s.id===form.serviceId)?.price || '0.00')
                             }
                          </div>
                        </>
                      ) : (
                        <div className="text-sm text-gray-400 text-center py-2">Selecione um item acima</div>
                      )}
                    </div>
                </>
              )}
              
              <button type="button" onClick={() => {
                  if (modal.type === 'pdv') {
                     alert("Lançamento efetuado com sucesso! (Simulação)");
                     setModal({ open: false });
                  } else {
                     handleSave({ preventDefault: ()=>{} } as any);
                  }
              }} disabled={loading} className="w-full py-5 rounded-full text-white font-bold mt-8 shadow-xl transition-all active:scale-95 disabled:opacity-50"
                      style={{ backgroundColor: theme.accent }}>
                {loading ? 'Processando...' : modal.type === 'pdv' ? 'Finalizar Venda' : 'Confirmar Registro'}
              </button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}

// --- UI HELPERS ---
function Select({ label, value, options, onChange, required }: any) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider ml-3">{label}</label>
      <select 
        className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-accent/5 focus:border-accent transition-all text-gray-900"
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
      >
        <option value="">Selecione...</option>
        {options.map((opt: any) => (
          <option key={typeof opt === 'string' ? opt : opt.value} value={typeof opt === 'string' ? opt : opt.value}>
            {typeof opt === 'string' ? opt : opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

// --- UI HELPERS ---
function StatCard({ label, value, icon: Icon, color }: any) {
  return (
    <div className="bg-white p-6 rounded-[2rem] border flex items-center gap-6 shadow-sm border-gray-100">
      <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg" style={{ backgroundColor: color }}>
        <Icon size={26} />
      </div>
      <div className="min-w-0">
        <div className="text-[10px] text-gray-400 font-bold uppercase tracking-widest truncate">{label}</div>
        <div className="text-2xl md:text-3xl font-serif font-medium truncate">{value}</div>
      </div>
    </div>
  );
}

function Input({ label, onChange, ...props }: any) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] uppercase font-bold text-gray-400 tracking-wider ml-3">{label}</label>
      <input 
        className="w-full p-4 bg-gray-50 border border-gray-100 rounded-2xl focus:outline-none focus:ring-4 focus:ring-accent/5 focus:border-accent transition-all text-gray-900" 
        onChange={e => onChange(e.target.value)} 
        {...props} 
      />
    </div>
  );
}

function ThemePicker() {
  const { themeOpen, setThemeOpen, setThemeKey, themeKey } = useApp();
  if (!themeOpen) return null;
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => setThemeOpen(false)}>
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white w-full max-w-sm rounded-[2.5rem] p-8 space-y-4" 
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-xl font-serif text-center mb-8">Selecione o Visual</h3>
        {Object.entries(themes).map(([key, t]) => (
          <button key={key} onClick={() => { setThemeKey(key as any); setThemeOpen(false); }}
                  className={`w-full p-5 rounded-2xl flex items-center gap-4 border-2 transition-all group ${themeKey === key ? 'border-accent bg-accent/5' : 'border-gray-50 hover:border-gray-100'}`}
                  style={themeKey === key ? { borderColor: t.accent } : {}}
          >
            <div className="w-10 h-10 rounded-xl shadow-md flex items-center justify-center" style={{ backgroundColor: t.accent }}>
              <Palette size={16} className="text-white" />
            </div>
            <div className="text-left">
                <div className="font-bold uppercase tracking-widest text-xs">{t.name}</div>
                <div className="text-[10px] text-gray-400">{t.subtitle}</div>
            </div>
          </button>
        ))}
      </motion.div>
    </div>
  );
}

