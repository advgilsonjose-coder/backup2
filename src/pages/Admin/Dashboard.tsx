import { useState, useEffect } from 'react';
import { collection, getDocs, query, where, limit } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Users, 
  Building2, 
  TrendingUp, 
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  CalendarCheck
} from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    companiesCount: 0,
    activeCompanies: 0,
    blockedCompanies: 0,
    clientsCount: 0,
    totalAppointments: 0,
    todayAppointments: 0,
    activePlans: 0,
    revenue: 0
  });

  const [recentCompanies, setRecentCompanies] = useState<any[]>([]);

  useEffect(() => {
    async function fetchStats() {
      try {
        const now = new Date();
        const todayStart = new Date(now.setHours(0, 0, 0, 0));

        // Fetch Plans
        const plansSnap = await getDocs(collection(db, 'plans'));
        const activePlansCount = plansSnap.docs.filter(d => d.data().active).length;
        const plansMap = new Map();
        plansSnap.docs.forEach(doc => {
          plansMap.set(doc.id, doc.data().price);
        });

        // Fetch Companies
        const companiesSnap = await getDocs(collection(db, 'companies'));
        const companies = companiesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
        
        // Fetch Clients (Users with role CUSTOMER)
        const clientsQuery = query(collection(db, 'users'), where('role', '==', 'CUSTOMER'));
        const clientsSnap = await getDocs(clientsQuery);

        // Fetch Appointments
        const appointmentsSnap = await getDocs(collection(db, 'appointments')).catch(err => {
          console.warn("Failed to fetch appointments:", err);
          return { docs: [], size: 0 } as any;
        });
        
        const appointments = appointmentsSnap.docs.map((doc: any) => doc.data());
        const todayAppointmentsCount = appointments.filter((a: any) => {
          if (!a.date) return false;
          const aDate = a.date.toDate ? a.date.toDate() : new Date(a.date);
          return aDate >= todayStart;
        }).length;

        // Rules: active or adimplente (status ACTIVE). 
        const payingCompaniesList = companies.filter(c => c.status === 'ACTIVE');
        const revenueTotal = payingCompaniesList.reduce((sum, c) => {
          const planPrice = plansMap.get(c.planId) || 0;
          return sum + planPrice;
        }, 0);

        setStats({
          companiesCount: companies.length,
          activeCompanies: companies.filter(c => c.status === 'ACTIVE' || c.status === 'TRIAL').length,
          blockedCompanies: companies.filter(c => c.status === 'BLOCKED' || c.status === 'INADIMPLENTE' || c.status === 'OVERDUE').length,
          clientsCount: clientsSnap.size,
          totalAppointments: appointmentsSnap.size,
          todayAppointments: todayAppointmentsCount,
          activePlans: activePlansCount,
          revenue: revenueTotal
        });

        setRecentCompanies(companies.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 5));
      } catch (err) {
        console.error("Dashboard error:", err);
      }
    }
    fetchStats();
  }, []);

  const cards = [
    { label: 'Total de Empresas', value: stats.companiesCount, icon: Building2, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Total de Clientes', value: stats.clientsCount, icon: Users, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Agendamentos (Hoje)', value: stats.todayAppointments, icon: CalendarCheck, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Planos Ativos', value: stats.activePlans, icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50' },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black text-gray-900 mb-2">Visão Geral</h1>
        <p className="text-gray-500 font-medium tracking-wide">Bem-vindo ao painel de controle Master.</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {cards.map((card, i) => (
          <div key={i} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-3 rounded-xl ${card.bg}`}>
                <card.icon className={`w-6 h-6 ${card.color}`} />
              </div>
              <span className="flex items-center text-xs font-bold text-green-600 bg-green-50 px-2 py-1 rounded-full">
                <ArrowUpRight className="w-3 h-3 mr-1" />
                12%
              </span>
            </div>
            <h3 className="text-gray-500 text-sm font-bold mb-1">{card.label}</h3>
            <p className="text-3xl font-black text-gray-900">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Companies */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-black tracking-tight">Empresas Recentes</h3>
            <button className="text-primary text-sm font-bold hover:underline">Ver todas</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-gray-50 text-gray-400 text-xs font-black uppercase tracking-widest">
                  <th className="px-6 py-4">Empresa</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentCompanies.map((company, i) => (
                  <tr key={i} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center font-bold text-gray-400">
                          {company.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-bold text-gray-900">{company.name}</p>
                          <p className="text-xs text-gray-500 font-medium capitalize">{company.niche}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-3 py-1 rounded-full text-xs font-bold",
                        company.status === 'ACTIVE' ? "bg-green-100 text-green-700" :
                        company.status === 'BLOCKED' ? "bg-red-100 text-red-700" :
                        "bg-blue-100 text-blue-700"
                      )}>
                        {company.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button className="px-3 py-1 text-sm font-bold text-primary hover:bg-primary/5 rounded-lg transition-colors">
                        Gerenciar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Faturamento */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8 flex flex-col items-center justify-center text-center">
          <div className="w-20 h-20 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-6">
            <TrendingUp className="w-10 h-10" />
          </div>
          <h3 className="text-gray-500 text-sm font-bold mb-2">Faturamento Estimado</h3>
          <p className="text-4xl font-black text-gray-900 mb-4">{formatCurrency(stats.revenue)}</p>
          <div className="w-full bg-gray-50 rounded-2xl p-4 flex items-center justify-between mb-6">
            <div className="text-left">
              <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">Meta Mensal</p>
              <p className="text-lg font-black text-gray-800">75% alcançada</p>
            </div>
            <div className="w-12 h-12 rounded-full border-4 border-primary border-r-gray-200 rotate-45 flex items-center justify-center">
              <span className="text-[10px] font-black -rotate-45">75%</span>
            </div>
          </div>
          <button className="w-full py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-black transition-all">
            Relatório Detalhado
          </button>
        </div>
      </div>
    </div>
  );
}
