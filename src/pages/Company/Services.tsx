import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, Timestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Plus, Search, MoreHorizontal, Clock, DollarSign, Trash2, Edit2, Loader2, X } from 'lucide-react';
import { formatCurrency, cn } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

export default function CompanyServices() {
  const { profile } = useAuth();
  const [services, setServices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    duration: '30',
    description: '',
    category: ''
  });

  useEffect(() => {
    let unsubscribe: () => void;
    if (!profile?.companyId) return;

    setLoading(true);
    const q = query(
      collection(db, 'services'), 
      where('companyId', '==', profile.companyId)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      setServices(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      setLoading(false);
    }, (err) => {
      console.error('Error in services snapshot:', err);
      setLoading(false);
    });

    return () => unsubscribe && unsubscribe();
  }, [profile]);

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!profile?.companyId || saving) return;

    setSaving(true);
    const data = {
      name: formData.name.toUpperCase().trim(),
      price: parseFloat(String(formData.price).replace(',', '.')) || 0,
      duration: parseInt(String(formData.duration)) || 30,
      description: formData.description,
      category: formData.category.toUpperCase().trim(),
      companyId: profile.companyId,
      active: true,
      updatedAt: Timestamp.now()
    };

    try {
      if (editingService) {
        await updateDoc(doc(db, 'services', editingService.id), data);
      } else {
        await addDoc(collection(db, 'services'), { ...data, createdAt: Timestamp.now() });
      }
      setIsModalOpen(false);
      setEditingService(null);
      setFormData({ name: '', price: '', duration: '30', description: '', category: '' });
    } catch (err) {
      console.error('Error saving service:', err);
      alert('Erro ao salvar o serviço. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Excluir este serviço?')) return;
    await deleteDoc(doc(db, 'services', id));
    setServices(prev => prev.filter(s => s.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Serviços</h1>
          <p className="text-gray-500 font-medium">Gerencie o que você oferece aos seus clientes.</p>
        </div>
        <button 
          onClick={() => { setEditingService(null); setFormData({ name: '', price: '', duration: '30', description: '', category: '' }); setIsModalOpen(true); }}
          className="h-12 px-6 bg-primary text-white rounded-xl font-bold flex items-center gap-2 hover:bg-primary-dark transition-all transform hover:scale-[1.02] shadow-lg shadow-primary/20"
        >
          <Plus className="w-5 h-5" />
          Novo Serviço
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {loading ? (
          [1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-slate-50 animate-pulse rounded-xl border border-slate-100" />
          ))
        ) : services.map((service) => (
          <motion.div 
            key={service.id}
            layout
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm group hover:border-indigo-300 transition-all relative flex flex-col justify-between h-44"
          >
            <div>
              <div className="flex justify-between items-start mb-2">
                <span className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded uppercase tracking-widest">
                  {service.category || 'GERAL'}
                </span>
                <div className="flex gap-1">
                  <button 
                    onClick={() => { setEditingService(service); setFormData({ name: service.name, price: service.price.toString(), duration: service.duration.toString(), description: service.description || '', category: service.category || '' }); setIsModalOpen(true); }}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors border border-transparent hover:border-indigo-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => handleDelete(service.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors border border-transparent hover:border-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              
              <h3 className="text-sm font-black text-slate-900 mb-1 leading-tight">{service.name}</h3>
              <p className="text-[11px] text-slate-500 font-medium mb-3 line-clamp-2 leading-relaxed">{service.description || 'Sem descrição detalhada.'}</p>
            </div>
            
            <div className="flex items-center justify-between pt-3 border-t border-slate-50 mt-auto">
              <div className="flex items-center gap-1.5 text-slate-400 font-bold">
                <Clock className="w-3 h-3" />
                <span className="text-[10px] uppercase tracking-wider">{service.duration} MIN</span>
              </div>
              <p className="text-sm font-black text-slate-900 tracking-tight">{formatCurrency(service.price)}</p>
            </div>
          </motion.div>
        ))}

        {services.length === 0 && !loading && (
          <div className="col-span-full py-20 text-center flex flex-col items-center border-2 border-dashed border-gray-100 rounded-4xl">
             <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mb-4">
                <Plus className="w-10 h-10 text-gray-200" />
             </div>
             <p className="text-gray-400 font-bold mb-2">Você ainda não cadastrou serviços.</p>
             <button 
               onClick={() => setIsModalOpen(true)}
               className="text-primary font-bold hover:underline"
             >
               Clique para começar
             </button>
          </div>
        )}
      </div>

      {/* Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
              onClick={() => setIsModalOpen(false)}
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-lg rounded-4xl shadow-2xl relative z-10 overflow-hidden"
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-gray-50/50">
                <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                  {editingService ? 'Editar Serviço' : 'Novo Serviço'}
                </h2>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-gray-100 rounded-full text-gray-400"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Nome do Serviço</label>
                  <input 
                    type="text" 
                    required
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    placeholder="Ex: Consulta Geral, Atendimento Especializado"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Preço (R$)</label>
                    <input 
                      type="number" 
                      required
                      step="0.01"
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium text-lg text-primary font-black"
                      placeholder="0,00"
                      value={formData.price}
                      onChange={(e) => setFormData({...formData, price: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">Duração (min)</label>
                    <select 
                      className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                      value={formData.duration}
                      onChange={(e) => setFormData({...formData, duration: e.target.value})}
                    >
                      <option value="15">15 min</option>
                      <option value="30">30 min</option>
                      <option value="45">45 min</option>
                      <option value="60">60 min</option>
                      <option value="90">90 min</option>
                      <option value="120">120 min</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Categoria (Opcional)</label>
                  <input 
                    type="text" 
                    className="w-full h-12 px-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium"
                    placeholder="Ex: Estética, Saúde, Cuidado"
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                  />
                </div>

                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Descrição</label>
                  <textarea 
                    className="w-full p-4 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-primary/20 outline-none font-medium h-32 resize-none"
                    placeholder="Descreva o que está incluso no serviço..."
                    value={formData.description}
                    onChange={(e) => setFormData({...formData, description: e.target.value})}
                  />
                </div>

                <button 
                  type="submit"
                  disabled={saving}
                  className="w-full h-14 bg-primary text-white rounded-2xl font-bold text-lg hover:bg-primary-dark transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-xl shadow-primary/20 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      SALVANDO...
                    </>
                  ) : (
                    editingService ? 'Salvar Alterações' : 'Criar Serviço'
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
