import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Lock, AlertOctagon, Phone, Mail } from 'lucide-react';
import { motion } from 'motion/react';

export default function BlockedCompany() {
  const { profile, signOut } = useAuth();

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col items-center justify-center p-6 text-center">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-2xl shadow-black/50 overflow-hidden relative"
      >
        <div className="absolute top-0 inset-x-0 h-2 bg-red-500" />
        
        <div className="w-20 h-20 bg-red-50 text-red-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Lock className="w-10 h-10" />
        </div>

        <h1 className="text-2xl font-black text-slate-900 uppercase tracking-tight mb-2">ACESSO BLOQUEADO</h1>
        <p className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-8">
          Sua assinatura ou período de teste expirou.
        </p>

        <div className="bg-slate-50 rounded-2xl p-6 mb-8 border border-slate-100 space-y-4">
          <div className="flex items-start gap-4 text-left">
            <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <AlertOctagon className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">MOTIVO</p>
              <p className="text-xs font-black text-slate-700 uppercase">FIM DO PERÍODO DE TESTE (7 DIAS) OU AUSÊNCIA DE PAGAMENTO.</p>
            </div>
          </div>
          
          <div className="flex items-start gap-4 text-left border-t border-slate-200 pt-4">
            <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">COMO RESOLVER</p>
              <p className="text-xs font-black text-slate-700 uppercase leading-relaxed">
                ENTRE EM CONTATO COM O ADMINISTRADOR DO SISTEMA PARA ATIVAR UM PLANO PROFISSIONAL.
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <button 
            onClick={() => window.open('https://wa.me/5500000000000', '_blank')}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl shadow-indigo-200 hover:bg-indigo-700 transition-all"
          >
            FALAR COM SUPORTE
          </button>
          
          <button 
            onClick={() => signOut()}
            className="w-full py-4 bg-slate-100 text-slate-500 rounded-2xl font-black text-xs uppercase tracking-[0.2em] hover:bg-slate-200 transition-all"
          >
            SAIR DA CONTA
          </button>
        </div>

        <div className="mt-8 flex items-center justify-center gap-4 text-slate-400">
           <div className="flex items-center gap-1.5 grayscale opacity-50">
             <Mail className="w-3.5 h-3.5" />
             <span className="text-[10px] font-black">financeiro@agendamento.com</span>
           </div>
        </div>
      </motion.div>
    </div>
  );
}
