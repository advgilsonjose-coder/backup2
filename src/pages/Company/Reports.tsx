import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { 
  BarChart3, 
  TrendingUp, 
  Users, 
  Calendar,
  PieChart,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  Cell
} from 'recharts';

export default function CompanyReports() {
  const { profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    totalAppointments: 0,
    completedAppointments: 0,
    cancelledAppointments: 0,
    revenue: 0,
    serviceDistribution: [] as any[],
    monthlyTrend: [] as any[]
  });

  useEffect(() => {
    async function loadReports() {
      if (!profile?.companyId) return;
      try {
        const q = query(collection(db, 'appointments'), where('companyId', '==', profile.companyId));
        const snap = await getDocs(q);
        const appointments = snap.docs.map(doc => doc.data());

        const completed = appointments.filter(a => a.status === 'COMPLETED');
        const cancelled = appointments.filter(a => a.status === 'CANCELLED');
        const totalRevenue = completed.reduce((sum, a) => sum + (a.price || 0), 0);

        // Service distribution
        const serviceMap = new Map();
        appointments.forEach(a => {
          const name = a.serviceName || 'Outros';
          serviceMap.set(name, (serviceMap.get(name) || 0) + 1);
        });
        const serviceDistribution = Array.from(serviceMap.entries()).map(([name, value]) => ({ name, value }));

        // Simple monthly trend (last 6 months)
        const monthMap = new Map();
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          const label = d.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase();
          monthMap.set(label, 0);
        }

        appointments.forEach(a => {
          const d = new Date(a.date);
          const label = d.toLocaleDateString('pt-BR', { month: 'short' }).toUpperCase();
          if (monthMap.has(label)) {
            monthMap.set(label, monthMap.get(label) + 1);
          }
        });
        const monthlyTrend = Array.from(monthMap.entries()).map(([name, total]) => ({ name, total }));

        setData({
          totalAppointments: appointments.length,
          completedAppointments: completed.length,
          cancelledAppointments: cancelled.length,
          revenue: totalRevenue,
          serviceDistribution: serviceDistribution.sort((a,b) => b.value - a.value).slice(0, 5),
          monthlyTrend
        });
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, [profile]);

  const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b'];

  if (loading) return <div className="p-20 text-center font-bold">Gerando relatórios de desempenho...</div>;

  const stats = [
    { label: 'Total Geral', value: data.totalAppointments, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Concluídos', value: data.completedAppointments, icon: TrendingUp, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Cancelados', value: data.cancelledAppointments, icon: PieChart, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Faturamento Total', value: formatCurrency(data.revenue), icon: BarChart3, color: 'text-indigo-600', bg: 'bg-indigo-50' },
  ];

  return (
    <div className="space-y-8 pb-20">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Relatórios & Insights</h1>
        <p className="text-gray-500 font-medium">Analise a evolução e os números do seu negócio.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((s, i) => (
          <div key={i} className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
               <div className={cn("p-3 rounded-2xl", s.bg)}>
                  <s.icon className={cn("w-6 h-6", s.color)} />
               </div>
               <span className="text-[10px] font-black text-green-600 flex items-center">
                 <ArrowUpRight className="w-3 h-3 mr-0.5" />
                 100% real
               </span>
            </div>
            <h3 className="text-gray-400 text-[10px] font-black uppercase tracking-widest mb-1">{s.label}</h3>
            <p className="text-2xl font-black text-gray-900">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Trend Chart */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-lg font-black tracking-tight">Agendamentos (Últimos 6 meses)</h3>
            <div className="w-4 h-4 bg-primary rounded-sm" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlyTrend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#94a3b8' }} 
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fontWeight: 900, fill: '#94a3b8' }} 
                />
                <Tooltip 
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 800, color: '#6366f1' }}
                />
                <Bar dataKey="total" fill="#6366f1" radius={[6, 6, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Most Used Services */}
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-8">
           <h3 className="text-lg font-black tracking-tight mb-8">Serviços Mais Procurados</h3>
           <div className="space-y-6">
              {data.serviceDistribution.length > 0 ? data.serviceDistribution.map((service, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex justify-between text-xs font-black uppercase tracking-tight">
                    <span className="text-gray-600">{service.name}</span>
                    <span className="text-primary">{service.value} vezes</span>
                  </div>
                  <div className="w-full bg-gray-50 h-3 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all duration-1000" 
                      style={{ width: `${(service.value / data.totalAppointments) * 100}%` }}
                    />
                  </div>
                </div>
              )) : (
                <div className="py-10 text-center text-gray-400 font-bold italic">Aguardando dados...</div>
              )}
           </div>
        </div>
      </div>
    </div>
  );
}
