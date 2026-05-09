import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { 
  Calendar, 
  Users, 
  Briefcase, 
  Clock,
  Settings, 
  LogOut,
  Bell,
  Menu,
  X,
  TrendingUp,
  BarChart3,
  ExternalLink,
  Shield,
  LayoutGrid,
  MapPin,
  PlusCircle,
  FileText,
  CreditCard
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, where, onSnapshot, doc, getDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

const navItems = [
  { icon: TrendingUp, label: 'Dashboard', path: '/dashboard' },
  { icon: PlusCircle, label: 'Agendamento Manual', path: '/dashboard/manual-booking' },
  { icon: Clock, label: 'Agenda', path: '/dashboard/schedule' },
  { icon: LayoutGrid, label: 'Planilha Diária', path: '/dashboard/daily' },
  { icon: Briefcase, label: 'Serviços', path: '/dashboard/services' },
  { icon: Users, label: 'Funcionários', path: '/dashboard/employees' },
  { icon: FileText, label: 'Documentos', path: '/dashboard/documents' },
  { icon: Users, label: 'Clientes', path: '/dashboard/customers' },
  { icon: CreditCard, label: 'Financeiro', path: '/dashboard/billing' },
  { icon: MapPin, label: 'Unidades', path: '/dashboard/units' },
  { icon: BarChart3, label: 'Relatórios', path: '/dashboard/reports' },
  { icon: Settings, label: 'Configurações', path: '/dashboard/settings' },
];

export default function CompanyLayout() {
  const { signOut, profile, virtualProfile, setVirtualProfile } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [company, setCompany] = useState<any>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const location = useLocation();

  useEffect(() => {
    let unsubscribe: () => void;
    if (profile?.companyId) {
      const q = query(
        collection(db, 'notifications'), 
        where('companyId', '==', profile.companyId),
        where('read', '==', false)
      );
      unsubscribe = onSnapshot(q, (snapshot) => {
        setUnreadCount(snapshot.size);
      });
    }
    return () => unsubscribe && unsubscribe();
  }, [profile]);

  const handleExitImpersonation = () => {
    setVirtualProfile(null);
    navigate('/admin/companies');
  };

  useEffect(() => {
    async function loadCompany() {
      if (profile?.companyId) {
        const docSnap = await getDoc(doc(db, 'companies', profile.companyId));
        if (docSnap.exists()) {
          const data = docSnap.data();
          setCompany(data);
          
          // Apply company colors to CSS variables
          if (data.colors) {
            document.documentElement.style.setProperty('--color-primary', data.colors.primary || '#6366f1');
            document.documentElement.style.setProperty('--color-secondary', data.colors.secondary || '#000000');
          }
        }
      }
    }
    loadCompany();
  }, [profile]);

  return (
    <div className="flex h-screen bg-gray-50 text-gray-900">
      {/* Impersonation Banner */}
      {virtualProfile && (
        <div className="fixed top-0 inset-x-0 z-[60] bg-amber-500 text-white px-4 py-2 h-10 flex items-center justify-center gap-4 text-sm font-bold shadow-lg animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-2 truncate">
            <Shield className="w-4 h-4 shrink-0" />
            <span className="truncate">MODO DE SUPORTE ATIVO: Visualizando como {company?.name || 'Empresa'}</span>
          </div>
          <button 
            onClick={handleExitImpersonation}
            className="px-3 py-1 bg-white text-amber-600 rounded-lg hover:bg-gray-100 transition-colors uppercase text-[10px] font-black shrink-0"
          >
            Sair
          </button>
        </div>
      )}

      {/* Sidebar Desktop */}
      <aside className={cn(
        "hidden md:flex flex-col w-64 bg-white border-r border-gray-200",
        virtualProfile && "pt-10"
      )}>
        <div className="p-6">
          <div className="flex items-center gap-3">
            {(company?.logoUrl || company?.logo) ? (
              <img src={company.logoUrl || company.logo} alt="Logo" className="w-10 h-10 object-contain" />
            ) : (
              <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                <Calendar className="w-6 h-6 text-primary" />
              </div>
            )}
            <h1 className="text-lg font-bold truncate leading-tight">
              {company?.name || 'Carregando...'}
            </h1>
          </div>
        </div>
        
        <nav className="flex-1 px-4 space-y-1 py-2">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 group text-sm font-medium",
                location.pathname === item.path 
                  ? "bg-primary text-white shadow-md shadow-primary/20" 
                  : "text-gray-600 hover:bg-gray-100"
              )}
            >
              <item.icon className={cn("w-5 h-5", location.pathname === item.path ? "text-white" : "text-gray-400 group-hover:text-gray-600")} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-200">
          <Link 
            to={`/book/${company?.slug}`} 
            target="_blank"
            className="flex items-center justify-between gap-3 px-4 py-3 mb-4 rounded-lg bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100 transition-colors text-xs"
          >
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4" />
              <span>Ver Minha Página</span>
            </div>
          </Link>

          <div className="flex items-center gap-3 px-4 py-2 mb-4">
            <div className="w-8 h-8 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center font-bold text-xs">
              {profile?.displayName?.charAt(0)}
            </div>
            <div className="flex flex-col truncate">
              <span className="text-sm font-semibold truncate">{profile?.displayName}</span>
              <span className="text-xs text-gray-400 capitalize">{profile?.role?.replace('_', ' ').toLowerCase()}</span>
            </div>
          </div>
          <button 
            onClick={signOut}
            className="flex items-center gap-3 px-4 py-2 w-full text-left text-red-600 hover:bg-red-50 rounded-lg transition-colors text-sm font-medium"
          >
            <LogOut className="w-5 h-5" />
            <span>Sair</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={cn(
          "h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 shrink-0 z-10",
          virtualProfile && "mt-10"
        )}>
          <div className="flex items-center gap-4">
            <button 
              className="md:hidden p-2 text-gray-500 hover:bg-gray-100 rounded-lg"
              onClick={() => setIsMobileMenuOpen(true)}
            >
              <Menu className="w-6 h-6" />
            </button>
            <h2 className="text-lg font-semibold text-gray-800">
              {navItems.find(i => i.path === location.pathname)?.label || 'Painel'}
            </h2>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={() => navigate('/dashboard/notifications')}
              className="p-2 text-gray-500 hover:bg-gray-100 rounded-full relative"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-4 h-4 bg-red-500 rounded-full border-2 border-white flex items-center justify-center text-[8px] font-black text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          {company?.status === 'BLOCKED' && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-bold text-red-800">Conta Suspensa</span>
                <span className="text-sm text-red-600">Sua conta está bloqueada por inadimplência. Regularize seus pagamentos para voltar a usar o sistema.</span>
              </div>
              <button 
                onClick={() => navigate('/dashboard/billing')}
                className="px-4 py-2 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition-colors"
              >
                Ir para o Financeiro
              </button>
            </div>
          )}

          {company?.status === 'OVERDUE' && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-bold text-amber-800">Assinatura Atrasada</span>
                <span className="text-sm text-amber-600">Detectamos um atraso no seu pagamento. Regularize para evitar o bloqueio automático.</span>
              </div>
              <button 
                onClick={() => navigate('/dashboard/billing')}
                className="px-4 py-2 bg-amber-600 text-white rounded-lg font-medium hover:bg-amber-700 transition-colors"
              >
                Pagar Agora
              </button>
            </div>
          )}

          {company?.expiresAt && company.expiresAt.toDate() < new Date() && company.status !== 'BLOCKED' && (
            <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-center justify-between">
              <div className="flex flex-col">
                <span className="font-bold text-orange-800">Assinatura Expirada</span>
                <span className="text-sm text-orange-600">Seu período de acesso expirou. Renove seu plano para continuar operando.</span>
              </div>
              <button 
                onClick={() => navigate('/dashboard/billing')}
                className="px-4 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 transition-colors"
              >
                Renovar Plano
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              key={location.pathname}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

       {/* Mobile Menu Overlay */}
       <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div 
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 left-0 w-64 bg-white z-50 md:hidden shadow-xl"
            >
               <div className="p-6 flex justify-between items-center border-b border-gray-100">
                <h1 className="text-lg font-bold">Menu</h1>
                <button 
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="p-1 hover:bg-gray-100 rounded-full"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <nav className="p-4 space-y-1">
                 {navItems.map((item) => (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-lg transition-colors font-medium",
                      location.pathname === item.path 
                        ? "bg-primary/10 text-primary" 
                        : "text-gray-600 hover:bg-gray-100"
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    <span>{item.label}</span>
                  </Link>
                ))}
              </nav>

              <div className="absolute bottom-0 w-full p-6 border-t border-gray-100">
                 <button 
                  onClick={signOut}
                  className="flex items-center gap-3 px-4 py-2 w-full text-left text-red-600 hover:bg-red-50 rounded-lg transition-colors font-semibold"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Sair</span>
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
