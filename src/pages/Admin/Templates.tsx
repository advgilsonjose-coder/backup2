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
  Layout,
  Briefcase,
  Clock,
  DollarSign
} from 'lucide-react';
import { NicheTemplate } from '../../types';
import { createAuditLog } from '../../lib/audit';
import { useAuth, OperationType, handleFirestoreError } from '../../contexts/AuthContext';

export default function AdminTemplates() {
  const [templates, setTemplates] = useState<NicheTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NicheTemplate | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    segment: 'Geral',
    description: '',
    active: true,
    scope: 'GLOBAL' as 'GLOBAL' | 'SPECIFIC',
    linkedCompanyIds: [] as string[],
    services: [
      { name: 'Serviço Base', description: 'Descrição do serviço', duration: 30, price: 50, category: 'Geral' }
    ]
  });

  const [companies, setCompanies] = useState<any[]>([]);

  useEffect(() => {
    loadTemplates();
    loadCompanies();
  }, []);

  async function loadCompanies() {
    try {
      const snap = await getDocs(collection(db, 'companies'));
      setCompanies(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error(err);
    }
  }

  async function loadTemplates() {
    setLoading(true);
    try {
      const querySnapshot = await getDocs(query(collection(db, 'niche_templates'), orderBy('name', 'asc')));
      setTemplates(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as NicheTemplate)));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'niche_templates');
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (template?: NicheTemplate) => {
    if (template) {
      setEditingTemplate(template);
      setFormData({
        name: template.name,
        segment: template.segment || template.niche || 'Geral',
        description: template.description || '',
        active: template.active,
        scope: template.scope || 'GLOBAL',
        linkedCompanyIds: template.linkedCompanyIds || [],
        services: template.services || []
      });
    } else {
      setEditingTemplate(null);
      setFormData({
        name: '',
        segment: 'Geral',
        description: '',
        active: true,
        scope: 'GLOBAL',
        linkedCompanyIds: [],
        services: []
      });
    }
    setIsModalOpen(true);
  };

  const handleAddService = () => {
    setFormData({
      ...formData,
      services: [...formData.services, { name: '', description: '', duration: 30, price: 0, category: 'Geral' }]
    });
  };

  const handleRemoveService = (index: number) => {
    setFormData({
      ...formData,
      services: formData.services.filter((_, i) => i !== index)
    });
  };

  const handleServiceChange = (index: number, field: string, value: any) => {
    const updatedServices = [...formData.services];
    updatedServices[index] = { ...updatedServices[index], [field]: value };
    setFormData({ ...formData, services: updatedServices });
  };

  const handleSave = async (e: any) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const templateId = editingTemplate?.id || doc(collection(db, 'niche_templates')).id;
      const payload = {
        ...formData,
        niche: formData.segment, // Sync niche with segment
        updatedAt: serverTimestamp()
      };
      if (!editingTemplate) (payload as any).createdAt = serverTimestamp();

      await setDoc(doc(db, 'niche_templates', templateId), payload, { merge: true });
      await createAuditLog(
        editingTemplate ? 'UPDATE_TEMPLATE' : 'CREATE_TEMPLATE',
        templateId,
        'SYSTEM',
        `Template de Nicho ${formData.name} salvo com sucesso`
      );
      setIsModalOpen(false);
      loadTemplates();
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar template. Verifique o console.');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Templates de Segmento</h1>
          <p className="text-gray-500 font-medium">Estruturas prontas para novas empresas.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="h-12 px-6 bg-gray-900 text-white rounded-xl font-bold flex items-center gap-2 hover:bg-black transition-all shadow-lg"
        >
          <Plus className="w-5 h-5" />
          Novo Template
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 overflow-hidden shadow-sm">
        <table className="w-full text-left">
          <thead className="bg-gray-50/50 border-b border-gray-100">
            <tr className="text-[10px] text-gray-400 font-black uppercase tracking-widest">
              <th className="px-8 py-4">Template</th>
              <th className="px-8 py-4">Segmento</th>
              <th className="px-8 py-4">Serviços</th>
              <th className="px-8 py-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr><td colSpan={4} className="py-20 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" /></td></tr>
            ) : templates.map((tpl) => (
              <tr key={tpl.id} className="hover:bg-gray-50/30 transition-colors group">
                <td className="px-8 py-5">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-400 flex items-center justify-center">
                      <Layout className="w-5 h-5" />
                    </div>
                    <span className="font-bold text-gray-900">{tpl.name}</span>
                  </div>
                </td>
                <td className="px-8 py-5 text-xs font-black text-gray-500 uppercase tracking-widest">{tpl.segment || tpl.niche}</td>
                <td className="px-8 py-5 text-sm font-bold text-gray-400">{tpl.services?.length || 0} base</td>
                <td className="px-8 py-5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button onClick={() => handleOpenModal(tpl)} className="p-2 text-gray-400 hover:bg-gray-100 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                    <button className="p-2 text-gray-400 hover:bg-red-50 hover:text-red-500 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col animate-in zoom-in duration-300">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-xl font-black">{editingTemplate ? 'Editar Template' : 'Novo Template'}</h2>
              <button onClick={() => setIsModalOpen(false)}><X className="w-6 h-6" /></button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-8 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Nome do Template</label>
                  <input type="text" className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Segmento</label>
                  <select className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold" value={formData.segment} onChange={e => setFormData({...formData, segment: e.target.value})} >
                    <option value="Serviços">Serviços</option>
                    <option value="Saúde">Saúde</option>
                    <option value="Bem-estar">Bem-estar</option>
                    <option value="Educação">Educação</option>
                    <option value="Beleza">Beleza</option>
                    <option value="Gastronomia">Gastronomia</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-gray-400 uppercase">Escopo</label>
                  <select className="w-full px-4 py-2.5 bg-gray-50 border-0 rounded-xl font-bold font-mono" value={formData.scope} onChange={e => setFormData({...formData, scope: e.target.value as any})} >
                    <option value="GLOBAL">Global (Todas as Empresas)</option>
                    <option value="SPECIFIC">Específico (Selecionar Empresas)</option>
                  </select>
                </div>
                {formData.scope === 'SPECIFIC' && (
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-gray-400 uppercase">Vincular Empresas</label>
                    <div className="bg-gray-50 rounded-xl p-2 max-h-32 overflow-y-auto space-y-1">
                      {companies.map(company => (
                        <label key={company.id} className="flex items-center gap-2 px-2 py-1 hover:bg-gray-100 rounded-lg cursor-pointer transition-all">
                          <input 
                            type="checkbox" 
                            checked={formData.linkedCompanyIds.includes(company.id)}
                            onChange={(e) => {
                              const newIds = e.target.checked 
                                ? [...formData.linkedCompanyIds, company.id]
                                : formData.linkedCompanyIds.filter(id => id !== company.id);
                              setFormData({ ...formData, linkedCompanyIds: newIds });
                            }}
                            className="rounded border-gray-300 text-primary focus:ring-primary h-3 w-3"
                          />
                          <span className="text-[10px] font-bold text-gray-700 truncate">{company.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-6 border-t border-gray-100">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xs font-black text-gray-900 uppercase">Serviços Iniciais</h3>
                  <button type="button" onClick={handleAddService} className="text-primary text-xs font-bold flex items-center gap-1 hover:underline">
                    <Plus className="w-3 h-3" /> Adicionar Serviço
                  </button>
                </div>

                <div className="space-y-3">
                  {formData.services.map((service, idx) => (
                    <div key={idx} className="p-4 bg-gray-50 rounded-2xl flex flex-col gap-3">
                      <div className="flex gap-3">
                        <input 
                          type="text" 
                          placeholder="Nome do Serviço" 
                          className="flex-1 px-3 py-2 bg-white border border-gray-100 rounded-lg text-xs font-bold"
                          value={service.name}
                          onChange={e => handleServiceChange(idx, 'name', e.target.value)}
                        />
                        <button type="button" onClick={() => handleRemoveService(idx)} className="text-red-400 p-2 hover:bg-white rounded-lg"><X className="w-4 h-4" /></button>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-100 rounded-lg">
                          <Clock className="w-3.5 h-3.5 text-gray-400" />
                          <input type="number" className="w-full text-[10px] font-black outline-none" value={service.duration} onChange={e => handleServiceChange(idx, 'duration', parseInt(e.target.value))} />
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-100 rounded-lg">
                          <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                          <input type="number" step="0.1" className="w-full text-[10px] font-black outline-none" value={service.price} onChange={e => handleServiceChange(idx, 'price', parseFloat(e.target.value))} />
                        </div>
                        <div className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-100 rounded-lg">
                          <Briefcase className="w-3.5 h-3.5 text-gray-400" />
                          <input type="text" className="w-full text-[10px] font-black outline-none" placeholder="Categoria" value={service.category} onChange={e => handleServiceChange(idx, 'category', e.target.value)} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-6 border-t border-gray-100 flex justify-end gap-3">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2.5 text-sm font-bold text-gray-500">Cancelar</button>
                <button type="submit" disabled={formLoading} className="px-8 py-2.5 bg-gray-900 text-white rounded-xl font-bold flex items-center gap-2">
                  {formLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  Salvar Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
