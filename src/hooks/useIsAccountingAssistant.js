// frontend/src/hooks/useIsAccountingAssistant.js
// Auxiliar contable: registra y prepara, pero no contabiliza, anula ni
// reversa asientos, no cierra períodos ni cambia el plan de cuentas o los
// mapeos (el backend lo niega con denyRoles). Sirve para ocultar esos botones.
import useAuthStore from '../store/authStore';

export default function useIsAccountingAssistant() {
  return useAuthStore((s) => s.user?.role) === 'accounting_assistant';
}
