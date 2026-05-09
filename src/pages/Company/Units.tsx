import React, { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { collection, query, where, onSnapshot, addDoc, updateDoc, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { Unit } from '../../types';
import { Plus, MapPin, Trash2, Edit2, X, Phone, Building2, Map, Loader2, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';

export default function CompanyUnits() {
  const { profile } = useAuth();
  const [units, setUnits] = useState<Unit[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    phone: '',
    active: true
  });

  useEffect(() => {
    let unsubscribe: () => void;
    if (!profile?.companyId) return;

    setLoading(true);
    const q = query(
      collection(db, 'units'), 
      where('companyId', '==', profile.companyId)
    );

    unsubscribe = onSnapshot(q, (snapshot) => {
      setUnits(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Unit)));
      setLoading(false);
    }, (err) => {
      console.error('Error in units snapshot:', err);
      setLoading(false);
    });

    return () => unsubscribe && unsubscribe();
  }, [profile?.companyId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.companyId) return;
    setFormLoading(true);
    try {
      const data = {
        ...formData,
        name: formData.name.toUpperCase().trim(),
        address: formData.address.toUpperCase().trim(),
        updatedAt: serverTimestamp()
      };

      if (editingUnit) {
        await updateDoc(doc(db, 'units', editingUnit.id), data);
        alert('UNIDADE ATUALIZADA!');
      } else {
        await addDoc(collection(db, 'units'), {
          ...data,
          companyId: profile.companyId,
          createdAt: serverTimestamp()
        });
        alert('UNIDADE CRIADA!');
      }
      setIsModalOpen(false);
      setEditingUnit(null);
      setFormData({ name: '', address: '', phone: '', active: true });
    } catch (err) {
      console.error('Error saving unit:', err);
      alert('ERRO AO SALVAR UNIDADE.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Deseja realmente excluir esta unidade?')) return;
    try {
      await deleteDoc(doc(db, 'units', id));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUnits = units.filter(u =>
    (u.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase">GERENCIAR UNIDADES</h1>
          <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Multi-unidades e filiais da sua empresa</p>
        </div>
        <button 
          onClick={() => { setEditingUnit(null); setFormData({ name: '', address: '', phone: '', active: true }); setIsModalOpen(true); }}
          className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-xl shadow-indigo-200"
        >
          <Plus className="w-4 h-4" />
          NOVA UNIDADE
        </button>
      </div>

      <div className="bg-white rounded-[32px] p-6 shadow-sm border border-slate-100">
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="BUSCAR UNIDADE PELO NOME..."
            className="w-full pl-11 pr-4 py-4 bg-slate-50 border border-transparent rounded-2xl focus:bg-white focus:border-indigo-100 outline-none font-bold text-xs uppercase tracking-wider transition-all"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4">
            <Loader2 className="w-10 h-10 text-indigo-600 animate-spin" />
            <p className="text-xs font-black text-slate-400 uppercase tracking-widest">CARREGANDO UNIDADES...</p>
          </div>
        ) : filteredUnits.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <AnimatePresence>
              {filteredUnits.map((unit) => (
                <motion.div 
                  key={unit.id}
                  layout
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="bg-white rounded-3xl p-6 border border-slate-100 shadow-lg shadow-slate-100/50 hover:shadow-indigo-100/50 transition-all group"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-2">
                       <button 
                        onClick={() => { setEditingUnit(unit); setFormData({ name: unit.name, address: unit.address, phone: unit.phone, active: unit.active }); setIsModalOpen(true); }}
                        className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all border border-transparent hover:border-indigo-100"
                        title="Editar"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(unit.id)}
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"
                        title="Excluir"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-tight mb-4">{unit.name}</h3>
                  
                  <div className="space-y-3">
                    <div className="flex items-start gap-3 text-slate-500 font-bold text-[10px] uppercase tracking-wide">
                      <MapPin className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
                      <span className="leading-relaxed">{unit.address}</span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500 font-bold text-[10px] uppercase tracking-wide">
                      <Phone className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
                      <span>{unit.phone}</span>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                       <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">STATUS</span>
                       <span className={cn(
                        "px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest",
                        unit.active ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                       )}>
                        {unit.active ? 'ATIVO' : 'INATIVO'}
                       </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-[2rem] flex items-center justify-center mb-6 border border-slate-100">
               <Map className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-black text-slate-400 uppercase tracking-tight">Nenhuma unidade cadastrada</h3>
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-2">Clique no botão acima para adicionar sua primeira filial.</p>
          </div>
        )}
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="p-8 pb-0 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                    {editingUnit ? 'EDITAR UNIDADE' : 'NOVA UNIDADE'}
                  </h2>
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Prencha os dados da filial</p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="w-10 h-10 flex items-center justify-center text-slate-400 hover:bg-slate-50 rounded-2xl transition-colors">
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="grid grid-cols-1 gap-6">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">NOME DA UNIDADE / FILIAL</label>
                    <input 
                      type="text" 
                      required
                      placeholder="EX: UNIDADE CENTRO"
                      className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-indigo-100 focus:bg-white outline-none transition-all font-bold text-xs uppercase"
                      value={formData.name}
                      onChange={(e) => setFormData({...formData, name: e.target.value})}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">ENDEREÇO COMPLETO</label>
                    <div className="relative">
                       <MapPin className="absolute left-4 top-4 w-4 h-4 text-slate-400" />
                       <textarea 
                        required
                        placeholder="RUA, NÚMERO, BAIRRO, CIDADE - ESTADO"
                        rows={3}
                        className="w-full pl-12 pr-5 py-4 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-indigo-100 focus:bg-white outline-none transition-all font-bold text-xs uppercase"
                        value={formData.address}
                        onChange={(e) => setFormData({...formData, address: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-wider ml-1">TELEFONE / WHATSAPP</label>
                      <input 
                        type="text" 
                        required
                        placeholder="(00) 00000-0000"
                        className="w-full px-5 py-4 bg-slate-50 border-2 border-transparent rounded-2xl focus:border-indigo-100 focus:bg-white outline-none transition-all font-bold text-xs"
                        value={formData.phone}
                        onChange={(e) => setFormData({...formData, phone: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1.5 flex flex-col justify-end pb-1 px-4">
                      <label className="flex items-center gap-2 cursor-pointer group">
                        <div className="relative">
                          <input 
                            type="checkbox"
                            className="sr-only peer"
                            checked={formData.active}
                            onChange={(e) => setFormData({...formData, active: e.target.checked})}
                          />
                          <div className="w-10 h-5 bg-gray-200 rounded-full peer peer-checked:bg-green-500 transition-all after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-5"></div>
                        </div>
                        <span className="text-[10px] font-black text-slate-600 uppercase tracking-tight group-hover:text-indigo-600 transition-colors">UNIDADE ATIVA</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div className="flex gap-4 pt-4 pb-4">
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-6 py-4 rounded-2xl text-xs font-black text-slate-400 uppercase tracking-widest hover:bg-slate-50 transition-colors"
                  >
                    CANCELAR
                  </button>
                  <button 
                    type="submit"
                    disabled={formLoading}
                    className="flex-3 bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-xl shadow-indigo-200 flex items-center justify-center gap-2"
                  >
                    {formLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : editingUnit ? 'ATUALIZAR DADOS' : 'CRIAR UNIDADE'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
