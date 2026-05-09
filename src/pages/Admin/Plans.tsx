import React, { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  deleteDoc, 
  serverTimestamp,
  query,
  orderBy 
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Save, 
  X, 
  Loader2, 
  AlertCircle,
  Package,
  Check,
  Zap,
  Shield,
  ShieldOff
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { Plan } from '../../types';
import { createAuditLog } from '../../lib/audit';
import { useAuth, OperationType, handleFirestoreError } from '../../contexts/AuthContext';

export default function AdminPlans() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: 0,
    maxEmployees: 1,
    maxAppointments: 100,
    interval: 'monthly' as 'monthly' | 'yearly',
    features: ['Agendamento Online', 'Gestão de Clientes', 'Suporte via WhatsApp'],
    active: true
  });

  const defaultPlans = [
    { name: 'Gratuito', price: 0, maxEmployees: 1, maxAppointments: 50, description: 'Teste de 7 dias grátis', features: ['Agendamento Online', 'Perfil Público'] },
    { name: 'Básico', price: 49.90, maxEmployees: 3, maxAppointments: 200, description: 'Ideal para profissionais liberais', features: ['Gestão de Clientes', 'Controle Financeiro'] },
    { name: 'Profissional', price: 99.90, maxEmployees: 10, maxAppointments: 1000, description: 'Perfeito para pequenas empresas', features: ['Multi-unidades', 'QR Code'] },
    { name: 'Premium', price: 199.90, maxEmployees: 50, maxAppointments: 5000, description: 'Escala total para o seu negócio', features: ['Relatórios Avançados', 'API de Integração'] }
  ];

  useEffect(() => {
    loadPlans();
  }, []);

  async function loadPlans() {
    setLoading(true);
    try {
      const q = query(collection(db, 'plans'), orderBy('price', 'asc'));
      const querySnapshot = await getDocs(q);
      setPlans(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Plan)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'plans');
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (plan?: Plan) => {
    if (plan) {
      setEditingPlan(plan);
      setFormData({
        name: plan.name,
        description: plan.description,
        price: plan.price,
        maxEmployees: plan.maxEmployees,
        maxAppointments: plan.maxAppointments,
        interval: plan.interval,
        features: plan.features,
        active: plan.active
      });
    } else {
      setEditingPlan(null);
      setFormData({
        name: '',
        description: '',
        price: 0,
        maxEmployees: 1,
        maxAppointments: 100,
        interval: 'monthly',
        features: ['Agendamento Online', 'Gestão de Clientes'],
        active: true
      });
    }
    setIsModalOpen(true);
    setFormError('');
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    setFormLoading(true);
    setFormError('');

    try {
      const planId = editingPlan?.id || formData.name.toLowerCase().replace(/\s+/g, '-');
      const payload = {
        ...formData,
        updatedAt: serverTimestamp()
      };

      if (!editingPlan) {
        (payload as any).createdAt = serverTimestamp();
      }

      await setDoc(doc(db, 'plans', planId), payload, { merge: true });
      await createAuditLog(
        editingPlan ? 'UPDATE_PLAN' : 'CREATE_PLAN',
        planId,
        'SYSTEM',
        `Plano ${formData.name} ${editingPlan ? 'atualizado' : 'criado'}`
      );

      setIsModalOpen(false);
      loadPlans();
    } catch (err: any) {
      console.error("Save plan error:", err);
      setFormError(`Erro ao salvar plano: ${err.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const togglePlanActive = async (plan: Plan) => {
    try {
      await setDoc(doc(db, 'plans', plan.id), { active: !plan.active, updatedAt: serverTimestamp() }, { merge: true });
      loadPlans();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Excluir o plano ${name}?`)) return;
    try {
      await deleteDoc(doc(db, 'plans', id));
      await createAuditLog('DELETE_PLAN', id, 'SYSTEM', `Plano ${name} excluído`);
      loadPlans();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, 'plans/' + id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Gestão de Planos</h1>
          <p className="text-gray-500 font-medium">Defina os modelos de assinatura do SaaS.</p>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={async () => {
              if (confirm('Deseja criar os planos padrão do sistema?')) {
                for (const p of defaultPlans) {
                  const id = p.name.toLowerCase();
                  await setDoc(doc(db, 'plans', id), { ...p, active: true, interval: 'monthly', createdAt: serverTimestamp() });
                }
                loadPlans();
              }
            }}
            className="h-12 px-6 bg-slate-100 text-slate-600 rounded-xl font-bold flex items-center gap-2 hover:bg-slate-200 transition-all border border-slate-200"
          >
            Gerar Padrão
          </button>
          <button 
            onClick={() => handleOpenModal()}
            className="h-12 px-6 bg-primary text-white rounded-xl font-bold flex items-center gap-2 hover:bg-primary-dark transition-all shadow-lg"
          >
            <Plus className="w-5 h-5" />
            Novo Plano
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-20 flex justify-center">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
          </div>
        ) : plans.map((plan) => (
          <div key={plan.id} className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm hover:shadow-md transition-all relative overflow-hidden group">
            {!plan.active && (
              <div className="absolute top-4 right-4 px-2 py-1 bg-gray-100 text-gray-400 rounded text-[10px] font-black uppercase">
                Inativo
              </div>
            )}
            
            <div className="flex items-center gap-3 mb-6">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <Zap className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-black text-gray-900">{plan.name}</h3>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-widest">{plan.interval === 'monthly' ? 'Mensal' : 'Anual'}</p>
              </div>
            </div>

            <div className="mb-8">
              <span className="text-4xl font-black text-gray-900">R$ {plan.price.toFixed(2)}</span>
              <span className="text-gray-400 font-bold">/mês</span>
            </div>

            <ul className="space-y-4 mb-8">
              <li className="flex items-center gap-2 text-sm font-bold text-gray-700">
                <Check className="w-4 h-4 text-green-500" />
                Até {plan.maxEmployees} funcionários
              </li>
              <li className="flex items-center gap-2 text-sm font-bold text-gray-700">
                <Check className="w-4 h-4 text-green-500" />
                {plan.maxAppointments} agendamentos/mês
              </li>
              {plan.features.map((feature, i) => (
                <li key={i} className="flex items-center gap-2 text-sm font-medium text-gray-500">
                  <Check className="w-4 h-4 text-gray-300" />
                  {feature}
                </li>
              ))}
            </ul>

            <div className="flex items-center gap-2">
              <button 
                onClick={() => handleOpenModal(plan)}
                className="flex-1 py-3 bg-gray-50 text-gray-700 rounded-xl font-bold text-sm hover:bg-gray-100 transition-colors flex items-center justify-center gap-2"
              >
                <Edit2 className="w-4 h-4" />
                Editar
              </button>
              <button 
                onClick={() => togglePlanActive(plan)}
                className={cn(
                  "p-3 rounded-xl transition-colors",
                  plan.active ? "bg-amber-50 text-amber-500 hover:bg-amber-100" : "bg-green-50 text-green-500 hover:bg-green-100"
                )}
                title={plan.active ? "Desativar" : "Ativar"}
              >
                {plan.active ? <ShieldOff className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
              </button>
              <button 
                onClick={() => handleDelete(plan.id, plan.name)}
                className="p-3 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors"
                title="Excluir"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-lg shadow-2xl animate-in zoom-in duration-300 overflow-hidden">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between bg-gray-50">
              <h2 className="text-xl font-black text-gray-900">{editingPlan ? 'Editar Plano' : 'Novo Plano'}</h2>
              <button onClick={() => setIsModalOpen(false)}><X className="w-6 h-6" /></button>
            </div>

            <form onSubmit={handleSave} className="p-8 space-y-4">
              {formError && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold">{formError}</div>}
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Nome</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" 
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Preço (R$)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" 
                    value={formData.price}
                    onChange={e => setFormData({...formData, price: parseFloat(e.target.value)})}
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Máx Func.</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" 
                    value={formData.maxEmployees}
                    onChange={e => setFormData({...formData, maxEmployees: parseInt(e.target.value)})}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Agendamentos/Mês</label>
                  <input 
                    type="number" 
                    className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" 
                    value={formData.maxAppointments}
                    onChange={e => setFormData({...formData, maxAppointments: parseInt(e.target.value)})}
                  />
                </div>
              </div>

              <div className="flex items-center gap-4 py-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={formData.active}
                    onChange={e => setFormData({...formData, active: e.target.checked})}
                    className="w-5 h-5 rounded-lg border-gray-300 text-primary focus:ring-primary"
                  />
                  <span className="text-sm font-bold text-gray-700">Plano Ativo</span>
                </label>
              </div>

              <div className="pt-4 border-t border-gray-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2.5 text-sm font-bold text-gray-500">Cancelar</button>
                <button 
                  type="submit" 
                  disabled={formLoading}
                  className="px-8 py-2.5 bg-primary text-white rounded-xl font-bold flex items-center gap-2 disabled:opacity-50"
                >
                  {formLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar Plano
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
