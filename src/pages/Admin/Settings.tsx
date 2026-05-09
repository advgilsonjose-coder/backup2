import React, { useState, useEffect } from 'react';
import { 
  Save, 
  Loader2, 
  Shield, 
  Globe, 
  Settings as SettingsIcon,
  Mail,
  Bell
} from 'lucide-react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';

export default function AdminSettings() {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    systemName: 'SaaS Agendamentos',
    supportEmail: 'suporte@saas.com',
    maintenanceMode: false,
    enableRegistration: true,
    trialDays: 30,
    primaryColor: '#6366f1'
  });

  useEffect(() => {
    async function loadSettings() {
      try {
        const docSnap = await getDoc(doc(db, 'settings', 'global'));
        if (docSnap.exists()) {
          setFormData(prev => ({ ...prev, ...docSnap.data() }));
        }
      } catch (err) {
        console.error(err);
      }
    }
    loadSettings();
  }, []);

  const handleSave = async (e: any) => {
    e.preventDefault();
    setLoading(true);
    try {
      await setDoc(doc(db, 'settings', 'global'), formData, { merge: true });
      alert('Configurações salvas com sucesso!');
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar configurações.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      <div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Configurações Globais</h1>
        <p className="text-gray-500 font-medium">Controle os parâmetros gerais de funcionamento da plataforma.</p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center gap-3">
            <Globe className="w-5 h-5 text-primary" />
            <h2 className="font-black text-gray-900 uppercase tracking-widest text-xs">Geral</h2>
          </div>
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Nome do Sistema</label>
              <input 
                type="text" 
                className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold" 
                value={formData.systemName}
                onChange={e => setFormData({...formData, systemName: e.target.value})}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">E-mail de Suporte</label>
              <input 
                type="email" 
                className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold" 
                value={formData.supportEmail}
                onChange={e => setFormData({...formData, supportEmail: e.target.value})}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Dias de Teste (Trial)</label>
              <input 
                type="number" 
                className="w-full px-4 py-3 bg-gray-50 border-2 border-transparent rounded-xl focus:border-primary/20 focus:bg-white outline-none transition-all font-bold" 
                value={formData.trialDays}
                onChange={e => setFormData({...formData, trialDays: parseInt(e.target.value)})}
              />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="p-6 border-b border-gray-100 bg-gray-50/50 flex items-center gap-3">
            <Shield className="w-5 h-5 text-amber-500" />
            <h2 className="font-black text-gray-900 uppercase tracking-widest text-xs">Segurança e Regras</h2>
          </div>
          <div className="p-8 space-y-6">
            <label className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl cursor-pointer hover:bg-gray-100 transition-colors">
              <div>
                <p className="font-bold text-gray-900">Modo de Manutenção</p>
                <p className="text-xs text-gray-500">Bloqueia o acesso de todas as empresas ao painel.</p>
              </div>
              <input 
                type="checkbox" 
                className="w-6 h-6 rounded border-gray-300 text-primary focus:ring-primary"
                checked={formData.maintenanceMode}
                onChange={e => setFormData({...formData, maintenanceMode: e.target.checked})}
              />
            </label>

            <label className="flex items-center justify-between p-4 bg-gray-50 rounded-2xl cursor-pointer hover:bg-gray-100 transition-colors">
              <div>
                <p className="font-bold text-gray-900">Permitir Novos Cadastros (SaaS)</p>
                <p className="text-xs text-gray-500">Habilita ou desabilita a página de registro público.</p>
              </div>
              <input 
                type="checkbox" 
                className="w-6 h-6 rounded border-gray-300 text-primary focus:ring-primary"
                checked={formData.enableRegistration}
                onChange={e => setFormData({...formData, enableRegistration: e.target.checked})}
              />
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-4">
          <button 
            type="submit" 
            disabled={loading}
            className="px-10 py-4 bg-gray-900 text-white rounded-2xl font-bold flex items-center gap-3 hover:bg-black transition-all shadow-xl shadow-gray-200 disabled:opacity-50"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
            Salvar Alterações
          </button>
        </div>
      </form>
    </div>
  );
}
