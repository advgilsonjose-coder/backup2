import React, { useState } from 'react';
import { updatePassword, updateEmail } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { Save, Loader2, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function AdminPasswordUpdate() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const [password, setPassword] = useState('');
  const [newEmail, setNewEmail] = useState(profile?.email || '');

  const handleUpdate = async (e: any) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setError('');
    setSuccess(false);

    try {
      if (password) {
        await updatePassword(user, password);
      }
      
      if (newEmail && newEmail !== user.email) {
        await updateEmail(user, newEmail);
      }

      await updateDoc(doc(db, 'users', user.uid), {
        email: newEmail,
        passwordChanged: true // Flag to stop nagging
      });

      setSuccess(true);
      setPassword('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Segurança da Conta</h1>
        <p className="text-gray-500 font-medium">Altere suas credenciais de acesso Master.</p>
      </div>

      <form onSubmit={handleUpdate} className="bg-white rounded-3xl border border-gray-100 p-8 shadow-sm space-y-6">
        {error && <div className="p-3 bg-red-50 text-red-600 rounded-xl text-xs font-bold">{error}</div>}
        {success && <div className="p-3 bg-green-50 text-green-600 rounded-xl text-xs font-bold">Credenciais atualizadas com sucesso!</div>}

        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">E-mail de Login</label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="email" 
              className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-xl font-bold outline-none focus:bg-white transition-all" 
              value={newEmail}
              onChange={e => setNewEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-[10px] font-black text-gray-400 uppercase tracking-wider ml-1">Nova Senha (deixe vazio para manter)</label>
          <div className="relative">
            <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input 
              type="password" 
              className="w-full pl-10 pr-4 py-3 bg-gray-50 border-0 rounded-xl font-bold outline-none focus:bg-white transition-all" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Novas senha..."
            />
          </div>
        </div>

        <button 
          type="submit" 
          disabled={loading}
          className="w-full h-14 bg-gray-900 text-white rounded-2xl font-bold hover:bg-black transition-all flex items-center justify-center gap-3"
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
          Atualizar Credenciais
        </button>
      </form>
    </div>
  );
}
