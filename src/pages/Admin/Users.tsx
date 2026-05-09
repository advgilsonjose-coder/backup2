import React, { useState, useEffect } from 'react';
import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where,
  serverTimestamp 
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { authenticatedFetch } from '../../lib/authenticatedFetch';
import { UserProfile, UserRole } from '../../types';
import { 
  UserPlus, 
  Search, 
  Filter, 
  Edit2, 
  Trash2, 
  Lock, 
  CheckCircle, 
  XCircle,
  MoreVertical,
  Building2,
  Mail,
  User,
  Shield
} from 'lucide-react';
import { cn } from '../../lib/utils';

export default function AdminUsers() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  const [formData, setFormData] = useState({
    displayName: '',
    email: '',
    password: '',
    phone: '',
    cpf: '',
    role: UserRole.COMPANY_OWNER,
    companyId: '',
    active: true
  });

  const [activeTab, setActiveTab] = useState<'ALL' | 'ADMIN' | 'COMPANY' | 'CUSTOMER'>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      const companiesSnap = await getDocs(collection(db, 'companies'));
      
      setUsers(usersSnap.docs.map(doc => ({ uid: doc.id, ...doc.data() } as UserProfile)));
      setCompanies(companiesSnap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  const handleOpenModal = (user?: UserProfile) => {
    if (user) {
      setEditingUser(user);
      setFormData({
        displayName: user.displayName || '',
        email: user.email || '',
        password: '', // Don't show password
        phone: user.phone || '',
        cpf: user.cpf || '',
        role: user.role,
        companyId: user.companyId || '',
        active: user.active !== false
      });
    } else {
      setEditingUser(null);
      setFormData({
        displayName: '',
        email: '',
        password: '',
        phone: '',
        cpf: '',
        role: UserRole.COMPANY_OWNER,
        companyId: '',
        active: true
      });
    }
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      if (editingUser) {
        // Update existing user in Firestore
        await updateDoc(doc(db, 'users', editingUser.uid), {
          displayName: formData.displayName,
          email: formData.email.toLowerCase(), // Allowing email edit was requested
          phone: formData.phone,
          cpf: formData.cpf,
          role: formData.role,
          companyId: formData.companyId,
          active: formData.active,
          updatedAt: serverTimestamp()
        });
      } else {
        // Create new user
        // 1. Call API to create Auth user
        const res = await authenticatedFetch('/api/admin/users', {
          method: 'POST',
          body: JSON.stringify(formData),
        });
        
        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Erro ao criar usuário no Auth');
        }

        const { uid } = await res.json();

        // 2. Create User Profile in Firestore
        await setDoc(doc(db, 'users', uid), {
          uid,
          email: formData.email.toLowerCase(),
          displayName: formData.displayName,
          phone: formData.phone,
          cpf: formData.cpf,
          role: formData.role,
          companyId: formData.companyId,
          active: formData.active,
          firstLogin: true, 
          createdAt: serverTimestamp()
        });
      }
      
      await loadData();
      setShowModal(false);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggleStatus = async (user: UserProfile) => {
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        active: !user.active
      });
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (uid: string) => {
    if (!confirm('Tem certeza? Isso excluirá o usuário permanentemente.')) return;
    try {
      // 1. Delete from Auth (via API)
      await authenticatedFetch(`/api/admin/users/${uid}`, {
        method: 'DELETE',
      });
      // 2. Delete from Firestore
      await deleteDoc(doc(db, 'users', uid));
      await loadData();
    } catch (err) {
      console.error(err);
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.displayName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.cpf?.includes(searchTerm);
    
    const matchesTab = 
      activeTab === 'ALL' || 
      (activeTab === 'ADMIN' && u.role === UserRole.MASTER_ADMIN) ||
      (activeTab === 'COMPANY' && (u.role === UserRole.COMPANY_OWNER || u.role === UserRole.EMPLOYEE)) ||
      (activeTab === 'CUSTOMER' && u.role === UserRole.CUSTOMER);

    const matchesStatus = 
      filterStatus === 'ALL' ||
      (filterStatus === 'ACTIVE' && u.active !== false) ||
      (filterStatus === 'INACTIVE' && u.active === false);

    return matchesSearch && matchesTab && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight">Gestão de Usuários</h1>
          <p className="text-sm md:text-base text-gray-500 font-medium">Administre os acessos de admins, empresas e funcionários.</p>
        </div>
        <button 
          onClick={() => handleOpenModal()}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-900 text-white rounded-2xl font-bold hover:bg-black transition-all shadow-xl shadow-gray-200"
        >
          <UserPlus className="w-5 h-5" />
          Novo Usuário
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden text-sm">
        <div className="p-4 bg-gray-50/50 border-b border-gray-100 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide -mx-4 px-4 md:mx-0 md:px-0">
              {(['ALL', 'ADMIN', 'COMPANY', 'CUSTOMER'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-[10px] md:text-xs font-black uppercase tracking-widest transition-all whitespace-nowrap",
                    activeTab === tab 
                      ? "bg-gray-900 text-white shadow-lg" 
                      : "bg-white text-gray-500 hover:bg-gray-100"
                  )}
                >
                  {tab === 'ALL' ? 'Todos' : tab === 'ADMIN' ? 'Admins' : tab === 'COMPANY' ? 'Empresas' : 'Clientes'}
                </button>
              ))}
            </div>

            <div className="hidden md:flex flex-1" />

            <select 
              className="w-full md:w-auto px-4 py-2 bg-white border border-gray-100 rounded-xl text-[10px] font-black uppercase outline-none"
              value={filterStatus}
              onChange={e => setFilterStatus(e.target.value as any)}
            >
              <option value="ALL">Todos Status</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
            </select>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 w-full md:max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input 
                type="text" 
                placeholder="Buscar usuário..."
                className="w-full pl-10 pr-4 py-3 md:py-2 border border-gray-100 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 text-sm"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
            </div>
            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest hidden md:block">{filteredUsers.length} usuários</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-gray-50/30 text-[10px] font-black text-gray-400 uppercase tracking-widest border-b border-gray-100">
                <th className="px-8 py-4">Usuário</th>
                <th className="px-8 py-4">Cargo</th>
                <th className="px-8 py-4">Empresa</th>
                <th className="px-8 py-4">Status</th>
                <th className="px-8 py-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 font-medium">
              {filteredUsers.map((user) => (
                <tr key={user.uid} className="hover:bg-gray-50/20 transition-colors whitespace-nowrap overflow-x-auto scrollbar-hide">
                  <td className="px-4 md:px-8 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-gray-100 flex items-center justify-center text-primary font-black uppercase shrink-0">
                        {user.displayName?.charAt(0)}
                      </div>
                      <div>
                        <p className="font-bold text-gray-900 text-sm md:text-base truncate max-w-[150px] md:max-w-none">{user.displayName}</p>
                        <p className="text-[10px] md:text-xs text-gray-400 truncate max-w-[150px] md:max-w-none">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 md:px-8 py-4">
                    <span className={cn(
                      "px-2 py-1 rounded-lg text-[9px] md:text-[10px] font-black uppercase tracking-tighter",
                      user.role === UserRole.MASTER_ADMIN ? "bg-amber-50 text-amber-600" :
                      user.role === UserRole.COMPANY_OWNER ? "bg-blue-50 text-blue-600" :
                      "bg-gray-100 text-gray-600"
                    )}>
                      {user.role.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-4 md:px-8 py-4 text-xs md:text-sm">
                    <div className="flex items-center gap-2 text-gray-500">
                      <Building2 className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-[100px] md:max-w-none">{user.companyId ? companies.find(c => c.id === user.companyId)?.name || 'Empresa Excluída' : 'Livre'}</span>
                    </div>
                  </td>
                  <td className="px-4 md:px-8 py-4">
                    <button 
                      onClick={() => handleToggleStatus(user)}
                      className={cn(
                        "flex items-center gap-1.5 px-2 md:px-3 py-1 rounded-full text-[9px] md:text-[10px] font-black transition-all",
                        user.active !== false ? "bg-green-50 text-green-600" : "bg-red-50 text-red-600"
                      )}
                    >
                      {user.active !== false ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                      <span className="hidden md:inline">{user.active !== false ? 'ATIVO' : 'INATIVO'}</span>
                    </button>
                  </td>
                  <td className="px-4 md:px-8 py-4 text-right">
                    <div className="flex items-center justify-end gap-1 md:gap-2">
                      <button 
                        onClick={() => handleOpenModal(user)}
                        className="p-1.5 md:p-2 text-gray-400 hover:text-primary transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleDelete(user.uid)}
                        className="p-1.5 md:p-2 text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal CRUD */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-200">
            <div className="p-8 border-b border-gray-100 bg-gray-50/50">
              <h2 className="text-2xl font-black text-gray-900 tracking-tight">
                {editingUser ? 'Editar Usuário' : 'Novo Usuário'}
              </h2>
              <p className="text-gray-500 font-medium tracking-wide">
                Preencha os dados de acesso do colaborador.
              </p>
            </div>
            
            <form onSubmit={handleSubmit} className="p-8 space-y-5">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Nome Completo</label>
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input 
                    type="text" required
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                    value={formData.displayName}
                    onChange={e => setFormData({...formData, displayName: e.target.value})}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Telefone</label>
                  <input 
                    type="tel"
                    className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all font-mono"
                    value={formData.phone}
                    onChange={e => setFormData({...formData, phone: e.target.value})}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">CPF</label>
                  <input 
                    type="text"
                    className="w-full px-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all font-mono"
                    value={formData.cpf}
                    onChange={e => setFormData({...formData, cpf: e.target.value})}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">E-mail de Login</label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input 
                    type="email" required
                    className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                    value={formData.email}
                    onChange={e => setFormData({...formData, email: e.target.value})}
                  />
                </div>
                {editingUser && <p className="text-[10px] text-amber-600 font-bold ml-1 uppercase">Atenção: A edição do e-mail não altera o login no sistema.</p>}
              </div>

              {!editingUser && (
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Senha Inicial</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input 
                      type="password" required
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none focus:bg-white focus:ring-2 focus:ring-primary/10 transition-all"
                      value={formData.password}
                      onChange={e => setFormData({...formData, password: e.target.value})}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Cargo / Role</label>
                  <div className="relative">
                    <Shield className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <select 
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none appearance-none"
                      value={formData.role}
                      onChange={e => setFormData({...formData, role: e.target.value as UserRole})}
                    >
                      <option value={UserRole.COMPANY_OWNER}>Empresa (Owner)</option>
                      <option value={UserRole.EMPLOYEE}>Funcionário</option>
                      <option value={UserRole.CUSTOMER}>Cliente (Final)</option>
                      <option value={UserRole.MASTER_ADMIN}>Master Admin</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Vincular Empresa</label>
                  <div className="relative">
                    <Building2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <select 
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-2xl font-bold outline-none appearance-none"
                      value={formData.companyId}
                      onChange={e => setFormData({...formData, companyId: e.target.value})}
                    >
                      <option value="">Nenhuma (Global)</option>
                      {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-4 flex gap-3">
                <button 
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 px-6 py-4 bg-gray-100 text-gray-600 rounded-2xl font-bold hover:bg-gray-200 transition-all"
                >
                  Cancelar
                </button>
                <button 
                  type="submit"
                  disabled={formLoading}
                  className="flex-[2] px-6 py-4 bg-gray-900 text-white rounded-2xl font-bold hover:bg-black transition-all flex items-center justify-center gap-2"
                >
                  {formLoading ? 'Salvando...' : editingUser ? 'Atualizar Dados' : 'Criar Conta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
