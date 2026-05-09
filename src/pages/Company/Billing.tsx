import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { db } from '../../lib/firebase';
import { authenticatedFetch } from '../../lib/authenticatedFetch';
import { useToast } from '../../components/Toast';
import { collection, query, where, getDocs, doc, getDoc, orderBy } from 'firebase/firestore';
import { 
  CreditCard, 
  History, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Loader2, 
  ArrowUpRight,
  ShieldCheck,
  Calendar,
  Zap,
  Globe,
  Lock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

const PLANS = [
  {
    id: 'BASIC',
    name: 'Básico',
    price: 97.00,
    priceId: 'price_basic_id', // Replace with real one in production
    features: ['Até 2 Mil Profissionais', 'Agendamentos Ilimitados', 'Página de Agendamento', 'Suporte por Email']
  },
  {
    id: 'PRO',
    name: 'Pro',
    price: 197.00,
    priceId: 'price_pro_id', // Replace with real one in production
    features: ['Até 10 Mil Profissionais', 'Dashboard Avançado', 'Relatórios Customizados', 'Suporte Prioritário', 'Remover Marca']
  },
  {
    id: 'ENTERPRISE',
    name: 'Enterprise',
    price: 497.00,
    priceId: 'price_enterprise_id', // Replace with real one in production
    features: ['Profissionais Ilimitados', 'Múltiplas Unidades', 'API de Integração', 'Account Manager', 'Customização Total']
  }
];

export default function BillingPage() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const [subscription, setSubscription] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState<string | null>(null);
  const [company, setCompany] = useState<any>(null);

  useEffect(() => {
    async function loadBillingData() {
      if (!profile?.companyId) return;
      
      try {
        const [compSnap, subSnap, invSnap] = await Promise.all([
          getDoc(doc(db, 'companies', profile.companyId)),
          getDoc(doc(db, 'subscriptions', profile.companyId)),
          getDocs(query(
            collection(db, 'invoices'), 
            where('companyId', '==', profile.companyId),
            orderBy('createdAt', 'desc')
          ))
        ]);

        if (compSnap.exists()) setCompany(compSnap.data());
        if (subSnap.exists()) setSubscription(subSnap.data());
        setInvoices(invSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error("Error loading billing data:", err);
      } finally {
        setLoading(false);
      }
    }
    loadBillingData();
  }, [profile]);

  const handleCheckout = async (planId: string) => {
    const billingEmail =
      company?.ownerEmail || company?.contact?.email || profile?.email;
    if (!profile?.companyId || !billingEmail) {
      toast('Defina o e-mail de cobrança (empresa ou perfil) antes de assinar.', 'error');
      return;
    }

    setProcessing(planId);
    try {
      const response = await authenticatedFetch('/api/create-checkout-session', {
        method: 'POST',
        body: JSON.stringify({
          planId,
          companyId: profile.companyId,
          companyEmail: billingEmail,
          successUrl: `${window.location.origin}/dashboard/billing?success=true`,
          cancelUrl: `${window.location.origin}/dashboard/billing?canceled=true`,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao criar sessão de checkout');
      }
      if (data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Erro ao criar sessão de checkout');
      }
    } catch (err: any) {
      toast(err.message || 'Falha no checkout', 'error');
      setProcessing(null);
    }
  };

  const handlePortal = async () => {
    if (!company?.stripeCustomerId) return;

    setProcessing('portal');
    try {
      const response = await authenticatedFetch('/api/create-portal-session', {
        method: 'POST',
        body: JSON.stringify({
          customerId: company.stripeCustomerId,
          returnUrl: window.location.href,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Erro ao abrir o portal de cobrança');
      }
      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      toast(err.message || 'Não foi possível abrir o portal.', 'error');
      console.error(err);
      setProcessing(null);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center min-h-[400px]">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  );

  return (
    <div className="space-y-10 max-w-6xl pb-20">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Faturamento & Assinatura</h1>
        <p className="text-gray-500 font-medium">Gerencie seus planos, faturas e métodos de pagamento.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Current Subscription Status */}
        <div className="lg:col-span-2 space-y-8">
          <div className={cn(
            "p-8 rounded-[40px] border relative overflow-hidden transition-all shadow-xl",
            subscription?.status === 'active' 
              ? "bg-gradient-to-br from-gray-900 to-indigo-950 text-white border-white/10 shadow-indigo-100" 
              : "bg-white border-red-100 text-gray-900 shadow-red-50"
          )}>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "p-3 rounded-2xl",
                    subscription?.status === 'active' ? "bg-white/10" : "bg-red-50 text-red-600"
                  )}>
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-black text-lg uppercase tracking-tight">Plano Atual: {company?.planId || 'Testes (Trial)'}</h3>
                    <p className={cn(
                      "text-xs font-bold uppercase tracking-widest",
                      subscription?.status === 'active' ? "text-indigo-400" : "text-red-500"
                    )}>
                      Status: {subscription?.status === 'active' ? 'Ativo' : 'Pendente / Inativo'}
                    </p>
                  </div>
                </div>
                {company?.stripeCustomerId && (
                  <button 
                    onClick={handlePortal}
                    disabled={processing === 'portal'}
                    className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-all backdrop-blur-md flex items-center gap-2"
                  >
                    {processing === 'portal' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Gerenciar Pagamento'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 pt-8 border-t border-white/10">
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-50">Próxima Cobrança</p>
                  <div className="flex items-center gap-2 font-bold">
                    <Calendar className="w-4 h-4 opacity-50" />
                    <span>{subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString('pt-BR') : 'Sem data'}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-50">Valor Recorrente</p>
                  <p className="text-xl font-black">R$ {PLANS.find(p => p.id === company?.planId)?.price?.toFixed(2) || '0,00'}/mês</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[10px] font-black uppercase tracking-widest opacity-50">Renovação</p>
                  <p className="font-bold">{subscription?.cancelAtPeriodEnd ? 'Cancelamento Agendado' : 'Automática'}</p>
                </div>
              </div>
            </div>
            {subscription?.status === 'active' && (
              <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full blur-[100px] -mr-32 -mt-32"></div>
            )}
          </div>

          {/* Invoices List */}
          <div className="bg-white rounded-[40px] border border-gray-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <History className="w-5 h-5 text-gray-400" />
                <h3 className="font-black text-gray-900">Histórico de Faturas</h3>
              </div>
              <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">{invoices.length} faturas encontradas</span>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50/50">
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Data</th>
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Plano</th>
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Valor</th>
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest">Status</th>
                    <th className="px-8 py-4 text-[10px] font-black text-gray-400 uppercase tracking-widest text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {invoices.length > 0 ? invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50 transition-colors group">
                      <td className="px-8 py-5 text-sm font-bold text-gray-600">
                        {inv.createdAt?.toDate ? inv.createdAt.toDate().toLocaleDateString('pt-BR') : 'Recent'}
                      </td>
                      <td className="px-8 py-5 text-sm font-bold text-gray-900">Mensalidade {company?.planId}</td>
                      <td className="px-8 py-5 text-sm font-black text-gray-900">R$ {inv.amount?.toFixed(2)}</td>
                      <td className="px-8 py-5">
                        <span className="px-3 py-1 bg-green-50 text-green-700 text-[10px] font-black uppercase tracking-widest rounded-full border border-green-100">
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <a 
                          href={inv.invoiceUrl} 
                          target="_blank" 
                          rel="noreferrer"
                          className="inline-flex items-center gap-2 text-indigo-600 font-black text-[10px] uppercase tracking-widest hover:underline"
                        >
                          Ver PDF <ArrowUpRight className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={5} className="px-8 py-10 text-center text-gray-400 font-bold uppercase text-[10px] tracking-widest">
                        Nenhuma fatura encontrada
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Available Plans */}
        <div className="space-y-6">
          <h3 className="text-xl font-black text-gray-900 tracking-tight ml-2">Planos Disponíveis</h3>
          {PLANS.map((plan) => (
            <div 
              key={plan.id}
              className={cn(
                "p-8 rounded-[40px] border transition-all relative overflow-hidden group",
                company?.planId === plan.id 
                  ? "bg-indigo-50 border-indigo-200 ring-2 ring-indigo-600 ring-offset-4" 
                  : "bg-white border-gray-100 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-50"
              )}
            >
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-xl font-black text-gray-900">{plan.name}</h4>
                  {company?.planId === plan.id && (
                    <span className="bg-indigo-600 text-white text-[9px] font-black px-3 py-1 rounded-full uppercase tracking-widest">Atual</span>
                  )}
                </div>
                
                <div className="flex items-baseline gap-1 mb-8">
                  <span className="text-sm font-bold text-gray-400">R$</span>
                  <span className="text-4xl font-black text-gray-900">{plan.price}</span>
                  <span className="text-sm font-bold text-gray-400">/mês</span>
                </div>

                <ul className="space-y-3 mb-8">
                  {plan.features.map((feat, i) => (
                    <li key={i} className="flex items-center gap-3 text-sm font-bold text-gray-600">
                      <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                      {feat}
                    </li>
                  ))}
                </ul>

                <button 
                  onClick={() => handleCheckout(plan.id)}
                  disabled={company?.planId === plan.id || processing === plan.id}
                  className={cn(
                    "w-full py-4 rounded-2xl font-black uppercase text-xs tracking-widest transition-all flex items-center justify-center gap-2",
                    company?.planId === plan.id 
                      ? "bg-gray-100 text-gray-400 cursor-default" 
                      : "bg-gray-900 text-white hover:bg-black shadow-lg shadow-gray-200 active:scale-95"
                  )}
                >
                  {processing === plan.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : company?.planId === plan.id ? (
                    'Incluso no Plano'
                  ) : (
                    <>Selecionar {plan.name} <ArrowUpRight className="w-4 h-4" /></>
                  )}
                </button>
              </div>
            </div>
          ))}
          
          <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 text-center space-y-4">
             <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center mx-auto shadow-sm">
                <Lock className="w-6 h-6 text-slate-300" />
             </div>
             <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-relaxed">
               Pagamentos processados com segurança pelo <span className="text-indigo-600">Stripe</span>. 
               Seus dados financeiros não são armazenados em nossos servidores.
             </p>
          </div>
        </div>
      </div>
    </div>
  );
}
