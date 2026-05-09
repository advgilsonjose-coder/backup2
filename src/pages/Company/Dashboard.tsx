import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, getDocs, onSnapshot, limit, orderBy, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Calendar, 
  TrendingUp, 
  Users, 
  Clock, 
  Plus, 
  ArrowUpRight,
  MoreVertical,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Pencil,
  Trash2,
  ExternalLink
} from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { OnboardingChecklist } from '../../components/OnboardingChecklist';
import { useToast } from '../../components/Toast';

export default function CompanyDashboard() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    todayAppointments: 0,
    monthAppointments: 0,
    totalClients: 0,
    revenue: 0
  });
  const [recentAppointments, setRecentAppointments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [menuOpen, setMenuOpen] = useState<string | null>(null);

  useEffect(() => {
    let unsubscribe: () => void;

    async function setupRealtimeStats() {
      if (!profile?.companyId) return;

      const companyId = profile.companyId;

      try {
        const q = query(
          collection(db, 'appointments'),
          where('companyId', '==', companyId),
          orderBy('createdAt', 'desc'),
          limit(500)
        );

        unsubscribe = onSnapshot(q, (snapshot) => {
          const appointments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setRecentAppointments(appointments.slice(0, 10));

          const todayStr = new Date().toISOString().split('T')[0];
          const todayApps = appointments.filter(a => (a as any).date === todayStr);
          
          const now = new Date();
          const thisMonthApps = appointments.filter(app => {
            if (!(app as any).date) return false;
            const appDate = new Date((app as any).date + 'T00:00:00');
            return appDate.getMonth() === now.getMonth() && appDate.getFullYear() === now.getFullYear();
          });

          const completedApps = appointments.filter(app => (app as any).status === 'COMPLETED');
          const totalRevenue = completedApps.reduce((sum, app) => sum + ((app as any).price || 0), 0);
          const uniqueClients = new Set(appointments.map(app => (app as any).clientEmail || (app as any).clientCpf)).size;

          setStats({
            todayAppointments: todayApps.length,
            monthAppointments: thisMonthApps.length,
            totalClients: uniqueClients,
            revenue: totalRevenue
          });
          setLoading(false);
        }, (err) => {
          console.error("Error in realtime dashboard:", err);
          setLoading(false);
        });
      } catch (err) {
        console.error("Error setting up realtime dashboard:", err);
        setLoading(false);
      }
    }

    setupRealtimeStats();
    return () => unsubscribe && unsubscribe();
  }, [profile]);

  const handleDeleteAppointment = async (id: string) => {
    if (!window.confirm('TEM CERTEZA QUE DESEJA EXCLUIR ESTE AGENDAMENTO PERMANENTEMENTE?')) return;
    try {
      await deleteDoc(doc(db, 'appointments', id));
      toast('Agendamento excluído com sucesso.', 'success');
      setMenuOpen(null);
    } catch (err) {
      console.error(err);
      toast('Não foi possível excluir o agendamento. Verifique permissões.', 'error');
    }
  };

  const cards = [
    { label: 'Hoje', value: stats.todayAppointments, sub: 'Agendamentos para hoje', icon: Clock, color: 'text-orange-600', bg: 'bg-orange-50' },
    { label: 'Este Mês', value: stats.monthAppointments, sub: 'Agendamentos no mês', icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Faturamento', value: formatCurrency(stats.revenue), sub: 'Faturamento concluído', icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Clientes', value: stats.totalClients, sub: 'Clientes únicos atendidos', icon: Users, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  return (
    <div className="space-y-6 md:space-y-8 pb-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Painel de Gestão</h1>
          <p className="text-sm md:text-base text-gray-500 font-medium">Acompanhe seu desempenho e próximos agendamentos.</p>
        </div>
        <button 
          onClick={() => navigate('/dashboard/manual-booking')}
          className="bg-gray-900 text-white px-6 py-3 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-black transition-all flex items-center justify-center gap-2 shadow-xl shadow-gray-200 w-full md:w-auto"
        >
          <Plus className="w-4 h-4" /> Novo Agendamento
        </button>
      </div>

      <OnboardingChecklist />

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-40 bg-gray-100 animate-pulse rounded-3xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {cards.map((card, i) => (
            <motion.div 
              key={i}
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.1 }}
              className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={cn("p-2.5 rounded-2xl", card.bg)}>
                  <card.icon className={cn("w-5 h-5 md:w-6 md:h-6", card.color)} />
                </div>
                <ArrowUpRight className="w-4 h-4 md:w-5 md:h-5 text-gray-300 group-hover:text-primary transition-colors" />
              </div>
              <h3 className="text-gray-500 text-[10px] font-black uppercase tracking-widest mb-1">{card.label}</h3>
              <p className="text-xl md:text-2xl font-black text-gray-900 mb-0.5">{card.value}</p>
              <p className="text-[10px] md:text-xs text-gray-400 font-medium">{card.sub}</p>
            </motion.div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Next Appointments */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden min-h-[400px]">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-lg font-black text-gray-900 tracking-tight">Próximos Agendamentos</h3>
              <button 
                onClick={() => navigate('/dashboard/schedule')}
                className="text-sm font-bold text-primary hover:underline hover:text-primary-dark transition-colors"
              >
                Ver Agenda Completa
              </button>
            </div>
            
            <div className="divide-y divide-gray-50">
              {recentAppointments.length > 0 ? recentAppointments.map((app, i) => (
                <div key={app.id} className="p-4 md:p-6 hover:bg-gray-50/50 transition-all flex items-center justify-between relative">
                  <div className="flex items-center gap-3 md:gap-4">
                    <div className="w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-gray-100 flex flex-col items-center justify-center border border-gray-200">
                      <span className="text-[8px] md:text-[10px] font-black text-gray-400 uppercase">
                        {app.date ? new Date(String(app.date).includes('T') ? app.date : `${app.date}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').toUpperCase() : '---'}
                      </span>
                      <span className="text-base md:text-lg font-black text-gray-800 leading-tight">
                        {app.date ? new Date(String(app.date).includes('T') ? app.date : `${app.date}T12:00:00`).getDate() : '--'}
                      </span>
                    </div>
                    <div className="truncate">
                      <h4 className="font-bold text-gray-900 text-sm md:text-base truncate max-w-[150px] md:max-w-[250px]">{app.clientName}</h4>
                      <p className="text-[10px] md:text-xs text-gray-500 font-medium">{app.serviceName} • {app.startTime}h</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 md:gap-4 shrink-0">
                    <span className={cn(
                      "px-2 md:px-3 py-1 rounded-full text-[8px] md:text-[10px] font-black uppercase tracking-wider",
                      app.status === 'COMPLETED' ? "bg-green-100 text-green-700" : 
                      app.status === 'CANCELLED' ? "bg-red-100 text-red-700" :
                      "bg-orange-100 text-orange-700"
                    )}>
                      {app.status === 'CONFIRMED' ? 'Confirmado' : 
                       app.status === 'COMPLETED' ? 'Concluído' :
                       app.status === 'CANCELLED' ? 'Cancelado' : 'Pendente'}
                    </span>
                    <div className="relative">
                      <button 
                        onClick={() => setMenuOpen(menuOpen === app.id ? null : app.id)}
                        className="p-1.5 md:p-2 text-gray-400 hover:bg-white hover:text-gray-900 hover:shadow-sm rounded-lg md:rounded-xl transition-all"
                      >
                        <MoreVertical className="w-4 h-4 md:w-5 md:h-5" />
                      </button>

                      <AnimatePresence>
                        {menuOpen === app.id && (
                          <motion.div 
                            initial={{ opacity: 0, scale: 0.95, y: 10 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 10 }}
                            className="absolute right-0 top-full mt-2 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 overflow-hidden"
                          >
                            <button 
                              onClick={() => {
                                navigate('/dashboard/schedule', { state: { editAppointmentId: app.id } });
                                setMenuOpen(null);
                              }}
                              className="w-full px-4 py-2.5 text-left text-xs font-bold text-gray-600 hover:bg-gray-50 flex items-center gap-2 transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" /> Editar / Reagendar
                            </button>
                            <button 
                              onClick={() => handleDeleteAppointment(app.id)}
                              className="w-full px-4 py-2.5 text-left text-xs font-bold text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" /> Excluir
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="p-20 text-center flex flex-col items-center opacity-50">
                   <Calendar className="w-12 h-12 text-gray-300 mb-4" />
                   <p className="text-gray-400 font-bold">Nenhum agendamento pendente.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions / Summary */}
        <div className="space-y-6">
           <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 overflow-hidden relative">
              <div className="relative z-10">
                <h3 className="text-lg font-black mb-4 tracking-tight">Atalhos Rápidos</h3>
                <div className="grid grid-cols-1 gap-3">
                  <button 
                    onClick={() => navigate('/dashboard/manual-booking')}
                    className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-primary/5 hover:text-primary transition-all rounded-2xl border border-transparent hover:border-primary/20 group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Plus className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight">Novo Agendamento</span>
                  </button>
                  <button 
                    onClick={() => navigate('/dashboard/customers')}
                    className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-primary/5 hover:text-primary transition-all rounded-2xl border border-transparent hover:border-primary/20 group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight">Meus Clientes</span>
                  </button>
                  <button 
                    onClick={() => navigate('/dashboard/reports')}
                    className="flex items-center gap-3 p-4 bg-gray-50 hover:bg-primary/5 hover:text-primary transition-all rounded-2xl border border-transparent hover:border-primary/20 group"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white shadow-sm flex items-center justify-center group-hover:scale-110 transition-transform">
                      <TrendingUp className="w-5 h-5" />
                    </div>
                    <span className="text-sm font-bold uppercase tracking-tight">Relatórios</span>
                  </button>
                </div>
              </div>
           </div>

           <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6">
              <h3 className="text-lg font-black mb-4 tracking-tight">Dicas do Sistema</h3>
              <div className="space-y-4">
                {[
                  { icon: CheckCircle2, color: 'text-green-500', text: 'Convide seus funcionários para o painel.' },
                  { icon: AlertCircle, color: 'text-orange-500', text: 'Complete os dados da sua empresa.' },
                  { icon: XCircle, color: 'text-red-500', text: 'Configure seus horários de atendimento.' },
                ].map((tip, i) => (
                  <div key={i} className="flex gap-3 text-sm font-medium text-gray-600">
                    <tip.icon className={cn("w-5 h-5 shrink-0", tip.color)} />
                    <span>{tip.text}</span>
                  </div>
                ))}
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
