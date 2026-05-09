import React, { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useNavigate, Link } from 'react-router-dom';
import { auth, db } from '../../lib/firebase';
import { UserRole } from '../../types';
import { cn } from '../../lib/utils';
import { Lock, Mail, Loader2, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password);

      const profileSnap = await getDoc(doc(db, 'users', userCredential.user.uid));

      if (!profileSnap.exists()) {
        throw new Error('Perfil do usuário não encontrado. Entre em contato com o suporte.');
      }

      const profile = profileSnap.data();

      if (profile.role === UserRole.MASTER_ADMIN) {
        navigate('/admin');
      } else if (profile.role === UserRole.CUSTOMER) {
        navigate('/planner');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('E-mail ou senha incorretos.');
      } else if (err.code === 'auth/user-not-found') {
        setError('Usuário não encontrado.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Muitas tentativas. Aguarde alguns minutos.');
      } else {
        setError(err.message || 'Falha ao entrar. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="inline-flex items-center justify-center w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-primary/10 text-primary mb-4 md:mb-6"
          >
            <Lock className="w-7 h-7 md:w-8 md:h-8" />
          </motion.div>
          <h2 className="text-3xl md:text-4xl font-black text-gray-900 tracking-tight mb-2">Bem-vindo</h2>
          <p className="text-sm md:text-base text-gray-500 font-medium tracking-wide px-4">Acesse sua plataforma de agendamento</p>
        </div>

        <motion.div 
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-gray-50 p-6 md:p-8 rounded-3xl border border-gray-100 shadow-sm"
        >
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm flex items-center gap-3">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 px-1">E-mail</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                  placeholder="seu@email.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2 px-1">Senha</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest px-1">
              <Link to="/forgot-password" className="text-primary hover:underline">
                Esqueceu a senha?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full h-14 bg-primary text-white rounded-xl font-bold text-lg hover:bg-primary-dark transition-all transform hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 shadow-lg shadow-primary/20 disabled:opacity-70 disabled:hover:scale-100"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Entrar na conta'}
            </button>
          </form>

          <div className="mt-8 pt-8 border-t border-gray-200">
             <div className="grid grid-cols-2 gap-4">
                <Link 
                  to="/register-customer"
                  className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-primary/20 transition-all text-center group"
                >
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 leading-none">Área do Cliente</p>
                    <p className="text-[11px] font-black text-gray-900 uppercase tracking-tight group-hover:text-primary transition-colors leading-none">Cadastrar Cliente</p>
                </Link>
                <Link 
                  to="/register"
                  className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-primary/20 transition-all text-center group"
                >
                    <p className="text-[9px] font-black text-gray-400 uppercase tracking-widest mb-1 leading-none">Para Empresas</p>
                    <p className="text-[11px] font-black text-gray-900 uppercase tracking-tight group-hover:text-primary transition-colors leading-none">Cadastrar Empresa</p>
                </Link>
             </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
