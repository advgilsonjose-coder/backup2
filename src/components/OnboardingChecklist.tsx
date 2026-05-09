import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, query, where, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { CheckCircle2, Circle, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

/**
 * Checklist leve de primeira configuração — aparece até os passos básicos estarem ok.
 */
export function OnboardingChecklist() {
  const { profile } = useAuth();
  const [checks, setChecks] = useState({
    services: false,
    employees: false,
    settings: false,
    loading: true,
  });

  useEffect(() => {
    if (!profile?.companyId) return;

    async function load() {
      try {
        const [svc, emp, compSnap] = await Promise.all([
          getDocs(query(collection(db, 'services'), where('companyId', '==', profile.companyId))),
          getDocs(query(collection(db, 'employees'), where('companyId', '==', profile.companyId))),
          getDoc(doc(db, 'companies', profile.companyId)),
        ]);
        const company = compSnap.data();
        const hasVisual =
          !!(company?.logoUrl || company?.description || company?.phone || company?.bookingLink);
        setChecks({
          services: !svc.empty,
          employees: !emp.empty,
          settings: hasVisual,
          loading: false,
        });
      } catch {
        setChecks((c) => ({ ...c, loading: false }));
      }
    }
    load();
  }, [profile?.companyId]);

  if (!profile?.companyId || checks.loading) return null;

  const doneCount = [checks.services, checks.employees, checks.settings].filter(Boolean).length;
  if (doneCount === 3) return null;

  const items = [
    {
      ok: checks.services,
      label: 'Cadastre ao menos um serviço',
      to: '/dashboard/services',
    },
    {
      ok: checks.employees,
      label: 'Adicione um profissional à equipe',
      to: '/dashboard/employees',
    },
    {
      ok: checks.settings,
      label: 'Complete dados e identidade em Configurações',
      to: '/dashboard/settings',
    },
  ];

  return (
    <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-indigo-50/80 to-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-indigo-600">
            Primeiros passos
          </p>
          <h2 className="text-lg font-black text-gray-900 tracking-tight mt-1">
            Complete sua configuração inicial
          </h2>
          <p className="text-xs text-gray-500 font-medium mt-1">
            {doneCount}/3 concluídos — seu link de agendamento funciona melhor com esses dados.
          </p>
        </div>
      </div>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.to}>
            <Link
              to={item.to}
              className={cn(
                'flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-bold transition-colors',
                item.ok
                  ? 'bg-white/60 text-gray-400 line-through'
                  : 'bg-white border border-gray-100 text-gray-800 hover:border-indigo-200 hover:bg-indigo-50/50'
              )}
            >
              {item.ok ? (
                <CheckCircle2 className="w-5 h-5 text-green-500 shrink-0" />
              ) : (
                <Circle className="w-5 h-5 text-indigo-400 shrink-0" />
              )}
              <span className="flex-1">{item.label}</span>
              {!item.ok && <ChevronRight className="w-4 h-4 text-gray-400" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
